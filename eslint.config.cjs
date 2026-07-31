const tsParser = require('@typescript-eslint/parser');
const tsPluginRaw = require('@typescript-eslint/eslint-plugin');
const angularTsPluginRaw = require('@angular-eslint/eslint-plugin');
const angularTemplateParser = require('@angular-eslint/template-parser');
const angularTemplatePluginRaw = require('@angular-eslint/eslint-plugin-template');

// Handle ESM/CJS plugin default exports
const tsPlugin = tsPluginRaw.default ?? tsPluginRaw;
const angularTsPlugin = angularTsPluginRaw.default ?? angularTsPluginRaw;
const angularTemplatePlugin = angularTemplatePluginRaw.default ?? angularTemplatePluginRaw;

module.exports = [
// Global ignores
{
ignores: ['dist/', 'node_modules/', 'android/', 'ios/']
},

// TypeScript + inline templates
{
files: ['**/*.ts'],
languageOptions: {
parser: tsParser,
parserOptions: {
project: ['./tsconfig.json'],
tsconfigRootDir: process.cwd(),
sourceType: 'module'
}
},
plugins: {
'@typescript-eslint': tsPlugin,
'@angular-eslint': angularTsPlugin,
'@angular-eslint/template': angularTemplatePlugin
},
// Enable HTML linting inside .ts files
processor: '@angular-eslint/template/extract-inline-html',
rules: {
// Temporarily relax high-churn rules; tighten later
'@angular-eslint/prefer-standalone': 'off',
'@angular-eslint/prefer-inject': 'off',
'@angular-eslint/use-lifecycle-interface': 'off',

  // Allow your current prefixes; adjust later when you standardize
  '@angular-eslint/component-selector': [
    'warn',
    { type: 'element', prefix: ['app', 'admin', 'companies', 'restaurants', 'item', 'user', 'filter', 'table', 'profile', 'login', 'edit-or-new'], style: 'kebab-case' }
  ],

  // Fix-friendly rules
  'prefer-const': 'error',
  'no-var': 'error',
  // Use "smart" if you rely on == null checks; change to "always" if you want stricter
  'eqeqeq': ['warn', 'smart'],

  // Keep “any” as warnings during migration
  '@typescript-eslint/no-explicit-any': 'warn',
  // Reduce noise; allow leading underscores for intentionally unused vars/args
  '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  // Optional formatting fixers (Prettier can do these too)
  'no-mixed-spaces-and-tabs': 'error'
}


},

// Angular HTML templates
{
files: ['**/*.html'],
languageOptions: { parser: angularTemplateParser },
plugins: { '@angular-eslint/template': angularTemplatePlugin },
rules: {
'@angular-eslint/template/eqeqeq': 'error',
'@angular-eslint/template/click-events-have-key-events': 'warn',
'@angular-eslint/template/interactive-supports-focus': 'warn'
}
},

// Specs/tests: lighten rules to keep CI green
{
files: ['**/*.spec.ts', 'src/test.ts'],
rules: {
'@typescript-eslint/no-explicit-any': 'off',
'@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^', varsIgnorePattern: '^' }]
}
}
];