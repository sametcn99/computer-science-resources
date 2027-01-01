const automatic = document.getElementById('automatic')
const message = document.getElementById('status')
const link = document.querySelector('a')
function status() {
  message.textContent = navigator.onLine
    ? 'Search the catalog, resume your queue and explore today’s topic.'
    : 'You are offline. If you enabled Offline Start on this browser, open your saved kit below.'
}
status()
window.addEventListener('offline', status)
window.addEventListener('online', status)
try {
  automatic.checked = localStorage.getItem('open-start') === 'yes'
  // Manual navigation can return to this entry with Back, even without a page cache.
  link.addEventListener('click', () => history.replaceState(null, '', '#manual'))
  if (
    automatic.checked &&
    navigator.onLine &&
    !location.hash &&
    performance.getEntriesByType('navigation')[0]?.type !== 'back_forward'
  )
    location.replace(link.href)
  automatic.addEventListener('change', () => {
    try {
      localStorage.setItem('open-start', automatic.checked ? 'yes' : 'no')
    } catch {
      automatic.checked = false
      message.textContent = 'Unable to store this setting.'
    }
  })
} catch {
  automatic.disabled = true
}
