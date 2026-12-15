import type { BlockMeta } from "@/gallery/types";
import { Whiteboard, createConnector, createShape, type Doc, type Route } from "@/blocks/whiteboard";

export const meta: BlockMeta = {
  slug: "whiteboard",
  title: "Whiteboard",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "An infinite canvas for boards and diagrams: shapes, stickies, ink and arrows that stay attached as you move things, with guides, undo, a minimap and SVG/PNG/JSON export. Drag a side dot to connect, double-click to write.",
  controls: [
    { name: "sketchy", label: "Hand-drawn", type: "boolean", default: false },
    { name: "route", label: "Arrow route", type: "select", options: ["elbow", "curved", "straight"], default: "elbow" },
    { name: "gridSnap", label: "Snap to grid", type: "boolean", default: false },
    { name: "minimap", label: "Minimap", type: "boolean", default: true },
  ],
};

/** A short underline drawn with the pen, so ink is discoverable too. */
function squiggle(): number[][] {
  return Array.from({ length: 28 }, (_, i) => [i * 8, 6 + Math.sin(i / 2.4) * 4, 0.45 + Math.sin((i / 27) * Math.PI) * 0.5]);
}

function sampleBoard(): Doc {
  const title = createShape("text", { x: -6, y: -128, w: 260, h: 40 }, { id: "title", text: "Q3 onboarding revamp", style: { fontSize: 28 } });
  const ink = createShape("draw", { x: -4, y: -88, w: 224, h: 16 }, { id: "ink", style: { stroke: "chart-1", strokeWidth: 2 } });
  ink.points = squiggle();
  ink.pw = 224;
  ink.ph = 16;
  const research = createShape("rect", { x: 0, y: 0, w: 170, h: 84 }, { id: "research", text: "User interviews", style: { fill: "chart-1", stroke: "chart-1" } });
  const prototype = createShape("rect", { x: 300, y: 0, w: 170, h: 84 }, { id: "prototype", text: "Clickable prototype", style: { fill: "chart-2", stroke: "chart-2" } });
  const ship = createShape("ellipse", { x: 600, y: -12, w: 150, h: 108 }, { id: "ship", text: "Ship to 10%", style: { fill: "chart-4", stroke: "chart-4" } });
  const decide = createShape("diamond", { x: 316, y: 170, w: 140, h: 104 }, { id: "decide", text: "Activation up?", style: { fill: "chart-3", stroke: "chart-3" } });
  const sticky = createShape("sticky", { x: -10, y: 150, w: 200, h: 170 }, { id: "sticky", text: "Ask design for the welcome copy by Thursday ✏️", style: { fill: "chart-3" } });
  sticky.rotation = -0.035;
  return {
    version: 1,
    shapes: [title, ink, research, prototype, ship, decide, sticky],
    connectors: [
      createConnector({ shape: "research", side: "right", x: 0, y: 0 }, { shape: "prototype", side: "left", x: 0, y: 0 }, { id: "c1", route: "elbow", label: "2 weeks" }),
      createConnector({ shape: "prototype", side: "bottom", x: 0, y: 0 }, { shape: "decide", side: "top", x: 0, y: 0 }, { id: "c2", route: "elbow" }),
      createConnector({ shape: "decide", side: "right", x: 0, y: 0 }, { shape: "ship", side: "bottom", x: 0, y: 0 }, { id: "c3", route: "curved", label: "Yes", style: { stroke: "chart-4" } }),
    ],
  };
}

export default function Demo({ sketchy, route, gridSnap, minimap }: { sketchy: boolean; route: string; gridSnap: boolean; minimap: boolean }) {
  return (
    <div className="size-full min-h-0 overflow-hidden rounded-xl border bg-background">
      <Whiteboard defaultValue={sampleBoard()} sketchy={sketchy} defaultRoute={route as Route} gridSnap={gridSnap} showMinimap={minimap} label="Onboarding board" fileName="onboarding-board" />
    </div>
  );
}
