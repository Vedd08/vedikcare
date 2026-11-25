import { defineConfig } from 'vitest/config'

// Unit tests only (browser end-to-end tests are separate). No Vite plugins needed here.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
