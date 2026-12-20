import { getCategory, isCategoryId, type CategoryId } from "./categories";

export type Scope = "all" | "saved" | "noted";

export type HomeQuery = {
  category: CategoryId | null;
  show: Scope;
  q: string;
};

export type Route =
  | { kind: "home"; params: URLSearchParams }
  | { kind: "page"; slug: string };

const LAST_LISTING_KEY = "mb-last-listing";
const SCOPES: Scope[] = ["all", "saved", "noted"];

/** Hash routes stay static-host friendly: `#/` is home, `#/?category=…` is a filtered home. */
export function parseRoute(hash = location.hash): Route {
  let raw = hash.replace(/^#\/?/, "");
  try {
    raw = decodeURI(raw);
  } catch {
    // Keep the raw hash when it is not valid percent-encoding.
  }
  const queryAt = raw.indexOf("?");
  if (queryAt === -1) {
    return raw ? { kind: "page", slug: raw } : { kind: "home", params: new URLSearchParams() };
  }
  const path = raw.slice(0, queryAt);
  const params = new URLSearchParams(raw.slice(queryAt + 1));
  if (path) return { kind: "page", slug: path };
  return { kind: "home", params };
}

export function parseHomeQuery(params: URLSearchParams): HomeQuery {
  const category = params.get("category");
  const show = params.get("show") as Scope | null;
  return {
    category: category && isCategoryId(category) ? category : null,
    show: show && SCOPES.includes(show) ? show : "all",
    q: params.get("q") ?? "",
  };
}

/** Omit defaults so the default listing keeps the clean `#/` URL. */
export function homeQueryString(query: HomeQuery) {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.show !== "all") params.set("show", query.show);
  if (query.q.trim()) params.set("q", query.q);
  return params.toString();
}

export function homeHref(query: HomeQuery) {
  const queryString = homeQueryString(query);
  return queryString ? `#/?${queryString}` : "#/";
}

/** Remember the filtered listing so block pages can link back to exactly what was open. */
export function rememberListing(hash: string) {
  try {
    sessionStorage.setItem(LAST_LISTING_KEY, hash);
  } catch {
    // Private mode or a blocked storage API: the default listing still works.
  }
}

export function lastListingHash() {
  try {
    const saved = sessionStorage.getItem(LAST_LISTING_KEY);
    if (saved?.startsWith("#/")) return saved;
  } catch {
    // Ignore unavailable storage.
  }
  return "#/";
}

/** Human label for the listing the visitor came from. */
export function listingLabel(hash = lastListingHash()) {
  const route = parseRoute(hash);
  if (route.kind !== "home") return "all blocks";
  const { category } = parseHomeQuery(route.params);
  return category ? getCategory(category).label : "all blocks";
}
