import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { UNIT_TEST_GLOB } from './config/dev_config';

export default defineConfig({
  resolve: {
    alias: {
      '@config': fileURLToPath(new URL('./config', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    include: [UNIT_TEST_GLOB],
    environment: 'node',
  },
});
