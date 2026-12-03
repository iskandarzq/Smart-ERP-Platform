// Root flat config shared by all workspaces.
// Prettier owns formatting; ESLint only reports code-quality issues.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['server/**/*.ts', 'shared/**/*.ts', '*.{js,mjs,cjs,ts}'],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['client/**/*.{ts,vue}'],
    extends: [...pluginVue.configs['flat/recommended']],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { parser: tseslint.parser },
    },
  },

  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // Must stay last: disables stylistic rules that conflict with Prettier.
  prettier,
);
