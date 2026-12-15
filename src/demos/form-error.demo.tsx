import type { BlockMeta } from "@/gallery/types";
import { FormErrorField } from "@/blocks/form-error";

export const meta: BlockMeta = {
  slug: "form-error",
  title: "Form error",
  category: "Feedback & status",
  interaction: "Type",
  description: "A field that shakes and slides an explanation open when a submit fails, then re-checks as you type and swaps the warning for a tick once it's fixed.",
  controls: [
    { name: "validateOn", label: "Check on", type: "select", options: ["blur", "submit", "change"], default: "blur" },
    { name: "shake", label: "Shake", type: "range", min: 0, max: 20, default: 8, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function Demo({ validateOn, shake, bounce }: { validateOn: string; shake: number; bounce: number }) {
  const on = validateOn === "submit" || validateOn === "change" ? validateOn : "blur";
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <div>
        <p className="text-sm font-semibold">The Friday Field Notes</p>
        <p className="text-xs text-muted-foreground">One short email a week. No spam.</p>
      </div>
      <FormErrorField defaultValue="maya.chen@" validateOn={on} shake={shake} bounce={bounce} onSubmit={() => wait(700)} />
    </div>
  );
}
