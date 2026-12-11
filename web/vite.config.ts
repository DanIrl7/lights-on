/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Emotion's jsx runtime enables the `css` prop.
  plugins: [react({ jsxImportSource: '@emotion/react' })],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Whole-page route tests render the ring many times; under a full parallel run they can pass the 5s default.
    testTimeout: 15_000,
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
