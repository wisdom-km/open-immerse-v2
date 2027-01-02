import js from "@eslint/js";
import tseslint from "typescript-eslint";

const coreFiles = [
  "packages/contracts/**/*.{ts,tsx}",
  "packages/kernel/**/*.{ts,tsx}",
  "packages/features/**/src/domain/**/*.{ts,tsx}",
  "packages/features/**/src/application/**/*.{ts,tsx}",
  "packages/features/**/src/index.ts",
  "packages/features/**/src/pure.ts",
  "tools/tsconfig-core/**/*.ts",
];

export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "**/dist/**",
      "coverage/**",
      "tools/gate-fixtures/**",
      "apps/desktop/src/renderer/main.js",
      "apps/desktop/src/renderer/pdf.worker.js",
      "apps/desktop/src/renderer/openjpeg_nowasm_fallback.js",
      "apps/desktop/src/renderer/jbig2_nowasm_fallback.js",
      "apps/desktop/src/preload/oi.generated.ts",
      "apps/desktop/src/renderer/oi-api.d.ts",
      "apps/desktop/src/main/ipc/registry.generated.ts",
      "workers/parser/.venv/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: ["**/*.{ts,tsx}"],
  })),
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: {
          defaultProject: "tsconfig.ui.json",
          allowDefaultProject: [
            "packages/features/library/src/ui/*.ts",
            "packages/features/library/src/ui/*.tsx",
            "packages/features/library/test/ui/*.tsx",
            "packages/features/markdown/src/ui/*.ts",
            "packages/features/markdown/src/ui/*.tsx",
            "packages/features/markdown/test/ui/*.ts",
            "packages/features/markdown/test/ui/*.tsx",
            "packages/features/reader/src/ui/*.ts",
            "packages/features/reader/src/ui/*.tsx",
            "packages/features/reader/test/ui/*.ts",
            "packages/features/reader/test/ui/*.tsx",
            "packages/features/settings/src/ui/*.ts",
            "packages/features/settings/src/ui/*.tsx",
            "packages/features/settings/test/ui/*.tsx",
            "packages/features/term-extraction/src/ui/*.ts",
            "packages/features/term-extraction/src/ui/*.tsx",
            "packages/features/term-extraction/test/ui/*.ts",
            "packages/features/term-extraction/test/ui/*.tsx",
            "packages/features/notes/src/ui/*.ts",
            "packages/features/notes/src/ui/*.tsx",
            "packages/features/notes/test/ui/*.ts",
            "packages/features/notes/test/ui/*.tsx",
            "packages/features/qa/src/ui/*.ts",
            "packages/features/qa/src/ui/*.tsx",
            "packages/features/qa/test/ui/*.ts",
            "packages/features/qa/test/ui/*.tsx",
            "apps/desktop/src/renderer/*.ts",
            "apps/desktop/src/renderer/*.tsx",
            "apps/desktop/src/preload/*.ts",
            "apps/desktop/test/oi-keys.test.ts",
            "apps/desktop/test/parse-capability-surface.test.ts",
            "apps/desktop/test/reading-command-surface.test.ts",
            "apps/desktop/test/shell.test.ts",
            "apps/desktop/test/markdown-shell.test.ts",
            "apps/desktop/test/markdown-reader-flow.test.ts",
            "apps/desktop/test/settings-entry.test.tsx",
            "packages/ui-kit/src/*.ts",
            "packages/ui-kit/src/markdown/*.ts",
            "packages/ui-kit/src/markdown/*.tsx",
            "packages/ui-kit/test/*.ts",
            "packages/ui-kit/test/*.tsx",
            "packages/ui-kit/test-setup/*.ts",
          ],
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 108,
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // markdown UI 走 projectService 默认项目时，推断 Program 偶发不含 markdown-copy.ts。
    // tsconfig.ui.json 已收录这些文件，改用 parserOptions.project，不再占用默认项目名额。
    files: [
      "packages/features/markdown/src/ui/*.{ts,tsx}",
      "packages/features/markdown/test/ui/*.{ts,tsx}",
      "packages/features/reader/src/ui/*.{ts,tsx}",
      "packages/features/reader/test/ui/*.{ts,tsx}",
      "packages/features/term-extraction/src/ui/*.{ts,tsx}",
      "packages/features/term-extraction/test/ui/*.{ts,tsx}",
      "packages/features/notes/src/ui/*.{ts,tsx}",
      "packages/features/notes/test/ui/*.{ts,tsx}",
      "packages/features/qa/src/ui/*.{ts,tsx}",
      "packages/features/qa/test/ui/*.{ts,tsx}",
      "apps/desktop/src/renderer/*.{ts,tsx}",
      "apps/desktop/test/settings-ai-service.test.tsx",
      "apps/desktop/test/settings-privacy.test.tsx",
      "apps/desktop/test/egress-consent.test.tsx",
      "apps/desktop/test/reader-ai-status.test.ts",
      "apps/desktop/test/reader-settings-refresh.test.tsx",
      "apps/desktop/test/reader-translation-client.test.ts",
      "apps/desktop/test/terms-escape-regression.test.tsx",
      "apps/desktop/test/terms-focus-restore.test.tsx",
      "apps/desktop/test/notes-save-adapter.test.tsx",
      "apps/desktop/test/qa-settings-focus.test.tsx",
    ],
    languageOptions: {
      parserOptions: {
        projectService: false,
        project: "./tsconfig.ui.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["tools/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      complexity: ["error", 15],
      "max-lines-per-function": "off",
      "no-restricted-globals": ["error", "chrome"],
    },
  },
  {
    files: coreFiles,
    rules: {
      "no-restricted-globals": [
        "error",
        "chrome",
        "window",
        "document",
        "navigator",
        "location",
        "history",
        "localStorage",
        "sessionStorage",
        "requestAnimationFrame",
      ],
    },
  },
  {
    files: ["packages/features/**/src/domain/**/*.{ts,tsx}"],
    rules: {
      "max-lines-per-function": "off",
    },
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program > VariableDeclaration[kind='let']",
          message: "F-06: module-level let is forbidden",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "katex",
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
            {
              name: "markdown-it",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "micromark",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "mdast",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
          ],
          patterns: [
            {
              group: ["katex/*"],
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
            {
              group: [
                "markdown-it",
                "markdown-it-*",
                "micromark",
                "micromark-*",
                "mdast",
                "mdast-*",
                "@types/mdast",
              ],
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "packages/ui-kit/src/markdown/math.tsx",
      "packages/features/formula/src/adapters/katex-renderer.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "markdown-it",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "micromark",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "mdast",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
          ],
          patterns: [
            {
              group: [
                "markdown-it",
                "markdown-it-*",
                "micromark",
                "micromark-*",
                "mdast",
                "mdast-*",
                "@types/mdast",
              ],
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "packages/features/markdown/src/domain/parse/**/*.{js,mjs,cjs,ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "katex",
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
          ],
          patterns: [
            {
              group: ["katex/*"],
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/features/markdown/src/adapters/**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "katex",
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
            {
              name: "markdown-it",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "micromark",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "mdast",
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
            {
              name: "node:fs",
              importNames: [
                "writeFile",
                "appendFile",
                "rename",
                "unlink",
                "rm",
                "mkdir",
                "copyFile",
                "createWriteStream",
              ],
              message: "G2: markdown adapters must not import fs write APIs",
            },
            {
              name: "node:fs/promises",
              importNames: [
                "writeFile",
                "appendFile",
                "rename",
                "unlink",
                "rm",
                "mkdir",
                "copyFile",
              ],
              message: "G2: markdown adapters must not import fs write APIs",
            },
          ],
          patterns: [
            {
              group: ["katex/*"],
              message:
                "G2: katex only in ui-kit math and formula katex-renderer",
            },
            {
              group: [
                "markdown-it",
                "markdown-it-*",
                "micromark",
                "micromark-*",
                "mdast",
                "mdast-*",
                "@types/mdast",
              ],
              message:
                "G2: markdown parser only in features/markdown/src/domain/parse",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "apps/desktop/src/renderer/**/*.{js,jsx,ts,tsx}",
      "packages/ui-kit/**/*.{js,jsx,ts,tsx}",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program > VariableDeclaration[kind='let']",
          message: "F-06: module-level let is forbidden",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "G2: react/no-danger, renderer must not set HTML",
        },
      ],
    },
  },
);
