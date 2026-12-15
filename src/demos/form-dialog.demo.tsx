import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { FormDialog } from "@/blocks/form-dialog";

export const meta: BlockMeta = {
  slug: "form-dialog",
  title: "Form dialog",
  category: "App components",
  interaction: "Press",
  description: "An add/edit form in a modal dialog. Errors shake the panel and slide in under their fields, saving morphs the button to a check, and closing with edits asks first.",
  controls: [
    { name: "size", label: "Size", type: "select", options: ["sm", "md", "lg"], default: "md" },
    { name: "confirmDiscard", label: "Confirm discard", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ size, confirmDiscard, bounce }: { size: "sm" | "md" | "lg"; confirmDiscard: boolean; bounce: number }) {
  const [saved, setSaved] = useState<string[]>([]);
  return (
    <div className="flex flex-col items-center gap-3">
      {/* contained: the dialog fills this preview instead of the whole page. */}
      <FormDialog
        contained
        size={size}
        confirmDiscard={confirmDiscard}
        bounce={bounce}
        onSubmit={async (data) => {
          const name = String(data.get("name") ?? "").trim();
          const phone = String(data.get("phone") ?? "").replace(/\D/g, "");
          const errors: Record<string, string> = {};
          if (!name) errors.name = "Enter the company name";
          if (phone.length < 7) errors.phone = "Enter a phone number with at least 7 digits";
          await new Promise((r) => setTimeout(r, 800));
          if (Object.keys(errors).length) return errors;
          setSaved((s) => [name, ...s].slice(0, 3));
        }}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {saved.length ? <>Saved: <span className="font-medium text-foreground">{saved.join(", ")}</span></> : "Try saving with an empty name"}
      </p>
    </div>
  );
}
