import { defineConfig } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import tseslint from 'typescript-eslint'

const noImports = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] })
const ui = { regex: '(^|/)ui(/|$)', message: 'Only src/ui may depend on the UI.' }
const video = {
  regex: '(^|/)video(/|$)',
  message: 'Domain, ingest and vendors must not depend on the video engine.',
}
const react = {
  regex: '^react(-dom)?(/|$)',
  message: 'Domain, ingest and vendors stay framework-free.',
}
const vendors = {
  regex: '(^|/)vendors(/|$)',
  message: 'Take the vendor list as a parameter instead of importing the registry.',
}
const reactPackages = '^react(-dom)?(/|$|\\u0000)'

export default defineConfig([
  { ignores: ['dist', 'coverage', 'public/umami.js'] },
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'simple-import-sort/imports': [
        'error',
        {
          groups: [['^\\u0000'], ['^node:'], [reactPackages, '^@?\\w'], ['^'], ['^\\.']],
        },
      ],
      'simple-import-sort/exports': 'error',
    },
  },
  {
    files: ['src/domain.ts', 'src/format.ts', 'src/errorMessage.ts', 'src/ingest/**'],
    rules: noImports(react, ui, video, vendors),
  },
  { files: ['src/vendors/**'], rules: noImports(react, ui, video) },
  { files: ['src/video/**'], rules: noImports(ui) },
  {
    // The studio is lazy-loaded to keep it out of the index page; a static import from the UI would pull it back in.
    files: ['src/ui/**'],
    ignores: ['src/ui/**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)video(/|$)',
              message: 'Load the video studio lazily (import()); static imports may be type-only.',
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
  { files: ['src/analytics.ts', 'src/csp.ts'], rules: noImports(react, ui, video, vendors) },
])
