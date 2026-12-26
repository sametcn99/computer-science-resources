import { browserRegistry } from './app/webmcp/registry'

// Signal hydration before React mounts the route and starts its individual registration promises.
const registry = browserRegistry()
if (registry?.waitForToolsUntil) {
  registry.waitForToolsUntil(
    new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timeout)
        window.removeEventListener('csbuddy:tools-mounted', finish)
        resolve()
      }
      const timeout = setTimeout(finish, 4000)
      window.addEventListener('csbuddy:tools-mounted', finish)
    })
  )
}
