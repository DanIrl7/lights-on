import { Global, css, useTheme } from '@emotion/react'

export function GlobalStyles() {
  const t = useTheme()
  return (
    <Global
      styles={css`
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        :root {
          /* Native controls (time pickers, scrollbars) follow the dark theme. */
          color-scheme: dark;
        }
        body {
          margin: 0;
          font-family: ${t.font};
          background: ${t.colors.bg};
          color: ${t.colors.text};
          line-height: 1.5;
        }
        input,
        select,
        textarea,
        button {
          font: inherit;
          color: inherit;
        }
        input,
        select,
        textarea {
          padding: ${t.space(2)} ${t.space(3)};
          background: ${t.colors.bg};
          border: 1px solid ${t.colors.muted};
          border-radius: ${t.radius};
        }
        input[aria-invalid='true'] {
          border-color: ${t.colors.conflict};
        }
        button {
          padding: ${t.space(2)} ${t.space(4)};
          background: ${t.colors.surface};
          border: 1px solid ${t.colors.muted};
          border-radius: ${t.radius};
          cursor: pointer;
          transition:
            filter 0.15s,
            transform 0.05s;
        }
        /* Every button reacts to the pointer and to being pressed. */
        button:hover:not(:disabled) {
          filter: brightness(1.2);
        }
        button:active:not(:disabled) {
          transform: translateY(1px);
        }
        button[type='submit'] {
          background: ${t.colors.powerOn};
          border-color: ${t.colors.powerOn};
          color: ${t.colors.bg};
          font-weight: 600;
        }
        /* Destructive, so it must not look like the green primary button. */
        button.delete {
          background: transparent;
          border-color: ${t.colors.conflict};
          color: ${t.colors.text};
          font-weight: normal;
        }
        button:disabled {
          opacity: 0.6;
          cursor: progress;
        }
        /* Read by screen readers, not shown. */
        .visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        a {
          color: ${t.colors.focus};
        }
        a:hover {
          text-decoration-thickness: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            transition: none !important;
          }
        }
        :focus-visible {
          outline: 3px solid ${t.colors.focus};
          outline-offset: 2px;
        }
      `}
    />
  )
}
