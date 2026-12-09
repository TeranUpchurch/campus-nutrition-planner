import js from '@eslint/js'
import globals from 'globals'
import prettierConfig from 'eslint-config-prettier/flat'
import { defineConfig, globalIgnores } from 'eslint/config'

// .mjs extension is required: this package is CommonJS ("type": "commonjs"),
// so a plain eslint.config.js would be parsed as CommonJS and the imports
// below would fail.
export default defineConfig([
  globalIgnores(['node_modules']),
  {
    files: ['**/*.js'],
    extends: [js.configs.recommended, prettierConfig],
    languageOptions: {
      // The API is CommonJS: require/module.exports, not import/export.
      sourceType: 'commonjs',
      globals: globals.node,
    },
  },
])
