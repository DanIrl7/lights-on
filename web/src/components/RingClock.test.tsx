import { ThemeProvider } from '@emotion/react'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { mondayPlan } from '../test/fixtures'
import { theme } from '../theme/theme'
import { RingClock } from './RingClock'

// Each task has a fetcher, so the ring needs a data router around it.
const renderRing = (plan = mondayPlan) =>
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider
        router={createMemoryRouter([
          { path: '/', element: <RingClock plan={plan} selectedId={null} onSelect={() => {}} /> },
        ])}
      />
    </ThemeProvider>,
  )

describe('RingClock', () => {
  it('sums up the day for screen readers and keys its colours in words', () => {
    renderRing()

    expect(screen.getByRole('group', { name: '24-hour clock: 8 h of power, 2 tasks' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Key' })).toHaveTextContent(
      'Power onPower offTaskTask without powerToo much at once',
    )
  })

  it('draws each window and task, putting the overlapping iron on an inner lane in the conflict colour', () => {
    const { container } = renderRing()
    const fills = [...container.querySelectorAll('path')].map((path) => path.getAttribute('fill'))

    // 3 outages, 2 power windows, 1 over-limit stretch, then the pump and the iron.
    expect(fills).toEqual([
      ...Array(3).fill(theme.colors.outage),
      ...Array(2).fill(theme.colors.powerOn),
      theme.colors.warning,
      theme.colors.task,
      theme.colors.conflict,
    ])
    const [pump, iron] = [...container.querySelectorAll('path')].slice(-2).map((p) => p.getAttribute('d'))
    expect(pump).toContain('A 144 144')
    expect(iron).toContain('A 116 116')
  })

  it('shows the weekday in the middle', () => {
    renderRing({ ...mondayPlan, date: '2026-12-19', tasks: [] })

    expect(screen.getByText('Saturday')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: '24-hour clock: 8 h of power, 0 tasks' })).toBeInTheDocument()
  })
})
