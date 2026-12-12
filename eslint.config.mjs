import { plugin as shadcn } from "@shadcn/lint";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";
import convexErrors from "./eslint/convex-errors.mts";
import envExample from "./eslint/env-example.mts";
import libraryFiles from "./eslint/library-files.mts";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: [".env.example"],
    plugins: { "env-example": envExample },
    processor: "env-example/dotenv",
    rules: {
      "env-example/layout": "error",
      "env-example/declared-keys": "error",
    },
  },
  {
    files: ["src/**/*.{ts,tsx,mts}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}"],
    ignores: ["src/env.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Declare the variable in src/env.ts and import env from @/env.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}"],
    ignores: ["src/shared/components/convex-auth-gate.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "convex/react",
              importNames: ["useConvexAuth"],
              message: "Use ConvexAuthGate for loading and signed-out UI.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/**/lib/**/*.{js,jsx,ts,tsx,mts}",
      "src/features/*/{constants,types}.{js,jsx,ts,tsx,mts}",
    ],
    plugins: { "library-files": libraryFiles },
    rules: { "library-files/one-export": "error" },
  },
  {
    files: ["src/**/*.{jsx,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name='className'] > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression)",
          message: "Use cn() to combine conditional class names.",
        },
        {
          selector:
            ":matches(Program:not(:has(ImportDeclaration[source.value='@tanstack/react-form'])) JSXOpeningElement[name.name='form'], JSXOpeningElement[name.name='form']:not(:has(JSXAttribute[name.name='onSubmit'] CallExpression[callee.type='MemberExpression'][callee.property.name='handleSubmit'])))",
          message:
            "Use TanStack Form and call form.handleSubmit() in the form's onSubmit handler.",
        },
      ],
    },
  },
  {
    files: ["convex/**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { "convex-errors": convexErrors },
    rules: {
      "convex-errors/structured-data": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":matches(NewExpression, CallExpression)[callee.name='Error']",
          message:
            "Throw ConvexError from convex/values. A production deployment redacts the message of an Error to 'Server Error' and only delivers the data of a ConvexError to the client.",
        },
      ],
    },
  },
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    plugins: { shadcn },
    rules: {
      "shadcn/no-restyle": ["error", { allow: ["layout"] }],
      "shadcn/no-raw-colors": "error",
      "shadcn/no-arbitrary-values": "error",
    },
  },
  {
    files: ["src/shared/components/ui/**"],
    rules: {
      "shadcn/no-restyle": "off",
      "shadcn/no-arbitrary-values": "off",
    },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".e2e/**",
    "test-results/**",
    "next-env.d.ts",
    "convex/_generated/**",
    // Agent skill/tooling trees (vendored scripts, not app source):
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".cursor/**",
  ]),
]);

export default eslintConfig;
