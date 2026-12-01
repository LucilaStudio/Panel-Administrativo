import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import type {
  ReceiptDocument,
  ReceiptPdfOptions,
  ReceiptShareResult
} from '../types/receipt'

import {
  DEFAULT_RECEIPT_PDF_OPTIONS,
  RECEIPT_INTERNAL_NOTICE,
  RECEIPT_CANCELLED_NOTICE
} from '../types/receipt'

import {
  formatReceiptMoney,
  formatReceiptDate,
  formatReceiptQuantity,
  formatReceiptNumber,
  getReceiptFileName,
  createReceiptShareMessage
} from '../services/receipts.service'

import { formatPaymentMethod } from '../services/sales.service'

// ==========================================
// COLORES
// ==========================================

const COLORS = {
  primary: '#2563EB',
  dark: '#0F172A',
  secondary: '#475569',
  muted: '#64748B',
  border: '#E2E8F0',
  light: '#F1F5F9',
  primaryLight: '#EFF6FF',
  danger: '#DC2626',
  white: '#FFFFFF',
  black: '#000000'
}

// ==========================================
// CARGAR LOGO DEL NEGOCIO
// ==========================================

interface ReceiptLogo {
  dataUrl: string
  width: number
  height: number
}

async function loadReceiptLogo (
  url: string | null
): Promise<ReceiptLogo | null> {
  if (!url) return null

  try {
    const response = await fetch(url)

    if (!response.ok) {
      return null
    }

    const blob = await response.blob()

    const bitmap = await createImageBitmap(blob)

    try {
      const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height))

      const canvas = document.createElement('canvas')

      canvas.width = Math.max(1, Math.round(bitmap.width * scale))

      canvas.height = Math.max(1, Math.round(bitmap.height * scale))

      const context = canvas.getContext('2d')

      if (!context) return null

      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

      return {
        dataUrl: canvas.toDataURL('image/png'),
        width: canvas.width,
        height: canvas.height
      }
    } finally {
      bitmap.close()
    }
  } catch {
    return null
  }
}

// ==========================================
// INSERTAR LOGO
// ==========================================

function addReceiptLogo (
  pdf: jsPDF,
  logo: ReceiptLogo,
  centerX: number,
  y: number,
  maxWidth: number,
  maxHeight: number
): number {
  const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height)

  const width = logo.width * scale

  const height = logo.height * scale

  pdf.addImage(logo.dataUrl, 'PNG', centerX - width / 2, y, width, height)

  return height
}

// ==========================================
// TEXTO CON AJUSTE DE LÍNEAS
// ==========================================

function writeWrappedText (
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: 'left' | 'center' | 'right' = 'left'
): number {
  const lines = pdf.splitTextToSize(text, maxWidth) as string[]

  for (const line of lines) {
    pdf.text(line, x, y, { align })

    y += lineHeight
  }

  return y
}

// ==========================================
// DATOS DEL NEGOCIO
// ==========================================

function getBusinessLines (document: ReceiptDocument): string[] {
  const { settings } = document

  const lines: string[] = []

  if (settings.receipt_show_address && settings.address) {
    lines.push(settings.address)
  }

  if (settings.receipt_show_phone && settings.phone) {
    lines.push(`Teléfono: ${settings.phone}`)
  }

  if (settings.receipt_show_tax_id && settings.tax_id) {
    lines.push(`CUIT: ${settings.tax_id}`)
  }

  return lines
}

// ==========================================
// DATOS DE LA VENTA
// ==========================================

function getSaleInformation (document: ReceiptDocument): string[] {
  const { receipt, settings } = document

  const lines = [`Fecha: ${formatReceiptDate(receipt.created_at, settings)}`]

  if (settings.receipt_show_seller && receipt.seller_name) {
    lines.push(`Atendido por: ${receipt.seller_name}`)
  }

  if (settings.receipt_show_customer) {
    if (receipt.customer_name) {
      lines.push(`Cliente: ${receipt.customer_name}`)
    }

    if (receipt.customer_phone) {
      lines.push(`Teléfono: ${receipt.customer_phone}`)
    }

    if (receipt.customer_email) {
      lines.push(`Correo: ${receipt.customer_email}`)
    }
  }

  return lines
}

// ==========================================
// INFORMACIÓN DEL PAGO
// ==========================================

function getPaymentLines (document: ReceiptDocument): string[] {
  const { receipt, settings } = document

  if (!settings.receipt_show_payment_method) {
    return []
  }

  if (receipt.payments.length > 1) {
    return receipt.payments.map(
      payment =>
        `${formatPaymentMethod(payment.payment_method)}: ${formatReceiptMoney(
          payment.amount,
          settings
        )}`
    )
  }

  return [`Medio de pago: ${formatPaymentMethod(receipt.payment_method)}`]
}

// ==========================================
// VERIFICAR ESPACIO DISPONIBLE
// ==========================================

function ensurePageSpace (
  pdf: jsPDF,
  y: number,
  requiredHeight: number,
  margin: number
): number {
  const pageHeight = pdf.internal.pageSize.getHeight()

  if (y + requiredHeight > pageHeight - margin) {
    pdf.addPage()

    return margin
  }

  return y
}

// ==========================================
// ÚLTIMA POSICIÓN DE LA TABLA
// ==========================================

function getTableFinalY (pdf: jsPDF, fallback: number): number {
  const tablePdf = pdf as jsPDF & {
    lastAutoTable?: {
      finalY: number
    }
  }

  return tablePdf.lastAutoTable?.finalY ?? fallback
}

// ==========================================
// COMPROBANTE A4
// ==========================================

async function generateA4Receipt (document: ReceiptDocument): Promise<jsPDF> {
  const { receipt, settings } = document

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  })

  const pageWidth = pdf.internal.pageSize.getWidth()

  const margin = 18

  const contentWidth = pageWidth - margin * 2

  const centerX = pageWidth / 2

  const rightX = pageWidth - margin

  let y = 18

  // ========================================
  // LOGO
  // ========================================

  if (settings.receipt_show_logo && document.logoUrl) {
    const logo = await loadReceiptLogo(document.logoUrl)

    if (logo) {
      y += addReceiptLogo(pdf, logo, centerX, y, 42, 28)

      y += 9
    }
  }

  // ========================================
  // ENCABEZADO
  // ========================================

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(23)
  pdf.setTextColor(COLORS.dark)

  y = writeWrappedText(
    pdf,
    settings.business_name,
    centerX,
    y + 5,
    contentWidth,
    9,
    'center'
  )

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.setTextColor(COLORS.secondary)

  for (const line of getBusinessLines(document)) {
    y = writeWrappedText(pdf, line, centerX, y, contentWidth, 5, 'center')
  }

  y += 5

  // ========================================
  // TÍTULO DEL COMPROBANTE
  // ========================================

  pdf.setFillColor(COLORS.primary)

  pdf.roundedRect(margin, y, contentWidth, 23, 3, 3, 'F')

  pdf.setTextColor(COLORS.white)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(15)

  pdf.text(settings.receipt_title, centerX, y + 9, { align: 'center' })

  pdf.setFontSize(11)

  pdf.text(`N.º ${formatReceiptNumber(receipt.sale_number)}`, centerX, y + 17, {
    align: 'center'
  })

  y += 32

  // ========================================
  // VENTA ANULADA
  // ========================================

  if (receipt.status === 'cancelled') {
    pdf.setFontSize(16)
    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(COLORS.danger)

    pdf.text(RECEIPT_CANCELLED_NOTICE, centerX, y, { align: 'center' })

    y += 10
  }

  // ========================================
  // INFORMACIÓN DE LA VENTA
  // ========================================

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.setTextColor(COLORS.secondary)

  for (const line of getSaleInformation(document)) {
    const lines = pdf.splitTextToSize(line, contentWidth) as string[]

    for (const textLine of lines) {
      y = ensurePageSpace(pdf, y, 6, margin)

      pdf.text(textLine, margin, y)

      y += 6
    }
  }

  y += 5

  y = ensurePageSpace(pdf, y, 25, margin)

  // ========================================
  // TABLA DE PRODUCTOS
  // ========================================

  autoTable(pdf, {
    startY: y,

    head: [['Producto', 'Cantidad', 'Precio unit.', 'Importe']],

    body: receipt.items.map(item => [
      item.product_name || 'Producto sin nombre',

      formatReceiptQuantity(item.quantity),

      formatReceiptMoney(item.unit_price, settings),

      formatReceiptMoney(item.subtotal, settings)
    ]),

    theme: 'striped',

    margin: {
      top: margin,
      left: margin,
      right: margin,
      bottom: 20
    },

    styles: {
      font: 'helvetica',
      fontSize: 10,
      cellPadding: 4,
      overflow: 'linebreak',
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle'
    },

    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold'
    },

    alternateRowStyles: {
      fillColor: COLORS.light
    },

    columnStyles: {
      0: {
        cellWidth: 66
      },

      1: {
        cellWidth: 24,
        halign: 'center'
      },

      2: {
        cellWidth: 40,
        halign: 'right'
      },

      3: {
        cellWidth: 44,
        halign: 'right'
      }
    }
  })

  y = getTableFinalY(pdf, y) + 12

  // ========================================
  // SUBTOTAL Y DESCUENTO
  // ========================================

  y = ensurePageSpace(pdf, y, 45, margin)

  pdf.setFontSize(11)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(COLORS.secondary)

  // Si se oculta el descuento, mostramos
  // directamente el total final.

  if (settings.receipt_show_discount || receipt.discount === 0) {
    pdf.text('Subtotal', margin, y)

    pdf.text(formatReceiptMoney(receipt.subtotal, settings), rightX, y, {
      align: 'right'
    })

    y += 8
  }

  if (settings.receipt_show_discount && receipt.discount > 0) {
    pdf.text('Descuento', margin, y)

    pdf.text(`-${formatReceiptMoney(receipt.discount, settings)}`, rightX, y, {
      align: 'right'
    })

    y += 8
  }

  // ========================================
  // TOTAL FINAL
  // ========================================

  pdf.setFillColor(COLORS.primaryLight)

  pdf.roundedRect(margin, y, contentWidth, 21, 3, 3, 'F')

  pdf.setTextColor(COLORS.primary)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)

  pdf.text('TOTAL', margin + 5, y + 13)

  pdf.setFontSize(18)

  pdf.text(formatReceiptMoney(receipt.total, settings), rightX - 5, y + 13, {
    align: 'right'
  })

  y += 31

  // ========================================
  // MEDIOS DE PAGO
  // ========================================

  pdf.setFontSize(10)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(COLORS.secondary)

  for (const line of getPaymentLines(document)) {
    const lines = pdf.splitTextToSize(line, contentWidth) as string[]

    for (const textLine of lines) {
      y = ensurePageSpace(pdf, y, 6, margin)

      pdf.text(textLine, margin, y)

      y += 6
    }
  }

  y += 6

  // ========================================
  // PIE DEL COMPROBANTE
  // ========================================

  y = ensurePageSpace(pdf, y, 25, margin)

  pdf.setDrawColor(COLORS.border)
  pdf.setLineWidth(0.3)

  pdf.line(margin, y, rightX, y)

  y += 9

  if (settings.receipt_footer) {
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(COLORS.dark)

    const lines = pdf.splitTextToSize(
      settings.receipt_footer,
      contentWidth
    ) as string[]

    for (const line of lines) {
      y = ensurePageSpace(pdf, y, 6, margin)

      pdf.text(line, centerX, y, { align: 'center' })

      y += 6
    }
  }

  y += 3

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.setTextColor(COLORS.muted)

  const noticeLines = pdf.splitTextToSize(
    RECEIPT_INTERNAL_NOTICE,
    contentWidth
  ) as string[]

  for (const line of noticeLines) {
    y = ensurePageSpace(pdf, y, 5, margin)

    pdf.text(line, centerX, y, { align: 'center' })

    y += 5
  }

  // ========================================
  // NUMERACIÓN DE PÁGINAS
  // ========================================

  const totalPages = pdf.getNumberOfPages()

  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page)

    pdf.setFontSize(8)
    pdf.setTextColor(COLORS.muted)

    pdf.text(
      `Página ${page} de ${totalPages}`,
      centerX,
      pdf.internal.pageSize.getHeight() - 9,
      { align: 'center' }
    )
  }

  return pdf
}

// ==========================================
// LÍNEAS DEL TICKET TÉRMICO
// ==========================================

interface ThermalLine {
  text: string
  size: number
  bold: boolean
  align: 'left' | 'center' | 'right'
  gap: number
}

// ==========================================
// GENERAR TICKET TÉRMICO DE 80 MM
// ==========================================

async function generateThermalReceipt (
  document: ReceiptDocument
): Promise<jsPDF> {
  const { receipt, settings } = document

  const width = 80

  const margin = 5

  const contentWidth = width - margin * 2

  const centerX = width / 2

  const lines: ThermalLine[] = []

  function addLine (
    text: string,
    size = 9,
    bold = false,
    align: ThermalLine['align'] = 'left',
    gap = 1
  ) {
    lines.push({
      text,
      size,
      bold,
      align,
      gap
    })
  }

  function addSeparator () {
    addLine('------------------------------------------', 8, false, 'center', 2)
  }

  // ========================================
  // ENCABEZADO
  // ========================================

  addLine(settings.business_name, 14, true, 'center', 2)

  for (const line of getBusinessLines(document)) {
    addLine(line, 8, false, 'center')
  }

  addSeparator()

  addLine(settings.receipt_title, 11, true, 'center')

  addLine(
    `N.º ${formatReceiptNumber(receipt.sale_number)}`,
    10,
    true,
    'center',
    2
  )

  if (receipt.status === 'cancelled') {
    addLine(RECEIPT_CANCELLED_NOTICE, 12, true, 'center', 3)
  }

  for (const line of getSaleInformation(document)) {
    addLine(line, 8)
  }

  addSeparator()

  // ========================================
  // PRODUCTOS
  // ========================================

  addLine('DETALLE DE PRODUCTOS', 9, true, 'left', 2)

  for (const item of receipt.items) {
    addLine(item.product_name || 'Producto sin nombre', 9, true)

    addLine(
      `${formatReceiptQuantity(item.quantity)} x ${formatReceiptMoney(
        item.unit_price,
        settings
      )}`,
      8
    )

    addLine(formatReceiptMoney(item.subtotal, settings), 10, true, 'right', 3)
  }

  addSeparator()

  // ========================================
  // IMPORTES
  // ========================================

  if (settings.receipt_show_discount || receipt.discount === 0) {
    addLine(
      `Subtotal: ${formatReceiptMoney(receipt.subtotal, settings)}`,
      9,
      false,
      'right'
    )
  }

  if (settings.receipt_show_discount && receipt.discount > 0) {
    addLine(
      `Descuento: -${formatReceiptMoney(receipt.discount, settings)}`,
      9,
      false,
      'right'
    )
  }

  addLine(
    `TOTAL: ${formatReceiptMoney(receipt.total, settings)}`,
    14,
    true,
    'right',
    3
  )

  // ========================================
  // MEDIOS DE PAGO
  // ========================================

  for (const line of getPaymentLines(document)) {
    addLine(line, 8)
  }

  addSeparator()

  // ========================================
  // PIE DEL TICKET
  // ========================================

  if (settings.receipt_footer) {
    addLine(settings.receipt_footer, 9, true, 'center', 3)
  }

  addLine(RECEIPT_INTERNAL_NOTICE, 7, false, 'center', 2)

  // ========================================
  // CALCULAR ALTURA NECESARIA
  // ========================================

  const measurementPdf = new jsPDF({
    unit: 'mm',
    format: [80, 200]
  })

  const logo = settings.receipt_show_logo
    ? await loadReceiptLogo(document.logoUrl)
    : null

  const logoHeight = logo
    ? logo.height * Math.min(32 / logo.width, 22 / logo.height) + 5
    : 0

  const measuredLines = lines.map(line => {
    measurementPdf.setFont('helvetica', line.bold ? 'bold' : 'normal')

    measurementPdf.setFontSize(line.size)

    const wrapped = measurementPdf.splitTextToSize(
      line.text,
      contentWidth
    ) as string[]

    const lineHeight = line.size * 0.352778 * 1.3

    return {
      ...line,
      wrapped,
      lineHeight
    }
  })

  const estimatedHeight = Math.ceil(
    margin * 2 +
      logoHeight +
      measuredLines.reduce(
        (height, line) =>
          height + line.wrapped.length * line.lineHeight + line.gap,
        0
      )
  )

  const pageHeight = Math.max(100, Math.min(estimatedHeight, 1000))

  // ========================================
  // CREAR DOCUMENTO
  // ========================================

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [width, pageHeight],
    compress: true
  })

  let y = margin

  pdf.setTextColor(COLORS.black)

  if (logo) {
    y += addReceiptLogo(pdf, logo, centerX, y, 32, 22)

    y += 5
  }

  for (const line of measuredLines) {
    pdf.setFont('helvetica', line.bold ? 'bold' : 'normal')

    pdf.setFontSize(line.size)

    const x =
      line.align === 'center'
        ? centerX
        : line.align === 'right'
        ? width - margin
        : margin

    for (const text of line.wrapped) {
      y = ensurePageSpace(pdf, y, line.lineHeight, margin)

      pdf.text(text, x, y + line.lineHeight * 0.75, { align: line.align })

      y += line.lineHeight
    }

    y += line.gap
  }

  return pdf
}

// ==========================================
// GENERAR PDF SEGÚN FORMATO
// ==========================================

export async function generateReceiptPdf (
  document: ReceiptDocument,
  options: ReceiptPdfOptions = DEFAULT_RECEIPT_PDF_OPTIONS
): Promise<jsPDF> {
  const pdf =
    options.format === 'thermal'
      ? await generateThermalReceipt(document)
      : await generateA4Receipt(document)

  pdf.setProperties({
    title: `Comprobante ${formatReceiptNumber(document.receipt.sale_number)}`,

    subject: 'Comprobante interno de venta',

    author: document.settings.business_name,

    creator: 'Kiosco Lucila - Admin Panel'
  })

  return pdf
}

// ==========================================
// OBTENER NOMBRE DEL ARCHIVO
// ==========================================

function resolveFileName (
  document: ReceiptDocument,
  options: ReceiptPdfOptions
): string {
  return (
    options.fileName ||
    getReceiptFileName(
      document.receipt.sale_number,
      document.receipt.status === 'cancelled'
    )
  )
}

// ==========================================
// DESCARGAR COMPROBANTE
// ==========================================

export async function downloadReceiptPdf (
  document: ReceiptDocument,
  options: ReceiptPdfOptions = DEFAULT_RECEIPT_PDF_OPTIONS
): Promise<void> {
  const pdf = await generateReceiptPdf(document, options)

  pdf.save(resolveFileName(document, options))
}

// ==========================================
// OBTENER PDF COMO ARCHIVO
// ==========================================

export async function createReceiptPdfFile (
  document: ReceiptDocument,
  options: ReceiptPdfOptions = DEFAULT_RECEIPT_PDF_OPTIONS
): Promise<File> {
  const pdf = await generateReceiptPdf(document, options)

  const blob = pdf.output('blob')

  return new File([blob], resolveFileName(document, options), {
    type: 'application/pdf'
  })
}

// ==========================================
// IMPRIMIR COMPROBANTE
// ==========================================

export async function printReceiptPdf (
  document: ReceiptDocument,
  options: ReceiptPdfOptions = DEFAULT_RECEIPT_PDF_OPTIONS
): Promise<void> {
  // Abrimos la ventana antes de generar
  // el PDF para reducir bloqueos del navegador.

  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    throw new Error(
      'El navegador bloqueó la ventana de impresión. Permití las ventanas emergentes e intentá nuevamente.'
    )
  }

  try {
    printWindow.opener = null

    printWindow.document.title = 'Preparando comprobante'

    printWindow.document.body.textContent =
      'Preparando comprobante para imprimir...'

    const pdf = await generateReceiptPdf(document, options)

    pdf.autoPrint()

    const blob = pdf.output('blob')

    const url = URL.createObjectURL(blob)

    if (printWindow.closed) {
      URL.revokeObjectURL(url)

      throw new Error('Se cerró la ventana de impresión.')
    }

    printWindow.location.replace(url)

    const interval = window.setInterval(() => {
      if (printWindow.closed) {
        window.clearInterval(interval)

        URL.revokeObjectURL(url)
      }
    }, 2000)
  } catch (error) {
    printWindow.close()

    throw error
  }
}

// ==========================================
// COMPARTIR COMPROBANTE
// ==========================================

export async function shareReceiptPdf (
  document: ReceiptDocument,
  options: ReceiptPdfOptions = DEFAULT_RECEIPT_PDF_OPTIONS,
  preparedFile?: File
): Promise<ReceiptShareResult> {
  const file = preparedFile ?? (await createReceiptPdfFile(document, options))

  const shareData: ShareData = {
    title: document.settings.receipt_title,

    text: createReceiptShareMessage(document),

    files: [file]
  }

  // ========================================
  // COMPARTIR ARCHIVO DESDE EL DISPOSITIVO
  // ========================================

  if (
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({
      files: [file]
    })
  ) {
    try {
      await navigator.share(shareData)

      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled'
      }

      // Si el navegador no permite compartir
      // el archivo, utilizamos la descarga.
    }
  }

  // ========================================
  // ALTERNATIVA: DESCARGAR EL PDF
  // ========================================

  const url = URL.createObjectURL(file)

  const link = window.document.createElement('a')

  link.href = url

  link.download = file.name

  window.document.body.appendChild(link)

  link.click()

  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 30000)

  return 'downloaded'
}

// ==========================================
// COMPARTIR MENSAJE POR WHATSAPP
// ==========================================

export function shareReceiptByWhatsApp (
  document: ReceiptDocument,
  phone?: string
): void {
  const message = createReceiptShareMessage(document)

  const cleanPhone = phone?.replace(/\D/g, '') ?? ''

  const url =
    `https://wa.me/${cleanPhone}` + `?text=${encodeURIComponent(message)}`

  window.open(url, '_blank', 'noopener,noreferrer')
}
