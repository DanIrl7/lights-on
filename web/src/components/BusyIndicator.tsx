import { keyframes } from '@emotion/react'
import styled from '@emotion/styled'
import { useEffect, useState } from 'react'
import { useFetchers, useNavigation } from 'react-router'

/** After this long, say why it's slow: the free server sleeps when nobody has used it for a while. */
const SLOW_AFTER = 4000

const appear = keyframes`to { opacity: 1; }`
const slide = keyframes`
  from { transform: translateX(-100%); }
  to { transform: translateX(350%); }
`

const Wrap = styled.div`
  .bar,
  .label {
    position: fixed;
    z-index: 10;
    opacity: 0;
    /* A short delay, so quick answers don't flash. */
    animation: ${appear} 0.15s 0.15s forwards;
  }
  .bar {
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    overflow: hidden;
    background: ${(p) => p.theme.colors.surface};
  }
  .bar::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 30%;
    background: linear-gradient(90deg, ${(p) => p.theme.colors.accentDeep}, ${(p) => p.theme.colors.powerOn});
    animation: ${slide} 1.1s ease-in-out infinite;
  }
  .label {
    top: ${(p) => p.theme.space(2)};
    left: 50%;
    transform: translateX(-50%);
    margin: 0;
    padding: ${(p) => p.theme.space(1)} ${(p) => p.theme.space(3)};
    border-radius: 999px;
    background: ${(p) => p.theme.colors.surface};
    font-size: 0.875rem;
  }
  .slow {
    position: fixed;
    z-index: 10;
    /* Under the label at the top; messages about saved changes use the bottom. */
    top: 3rem;
    left: 50%;
    transform: translateX(-50%);
    width: min(32rem, calc(100% - 2rem));
    margin: 0;
    padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
    border-radius: ${(p) => p.theme.radius};
    background: ${(p) => p.theme.colors.surface};
    border-left: 4px solid ${(p) => p.theme.colors.accent};
  }
  @media (prefers-reduced-motion: reduce) {
    .bar::after {
      width: 100%;
      animation: none;
    }
  }
`

/** Shows that something is happening: a bar across the top and a label while a page loads or a change is saved. */
export function BusyIndicator() {
  const navigation = useNavigation()
  const fetchers = useFetchers()
  const saving =
    fetchers.some((fetcher) => fetcher.state !== 'idle') ||
    (navigation.formMethod !== undefined && navigation.formMethod.toLowerCase() !== 'get')
  const busy = saving || navigation.state !== 'idle'
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!busy) return
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER)
    return () => {
      window.clearTimeout(timer)
      setSlow(false)
    }
  }, [busy])

  return (
    <Wrap>
      {busy && (
        <>
          <div className="bar" aria-hidden="true" />
          <p className="label" aria-hidden="true">
            {saving ? 'Saving…' : 'Loading…'}
          </p>
        </>
      )}
      <p role="status" className={busy && slow ? 'slow' : 'visually-hidden'}>
        {busy && slow
          ? 'Still working on it. If nobody has used the planner for a while, it can take up to a minute to wake up.'
          : ''}
      </p>
    </Wrap>
  )
}
