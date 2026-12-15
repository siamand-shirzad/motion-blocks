import type { BlockMeta } from "@/gallery/types";
import { CustomerCategories } from "@/blocks/customer-categories";

export const meta: BlockMeta = {
  slug: "customer-categories",
  title: "Customer categories",
  category: "App components",
  interaction: "Press",
  description: "A manager for customer tags: drag to reorder, pick a colour, rename in place, add new ones, and confirm before deleting a category that is in use.",
  controls: [{ name: "sortable", label: "Drag to reorder", type: "boolean", default: true }],
};

export default function Demo({ sortable }: { sortable: boolean }) {
  return <CustomerCategories sortable={sortable} />;
}
