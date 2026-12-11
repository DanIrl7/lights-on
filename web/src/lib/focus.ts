/** Puts focus on the page's heading, so screen readers say where you are, without scrolling. */
export function focusHeading() {
  const heading = document.querySelector<HTMLElement>('main h2')
  heading?.setAttribute('tabindex', '-1')
  heading?.focus({ preventScroll: true })
}
