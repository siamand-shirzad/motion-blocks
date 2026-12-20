export function generateCatalog(root?: string): { count: number; target: string };
export function readDemoCatalog(root?: string): Array<{
  file: string;
  slug: string;
  meta: Record<string, unknown>;
  source: string;
}>;
export function extractMeta(source: string, file?: string): Record<string, unknown>;
