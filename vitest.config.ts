import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// Unit tests (browser end-to-end tests are separate). .env is loaded so the database
// tests can reach the local Supabase; they skip themselves when it isn't running.
export default defineConfig(({ mode }) => ({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    env: loadEnv(mode, process.cwd(), ''),
    testTimeout: 15000,
  },
}))
