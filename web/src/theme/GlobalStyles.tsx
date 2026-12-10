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
        body {
          margin: 0;
          font-family: ${t.font};
          background: ${t.colors.bg};
          color: ${t.colors.text};
          line-height: 1.5;
        }
        :focus-visible {
          outline: 3px solid ${t.colors.focus};
          outline-offset: 2px;
        }
      `}
    />
  )
}
