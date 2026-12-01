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

export default defineConfig([
  { ignores: ['dist', 'coverage', 'public/umami.js'] },
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      // Plugin defaults, but react and react-dom (incl. subpaths and `import type`) lead the packages group.
      'simple-import-sort/imports': [
        'error',
        {
          groups: [
            ['^\\u0000'],
            ['^node:'],
            ['^react(-dom)?(/|$|\\u0000)', '^@?\\w'],
            ['^'],
            ['^\\.'],
          ],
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
  { files: ['src/analytics.ts', 'src/csp.ts'], rules: noImports(react, ui, video, vendors) },
])
