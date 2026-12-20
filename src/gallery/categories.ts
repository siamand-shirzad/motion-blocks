/**
 * Categories are data, not a hard-coded UI list. Adding, reordering or renaming a
 * category happens here; blocks and the gallery both refer to the stable `id`.
 */
export const CATEGORIES = [
  { id: "inputs-controls", label: "Inputs & controls", description: "Text entry, pickers, sliders, toggles and buttons." },
  { id: "lists-gestures", label: "Lists & gestures", description: "Lists, tasks and direct-manipulation gestures." },
  { id: "feedback-status", label: "Feedback & status", description: "Loaders, progress, notifications and celebration." },
  { id: "navigation-layout", label: "Navigation & layout", description: "Sidebars, tabs, menus, panels and flow." },
  { id: "data-charts", label: "Data & charts", description: "Charts, flows, tables and live figures." },
  { id: "media-players", label: "Media & players", description: "Audio, video, images and editing surfaces." },
  { id: "text-effects", label: "Text & effects", description: "Reveals, physics, cursor and ambient effects." },
  { id: "cards-surfaces", label: "Cards & surfaces", description: "Cards, layered surfaces, paper and depth." },
  { id: "ios-liquid-glass", label: "iOS & Liquid Glass", description: "Glass, sheets, system controls and fluid motion." },
  { id: "steppers-morphing", label: "Steppers & morphing", description: "Morphing shapes, steppers and timelines." },
  { id: "app-components", label: "App components", description: "Reusable product UI grouped by the job it does." },
  { id: "whiteboard-diagrams", label: "Whiteboard & diagrams", description: "Drawing tools, canvases and connected diagrams." },
  { id: "app-screens", label: "App screens", description: "Whole screens with realistic sample data." },
  { id: "ai-interfaces", label: "AI interfaces", description: "Chat, agents, approvals and model tooling." },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type CategoryDefinition = (typeof CATEGORIES)[number];

export const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

const categoryIndex = new Map<string, number>(CATEGORIES.map((category, index) => [category.id, index]));
const categoryById = new Map<string, CategoryDefinition>(CATEGORIES.map((category) => [category.id, category]));

export function isCategoryId(value: string): value is CategoryId {
  return categoryById.has(value);
}

export function getCategory(id: CategoryId): CategoryDefinition {
  return categoryById.get(id) ?? CATEGORIES[0];
}

export function categoryRank(id: CategoryId): number {
  return categoryIndex.get(id) ?? CATEGORIES.length;
}
