import { createContext, useContext } from "react";
import type { Snapshot, ReportRow } from "../src/model.ts";

export type Page =
  | "overview"
  | "catalog"
  | "bookings"
  | "incidents"
  | "reports"
  | "users"
  | "inbox"
  | "contact";
export interface Filters {
  search: string;
  category: string;
  status: string;
  scope: string;
  month: string;
}
export const pageTitles: Record<Page, string> = {
  overview: "Vista general",
  catalog: "Instrumentos",
  bookings: "Catálogo de reservas",
  incidents: "Incidencias",
  reports: "Informes de consumo",
  users: "Usuarios y contratos",
  inbox: "Notificaciones",
  contact: "Contacto",
};
export const currentPage = (): Page =>
  Object.hasOwn(pageTitles, location.hash.slice(1))
    ? (location.hash.slice(1) as Page)
    : "overview";
export const canBook = (s: Snapshot) =>
  ["admin", "uco", "externo"].includes(s.user.role);
export const canMaintain = (s: Snapshot) =>
  ["admin", "tecnico"].includes(s.user.role);
export const canReport = (s: Snapshot) =>
  ["admin", "contable"].includes(s.user.role);
export const canIncident = (s: Snapshot) =>
  ["admin", "uco", "externo", "tecnico"].includes(s.user.role);
export const isStaff = (s: Snapshot) =>
  ["admin", "tecnico", "contable"].includes(s.user.role);
export type Api = <T>(path: string, body?: unknown) => Promise<T>;
export interface AppState {
  api: Api;
  snapshot: Snapshot;
  filters: Filters;
  setFilter: (key: keyof Filters, value: string) => void;
  dispatch: (action: string, id?: number) => void;
  refresh: (afterChange?: boolean) => Promise<void>;
  notify: (message: string, error?: boolean) => void;
  reportRows: ReportRow[] | null;
  reportError: string;
}
export const AppContext = createContext<AppState | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("Falta el estado de la aplicación.");
  return value;
}
