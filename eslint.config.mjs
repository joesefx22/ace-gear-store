import nextPlugin from "@next/eslint-plugin-next";
import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";
import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/public/**",
      "**/test-results/**",
      "**/playwright-report/**",
      "**/docs/**",
      "**/*.mjs",
      "**/next-env.d.ts",
      "src/app/(payload)/**",
      "src/lib/core/payload-types.ts",
    ],
  },

  nextPlugin.configs["core-web-vitals"],
  ...tseslint.configs.recommended,

  {
    plugins: {
      import: importPlugin,
      "unused-imports": unusedImports,
    },

    rules: {
      "@typescript-eslint/ban-ts-comment": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "off",

      "unused-imports/no-unused-imports": "warn",
      "unused-imports/no-unused-vars": [
        "warn",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          args: "after-used",
          argsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^(_|ignore)",
        },
      ],

      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/core/config",
              message:
                "Deprecated: import from '@/lib/env/public' (client-safe) or '@/lib/env/server' (server-only).",
            },
          ],
        },
      ],

      "import/order": [
        "warn",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            ["parent", "sibling", "index"],
            "type",
          ],
          pathGroupsExcludedImportTypes: ["type"],
          alphabetize: { order: "asc", caseInsensitive: true },
          "newlines-between": "always",
        },
      ],

      "import/no-duplicates": "warn",
    },
  },
];
