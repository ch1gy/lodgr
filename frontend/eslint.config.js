import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'

const NEW_CODE = ['src/shared/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}']

const HEX = '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$'

const styleSelectors = [
  {
    selector: "JSXAttribute[name.name='style'] Property > Identifier.key",
    message: 'The style prop may only set CSS variables (keys starting with --). Use a class from a CSS Module.',
  },
  {
    selector: "JSXAttribute[name.name='style'] Property > Literal.key[value!=/^--/]",
    message: 'The style prop may only set CSS variables (keys starting with --). Use a class from a CSS Module.',
  },
  {
    selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > :not(ObjectExpression)",
    message: 'The style prop must be an inline object of CSS variables.',
  },
  {
    selector: `Literal[value=/${HEX}/]`,
    message: 'No raw hex colours outside tokens.css. Use a colour token in a CSS Module.',
  },
]

const currencySelector = {
  selector: "Literal[value='KES']",
  message: 'Money never hard-codes a currency. Pass the currency from the data.',
}

const bannedPaths = ['sonner', 'vaul', 'cmdk', 'radix-ui', 'tailwindcss', 'motion', 'framer-motion', 'react-aria', 'react-aria-components', 'styled-components']
const bannedGroups = ['@radix-ui/*', '@headlessui/*', '@mui/*', '@emotion/*', '@phosphor-icons/*']

const bannedImportRule = (extraPaths = [], extraGroups = []) => [
  'error',
  {
    paths: [...bannedPaths, ...extraPaths].map((name) => ({ name, message: 'This library is not part of the redesign stack (CSP, bundle or maintenance).' })),
    patterns: [...bannedGroups, ...extraGroups].map((group) => ({ group: Array.isArray(group) ? group : [group], message: 'This library is not part of the redesign stack (CSP, bundle or maintenance).' })),
  },
]

const a11yErrors = Object.fromEntries(
  Object.entries(jsxA11y.flatConfigs.recommended.rules).map(([name, value]) => [name, Array.isArray(value) ? ['error', ...value.slice(1)] : 'error']),
)

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  // Context files intentionally co-export the Provider component, the hook,
  // and any utility functions (e.g. applyInitialThemeSync). Suppressing the
  // react-refresh warning here is correct — these files aren't hot-module
  // boundaries in the way a feature component file is.
  {
    files: ['src/**/*Context.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    files: NEW_CODE,
    plugins: { 'jsx-a11y': jsxA11y },
    languageOptions: jsxA11y.flatConfigs.recommended.languageOptions,
    rules: {
      ...a11yErrors,
      'jsx-a11y/aria-role': ['error', { ignoreNonDOM: true }],
      'no-restricted-syntax': ['error', ...styleSelectors, currencySelector],
      'no-restricted-imports': bannedImportRule(),
    },
  },
  {
    files: ['src/shared/**/*.test.{ts,tsx}', 'src/features/**/*.test.{ts,tsx}', 'src/shared/demo/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...styleSelectors],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': bannedImportRule(
        ['react-day-picker', 'react-dropzone', '@tanstack/react-table'],
        [
          '@base-ui/react/*',
          '../../pages/*',
          [
            '../../components/*',
            '!../../components/CreateTicketModal',
            '!../../components/InvoiceModals',
            '!../../components/MagicLinkModal',
          ],
        ],
      ),
    },
  },
)
