const KEY = 'kiro_dark_mode'

export function getDarkMode() {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(KEY) === 'true'
}

export function setDarkMode(val) {
  localStorage.setItem(KEY, String(val))
  if (val) {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}

export function initDarkMode() {
  setDarkMode(getDarkMode())
}
