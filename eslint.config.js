// ESLint za MegaLinter (naloga 8): možne napake in vzdrževanost kode.
// Brez vtičnikov, da konfiguracija deluje v MegaLinter sliki brez namestitve.
export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/test-results/**', '**/playwright-report/**'],
  },
  {
    files: ['**/*.js', '**/*.jsx', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Možne napake
      'no-unused-vars': ['error', { args: 'after-used', ignoreRestSiblings: true }],
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-self-compare': 'error',
      'no-unsafe-finally': 'error',
      'no-fallthrough': 'error',
      'no-constant-condition': 'error',
      'no-cond-assign': 'error',
      'use-isnan': 'error',
      'eqeqeq': ['error', 'always', { null: 'ignore' }],
      // Vzdrževanost
      'no-var': 'error',
      'prefer-const': 'error',
      'complexity': ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 5],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },
]
