# Writing a block

Every block is two files and nothing else. The gallery reads demo metadata into a generated catalog and loads demo code and source on demand, so adding a block never touches a shared file or enlarges the initial bundle. `src/gallery/generated-catalog.ts` is generated automatically before dev, typecheck, build and the catalog check; do not edit or commit it.

```
src/blocks/<slug>.tsx        the component: what people copy
src/demos/<slug>.demo.tsx    `export const meta` + `export default function Demo(props)`
```

## The block file (`src/blocks/<slug>.tsx`)

- **One self-contained file.** Imports only `react`, `motion/react`, `lucide-react`, `cn` from `@/lib/cn` and, for sound, `playSound` from `@/lib/sound`. No other packages, no other local files, no network requests and no external images. Draw images with SVG, CSS gradients or initials.
- Starts with a short comment: what it is, how it behaves, and any accessibility notes.
- Export the component by name in PascalCase, plus its `<Name>Props` type. Give every prop a sensible default so `<Name />` alone renders something good. Expose the tuning a designer would want, such as `corner`, `bounce` and `stagger`, as props.
- **Responsive on its own:** the same block is shown in a card, on the listing page and in phone (390px), tablet (834px) and desktop (1280px) previews on its detail page. Keep it self-sizing with a sensible minimum, wrapping or tightening between breakpoints. Prefer container queries (`@container`) when the block's own width matters; do not rely on the whole viewport. The gallery already excludes demo preview stages from the mobile category swipe, so a block's own horizontal drags, carousels and sliders keep working.
- **Theme tokens only:** `bg-background`, `bg-card`, `bg-popover`, `bg-muted`, `bg-primary`, `text-primary-foreground`, `text-muted-foreground`, `border`, `ring-ring`, `bg-accent`, `text-success`/`bg-success`, `warning`, `destructive`, and `chart-1` to `chart-5`. Use `var(--primary)` and the other variables in SVG or canvas. Never use raw palette colours (`red-500`, `#3b82f6`). Use `shadow-card` and `shadow-raised` for elevation.
- **Direction-aware:** use logical classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). Anything that moves along x mirrors in RTL where that makes sense: read `getComputedStyle(el).direction`. Rows of digits, code and charts stay `dir="ltr"`.
- **Accessible:** use real `<button>` and `<input>` elements or correct ARIA roles (`slider`, `switch`, `checkbox`, `tab`, `menu`, `listbox`) with labels. Everything must work from the keyboard, with a `focus-visible:ring-[3px] focus-visible:ring-ring/50` focus ring. Touch targets are at least 40px.
- **Reduced motion:** the app root sets `<MotionConfig reducedMotion="user">`, so `motion` transforms calm down on their own. Put CSS keyframes behind `motion-safe:`. A `requestAnimationFrame` or canvas loop must check `matchMedia("(prefers-reduced-motion: reduce)")` and show a still frame.
- Clean up every timer, listener, observer and animation frame on unmount. No `any`.
- Code must pass TypeScript strict mode with `noUnusedLocals`: run `npx tsc -b`.
- **Original work.** Build from the idea, not from anyone's source. Do not fetch or copy other libraries' code.

## The demo file (`src/demos/<slug>.demo.tsx`)

```tsx
import type { BlockMeta } from "@/gallery/types";
import { Thing } from "@/blocks/thing";

export const meta: BlockMeta = {
  slug: "thing",
  title: "Thing",
  category: "inputs-controls", // stable id from src/gallery/categories.ts
  interaction: "Drag",
  description: "One or two plain sentences: what it is and when to use it.",
  controls: [{ name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" }],
};

export default function Demo({ corner }: { corner: number }) {
  return <Thing corner={corner} />;
}
```

- The demo renders the block with believable English sample data (no lorem ipsum). It must look good in a card about 22rem wide and 16rem tall, and in the larger detail stage. Keep it self-sizing and centred, with no fixed full-page layout.
- The demo is interactive: show the real behaviour, not a screenshot.
- `meta` is read by a static catalog generator, so keep it a plain object literal with literal values (no variables, spreads or function calls). `slug` must match both filenames, and `category` must be an id registered in `src/gallery/categories.ts`; add, rename or reorder categories there once instead of editing demo files with hard-coded labels.
- Optional metadata:
  - `section`: explicit heading for this block inside its category when the automatic grouping is not right.
  - `tags`: extra search terms for ideas that span categories.
  - `preview`: `{ mode: "fit", minWidth: 640 }` scales a block with a known minimum width down to fit narrow previews; the default `"live"` renders at the frame width. `preview.minWidth` sets that minimum.
  - `layout: "wide"` spans two grid columns and gives the detail stage full width; `"full"` also makes the detail stage tall (whiteboards); `"screen"` keeps fixed phone, tablet and desktop device frames for whole app screens.
- Run `npm run check:blocks` after adding or changing metadata. It validates slugs, categories, interactions, controls, imports and palette use. `npm run typecheck` runs the catalog generation plus strict TypeScript; `npm run test:e2e` runs the Playwright gallery checks (start `npm run dev` first or let Playwright reuse it).

## Sound

`src/lib/sound.ts` synthesises 28 short UI sounds with the Web Audio API (no files). Blocks that a finger or key actually operates play them with `playSound(name)`; it is silent until the first user gesture and when the visitor has muted sound, so a block never needs its own check. Pick the sound that matches the event, and keep it sparse:

- press and release of a button: `press` / `release` (or one `click`); a switch: `toggle-on` / `toggle-off`; a checkbox: `check` / `uncheck`;
- a slider, stepper, wheel or picker stepping to a new value: `tick` with `value` 0–1 (pitch follows position); typing: `type`;
- open/close of a menu, sheet or dialog: `open` / `close`; a swipe or flick: `swipe`; send/receive: `send` / `receive`; a toast: `notify`; finished/failed: `success` / `error`; delete: `delete`.

Never play a sound on mere render, on a timer without a user action, or on hover except where the hover itself is the interaction (`hover` is very quiet).
