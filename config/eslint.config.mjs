import { readOnly, writable } from '../test/browser-bindings.mjs'
import js from '@eslint/js'
import globals from 'globals'
import ts from 'typescript-eslint'
export default [
  {
    ignores: [
      'dist/**',
      'dist-production/**',
      'dist-local/**',
      'test-results/**',
      'published-preview/**',
      'staging/**',
      '.firebase/**',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.{mjs,cjs}'],
    languageOptions: { globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['src/**/*.js', 'services/*.mjs', 'test/*.spec.mjs'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['test/*.spec.mjs'],
    languageOptions: {
      globals: {
        ...Object.fromEntries([...readOnly, 'snap'].map((key) => [key, 'readonly'])),
        ...Object.fromEntries(writable.map((key) => [key, 'writable'])),
      },
    },
  },
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none', args: 'none' }],
    },
  },
]
