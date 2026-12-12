// Needs the dev dependencies eslint@^9, eslint-config-next@^15.5 and @eslint/eslintrc@^3. Run with `npx eslint .`
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", "out/**", "data/**", "playwright-report/**", "test-results/**", "next-env.d.ts", "src/client/registry.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

export default config;
