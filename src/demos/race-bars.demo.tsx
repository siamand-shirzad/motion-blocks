import type { BlockMeta } from "@/gallery/types";
import { RaceBars } from "@/blocks/race-bars";

export const meta: BlockMeta = {
  slug: "race-bars",
  title: "Race bars",
  category: "Data & charts",
  interaction: "Loading",
  description: "Parallel jobs racing to 100%, each in its own uneven bursts, with place badges as they finish. Good for build pipelines and batch imports.",
  controls: [
    { name: "speed", label: "Speed", type: "range", min: 0.25, max: 3, step: 0.05, default: 1 },
    { name: "jitter", label: "Jitter", type: "range", min: 0, max: 100, default: 60 },
    { name: "lanes", label: "Jobs", type: "range", min: 2, max: 6, default: 4 },
    { name: "loop", label: "Loop", type: "boolean", default: true },
  ],
};

const JOBS = ["Compile TypeScript", "Bundle client", "Optimise images", "Run unit tests", "Generate sitemap", "Upload to CDN"];

export default function Demo({ speed, jitter, lanes, loop }: { speed: number; jitter: number; lanes: number; loop: boolean }) {
  return (
    <div className="w-72 rounded-2xl border bg-card p-4 shadow-card">
      <p className="mb-3 text-sm font-medium">Deploying web-app</p>
      <RaceBars tasks={JOBS.slice(0, lanes)} speed={speed} jitter={jitter} loop={loop} />
    </div>
  );
}
