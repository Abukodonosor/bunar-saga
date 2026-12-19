import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', '.claude/', 'public/vendor/'] },
  js.configs.recommended,
  { files: ['public/**/*.js'], languageOptions: { sourceType: 'module', globals: globals.browser } },
  {
    files: ['test/**/*.js', 'tools/**/*.mjs', 'eslint.config.js'],
    languageOptions: { sourceType: 'module', globals: globals.node },
  },
  { files: ['tools/fake-relay.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  {
    rules: {
      eqeqeq: 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },
];
