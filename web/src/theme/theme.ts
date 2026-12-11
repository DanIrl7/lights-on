const colors = {
  /** Deep warm charcoal: the darkness the light stands out against. */
  bg: '#100d0b',
  /** Cards: dark brown-charcoal. */
  surface: '#1e1814',
  /** Subtle warm edges of cards and rows. */
  border: '#3d3027',
  /** Edges of inputs and buttons: dim, but visible enough to find them (3:1). */
  control: '#7d6b5c',
  text: '#f6efe7',
  muted: '#ab9d8f',
  /** Amber: main buttons and confirmations. Used sparingly, so it stands out. */
  accent: '#f59e0b',
  /** Burnt orange: the deep end of amber gradients. */
  accentDeep: '#ea580c',
  /** Golden, like a lit bulb: having power, and things that are done. */
  powerOn: '#fcd34d',
  outage: '#5a4b40',
  conflict: '#f87171',
  /** Too much running at once. Rose, so it doesn't read as the amber of the buttons. */
  warning: '#fb7185',
  focus: '#fcd34d',
} as const

export const theme = {
  colors,
  /** Cards: dark brown-charcoal, a subtle warm edge, and a faint light falling on the top. */
  card: `
    background: linear-gradient(rgb(255 214 170 / 0.035), transparent 45%), ${colors.surface};
    border: 1px solid ${colors.border};
    border-radius: 8px;
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.35);
  `,
  space: (n: number) => `${n * 4}px`,
  radius: '8px',
  /** Warm and easy to read, bundled with the app. The system font shows until it has loaded. */
  font: "'Plus Jakarta Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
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
