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
        /* Warm ambient light, like the glow of a sunset or lit windows, falling into the dark from above. */
        body {
          margin: 0;
          min-height: 100vh;
          font-family: ${t.font};
          /* Every digit the same width, so times like 05:00–09:00 line up in lists and on the clock. */
          font-variant-numeric: tabular-nums;
          background:
            radial-gradient(70rem 30rem at 50% -12rem, rgb(234 88 12 / 0.16), transparent 70%),
            radial-gradient(50rem 30rem at 110% 110%, rgb(245 158 11 / 0.05), transparent 70%), ${t.colors.bg};
          background-attachment: fixed;
          color: ${t.colors.text};
          line-height: 1.5;
        }
        h1,
        h2,
        h3 {
          letter-spacing: -0.01em;
        }
        input,
        select,
        textarea,
        button {
          font: inherit;
          color: inherit;
        }
        ::selection {
          background: rgb(245 158 11 / 0.35);
        }
        input,
        select,
        textarea {
          padding: ${t.space(2)} ${t.space(3)};
          background: ${t.colors.bg};
          border: 1px solid ${t.colors.control};
          border-radius: ${t.radius};
        }
        input[type='checkbox'] {
          accent-color: ${t.colors.accent};
        }
        input[aria-invalid='true'] {
          border-color: ${t.colors.conflict};
        }
        button {
          padding: ${t.space(2)} ${t.space(4)};
          background: ${t.colors.surface};
          border: 1px solid ${t.colors.control};
          border-radius: ${t.radius};
          cursor: pointer;
          transition:
            filter 0.15s,
            border-color 0.15s,
            box-shadow 0.15s,
            transform 0.05s;
        }
        /* Every button reacts to the pointer and to being pressed. */
        button:hover:not(:disabled) {
          filter: brightness(1.2);
          border-color: ${t.colors.accent};
        }
        button:active:not(:disabled) {
          transform: translateY(1px);
        }
        /* The main action on each page: the one warm light among dark buttons. Smaller submits (Save on each
           appliance, Show a day) are .quiet and look like the others. */
        button[type='submit']:not(.quiet, .delete) {
          background: linear-gradient(${t.colors.accent}, ${t.colors.accentDeep});
          border-color: ${t.colors.accent};
          color: ${t.colors.bg};
          font-weight: 600;
          box-shadow: 0 0 16px rgb(245 158 11 / 0.25);
        }
        button[type='submit']:not(.quiet, .delete):hover:not(:disabled) {
          filter: brightness(1.1);
          box-shadow: 0 0 24px rgb(245 158 11 / 0.45);
        }
        /* Destructive, so it must not look like the amber main button. */
        button.delete,
        button.delete:hover:not(:disabled) {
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
        /* Links are text with an amber underline, and light up when pointed at. */
        a {
          color: ${t.colors.text};
          text-decoration-color: ${t.colors.accent};
          text-underline-offset: 0.2em;
        }
        a:hover {
          color: ${t.colors.powerOn};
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
