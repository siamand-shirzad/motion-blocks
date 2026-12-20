import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateCatalog, readDemoCatalog } from "./generate-catalog.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED_IMPORTS = new Set(["react", "motion/react", "lucide-react", "@/lib/cn", "@/lib/sound", "@/blocks/whiteboard"]);
const INTERACTIONS = new Set(["Press", "Drag", "Hover", "Type", "Swipe", "Select", "Slide", "Loading", "Scroll"]);
const LAYOUTS = new Set(["default", "wide", "full", "screen"]);
const CONTROL_TYPES = new Set(["range", "select", "boolean", "text"]);
const RAW_PALETTE = /\b(?:bg|text|border|ring|from|to|via)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/;

const errors = [];
const warnings = [];
const relative = (file) => path.relative(ROOT, file);
const fail = (file, message) => errors.push(`${file}: ${message}`);
const warn = (file, message) => warnings.push(`${file}: ${message}`);

const categoriesSource = fs.readFileSync(path.join(ROOT, "src/gallery/categories.ts"), "utf8");
const categoryIds = new Set([...categoriesSource.matchAll(/\bid:\s*"([^"]+)"/g)].map((match) => match[1]));

// Regenerate first so the check validates the same catalog the app will use.
generateCatalog(ROOT);
const catalog = readDemoCatalog(ROOT);
const seenSlugs = new Set();

for (const entry of catalog) {
  const file = `src/demos/${entry.file}`;
  const meta = entry.meta;
  if (meta.slug !== entry.slug) fail(file, `slug "${meta.slug}" must match filename "${entry.slug}"`);
  if (seenSlugs.has(entry.slug)) fail(file, `duplicate slug "${entry.slug}"`);
  seenSlugs.add(entry.slug);
  if (!meta.title || typeof meta.title !== "string") fail(file, "missing title");
  if (!categoryIds.has(meta.category)) fail(file, `unknown category "${meta.category}" (add it to src/gallery/categories.ts)`);
  if (!INTERACTIONS.has(meta.interaction)) fail(file, `unknown interaction "${meta.interaction}"`);
  if (!meta.description || typeof meta.description !== "string") fail(file, "missing description");
  if (meta.layout !== undefined && !LAYOUTS.has(meta.layout)) fail(file, `unknown layout "${meta.layout}"`);
  if (meta.section !== undefined && (typeof meta.section !== "string" || !meta.section.trim())) fail(file, "section must be a non-empty string when set");
  if (meta.tags !== undefined && (!Array.isArray(meta.tags) || meta.tags.some((tag) => typeof tag !== "string" || !tag.trim()))) fail(file, "tags must be non-empty strings");
  if (meta.preview !== undefined) {
    if (meta.preview.mode !== undefined && meta.preview.mode !== "live" && meta.preview.mode !== "fit") fail(file, "preview.mode must be live or fit");
    if (meta.preview.minWidth !== undefined && (!Number.isFinite(meta.preview.minWidth) || meta.preview.minWidth <= 0)) fail(file, "preview.minWidth must be a positive number");
  }
  if (meta.controls !== undefined) {
    if (!Array.isArray(meta.controls)) fail(file, "controls must be an array");
    else {
      const names = new Set();
      for (const control of meta.controls) {
        if (!control || typeof control.name !== "string" || !control.name) fail(file, "control needs a name");
        if (names.has(control.name)) fail(file, `duplicate control "${control.name}"`);
        names.add(control.name);
        if (!CONTROL_TYPES.has(control.type)) fail(file, `control "${control.name}" has unknown type "${control.type}"`);
        if (!("default" in control)) fail(file, `control "${control.name}" needs a default`);
        if (control.type === "select" && (!Array.isArray(control.options) || !control.options.includes(control.default))) fail(file, `select control "${control.name}" needs options including its default`);
        if (control.type === "range" && !(control.min <= control.default && control.default <= control.max)) fail(file, `range control "${control.name}" default must sit between min and max`);
      }
    }
  }

  const blockFile = path.join(ROOT, "src/blocks", `${entry.slug}.tsx`);
  if (!fs.existsSync(blockFile)) {
    fail(file, `missing block file src/blocks/${entry.slug}.tsx`);
    continue;
  }
  const source = fs.readFileSync(blockFile, "utf8");
  const blockName = `src/blocks/${entry.slug}.tsx`;
  for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) {
    const specifier = match[1];
    if (!ALLOWED_IMPORTS.has(specifier) && !specifier.startsWith("@/blocks/")) {
      fail(blockName, `forbidden import "${specifier}"`);
    }
  }
  if (RAW_PALETTE.test(source)) fail(blockName, "uses a raw palette colour instead of a theme token");
}

// Surface block files that are no longer reachable from a demo.
for (const file of fs.readdirSync(path.join(ROOT, "src/blocks")).filter((name) => name.endsWith(".tsx"))) {
  const slug = file.replace(/\.tsx$/, "");
  if (!seenSlugs.has(slug)) warn(`src/blocks/${file}`, "block has no matching demo");
}

const categoryCounts = new Map();
for (const entry of catalog) categoryCounts.set(entry.meta.category, (categoryCounts.get(entry.meta.category) ?? 0) + 1);
for (const id of categoryIds) {
  if (!categoryCounts.get(id)) warn("src/gallery/categories.ts", `category "${id}" is empty`);
}

if (warnings.length) {
  console.warn(`Block catalog warnings (${warnings.length}):`);
  for (const message of warnings) console.warn(`  - ${message}`);
}
if (errors.length) {
  console.error(`Block catalog failed (${errors.length}):`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}
console.log(`Block catalog OK: ${catalog.length} blocks across ${categoryIds.size} categories.`);
