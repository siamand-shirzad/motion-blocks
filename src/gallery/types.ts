import type { ComponentType } from "react";

export type Category = "Inputs & controls" | "Lists & gestures" | "Feedback & status" | "Navigation & layout" | "Data & charts" | "Media & players" | "Text & effects" | "Cards & surfaces" | "iOS & Liquid Glass" | "Steppers & morphing" | "App components" | "Whiteboard & diagrams" | "App screens" | "AI interfaces";

export type Interaction = "Press" | "Drag" | "Hover" | "Type" | "Swipe" | "Select" | "Slide" | "Loading" | "Scroll";

export type Control =
  | { name: string; label: string; type: "range"; min: number; max: number; step?: number; default: number; unit?: string }
  | { name: string; label: string; type: "select"; options: string[]; default: string }
  | { name: string; label: string; type: "boolean"; default: boolean }
  | { name: string; label: string; type: "text"; default: string };

export type BlockMeta = {
  slug: string;
  title: string;
  category: Category;
  interaction: Interaction;
  /** One or two sentences: what it is and how it is used. */
  description: string;
  controls?: Control[];
  /** "wide": the card spans two grid columns and the detail stage uses the full width (tables, boards).
   *  "full": like wide, and the detail stage is tall (whiteboards).
   *  "screen": a whole app screen; the card shows a scaled-down live thumbnail and the detail page
   *  frames it at desktop, tablet or phone width. */
  layout?: "default" | "wide" | "full" | "screen";
};

// Demos take their control values as props; each demo types its own.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DemoModule = { meta: BlockMeta; default: ComponentType<any> };
