import { sb } from "./supabase";

/** A "Request smoothing" sent from the Street GPS Feedback tab (table smoothing_reports, admin only). */
export interface SmoothingReport {
  id: string;
  lat: number;
  lon: number;
  note: string;
  street: string;
  place: string;
  version: string;
  status: ReportStatus;
  created_at: string;
  /** road = smooth this road; area = cover about one square mile around the spot */
  kind: "road" | "area";
}

export type ReportStatus = "submitted" | "planned" | "in_progress" | "done" | "declined";

export const REPORT_STATUSES: { id: ReportStatus; label: string }[] = [
  { id: "submitted", label: "Submitted" },
  { id: "planned", label: "Planned" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
  { id: "declined", label: "Declined" },
];

export async function fetchReports() {
  const { data, error } = await sb
    .from("smoothing_reports")
    .select("id, lat, lon, note, street, place, version, status, created_at, kind")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as SmoothingReport[];
}

export async function setReportStatus(id: string, status: ReportStatus) {
  const { error } = await sb.from("smoothing_reports").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteReport(id: string) {
  const { error } = await sb.from("smoothing_reports").delete().eq("id", id);
  if (error) throw error;
}

// When the requests page was last opened on this browser (the sidebar badge counts what came in since)
const SEEN_KEY = "sr-reports-seen";

export function reportsSeenAt() {
  try {
    return localStorage.getItem(SEEN_KEY) || "1970-01-01T00:00:00Z";
  } catch {
    return "1970-01-01T00:00:00Z";
  }
}

export function markReportsSeen() {
  try {
    localStorage.setItem(SEEN_KEY, new Date().toISOString());
  } catch {
    /* private mode: the badge just keeps counting */
  }
}

export async function countReportsSince(since: string) {
  const { count, error } = await sb.from("smoothing_reports").select("id", { count: "exact", head: true }).gt("created_at", since);
  if (error) throw error;
  return count ?? 0;
}
