/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
// eslint.config.mjs
import next from "eslint-config-next";
import tseslint from "typescript-eslint";
import unusedImports from "eslint-plugin-unused-imports";

const config = [
  // Global ignores for generated / tooling output. `eslint-config-next`
  // already ignores `.next/**`, `out/**`, `build/**`, and `next-env.d.ts`;
  // these are the test/coverage outputs it does not cover. Without this,
  // `eslint .` non-deterministically lints generated files (e.g. istanbul's
  // `coverage/**/*.js` report helpers trip `--max-warnings=0`).
  {
    ignores: [
      "coverage/**",
      "dist/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },

  // Next.js defaults (React, React Hooks, jsx-a11y, import, @next/next,
  // and the @typescript-eslint plugin/parser wiring).
  ...next,

  // Stricter, mostly type-aware rules for the application TypeScript sources.
  {
    name: "selfhelp/strict-typescript",
    files: ["**/*.{ts,tsx}"],
    plugins: {
      // Same plugin object eslint-config-next already registers, so this is a
      // safe re-declaration (identical reference) and lets us add rules here.
      "@typescript-eslint": tseslint.plugin,
      "unused-imports": unusedImports,
    },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        // Type-aware linting (no-floating-promises, no-misused-promises,
        // no-unnecessary-type-assertion). projectService transparently
        // provides a default program for any file not covered by tsconfig.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // --- Unused imports / variables ---
      // unused-imports owns this concern; the TS rule is disabled to avoid
      // duplicate reports.
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "error",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          args: "after-used",
          argsIgnorePattern: "^_",
          caughtErrors: "all",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],

      // --- Type safety ---
      // `no-explicit-any` is an ERROR: the application sources were cleaned of
      // explicit `any` during this lint pass, so the rule now guards against
      // regressions. New `any` must be replaced with a precise type, an
      // existing project type, generics, or `unknown` (only when that does not
      // change runtime behavior). The single unavoidable site keeps a narrow,
      // documented `// eslint-disable-next-line` (see
      // `src/types/common/styles.types.ts`).
      "@typescript-eslint/no-explicit-any": "error",
      // `no-unnecessary-type-assertion` is intentionally OFF. Its type-aware
      // analysis disagrees with `tsc` for some DOM overloads (e.g. it treats
      // `el.querySelector('input[name=...]') as HTMLInputElement` as
      // redundant), so its auto-fix removes genuinely-necessary assertions and
      // breaks the build. Leaving it off avoids a `lint:fix` that corrupts
      // types; re-enable only if the type program is verified consistent with
      // the project's `tsc`.
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],

      // --- Promise safety (type-aware) ---
      "@typescript-eslint/no-floating-promises": "error",
      // `attributes: false` allows async functions as JSX event handler
      // attributes (e.g. onClick={async () => ...}); React ignores the
      // returned promise, so this is a valid pattern, not a misuse. All other
      // void-return contexts (arguments, properties, returns) stay checked.
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],

      // --- General correctness ---
      "consistent-return": "error",
      "no-unreachable": "error",
      "no-duplicate-imports": "error",
      "no-debugger": "error",
      // console.warn / console.error stay allowed; other console.* surface as
      // warnings (non-blocking) so intentional logging is visible but reviewed.
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },

  // Layer rules (concepts/rules.md 1.4c). Network calls go through src/api/;
  // lower layers (api, utils, types) import no component. Today's breaks are
  // listed F576 exceptions and the list only shrinks — fix the break, do not
  // extend the list. Split across several flat-config objects so later
  // no-restricted-imports options do not wipe earlier ones for the same files.
  {
    name: "selfhelp/layers/no-fetch-outside-api",
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/api/**",
      "src/app/api/**",
      "src/app/_lib/**",
      "src/config/server.config.ts",
      "**/__tests__/**",
      "**/*.test.{ts,tsx}",
      // F576: plugin manifest fetch (hook)
      "src/app/components/cms/plugins/hooks/usePluginJsonLogicOperations.ts",
      // F576: plugin manifest fetch (provider)
      "src/app/components/frontend/plugin-runtime/PluginsProvider.tsx",
      // F576: non-API version.json probe for mobile preview
      "src/app/components/cms/live-preview/hooks/useMobilePreviewAvailability.ts",
      // F576: non-API editor warm-up fetch
      "src/app/components/cms/live-preview/LivePreview.tsx",
      // F576: /api/auth/user-data fetch in ACL event stream
      "src/hooks/useAclEventStream.ts",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='fetch']",
          message:
            "Rule 1.4c: do not call fetch outside the API layer. Add a function in src/api/ and call that instead.",
        },
        {
          selector:
            "CallExpression[callee.object.name='window'][callee.property.name='fetch']",
          message:
            "Rule 1.4c: do not call window.fetch outside the API layer. Add a function in src/api/ and call that instead.",
        },
        {
          selector:
            "CallExpression[callee.object.name='globalThis'][callee.property.name='fetch']",
          message:
            "Rule 1.4c: do not call globalThis.fetch outside the API layer. Add a function in src/api/ and call that instead.",
        },
      ],
    },
  },
  {
    name: "selfhelp/layers/no-axios-outside-api",
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/api/**",
      "src/app/api/**",
      "src/app/_lib/**",
      "src/config/server.config.ts",
      "**/__tests__/**",
      "**/*.test.{ts,tsx}",
      // utils/types restate the axios ban together with the component ban below
      // (flat config replaces no-restricted-imports wholesale per file).
      "src/utils/**",
      "src/types/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "axios",
              importNames: ["default"],
              message:
                "Rule 1.4c: do not import axios's default outside the API layer. Add a function in src/api/ and call that instead. Named AxiosError / isAxiosError and type imports stay allowed.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "selfhelp/layers/api-no-component",
    files: ["src/api/**/*.{ts,tsx}"],
    ignores: ["**/__tests__/**", "**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(^|/)app/components(/|$)",
              message:
                "Rule 1.4c: lower layers (src/api/) import no component. Move the shared type or helper out of app/components.",
            },
            {
              regex: "^@/components(/|$)",
              message:
                "Rule 1.4c: lower layers (src/api/) import no component. Move the shared type or helper out of app/components.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "selfhelp/layers/utils-types-no-component",
    files: ["src/utils/**/*.{ts,tsx}", "src/types/**/*.{ts,tsx}"],
    ignores: [
      "**/__tests__/**",
      "**/*.test.{ts,tsx}",
      // F576: type import from AdvancedAclModal — overridden below for axios-only
      "src/utils/acl-conversion.utils.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "axios",
              importNames: ["default"],
              message:
                "Rule 1.4c: do not import axios's default outside the API layer. Add a function in src/api/ and call that instead. Named AxiosError / isAxiosError and type imports stay allowed.",
            },
          ],
          patterns: [
            {
              regex: "(^|/)app/components(/|$)",
              message:
                "Rule 1.4c: lower layers (src/utils/, src/types/) import no component. Move the shared type or helper out of app/components.",
            },
            {
              regex: "^@/components(/|$)",
              message:
                "Rule 1.4c: lower layers (src/utils/, src/types/) import no component. Move the shared type or helper out of app/components.",
            },
          ],
        },
      ],
    },
  },
  {
    // F576: type import from AdvancedAclModal — exempt from the component ban
    // only; still may not default-import axios.
    name: "selfhelp/layers/f576-acl-conversion",
    files: ["src/utils/acl-conversion.utils.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "axios",
              importNames: ["default"],
              message:
                "Rule 1.4c: do not import axios's default outside the API layer. Add a function in src/api/ and call that instead. Named AxiosError / isAxiosError and type imports stay allowed.",
            },
          ],
        },
      ],
    },
  },
];

export default config;
