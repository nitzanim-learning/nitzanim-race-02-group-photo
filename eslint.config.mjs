import globals from 'globals';
export default [
  { ignores: ['_site/**', 'playwright-report/**', 'test-results/**'] },
  {
    files: ['js/*.js', 'sw.js'],
    languageOptions: { sourceType: 'script', globals: {...globals.browser, ...globals.serviceworker} },
    rules: {'no-undef': 'error', 'no-unused-vars': ['error', {args: 'none'}], 'no-debugger': 'error', 'no-eval': 'error'}
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: {'no-undef': 'error', 'no-unused-vars': ['error', {args: 'none'}], 'no-debugger': 'error'}
  },
  { files: ['tests/**/*.mjs'], languageOptions: { globals: globals.browser } }
];
