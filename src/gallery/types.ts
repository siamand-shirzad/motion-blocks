import type { ComponentType } from "react";
import type { CategoryId } from "./categories";

export type Interaction = "Press" | "Drag" | "Hover" | "Type" | "Swipe" | "Select" | "Slide" | "Loading" | "Scroll";

export type Control =
  | { name: string; label: string; type: "range"; min: number; max: number; step?: number; default: number; unit?: string }
  | { name: string; label: string; type: "select"; options: string[]; default: string }
  | { name: string; label: string; type: "boolean"; default: boolean }
  | { name: string; label: string; type: "text"; default: string };

/** How a block should be shown in the gallery's width preview. */
export type PreviewMeta = {
  /** "live" renders at the frame width. "fit" scales a block with a known minimum width down to fit. */
  mode?: "live" | "fit";
  /** Minimum width the block needs before its layout looks right (px). */
  minWidth?: number;
};

export type BlockMeta = {
  slug: string;
  title: string;
  category: CategoryId;
  interaction: Interaction;
  /** One or two sentences: what it is and how it is used. */
  description: string;
  /** Optional explicit section inside the category. Without it, the catalog's grouping rules apply. */
  section?: string;
  /** Extra search terms for ideas that span categories. */
  tags?: string[];
  preview?: PreviewMeta;
  controls?: Control[];
  /** "wide": the card spans two grid columns and the detail stage uses the full width (tables, boards).
   *  "full": like wide, and the detail stage is tall (whiteboards).
   *  "screen": a whole app screen; the card shows a scaled-down live thumbnail and the detail page
   *  frames it at desktop, tablet or phone width. */
  layout?: "default" | "wide" | "full" | "screen";
};

// Demos take their control values as props; each demo types its own.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DemoModule = { default: ComponentType<any> };
