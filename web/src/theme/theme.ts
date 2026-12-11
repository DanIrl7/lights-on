export const theme = {
  colors: {
    bg: '#0f172a',
    surface: '#1e293b',
    text: '#f1f5f9',
    muted: '#94a3b8',
    powerOn: '#22c55e',
    outage: '#475569',
    conflict: '#ef4444',
    warning: '#f59e0b',
    focus: '#38bdf8',
    task: '#a78bfa',
  },
  space: (n: number) => `${n * 4}px`,
  radius: '8px',
  font: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  breakpoints: {
    md: '@media (min-width: 768px)',
    /** Below md: phones, where tables turn into stacked cards. */
    phone: '@media (max-width: 767px)',
    lg: '@media (min-width: 1024px)',
  },
} as const

export type AppTheme = typeof theme

declare module '@emotion/react' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface Theme extends AppTheme {}
}
