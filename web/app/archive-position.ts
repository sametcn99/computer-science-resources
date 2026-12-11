// A pixel offset alone drifts as estimated rows are replaced by measured ones.
export function rememberPosition() {
  const results = document.querySelector('.virtual-results')
  if (!results) return
  const top = document.querySelector('header')!.getBoundingClientRect().bottom
  const visible = Array.from(results.querySelectorAll<HTMLElement>('.card')).find(
    (card) => card.getBoundingClientRect().bottom > top
  )
  const index = Number(visible?.getAttribute('aria-posinset')) - 1
  const archivePosition =
    visible && scrollY > 0 ? { index, top: visible.getBoundingClientRect().top } : null
  history.replaceState({ ...history.state, archivePosition }, '')
}
