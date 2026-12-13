import { notify } from './notice'
// A pixel offset alone drifts as estimated rows are replaced by measured ones.
export function rememberPosition() {
  const results = document.querySelector('.virtual-results')
  if (!results) return
  const top = document.querySelector('header')!.getBoundingClientRect().bottom
  const visible = Array.from(results.querySelectorAll<HTMLElement>('.card, .source-stack')).find(
    (card) => card.getClientRects().length && card.getBoundingClientRect().bottom > top
  )
  const index = Number(visible?.dataset.position ?? visible?.getAttribute('aria-posinset')) - 1
  const archivePosition =
    visible && scrollY > 0 ? { index, top: visible.getBoundingClientRect().top } : null
  history.replaceState({ ...history.state, archivePosition }, '')
}

export function trackResource(event: MouseEvent) {
  if (
    !(event.target instanceof Element) ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.button !== 0
  )
    return
  const link = event.target.closest<HTMLAnchorElement>('.results .resource a')
  if (!link) return
  if (link.closest('[data-compact-member]')) return
  const card = link.closest('li')!
  history.replaceState(
    {
      ...history.state,
      returnCard: {
        path: location.href,
        expanded: document
          .querySelector<HTMLElement>('.virtual-results')
          ?.dataset.expanded?.split(',')
          .filter(Boolean)
          .map(Number),
        index: Array.from(document.querySelectorAll('.results .resource a')).indexOf(link),
        slug: link.pathname,
        top: card.getBoundingClientRect().top,
        keyboard: event.detail === 0
      }
    },
    ''
  )
}

export function restoreResource() {
  const target = history.state?.returnCard
  if (!target || target.path !== location.href) return
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.results .resource a'))
  const exact = links.find((a) => a.pathname === target.slug)
  if (!exact && document.querySelector('.virtual-results')) return
  const link = exact ?? links[Math.min(target.index, links.length - 1)]
  if (!link) return
  if (!exact) notify('The list changed. Showing a nearby result.')
  const details = link.closest('details')
  if (details && !details.open) {
    details.dataset.restore = 'true'
    details.open = true
  }
  const card = link.closest('li')!
  if (exact) {
    card.dataset.returned = 'true'
    window.setTimeout(() => {
      delete card.dataset.returned
    }, 8000)
  }
  history.replaceState({ ...history.state, returnCard: undefined }, '')
  requestAnimationFrame(() => {
    if (!card.isConnected) return
    const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    window.scrollBy(0, card.getBoundingClientRect().top - Math.max(header + 4, target.top))
    if (target.keyboard) link.focus({ preventScroll: true })
  })
}

// Keep keyboard users in the list when their current row disappears.
export function focusAfterRemoval(button: HTMLButtonElement) {
  if (!button.matches(':focus-visible')) return
  const controls = () =>
    Array.from(document.querySelectorAll<HTMLElement>('main .results :is(h2 a,summary)')).filter(
      (el) => el.getClientRects().length
    )
  const index = controls().findIndex((el) => el.closest('.card') === button.closest('.card'))
  if (index < 0) return
  const href = location.href
  const deadline = performance.now() + 3000
  function move() {
    if (location.href !== href || performance.now() > deadline) return
    if (document.activeElement !== document.body && document.activeElement !== button) return
    if (button.isConnected || document.querySelector('.skeleton-results')) {
      requestAnimationFrame(move)
      return
    }
    const remaining = controls()
    const next =
      remaining[Math.min(index, remaining.length - 1)] ??
      document.querySelector<HTMLElement>('.undo-notice button,main .empty a,main .empty button')
    next?.focus()
  }
  requestAnimationFrame(move)
}
