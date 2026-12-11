import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'
import { hideToast } from '../lib/toast'

// The first render of a suite (cold imports, router start-up) can pass the default 1s on a busy machine or CI.
configure({ asyncUtilTimeout: 5000 })

// jsdom has no layout, so no scrolling either.
Element.prototype.scrollIntoView = () => {}

afterEach(() => {
  cleanup()
  hideToast()
})
