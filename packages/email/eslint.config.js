import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'preview', 'src/compiled.ts'] },
  js.configs.recommended,
  ...tseslint.configs.strict
);
