import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { ThemeContext } from './theme-context'
import type { Theme } from './theme-context'

interface ThemeProviderProps {
  children: ReactNode
}

export function ThemeProvider ({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('kiosco-lucila-theme')

    return savedTheme === 'dark' ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)

    localStorage.setItem('kiosco-lucila-theme', theme)
  }, [theme])

  function toggleTheme () {
    setTheme(previousTheme => (previousTheme === 'light' ? 'dark' : 'light'))
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}
