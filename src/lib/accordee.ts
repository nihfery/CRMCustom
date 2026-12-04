import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import catalog from "@/components/sites/accordee/catalog/routes.json";
import records from "@/components/sites/accordee/catalog/records.json";
import type { CollectionRows, RouteDescription, WorkspaceView } from "@/components/sites/accordee/catalog-types";
import type { DashboardLibrary } from "@/components/sites/accordee/DashboardWorkspace";

const routes: Record<string, RouteDescription> = catalog;
const collections: Record<string, CollectionRows> = records;

export function describeRoute(path: string) {
  if (routes[path]) return routes[path];
  if (path === "/settings") return routes["/settings/general"];
  if (path === "/workflows/new") return { ...routes["/workflows/WF-renewals"], title: "New workflow" };
  if (/^\/workflows\/WF-\d+$/.test(path)) return routes["/workflows/WF-renewals"];
  for (const [pattern, sample] of [
    [/^\/leads\/LD-\d+$/, "/leads/LD-1001"],
    [/^\/quotes\/QT-\d+(?:-v\d+)?$/, "/quotes/QT-1001"],
    [/^\/contracts\/CT-\d+$/, "/contracts/CT-1001"],
    [/^\/helpdesk\/TK-\d+$/, "/helpdesk/TK-1001"],
    [/^\/customers\/(?:\d+|local-[\w-]+)$/, "/customers/0"],
    [/^\/network\/(?:ct-\d+-\d+|local-[\w-]+)$/, "/network/ct-24-1"],
  ] as const) {
    if (pattern.test(path)) return { ...routes[sample], title: path.split("/").at(-1) ?? routes[sample].title };
  }
  if (/^\/whiteboards\/(?:local-[\w-]+|WB-\d+)$/.test(path)) return routes["/whiteboards/WB-1001"];
  return routes[path];
}

const readView = cache(async (name: string) => JSON.parse(await readFile(join(process.cwd(), "public", "sites", "accordee", "views", name), "utf8")) as WorkspaceView);
export const loadDashboard = cache(async () => JSON.parse(await readFile(join(process.cwd(), "public", "sites", "accordee", "dashboard-library.json"), "utf8")) as DashboardLibrary);

export async function loadWorkspace(path: string, query: Record<string, string>) {
  const route = describeRoute(path);
  if (!route?.file) return null;
  const original = await readView(route.file);
  const params = new URLSearchParams(query);
  const queryPage = routes[path + "?" + params.toString()] ?? routes[path + "?" + decodeURIComponent(params.toString())];
  const state = queryPage?.states?.detail;
  const base = "/" + path.split("/")[1];
  const customerName = query.customer ? describeRoute("/customers/" + query.customer)?.title : undefined;
  return { path, route, original, query, rows: collections[base] ?? {}, queryState: state, customerName };
}
