// The standalone offline shell uses its service worker's pinned cache.
// Online pages must bypass old browser and CDN entries after a deployment.
export const kitVersion = process.env.CSBUDDY_KIT_VERSION
export function workerURL(id: string) {
  return '/start-kit/' + id + '.js' + (kitVersion ? '?v=' + kitVersion : '')
}
