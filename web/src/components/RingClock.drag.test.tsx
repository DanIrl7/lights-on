import { ThemeProvider } from '@emotion/react'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlan, listAppliances, moveTask } from '../api/endpoints'
import { pointAt } from '../lib/ring'
import { routes } from '../router'
import { iron, mondayPlan, pump } from '../test/fixtures'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const [pumpTask] = mondayPlan.tasks

// jsdom lays nothing out, so the ring's box is all zeros and a client point is a point relative to its centre.
const at = (minutes: number) => {
  const { x, y } = pointAt(minutes, 132)
  return { clientX: x, clientY: y, pointerId: 1, button: 0 }
}

async function renderPump() {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/areas/1/plan?date=2026-12-14'] })} />
    </ThemeProvider>,
  )
  const slider = await screen.findByRole('slider', { name: 'Borehole pump' })
  return { slider, arc: slider.querySelector('.arc')!, handle: slider.querySelector('.handle')! }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getPlan).mockResolvedValue(mondayPlan)
  vi.mocked(listAppliances).mockResolvedValue([pump, iron])
  vi.mocked(moveTask).mockResolvedValue(pumpTask)
})

describe('ring clock dragging', () => {
  it('moves a task by dragging its arc and saves it on release', async () => {
    const { slider, arc } = await renderPump()

    fireEvent.pointerDown(arc, at(390))
    fireEvent.pointerMove(arc, at(420))
    fireEvent.pointerMove(arc, at(450))
    expect(slider).toHaveAttribute('aria-valuetext', '07:00 to 08:00, in a power window')
    expect(moveTask).not.toHaveBeenCalled()
    fireEvent.pointerUp(arc, at(450))

    await vi.waitFor(() => expect(moveTask).toHaveBeenCalledWith(7, { start: 420, minutes: 60 }))
  })

  it('resizes a task by dragging the handle at its end', async () => {
    const { slider, handle } = await renderPump()

    fireEvent.pointerDown(handle, at(420))
    fireEvent.pointerMove(handle, at(600))
    expect(slider).toHaveAttribute('aria-valuetext', '06:00 to 10:00, 60 min in an outage')
    fireEvent.pointerUp(handle, at(600))

    await vi.waitFor(() => expect(moveTask).toHaveBeenCalledWith(7, { start: 360, minutes: 240 }))
  })

  it('keeps a dragged task inside the day', async () => {
    const { slider, arc } = await renderPump()

    // Round the top of the ring, backwards past midnight.
    for (const minutes of [390, 240, 60, 1380, 1200]) fireEvent.pointerMove(arc, at(minutes))
    expect(moveTask).not.toHaveBeenCalled()
    fireEvent.pointerDown(arc, at(390))
    for (const minutes of [240, 60, 1380, 1200]) fireEvent.pointerMove(arc, at(minutes))
    expect(slider).toHaveAttribute('aria-valuetext', '00:00 to 01:00, in an outage')
    fireEvent.pointerUp(arc, at(1200))

    await vi.waitFor(() => expect(moveTask).toHaveBeenCalledWith(7, { start: 0, minutes: 60 }))
  })

  it('does not save a click that doesn’t move', async () => {
    const { arc } = await renderPump()

    fireEvent.pointerDown(arc, at(390))
    fireEvent.pointerUp(arc, at(390))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(moveTask).not.toHaveBeenCalled()
  })
})
