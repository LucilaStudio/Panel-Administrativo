import { useEffect, useRef, useState } from 'react'

import { Camera, X, LoaderCircle, AlertCircle, ScanBarcode } from 'lucide-react'

import { BrowserMultiFormatReader } from '@zxing/browser'

import '../styles/products.css'

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void
  onClose: () => void
}

interface ScannerControls {
  stop: () => void
}

export default function BarcodeScanner ({
  onDetected,
  onClose
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  const detectedRef = useRef(false)

  const callbacksRef = useRef({
    onDetected,
    onClose
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    callbacksRef.current = {
      onDetected,
      onClose
    }
  }, [onDetected, onClose])

  useEffect(() => {
    let cancelled = false
    let controls: ScannerControls | undefined

    const video = videoRef.current

    detectedRef.current = false

    const stopCamera = () => {
      controls?.stop()

      const stream = video?.srcObject

      if (stream instanceof MediaStream) {
        stream.getTracks().forEach(track => track.stop())
      }

      if (video) {
        video.srcObject = null
      }
    }

    const startCamera = async () => {
      try {
        if (!video) {
          throw new Error('No se pudo inicializar el video.')
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'La cámara requiere una conexión segura HTTPS o localhost.'
          )
        }

        const reader = new BrowserMultiFormatReader()

        controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: {
                ideal: 'environment'
              },
              width: {
                ideal: 1280
              },
              height: {
                ideal: 720
              }
            }
          },
          video,
          (result, _error, scannerControls) => {
            if (cancelled || detectedRef.current) return

            if (result) {
              const barcode = result.getText().trim()

              if (!barcode) return

              detectedRef.current = true

              scannerControls.stop()

              callbacksRef.current.onDetected(barcode)
            }
          }
        )

        if (cancelled) {
          stopCamera()
          return
        }

        setLoading(false)
      } catch (cameraError) {
        if (cancelled) return

        stopCamera()
        setLoading(false)

        if (
          cameraError instanceof Error &&
          cameraError.name === 'NotAllowedError'
        ) {
          setError('No se otorgó permiso para utilizar la cámara.')
        } else if (
          cameraError instanceof Error &&
          cameraError.name === 'NotFoundError'
        ) {
          setError('No se encontró ninguna cámara disponible.')
        } else {
          setError(
            cameraError instanceof Error
              ? cameraError.message
              : 'No se pudo acceder a la cámara.'
          )
        }
      }
    }

    void startCamera()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        callbacksRef.current.onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      cancelled = true

      stopCamera()

      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <div className='barcode-modal-overlay' onClick={onClose}>
      <section
        className='barcode-modal'
        role='dialog'
        aria-modal='true'
        aria-labelledby='barcode-modal-title'
        onClick={event => event.stopPropagation()}
      >
        <header className='barcode-modal-header'>
          <div className='barcode-modal-heading'>
            <ScanBarcode size={24} />

            <h2 id='barcode-modal-title'>Escanear código de barras</h2>
          </div>

          <button
            type='button'
            className='btn btn-icon'
            onClick={onClose}
            aria-label='Cerrar escáner'
          >
            <X size={22} />
          </button>
        </header>

        <div className='barcode-modal-body'>
          <p>Colocá el código de barras frente a la cámara.</p>

          <div className='barcode-camera-container'>
            <video
              ref={videoRef}
              className='barcode-camera-video'
              autoPlay
              playsInline
              muted
            />

            {!error && (
              <div className='barcode-camera-frame'>
                <div className='barcode-scan-line' />
              </div>
            )}

            {loading && (
              <div className='barcode-camera-loading'>
                <LoaderCircle size={32} className='auth-spinner' />

                <span>Iniciando cámara...</span>
              </div>
            )}

            {error && (
              <div className='barcode-camera-error'>
                <Camera size={40} />

                <span>Cámara no disponible</span>
              </div>
            )}
          </div>

          {error && (
            <div className='alert alert-danger' role='alert'>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          <p className='barcode-camera-help'>
            El código se detectará automáticamente. Procurá tener buena
            iluminación.
          </p>
        </div>

        <footer className='barcode-modal-footer'>
          <button type='button' className='btn btn-secondary' onClick={onClose}>
            Cancelar
          </button>
        </footer>
      </section>
    </div>
  )
}
