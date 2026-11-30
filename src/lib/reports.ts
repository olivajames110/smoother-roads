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
    .select("id, lat, lon, note, street, place, version, status, created_at")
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
