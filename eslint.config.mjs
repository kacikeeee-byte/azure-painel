/* npm run confere */
import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['site/', 'classico/', 'node_modules/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, __VERSAO__: 'readonly', __MONTAGEM__: 'readonly', __TESTE__: 'readonly', __CARRO__: 'readonly' },
    },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { caughtErrors: 'none', argsIgnorePattern: '^(e|t|el)$' }],
    },
  },
  {
    files: ['src/sw.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker, __ARQUIVOS__: 'readonly' } },
  },
  {
    files: ['testes/**', 'monta.mjs'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
        V: 'readonly',
        K: 'readonly',
        __azure: 'readonly',
        corre: 'readonly',
      },
    },
  },
];
