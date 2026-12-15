import type { BlockMeta } from "@/gallery/types";
import { ImageAnnotator, annotation, type Annotation } from "@/blocks/image-annotator";

export const meta: BlockMeta = {
  slug: "image-annotator",
  title: "Image annotator",
  category: "Whiteboard & diagrams",
  interaction: "Drag",
  layout: "full",
  description:
    "Mark up a screenshot with arrows, boxes, ellipses, labels, numbered pins, blur and redaction. Select, move and resize with handles, restyle, undo, and export the flattened picture as a PNG.",
  controls: [
    { name: "blur", label: "Blur strength", type: "range", min: 2, max: 28, default: 12, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

const SIZE = { w: 1200, h: 750 };
const FONT = "Inter Variable, ui-sans-serif, system-ui, sans-serif";

/** A made-up analytics dashboard, drawn with SVG attributes only so the PNG export keeps every colour. */
function Screenshot() {
  const bars = [62, 88, 74, 110, 96, 134, 120, 158, 142, 176, 168, 205];
  const nav = ["Overview", "Customers", "Revenue", "Invoices", "Reports", "Settings"];
  return (
    <g fontFamily={FONT}>
      <rect width={1200} height={750} fill="var(--background)" />
      <rect width={230} height={750} fill="var(--card)" />
      <rect x={229} width={1} height={750} fill="var(--border)" />
      <rect x={28} y={28} width={30} height={30} rx={9} fill="var(--primary)" />
      <text x={70} y={50} fontSize={19} fontWeight={700} fill="var(--foreground)">Northwind</text>
      {nav.map((n, i) => (
        <g key={n}>
          {i === 2 && <rect x={16} y={118 + i * 54} width={198} height={42} rx={11} fill="var(--accent)" />}
          <circle cx={42} cy={139 + i * 54} r={7} fill={i === 2 ? "var(--primary)" : "var(--muted-foreground)"} opacity={i === 2 ? 1 : 0.5} />
          <text x={64} y={145 + i * 54} fontSize={16} fontWeight={i === 2 ? 600 : 500} fill={i === 2 ? "var(--accent-foreground)" : "var(--muted-foreground)"}>{n}</text>
        </g>
      ))}
      <text x={270} y={72} fontSize={30} fontWeight={700} fill="var(--foreground)">Revenue</text>
      <text x={270} y={100} fontSize={15} fill="var(--muted-foreground)">Last 12 months, all regions</text>
      <rect x={880} y={44} width={290} height={46} rx={23} fill="var(--card)" stroke="var(--border)" />
      <circle cx={906} cy={67} r={14} fill="var(--chart-4)" />
      <text x={932} y={73} fontSize={15} fill="var(--foreground)">maria.santos@northwind.io</text>
      {[
        ["Monthly revenue", "$84,210", "+18.2%", "var(--success)"],
        ["New customers", "1,284", "+6.4%", "var(--success)"],
        ["Refund rate", "2.1%", "+0.8%", "var(--destructive)"],
      ].map(([label, value, delta, c], i) => (
        <g key={label}>
          <rect x={270 + i * 300} y={130} width={280} height={120} rx={18} fill="var(--card)" stroke="var(--border)" />
          <text x={294 + i * 300} y={166} fontSize={15} fill="var(--muted-foreground)">{label}</text>
          <text x={294 + i * 300} y={218} fontSize={38} fontWeight={700} fill="var(--foreground)">{value}</text>
          <text x={500 + i * 300} y={218} fontSize={16} fontWeight={600} textAnchor="end" fill={c}>{delta}</text>
        </g>
      ))}
      <rect x={270} y={282} width={580} height={420} rx={20} fill="var(--card)" stroke="var(--border)" />
      <text x={298} y={324} fontSize={18} fontWeight={600} fill="var(--foreground)">Growth</text>
      {bars.map((b, i) => (
        <rect key={i} x={300 + i * 44} y={660 - b * 1.55} width={28} height={b * 1.55} rx={8} fill={i === 11 ? "var(--chart-1)" : "var(--chart-1)"} opacity={i === 11 ? 1 : 0.3 + i * 0.045} />
      ))}
      <rect x={880} y={282} width={290} height={420} rx={20} fill="var(--card)" stroke="var(--border)" />
      <text x={906} y={324} fontSize={18} fontWeight={600} fill="var(--foreground)">Payment method</text>
      <rect x={906} y={352} width={238} height={140} rx={16} fill="var(--chart-1)" opacity={0.9} />
      <text x={926} y={440} fontSize={22} fontWeight={600} fill="var(--card)" letterSpacing={2}>4242 4242 4242 8817</text>
      <text x={926} y={470} fontSize={13} fill="var(--card)" opacity={0.8}>M. SANTOS   09/28</text>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx={922} cy={540 + i * 48} r={14} fill={["var(--chart-2)", "var(--chart-3)", "var(--chart-5)"][i]} opacity={0.8} />
          <rect x={948} y={531 + i * 48} width={120 - i * 14} height={10} rx={5} fill="var(--muted-foreground)" opacity={0.35} />
          <rect x={948} y={548 + i * 48} width={80} height={8} rx={4} fill="var(--muted-foreground)" opacity={0.2} />
        </g>
      ))}
    </g>
  );
}

function sample(): Annotation[] {
  return [
    annotation("blur", { x: 928, y: 52, w: 236, h: 30 }),
    annotation("redact", { x: 922, y: 413, w: 214, h: 38 }),
    annotation("ellipse", { x: 770, y: 360, w: 64, h: 70, color: "chart-3", width: 5 }),
    annotation("arrow", { x: 1010, y: 190, x2: 836, y2: 188, color: "destructive", width: 5 }),
    annotation("rect", { x: 262, y: 122, w: 296, h: 136, color: "chart-1", width: 4 }),
    annotation("text", { x: 892, y: 150, text: "Up 18% on May", color: "success", width: 4 }),
    annotation("pin", { x: 140, y: 190, color: "chart-4" }),
    annotation("pin", { x: 418, y: 270, color: "chart-4" }),
    annotation("pin", { x: 690, y: 330, color: "chart-4" }),
    annotation("text", { x: 600, y: 580, text: "Peak month", color: "chart-3", width: 4 }),
  ];
}

export default function Demo({ blur, sound }: { blur: number; sound: boolean }) {
  return <ImageAnnotator image={<Screenshot />} imageSize={SIZE} defaultAnnotations={sample()} blur={blur} sound={sound} />;
}
