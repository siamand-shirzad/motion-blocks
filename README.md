# Motion Blocks

Copy-paste React components with motion. Each block is one file built with React 19, Tailwind CSS v4 theme tokens, [motion](https://motion.dev) and lucide-react. They are keyboard and screen-reader friendly, respect reduced motion, and work right-to-left as well as left-to-right.

```bash
npm install
npm run dev      # gallery on http://127.0.0.1:5190
npm run check:blocks  # validate block metadata and catalog
npm run build    # type check + production build of the gallery
npm run test:e2e # Playwright checks for mobile, desktop and URL state
```

To use a block, copy `src/blocks/<slug>.tsx` into your app. You also need the `cn()` helper from `src/lib/cn.ts` and the CSS variables from `src/index.css` (or your own values for them). See [CONTRIBUTING.md](CONTRIBUTING.md) for the conventions every block follows.

MIT licensed.
