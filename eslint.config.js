import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// Deliberately small: this exists to catch Rules of Hooks crashes.
export default [
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];
