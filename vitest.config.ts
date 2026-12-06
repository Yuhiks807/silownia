import { defineConfig } from 'vitest/config'

// Testy działają w Node: IndexedDB podmienia fake-indexeddb, strefa czasowa jak w Polsce
// (ustawiona przed startem wątków z testami, więc ją dziedziczą).
process.env.TZ = 'Europe/Warsaw'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
