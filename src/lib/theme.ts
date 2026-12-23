export type Theme = 'auto' | 'light' | 'dark'

const KEY = 'dt:theme'
const dark = window.matchMedia('(prefers-color-scheme: dark)')

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

export function applyTheme(theme: Theme = getTheme()) {
  const resolved = theme === 'auto' ? (dark.matches ? 'dark' : 'light') : theme
  document.documentElement.dataset.theme = resolved
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', resolved === 'dark' ? '#121715' : '#f3f5f4')
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

dark.addEventListener('change', () => applyTheme())
