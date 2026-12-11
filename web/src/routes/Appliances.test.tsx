import { ThemeProvider } from '@emotion/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { createAppliance, deleteAppliance, listAppliances, updateAppliance } from '../api/endpoints'
import { routes } from '../router'
import { theme } from '../theme/theme'

vi.mock('../api/endpoints')

const fridge = { id: 1, name: 'Fridge', watts: 150, defaultMinutes: 240, essential: true }

function renderAppliances() {
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/appliances'] })} />
    </ThemeProvider>,
  )
  return userEvent.setup()
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listAppliances).mockResolvedValue([fridge])
})

describe('appliances route', () => {
  it('shows each appliance as its own form', async () => {
    renderAppliances()

    const card = await screen.findByRole('form', { name: 'Fridge' })
    expect(within(card).getByLabelText('Name')).toHaveValue('Fridge')
    expect(within(card).getByLabelText('Power use (watts)')).toHaveValue('150')
    expect(within(card).getByLabelText('Runs for (minutes)')).toHaveValue(240)
    expect(within(card).getByLabelText('Essential')).toBeChecked()
    expect(screen.getByRole('link', { name: 'Appliances' })).toHaveAttribute('aria-current', 'page')
  })

  it('adds an appliance and reloads the list', async () => {
    vi.mocked(createAppliance).mockResolvedValue({ ...fridge, id: 2, name: 'Kettle' })
    const user = renderAppliances()
    const form = await screen.findByRole('form', { name: 'New appliance' })
    await user.type(within(form).getByLabelText('Name'), 'Kettle')
    await user.type(within(form).getByLabelText('Power use (watts)'), '2000')
    await user.clear(within(form).getByLabelText('Runs for (minutes)'))
    await user.type(within(form).getByLabelText('Runs for (minutes)'), '15')
    await user.click(within(form).getByRole('button', { name: 'Add appliance' }))

    await vi.waitFor(() => expect(listAppliances).toHaveBeenCalledTimes(2))
    expect(createAppliance).toHaveBeenCalledWith({ name: 'Kettle', watts: 2000, defaultMinutes: 15, essential: false })
    expect(screen.getByText('Added Kettle.')).toBeInTheDocument()
    // The form clears once the list has reloaded.
    await vi.waitFor(() => expect(within(form).getByLabelText('Name')).toHaveValue(''))
  })

  it('checks the run length is in 15-minute steps', async () => {
    const user = renderAppliances()
    const form = await screen.findByRole('form', { name: 'New appliance' })
    await user.type(within(form).getByLabelText('Name'), 'Iron')
    await user.type(within(form).getByLabelText('Power use (watts)'), '1200')
    await user.clear(within(form).getByLabelText('Runs for (minutes)'))
    await user.type(within(form).getByLabelText('Runs for (minutes)'), '50')
    await user.click(within(form).getByRole('button', { name: 'Add appliance' }))

    expect(await within(form).findByText('Use 15-minute steps.')).toBeInTheDocument()
    expect(createAppliance).not.toHaveBeenCalled()
  })

  it('saves edits to one appliance', async () => {
    vi.mocked(updateAppliance).mockResolvedValue({ ...fridge, watts: 200, essential: false })
    const user = renderAppliances()
    const card = await screen.findByRole('form', { name: 'Fridge' })
    await user.clear(within(card).getByLabelText('Power use (watts)'))
    await user.type(within(card).getByLabelText('Power use (watts)'), '200')
    await user.click(within(card).getByLabelText('Essential'))
    await user.click(within(card).getByRole('button', { name: 'Save' }))

    await vi.waitFor(() =>
      expect(updateAppliance).toHaveBeenCalledWith(1, {
        name: 'Fridge',
        watts: 200,
        defaultMinutes: 240,
        essential: false,
      }),
    )
  })

  it('removes an appliance, says so, and adds it back with Undo', async () => {
    vi.mocked(deleteAppliance).mockResolvedValue(undefined)
    vi.mocked(createAppliance).mockResolvedValue(fridge)
    const user = renderAppliances()
    const card = await screen.findByRole('form', { name: 'Fridge' })
    await user.click(within(card).getByRole('button', { name: 'Remove' }))

    expect(await screen.findByText('Removed Fridge.')).toBeInTheDocument()
    expect(deleteAppliance).toHaveBeenCalledWith(1)

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(await screen.findByText('Added Fridge.')).toBeInTheDocument()
    expect(createAppliance).toHaveBeenCalledWith({ name: 'Fridge', watts: 150, defaultMinutes: 240, essential: true })
  })

  it('explains when an appliance still has tasks', async () => {
    vi.mocked(deleteAppliance).mockRejectedValue(new ApiError('conflict', 409))
    const user = renderAppliances()
    const card = await screen.findByRole('form', { name: 'Fridge' })
    await user.click(within(card).getByRole('button', { name: 'Remove' }))

    expect(await within(card).findByRole('alert')).toHaveTextContent('still in your plans')
    expect(deleteAppliance).toHaveBeenCalledWith(1)
  })
})
