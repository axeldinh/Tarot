// Deliberately small. Its main job is to turn the invariants in CLAUDE.md into
// CI failures; typescript-eslint's recommended set rides along for free.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

const ioGlobals = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage',
  'indexedDB', 'document', 'window', 'navigator', 'process', 'require', 'Buffer',
].map((name) => ({ name, message: `I/O or environment global \`${name}\` is not allowed here (see CLAUDE.md invariants).` }));

const banMsg = (what) => `${what} (see CLAUDE.md invariants).`;

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', '**/android/**', '**/*.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { console: 'readonly' } },
    rules: {
      // Imports use explicit .ts specifiers and some scripts are throwaway-ish.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },

  // Node scripts (.mjs) run under node and, in check-pwa, evaluate code in a browser page.
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },

  // The French strings use real non-breaking spaces before : ; ? ! on purpose.
  {
    files: ['packages/ui/src/i18n/**/*.ts'],
    rules: { 'no-irregular-whitespace': 'off' },
  },

  // packages/engine: pure, dependency-free, I/O-free, seeded RNG only.
  {
    files: ['packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          // Anything that is not a relative path: other packages, npm deps, node:* builtins.
          regex: '^[^.]',
          message: banMsg('The engine may import only relative modules: no @tarot/* packages, npm dependencies or node builtins'),
        }],
      }],
      'no-restricted-globals': ['error', ...ioGlobals],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: banMsg('Use the seeded RNG in rng.ts, never Math.random') },
        { object: 'Date', property: 'now', message: banMsg('The engine must be deterministic: no Date.now') },
        { object: 'globalThis', property: 'localStorage', message: banMsg('No I/O in the engine') },
        { object: 'globalThis', property: 'fetch', message: banMsg('No I/O in the engine') },
      ],
      'no-restricted-syntax': ['error',
        { selector: "NewExpression[callee.name='Date']", message: banMsg('The engine must be deterministic: no `new Date()`') },
        { selector: "ImportExpression", message: banMsg('No dynamic import in the engine') },
      ],
    },
  },

  // packages/bots: may depend on the engine and nothing else.
  {
    files: ['packages/bots/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          regex: '^(?!\\.|@tarot/engine$)',
          message: banMsg('Bots may import only relative modules and @tarot/engine'),
        }],
      }],
      'no-restricted-globals': ['error', ...ioGlobals],
    },
  },

  // packages/ui: offline by default. No fetch/XHR, no font or CDN URLs.
  // WebSocket is deliberately allowed here: the opt-in relay transport hands
  // the UI a real WebSocket, and that traffic goes to our own relay only.
  {
    files: ['packages/ui/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error',
        ...['fetch', 'XMLHttpRequest', 'EventSource'].map((name) => ({
          name, message: banMsg(`\`${name}\` is not allowed in the UI: no runtime external calls`),
        })),
      ],
      'no-restricted-syntax': ['error',
        {
          selector: 'Literal[value=/^(https?:)?\\/\\/(fonts\\.(googleapis|gstatic)\\.com|cdn\\.|cdnjs\\.|unpkg\\.com|cdn\\.jsdelivr\\.net)/i]',
          message: banMsg('Never load fonts or assets from a CDN: bundle them (@fontsource) to keep the app offline'),
        },
        {
          selector: 'ImportDeclaration[source.value=/^https?:/]',
          message: banMsg('No URL imports'),
        },
      ],
    },
  },
);
