// ESLint settings: catches mistakes in the code (VS Code shows them as you type).
// Run all checks with:  npm run lint
'use strict';

const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/', 'docs/', 'games/*/lib/', 'platform/online/lib/', 'platform/3d/lib/'] },   // lib/ = bundled third-party libraries
  js.configs.recommended,
  {
    // Games: plain browser scripts (no modules), one file per game
    files: ['games/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.browser },
    rules: {
      // Top-level functions are used from HTML and by the tests
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    // The RetroVerse home pages
    files: ['platform/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.browser },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] },
  },
  {
    // Test files run inside the game page and use the game's globals
    files: ['tools/test/common.js', 'tools/test/games/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.browser },
    rules: { 'no-undef': 'off', 'no-unused-vars': 'off' },
  },
  {
    // Node.js tools
    files: ['tools/*.js', 'tools/test/*.js', 'eslint.config.js'],
    ignores: ['tools/test/common.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
  {
    // Also runs small snippets inside the browser page
    files: ['tools/test/platform.js', 'tools/test/online.js', 'tools/test/relay-broker.js', 'tools/test/shared.js', 'tools/test/party.js', 'tools/test/arena.js', 'tools/test/bots.js', 'tools/test/three.js', 'tools/party-thumbs.js', 'tools/3d-thumbs.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, S: 'readonly', game: 'readonly', state: 'readonly', random: 'writable', RetroStore: 'readonly', handleHumanMove: 'readonly', humanDrop: 'readonly', choose: 'readonly', squareIndex: 'readonly', endLevel: 'readonly', onPress: 'readonly', onKey: 'readonly', onPointer: 'readonly', keys: 'readonly', H: 'readonly', W: 'readonly' } },
  },
  {
    // The service worker that makes RetroVerse installable
    files: ['sw.js'],
    languageOptions: { sourceType: 'script', globals: globals.serviceworker },
  },
];
