import type { BlockMeta } from "@/gallery/types";
import { EntityPicker, SAMPLE_PARTIES } from "@/blocks/entity-picker";

export const meta: BlockMeta = {
  slug: "entity-picker",
  title: "Entity picker",
  category: "App components",
  interaction: "Type",
  description: "A search-as-you-type combobox for picking a customer or supplier, with match highlighting, kind chips and a “Create …” option when nothing matches.",
  controls: [
    { name: "kindFilter", label: "Kind chips", type: "boolean", default: true },
    { name: "allowCreate", label: "Allow create", type: "boolean", default: true },
    { name: "maxResults", label: "Max results", type: "range", min: 3, max: 10, default: 4 },
  ],
};

export default function Demo({ kindFilter, allowCreate, maxResults }: { kindFilter: boolean; allowCreate: boolean; maxResults: number }) {
  return (
    <div className="flex size-full max-w-sm flex-col items-center justify-start pt-2">
      <EntityPicker label="Bill to" defaultValue={SAMPLE_PARTIES[0]} kindFilter={kindFilter} allowCreate={allowCreate} maxResults={maxResults} />
    </div>
  );
}
