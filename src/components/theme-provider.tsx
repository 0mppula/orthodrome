import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light' | 'system'

interface ThemeContextValue {
  theme: Theme
  /** The theme in use, with "system" already resolved. */
  resolvedTheme: 'dark' | 'light'
  setTheme: (theme: Theme) => void
}

/** Also read by the inline script in index.html, which prevents a flash of the wrong theme. */
const STORAGE_KEY = 'orthodrome-theme'

const ThemeContext = createContext<ThemeContextValue | null>(null)

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

function subscribeToSystem(onChange: () => void) {
  darkQuery.addEventListener('change', onChange)
  return () => darkQuery.removeEventListener('change', onChange)
}

function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState(readStoredTheme)
  const systemIsDark = useSyncExternalStore(subscribeToSystem, () => darkQuery.matches)
  const resolvedTheme = theme === 'system' ? (systemIsDark ? 'dark' : 'light') : theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
    // Colours the title bar of the installed app, and the browser's own bars on phones.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
  }, [resolvedTheme])

  const setTheme = (next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage can be blocked. The choice then lasts until the page is closed.
    }
    setThemeState(next)
  }

  return <ThemeContext value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext>
}

// oxlint-disable-next-line react/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within a ThemeProvider')
  return context
}
