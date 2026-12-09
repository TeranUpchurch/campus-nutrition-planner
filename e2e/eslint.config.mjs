import js from '@eslint/js'
import globals from 'globals'
import { defineConfig } from 'eslint/config'

// Playwright tests run in Node; code inside page.evaluate() runs in the browser.
export default defineConfig([
  {
    files: ['**/*.js', '**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
])
