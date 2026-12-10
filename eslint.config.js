import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // Debt carried over from the Next.js app (never linted this strictly). Warnings, not
      // errors, so the port can land; new code should not add to them. Tighten back to
      // 'error' once the redesign phase has rewritten the screens.
      '@typescript-eslint/no-explicit-any': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      // the OS list never matches the app (and opens behind nothing we control): use Select from shared/ui/Field
      'no-restricted-syntax': ['error', {
        selector: "JSXOpeningElement[name.name='select']",
        message: 'Use Select/SelectItem from @/shared/ui/Field (Studio: Select from editor/ui/settings), not a native <select>.',
      }],
    },
  },
  {
    // the shared Select's own file and the dev-only preview tools may use the native element
    files: ['src/shared/ui/Field.tsx', 'src/dev/**'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Playwright runs in Node; the callbacks it sends to the page run in the browser
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
])
