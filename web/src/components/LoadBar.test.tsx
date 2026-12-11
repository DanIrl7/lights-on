import { ThemeProvider } from '@emotion/react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { mondayPlan } from '../test/fixtures'
import { theme } from '../theme/theme'
import { LoadBar } from './LoadBar'

const renderBar = (at: number | null, plan = mondayPlan) => {
  const { container } = render(
    <ThemeProvider theme={theme}>
      <LoadBar plan={plan} at={at} />
    </ThemeProvider>,
  )
  return container
}

describe('LoadBar', () => {
  it('shows the busiest time when no time is picked, against the limit', () => {
    const container = renderBar(null)

    expect(screen.getByRole('region', { name: 'Power use' })).toHaveTextContent(
      'Busiest time, 06:15: using 1.95 kW. Your inverter can run 1.5 kW, so that’s too much.',
    )
    expect(screen.getByRole('list', { name: 'Running then' })).toHaveTextContent('Borehole pump 750 WIron 1.2 kW')
    // One scale for the day: the 1.95 kW peak fills the bar and the limit sits at 1.5 / 1.95 of it.
    const segments = [...container.querySelectorAll<HTMLElement>('.bar span')].map((s) => s.style.width)
    expect(segments.map((w) => Number.parseFloat(w).toFixed(1))).toEqual(['38.5', '61.5'])
    expect(Number.parseFloat(container.querySelector<HTMLElement>('.limit')!.style.left).toFixed(1)).toBe('76.9')
  })

  it('shows the picked time, including when nothing runs', () => {
    renderBar(1020)

    expect(screen.getByRole('region', { name: 'Power use' })).toHaveTextContent(
      'At 17:00: using 0 W. Your inverter can run 1.5 kW.',
    )
    expect(screen.getByRole('list', { name: 'Running then' })).toHaveTextContent('Nothing running.')
  })

  it('says there is no load on a day without tasks instead of naming a busiest time', () => {
    renderBar(null, { ...mondayPlan, tasks: [], load: [{ start: 0, end: 1440, watts: 0 }], overLimit: [] })

    expect(screen.getByRole('region', { name: 'Power use' })).toHaveTextContent(
      'Nothing planned to run. Your inverter can run 1.5 kW.',
    )
  })

  it('leaves the limit out for an area without an inverter', () => {
    const container = renderBar(360, { ...mondayPlan, area: { ...mondayPlan.area, inverterLimitWatts: null } })

    expect(screen.getByRole('region', { name: 'Power use' })).toHaveTextContent(/^At 06:00: using 750 W\./)
    expect(screen.getByRole('region', { name: 'Power use' })).not.toHaveTextContent('inverter')
    expect(container.querySelector('.limit')).toBeNull()
  })
})
