import { keyframes } from '@emotion/react'
import styled from '@emotion/styled'
import { useEffect, useState } from 'react'
import { useFetcher } from 'react-router'
import { focusHeading } from '../lib/focus'
import { hideToast, useToast } from '../lib/toast'

const SHOW_FOR = 6000
const SHOW_UNDO_FOR = 10_000

const rise = keyframes`from { opacity: 0; transform: translateY(8px); }`

const Region = styled.div`
  position: fixed;
  z-index: 10;
  bottom: ${(p) => p.theme.space(4)};
  left: 50%;
  transform: translateX(-50%);
  width: min(32rem, calc(100% - 2rem));
  display: flex;
  align-items: center;
  gap: ${(p) => p.theme.space(3)};
  p {
    flex: 1;
    margin: 0;
  }
  &.open {
    padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
    background: ${(p) => p.theme.colors.surface};
    border: 1px solid ${(p) => p.theme.colors.border};
    border-left: 4px solid ${(p) => p.theme.colors.accent};
    &.error {
      border-left-color: ${(p) => p.theme.colors.conflict};
    }
    border-radius: ${(p) => p.theme.radius};
    box-shadow: 0 6px 20px rgb(0 0 0 / 0.45);
    animation: ${rise} 0.2s ease-out;
  }
  .undo {
    border-color: ${(p) => p.theme.colors.accent};
    color: ${(p) => p.theme.colors.accent};
    font-weight: 600;
  }
  .close {
    padding: ${(p) => p.theme.space(1)} ${(p) => p.theme.space(2)};
    border: none;
    background: none;
    color: ${(p) => p.theme.colors.muted};
    font-size: 1.25rem;
    line-height: 1;
  }
  @media (prefers-reduced-motion: reduce) {
    &.open {
      animation: none;
    }
  }
`

/** Shows the latest message at the bottom of the screen, with Undo when the change can be undone. */
export function Toaster() {
  const toast = useToast()
  const fetcher = useFetcher()
  // Held open while the pointer or focus is on it; keyed by message, so a new message starts its own timer.
  const [heldId, setHeldId] = useState<number | null>(null)
  const held = toast !== null && heldId === toast.id

  useEffect(() => {
    if (!toast || held) return
    const timer = window.setTimeout(() => hideToast(toast.id), toast.undo ? SHOW_UNDO_FOR : SHOW_FOR)
    return () => window.clearTimeout(timer)
  }, [toast, held])

  const hold = () => setHeldId(toast?.id ?? null)
  const release = () => setHeldId(null)
  const close = () => {
    if (toast) hideToast(toast.id)
    focusHeading()
  }

  return (
    <Region
      className={toast ? `open${toast.error ? ' error' : ''}` : undefined}
      onMouseEnter={hold}
      onMouseLeave={release}
      onFocus={hold}
      onBlur={release}
    >
      <p role="status">{toast?.message ?? ''}</p>
      {toast?.undo && (
        <button
          type="button"
          className="undo"
          onClick={() => {
            const { action, data } = toast.undo!
            void fetcher.submit(data, { method: 'post', action })
            close()
          }}
        >
          Undo
        </button>
      )}
      {toast && (
        <button type="button" className="close" aria-label="Close message" onClick={close}>
          ×
        </button>
      )}
    </Region>
  )
}
