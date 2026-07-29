<img src="./assets/logo.svg" alt="FCEstimator" width="280" />

# FCEstimator

A scalable, customizable project cost estimator for React. Define the services you offer, the inputs that affect price, and the pricing formulas (with variables, conditionals, and dependencies between services) — then drop a live-updating estimate widget into any site. Ships with a visual **Builder** so non-developers can create and edit pricing configs without touching code.

- **`<EstimatorWidget />`** — the customer-facing widget. Renders your services as a form; computes a live total as the visitor fills it in.
- **`<Builder />`** — the visual admin tool. Add services, fields, and formulas; get inline validation and a live preview; export/import JSON.
- **Formula engine** — a small, sandboxed expression language (no `eval`), supporting arithmetic, comparisons, booleans, ternaries, functions, and cross-service references — so pricing logic can be as simple or as advanced as you need.
- **Everything is data.** A config is a plain JSON object. Version it, store it in a database, generate it from a CMS — whatever fits your stack.

## Install

```bash
npm install fcestimator
```

```tsx
import { EstimatorWidget } from "fcestimator";
import "fcestimator/styles.css";
```

## Quick start

```tsx
import { EstimatorWidget, type EstimatorConfig } from "fcestimator";
import "fcestimator/styles.css";

const config: EstimatorConfig = {
  id: "web-project",
  name: "Website Project Estimator",
  currency: "USD",
  globalVariables: { hourly_rate: 95 },
  services: [
    {
      id: "design",
      name: "Design",
      fields: [
        { id: "pages", label: "Number of pages", type: "number", default: 5, min: 1 },
      ],
      formula: "pages * 400",
    },
    {
      id: "development",
      name: "Development",
      fields: [
        { id: "hours", label: "Estimated hours", type: "number", default: 40 },
      ],
      // formulas can reference another service's computed amount
      formula: 'hours * hourly_rate + svc("design") * 0.05',
      dependsOn: ["design"],
    },
  ],
  rules: [
    { id: "big_discount", label: "Volume discount", condition: "total > 15000", effect: "total * 0.9" },
  ],
};

export default function Page() {
  return <EstimatorWidget config={config} onChange={(result) => console.log(result.total)} />;
}
```

That's the whole integration. See `examples/demo` for a runnable app with both the widget and the builder.

## Letting non-developers build pricing configs

```tsx
import { useState } from "react";
import { Builder, type EstimatorConfig } from "fcestimator";
import "fcestimator/styles.css";

function AdminPage({ initialConfig }: { initialConfig: EstimatorConfig }) {
  const [config, setConfig] = useState(initialConfig);
  return (
    <Builder
      config={config}
      onChange={setConfig}
      onSave={(finalConfig) => fetch("/api/estimator-config", { method: "PUT", body: JSON.stringify(finalConfig) })}
    />
  );
}
```

The Builder has three tabs:
- **Build** — add/edit services, fields, global variables, and rules, with inline formula validation as you type.
- **Preview** — the exact `EstimatorWidget` a visitor would see, live.
- **JSON** — view, hand-edit, import, or export the raw config.

`Save` is disabled while `validateConfig()` reports any issues, so a broken config can't be published from the UI.

## Config schema

```ts
interface EstimatorConfig {
  id: string;
  name: string;
  currency: string;              // "USD", "EUR", ...
  description?: string;
  globalVariables?: Record<string, number>; // e.g. { hourly_rate: 95 }
  services: ServiceDef[];
  rules?: RuleDef[];             // discounts, surcharges, minimums
}

interface ServiceDef {
  id: string;                    // referenced in formulas via svc("id")
  name: string;
  description?: string;
  optional?: boolean;            // shows an on/off toggle
  enabledByDefault?: boolean;
  fields: FieldDef[];
  formula: string;               // must evaluate to a number
  dependsOn?: string[];          // explicit ordering hint (also auto-inferred from svc() calls)
}

interface FieldDef {
  id: string;                    // referenced by name inside this service's formula
  label: string;
  type: "number" | "boolean" | "select" | "multiselect";
  default?: number | boolean | string | string[];
  min?: number; max?: number; step?: number;   // number fields
  options?: { value: string; label: string; weight?: number }[]; // select / multiselect
  help?: string;
  required?: boolean;
}

interface RuleDef {
  id: string;
  label: string;
  condition: string;             // boolean expression, e.g. "total > 5000"
  effect: string;                // expression producing the new total, e.g. "total * 0.9"
}
```

## The formula language

Formulas are plain strings evaluated by a small hand-written parser — **not** `eval`/`Function`, so a formula can never execute arbitrary code, only arithmetic over the variables you've exposed to it.

| Category | Examples |
|---|---|
| Arithmetic | `+ - * / % ^` (`^` is exponent, right-associative) |
| Comparison | `== != < > <= >=` |
| Logical | `&& \|\| !` (short-circuiting) |
| Conditional | `condition ? a : b` |
| Grouping | `(a + b) * c` |
| Functions | `min(a, b)`, `max(a, b)`, `round(x, digits)`, `floor(x)`, `ceil(x)`, `abs(x)`, `clamp(x, lo, hi)` |
| Cross-service | `svc("otherServiceId")` — that service's computed amount (0 if disabled) |

**Variables in scope** for a service's formula:
- Every field `id` on that service (numbers/booleans as-is; selects as their string value)
- `fieldId_weight` for `select`/`multiselect` fields — the `weight` of the selected option (summed for multiselect)
- `fieldId_count` for `multiselect` fields — number of options selected
- Every key in `globalVariables`
- `svc("id")` to pull in another service's amount

**Variables in scope** for a rule's `condition`/`effect`:
- `total` — the running total (subtotal after all services, or after earlier rules)
- Every key in `globalVariables`
- `svc("id")` for any service's amount

Example formulas:
```
pages * 400 * tier_weight
hours * hourly_rate + (cms ? 800 : 0)
1200 + min(products, 500) * 6
svc("design") * 0.1 + svc("development")
total > 15000 ? total * 0.9 : total
```

## Dependencies between services

List `dependsOn: ["otherId"]` on a service (or just call `svc("otherId")` in its formula — references are auto-detected too). Services are computed in dependency order via a topological sort; a circular dependency is reported as an error on that estimate rather than crashing the widget, and every other service still computes normally.

## Error handling

`calculateEstimate` never throws. A bad formula, an unknown variable, or a dependency cycle is captured per-service (or per-rule) in the result (`ServiceResult.error`, `RuleResult.error`) and summarized in `EstimateResult.errors` — so one typo in a formula degrades gracefully instead of breaking the whole estimate for visitors.

## Theming — every layer is overridable

Nothing about the look is hardcoded into the components. There are four ways to change it, from lightest to heaviest touch:

**1. CSS variables, globally.** All styles are scoped under `.pe-*` classes and driven entirely by CSS custom properties. Override them on `:root` or any wrapper element to match your site:

```css
.my-estimator-wrapper {
  --pe-color-accent: #7c3aed;
  --pe-radius: 4px;
  --pe-font: "Inter", sans-serif;
}
```

**2. CSS variables, per instance.** Pass a `theme` prop to override just one widget without touching global CSS — handy if you're rendering several estimators with different brand colors on the same page:

```tsx
<EstimatorWidget
  config={config}
  theme={{ "--pe-color-accent": "#7c3aed", "--pe-radius": "4px" }}
/>
```

`Builder` accepts the same `theme` prop.

**3. Your own CSS, targeting our class names.** Every element (`.pe-widget`, `.pe-service`, `.pe-field__input`, `.pe-btn--primary`, …) is a plain, unscoped, unhashed class name — nothing uses CSS Modules or a `styled-components`-style hash. A same-specificity or higher rule in your own stylesheet simply wins, so you can restyle anything (spacing, borders, layout, font weights) without fighting specificity wars.

**4. No built-in styles at all.** Pass `unstyled` (or simply don't import `fcestimator/styles.css`) and the components render with zero built-in appearance — while keeping every `.pe-*` class name in place as a hook for your own stylesheet built entirely from scratch:

```tsx
import { EstimatorWidget } from "fcestimator";
// no "fcestimator/styles.css" import at all

<EstimatorWidget config={config} unstyled />
```

See `src/styles/estimator.css` for the full list of variables, and the doc comment on `EstimatorTheme` in `src/components/EstimatorWidget.tsx` for the typed list you get autocomplete for.

## Browser & framework compatibility

- **React**: 17, 18, and 19 are all supported (`peerDependencies` allow `>=17 <20`); the package itself ships no React version, so it uses whatever your app already has installed.
- **Module formats**: published as both ESM (`import`) and CommonJS (`require`), plus `.d.ts` types, via `exports` map — works with Next.js, Vite, Create React App, Remix, and plain Node/CommonJS tooling without extra config.
- **Browsers**: compiled to ES2019, which covers all evergreen browsers (Chrome/Edge/Firefox/Safari, roughly the last ~5 years). No IE11 support.
- **SSR**: `calculateEstimate` and the formula engine are pure, dependency-free TypeScript — safe to run on the server (Next.js RSC/SSR, etc). The React components use `useState`/`useEffect` and should be rendered client-side (e.g. behind `"use client"` in Next.js's App Router) since they're interactive forms.
- **Node**: `engines.node >= 18` for the build tooling; the published output itself has no Node-specific APIs and runs fine in any browser or bundler.

## API reference

```ts
import {
  EstimatorWidget,   // React component: renders + computes live
  Builder,           // React component: visual config editor
  useEstimator,       // hook: (config, initialState?) -> { state, result, setFieldValue, setServiceEnabled, reset }
  calculateEstimate,  // (config, state) -> EstimateResult — pure function, usable outside React (e.g. on a server)
  createDefaultState, // (config) -> EstimatorState
  validateConfig,     // (config) -> ValidationIssue[]
  isConfigValid,      // (config) -> boolean
  evaluateExpr,        // (formula, scope, extraFns?) -> string | number | boolean
} from "fcestimator";
```

Because `calculateEstimate` is a plain pure function, you can also run it server-side (e.g. to generate a PDF quote or validate a submitted estimate before creating an invoice) using the same config and formulas as the widget.

## Project structure

```
assets/
  logo.svg                  # full lockup (icon + wordmark)
  mark.svg                  # icon only, for favicons/app icons
scripts/
  copy-css.mjs               # copies src/styles/estimator.css -> dist/styles.css on build
src/
  types.ts                 # config schema
  engine/
    expr.ts                 # tokenizer + parser + evaluator (the formula language)
    calculator.ts           # dependency resolution + estimate computation
    validate.ts              # config validation (used by the Builder)
  components/
    EstimatorWidget.tsx      # customer-facing widget
    FieldInput.tsx
    admin/
      Builder.tsx            # visual config editor
      ServiceEditor.tsx
      FieldEditor.tsx
      RuleEditor.tsx
      FormulaEditor.tsx      # formula input w/ live validation + variable picker
  hooks/useEstimator.ts
  styles/estimator.css
examples/demo/               # runnable Vite app showing both widget + builder
LICENSE                      # MIT
```

## Development

```bash
npm install
npm run dev        # tsup --watch, builds dist/ on change
npm test           # vitest
npm run typecheck

cd examples/demo
npm install
npm run dev         # runs the demo app against the local package
```

## Publishing to npm

1. **Create an npm account** (skip if you have one): [npmjs.com/signup](https://www.npmjs.com/signup).

2. **Log in from the CLI**, from the package root:
   ```bash
   npm login
   ```
   This opens a browser to authenticate and stores a token locally.

3. **Check the name is available.** `fcestimator` is set in `package.json` — confirm nobody's taken it:
   ```bash
   npm view fcestimator
   ```
   If that returns package data instead of a 404-style error, the name's taken. Either pick a different `name` in `package.json`, or publish as a scoped package under your own npm username/org instead (scoped names essentially never collide):
   ```jsonc
   // package.json
   { "name": "@your-npm-username/fcestimator" }
   ```
   A scoped package still installs the same way: `npm install @your-npm-username/fcestimator`.

4. **Fill in the placeholders** left blank in `package.json` — `author`, `homepage`, and `repository.url` — and set a real name/email in the `LICENSE` copyright line if you want one attached to you rather than "FCEstimator contributors".

5. **Build and verify** what will actually be published:
   ```bash
   npm run build          # produces dist/ (JS, .d.ts, styles.css)
   npm pack --dry-run     # lists every file that would be included, without publishing
   ```
   Only `dist/`, `README.md`, and `LICENSE` are included (see the `files` field) — source `.ts`/`.tsx` files are not shipped, keeping the published package small.

6. **Publish:**
   ```bash
   npm publish
   ```
   `publishConfig.access` is already set to `"public"` in `package.json`, so this works whether you end up with the plain name or a scoped `@you/fcestimator` one (scoped packages default to private otherwise). The `prepublishOnly` script runs typecheck + tests + build automatically before every publish, so you can't accidentally publish stale or broken output.

7. **Ship updates** with [semantic versioning](https://semver.org/) — patch for fixes, minor for backwards-compatible features, major for breaking changes:
   ```bash
   npm version patch   # or: minor / major
   npm publish
   ```
   `npm version` also creates a git tag and commit if you're in a git repo, which is why `git init` was already run for you.

## License

MIT
