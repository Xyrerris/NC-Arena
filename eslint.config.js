// Flat config. Two things here are load-bearing and are not style preferences:
//   1. `boundaries/dependencies` — the ARCHITECTURE.md §4 dependency rule.
//   2. the `toFixed` ban in core/common — ARCHITECTURE.md §2.2.
// Both are `error`. A disable comment on either is a review conversation, not a shortcut.
//
// The boundaries block is written against eslint-plugin-boundaries v7. It was v5 syntax
// until ADR-0006 was closed, and v7 accepted that shape, warned about it, and enforced
// nothing — so the rule reported zero violations while looking configured. If this block
// is ever edited, re-run the check in ADR-0006 rather than trusting a green lint run.

const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const boundaries = require('eslint-plugin-boundaries');
const prettier = require('eslint-config-prettier');

/** Reads as the §4 table does: what each module is allowed to reach. */
const to = (...types) => ({ to: { element: { types: { anyOf: types } } } });

// ---------------------------------------------------------------------------
// Design-token restrictions (ARCHITECTURE.md §2.4, ROADMAP.md Phase 1)
// ---------------------------------------------------------------------------
// These three are composed rather than declared in separate config blocks, because
// `no-restricted-syntax` is replaced wholesale by the last block that matches a file — so
// a second block would silently delete the first one's restrictions for every file both
// cover. That is the same failure mode as ADR-0006 and it is just as quiet.

const NO_RAW_COLOR = {
  // `rgba?[(]` rather than an escaped paren: the character class needs no backslash and so
  // survives being edited by anything that mangles them.
  selector: 'Literal[value=/^(#[0-9a-fA-F]{3,8}|rgba?[(])/]',
  message:
    'ARCHITECTURE.md §2.4: raw colours belong in core/design-system/tokens.ts. Text colours ' +
    'there clear WCAG AA; a hex written into a screen does not, and cannot be audited. ' +
    'Use `useTheme().color` (per scheme), or `tone` on ThemedText.',
};

// The static `color` export is gone (CHECKPOINT_8, step 18). The type checker already rejects an
// import of it, so this rule is the second wall: it names the way back to a one-palette colour
// before anyone re-adds the export to make a file compile. It is a separate rule from
// `no-restricted-syntax`, so it sits in one block over all of src/ and cannot be replaced by the
// blocks below.
const NO_STATIC_COLOR = {
  patterns: [
    {
      group: [
        '**/design-system',
        '**/design-system/index',
        '**/tokens',
        './tokens',
        '@/core/design-system',
      ],
      importNames: ['color'],
      message:
        'CHECKPOINT_8 step 18: there is no static `color`. Read colours per scheme with ' +
        '`useTheme().color`, so the light scheme reaches this file too.',
    },
  ],
};

const NO_RAW_SPACING = {
  selector:
    'Property[key.name=/^(padding|paddingTop|paddingBottom|paddingLeft|paddingRight|' +
    'paddingHorizontal|paddingVertical|margin|marginTop|marginBottom|marginLeft|marginRight|' +
    'marginHorizontal|marginVertical|gap|rowGap|columnGap|borderRadius|minHeight|minWidth)$/]' +
    ' > Literal[value>1]',
  message:
    'ROADMAP.md Phase 1: spacing and radii come from the scale in core/design-system/tokens.ts. ' +
    'Use space[n], layout.* or radius.*. 0 and 1 are allowed, for hairlines.',
};

const NO_TO_FIXED = {
  selector: "CallExpression[callee.property.name='toFixed']",
  message:
    'ARCHITECTURE.md §2.2: toFixed is not a rounding specification. ' +
    '(9.995).toFixed(2) === "9.99", which is the exact boundary the formatting ' +
    'contract is tested at. Use divideHalfUp from core/common.',
};

// ---------------------------------------------------------------------------
// User-visible words live in a strings module (ROADMAP.md Phase 6)
// ---------------------------------------------------------------------------
// Text written straight into JSX is what the externalisation pass removed, and nothing else
// would notice it coming back. These select the four ways a word reaches the screen from a
// component: bare JSX text, a string or template literal as a child, and a literal in one of
// the props that a user or a screen reader reads. `JSXElement >` keeps the child selectors off
// attribute values such as a template-literal `testID`.
const LETTERS = '/[A-Za-z]{2,}/';
const NO_JSX_TEXT = {
  selector: `JSXText[value=${LETTERS}]`,
  message:
    "ROADMAP.md Phase 6: words belong in the feature's strings.ts (or core/design-system/strings.ts), not in JSX.",
};
const NO_JSX_LITERAL_CHILD = {
  selector: `JSXElement > JSXExpressionContainer > Literal[value=${LETTERS}]`,
  message: 'ROADMAP.md Phase 6: move this string into the strings module.',
};
const NO_JSX_TEMPLATE_CHILD = {
  selector: `JSXElement > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=${LETTERS}]`,
  message: 'ROADMAP.md Phase 6: move this string into the strings module.',
};
const NO_JSX_LITERAL_PROP = {
  selector:
    'JSXAttribute[name.name=/^(label|title|placeholder|accessibilityLabel|accessibilityHint)$/]' +
    ` > Literal[value=${LETTERS}]`,
  message: 'ROADMAP.md Phase 6: move this string into the strings module.',
};
const NO_UI_WORDS = [NO_JSX_TEXT, NO_JSX_LITERAL_CHILD, NO_JSX_TEMPLATE_CHILD, NO_JSX_LITERAL_PROP];

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    // backend/ is a second, independent package (ADR-0035), with its own lint config if it
    // ever wants one — the boundary rules below describe src/, and a Fastify route handler
    // is not a `feature` or `core/*` module by any definition they use.
    ignores: ['dist/*', '.expo/*', 'node_modules/*', 'design/*', 'android/*', 'ios/*', 'backend/*'],
  },

  // ---------------------------------------------------------------------------
  // Module boundaries (ARCHITECTURE.md §4)
  // ---------------------------------------------------------------------------
  {
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      // Test files are classified separately from the element they live in, so the one
      // exception below can be stated as "a test may reach the fakes" rather than as a
      // hole in the production graph.
      'boundaries/files': [{ category: 'test', pattern: '**/*.test.{ts,tsx}' }],
      'boundaries/elements': [
        { type: 'feature', pattern: 'src/features/*', capture: ['feature'] },
        { type: 'core-model', pattern: 'src/core/model' },
        { type: 'core-common', pattern: 'src/core/common' },
        { type: 'core-design-system', pattern: 'src/core/design-system' },
        { type: 'core-data', pattern: 'src/core/data' },
        { type: 'core-db', pattern: 'src/core/db' },
        { type: 'core-network', pattern: 'src/core/network' },
        { type: 'core-prefs', pattern: 'src/core/prefs' },
        { type: 'core-ocr', pattern: 'src/core/ocr' },
        { type: 'core-collection', pattern: 'src/core/collection' },
        { type: 'core-purchase', pattern: 'src/core/purchase' },
        { type: 'core-testing', pattern: 'src/core/testing' },
        { type: 'app', pattern: 'src/app' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message: 'ARCHITECTURE.md §4: {{from.type}} may not import {{to.type}}.',
          policies: [
            // npm packages are out of scope for this rule; `boundaries/external` is the
            // rule that would govern them, and it is deliberately not enabled. Without
            // this line `default: 'disallow'` would reject every `import from 'react'`.
            { allow: { to: { module: { origin: 'external' } } } },

            // core/model has no policy at all, on purpose: `default` is disallow, so it
            // depends on nothing. This is what keeps the domain testable in plain Node.

            { from: { element: { type: 'core-common' } }, allow: to('core-model') },
            {
              from: { element: { type: 'core-design-system' } },
              allow: to('core-model', 'core-common'),
            },
            { from: { element: { type: 'core-db' } }, allow: to('core-model', 'core-common') },
            // core/network may read core/collection: the node answers with a Bencodex hex
            // string, and the decoder that turns it into ids is pure and already tested there.
            // Copying it would be two decoders to keep in step with one chain (ADR-0044).
            {
              from: { element: { type: 'core-network' } },
              allow: to('core-model', 'core-common', 'core-collection'),
            },
            { from: { element: { type: 'core-prefs' } }, allow: to('core-model', 'core-common') },

            // core/ocr reads a screenshot into a draft and stops there. It may not reach
            // core/data: a scan is a suggestion the user still has to accept, and a module
            // that could write would make "scanned" and "saved" the same act (ADR-0024).
            { from: { element: { type: 'core-ocr' } }, allow: to('core-model', 'core-common') },

            // core/collection is pure: the sheet parser and the owned-versus-claimed rule
            // (ADR-0044). It depends on nothing, so it stays testable in plain Node.
            { from: { element: { type: 'core-collection' } }, allow: to('core-common') },

            // core/purchase is the cart shared by the features that buy: the sheet, its words and
            // the balance. It reads the arena context, so it may reach core/data, and never the
            // database or the network directly, nor a feature (it is under them, ADR-0048).
            {
              from: { element: { type: 'core-purchase' } },
              allow: to('core-model', 'core-common', 'core-design-system', 'core-data'),
            },

            // core/data is the only place that knows both the database and the network
            // exist.
            {
              from: { element: { type: 'core-data' } },
              allow: to('core-model', 'core-common', 'core-db', 'core-network', 'core-prefs'),
            },

            // Features may not reach the database or the network.
            {
              from: { element: { type: 'feature' } },
              allow: to(
                'core-model',
                'core-common',
                'core-design-system',
                'core-data',
                'core-ocr',
                'core-collection',
                'core-purchase',
              ),
            },
            // ...and may not reach *each other*. Matching the captured folder name to the
            // importer's is what makes a feature a unit rather than a flat namespace.
            {
              from: { element: { type: 'feature' } },
              allow: {
                to: {
                  element: { type: 'feature', captured: { feature: '{{from.captured.feature}}' } },
                },
              },
            },

            // The route layer wires things together, so it is allowed core-db —
            // migrations run once in the root _layout (ARCHITECTURE.md §7).
            // It is still not allowed core-network: nothing above core/data fetches.
            {
              from: { element: { type: 'app' } },
              allow: to(
                'app',
                'feature',
                'core-model',
                'core-common',
                'core-design-system',
                'core-data',
                'core-db',
                'core-ocr',
                'core-collection',
                'core-prefs',
                'core-purchase',
              ),
            },

            // Fakes and helpers need to see everything they fake.
            { from: { element: { type: 'core-testing' } }, allow: to('*') },

            // ...and a test file may reach them, whichever element it lives in. Production
            // code still may not: core/testing opens a real better-sqlite3 handle and would
            // not survive being bundled. This edge is why test files are categorised above,
            // rather than the whole of core/data being granted access to core/testing.
            { from: { file: { categories: 'test' } }, allow: to('core-testing') },
          ],
        },
      ],
      'boundaries/no-unknown-files': 'off',
    },
  },

  // ---------------------------------------------------------------------------
  // No static `color`, anywhere — the design system and the tests included
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', NO_STATIC_COLOR] },
  },

  // ---------------------------------------------------------------------------
  // Tokens everywhere except the module that defines them
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/core/design-system/**/*'],
    rules: { 'no-restricted-syntax': ['error', NO_RAW_COLOR, NO_RAW_SPACING, ...NO_UI_WORDS] },
  },

  // ---------------------------------------------------------------------------
  // Tests say what a screen says, so they may write it out — but they keep the token rules,
  // which the block above would otherwise stop applying to them (see the note by NO_RAW_COLOR).
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.test.{ts,tsx}'],
    ignores: ['src/core/design-system/**/*'],
    rules: { 'no-restricted-syntax': ['error', NO_RAW_COLOR, NO_RAW_SPACING] },
  },

  // ---------------------------------------------------------------------------
  // The design system may write raw colours and spacing, but not words. `Catalogue` is the dev
  // gallery, whose whole job is to show sample text, and the tests are exempt as above.
  // ---------------------------------------------------------------------------
  {
    files: ['src/core/design-system/**/*.tsx'],
    ignores: ['src/core/design-system/Catalogue.tsx', 'src/core/design-system/**/*.test.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...NO_UI_WORDS] },
  },

  // ---------------------------------------------------------------------------
  // Rounding contract (ARCHITECTURE.md §2.2), plus the two above — see the note by
  // their definitions for why they are repeated here rather than layered.
  // ---------------------------------------------------------------------------
  {
    files: ['src/core/common/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', NO_RAW_COLOR, NO_RAW_SPACING, NO_TO_FIXED],
    },
  },
]);
