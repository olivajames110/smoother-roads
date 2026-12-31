import { ensureVisitor, sb } from "./supabase";

// Beta sign-ups (supabase/038_beta_signups.sql): the form at /smoother-roads/beta adds a row; only the admin reads them
// (/smoother-roads/beta-requests) and emails the beta download by hand.

export type SimTime = "" | "under-1-month" | "1-6-months" | "over-6-months";
export type Control = "wheel" | "controller" | "keyboard" | "stick";
export type UsedBefore = "" | "no" | "locations" | "locations-gps";
export type Packaging = "" | "one" | "three" | "no-preference";
export type Interest = "locations" | "gps" | "vehicles";
export type SignupStatus = "new" | "sent";

export interface SignupForm {
  name: string;
  email: string;
  sim_time: SimTime;
  controls: Control[];
  used_before: UsedBefore;
  packaging: Packaging;
  packaging_why: string;
  interests: Interest[];
  note: string;
}

export interface Signup extends SignupForm {
  id: string;
  status: SignupStatus;
  created_at: string;
}

export const SIM_TIMES: { id: SimTime; label: string }[] = [
  { id: "under-1-month", label: "Less than a month" },
  { id: "1-6-months", label: "1 to 6 months" },
  { id: "over-6-months", label: "More than 6 months" },
];

export const CONTROLS: { id: Control; label: string }[] = [
  { id: "wheel", label: "Steering wheel and pedals" },
  { id: "controller", label: "Controller" },
  { id: "keyboard", label: "Keyboard and mouse" },
  { id: "stick", label: "Flight stick or yoke" },
];

export const USED_BEFORE: { id: UsedBefore; label: string }[] = [
  { id: "no", label: "No, this is my first time" },
  { id: "locations", label: "Yes, the locations only" },
  { id: "locations-gps", label: "Yes, locations and Street GPS" },
];

export const PACKAGING: { id: Packaging; label: string; hint: string }[] = [
  { id: "three", label: "Three folders", hint: "Locations, Street GPS and vehicles each in their own folder. Install only the parts you want." },
  { id: "one", label: "One folder", hint: "Locations, Street GPS and vehicles together in a single folder. One thing to copy." },
  { id: "no-preference", label: "No preference", hint: "" },
];

export const INTERESTS: { id: Interest; label: string }[] = [
  { id: "vehicles", label: "Vehicles" },
  { id: "locations", label: "Locations (smoothed roads)" },
  { id: "gps", label: "Street GPS" },
];

export const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Adds the sign-up. "again" = this email address is already on the list (nothing was changed). */
export async function sendSignup(form: SignupForm): Promise<"ok" | "again"> {
  await ensureVisitor();
  const { error } = await sb.from("beta_signups").insert({
    ...form,
    name: form.name.trim(),
    email: form.email.trim(),
    packaging_why: form.packaging_why.trim(),
    note: form.note.trim(),
  });
  if (!error) return "ok";
  if (error.code === "23505") return "again";
  if (error.code === "42P01" || error.code === "PGRST205") throw new Error("Sign-ups aren't open yet. Please try again later.");
  if (error.code === "P0001") throw new Error("Too many sign-ups from this browser today. Please try again tomorrow.");
  throw new Error("That didn't go through. Please check your answers and try again.");
}

export async function fetchSignups() {
  const { data, error } = await sb.from("beta_signups").select("*").order("created_at", { ascending: false }).limit(2000);
  if (error) throw error;
  return (data ?? []) as Signup[];
}

export async function setSignupStatus(id: string, status: SignupStatus) {
  const { error } = await sb.from("beta_signups").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteSignup(id: string) {
  const { error } = await sb.from("beta_signups").delete().eq("id", id);
  if (error) throw error;
}

/** How many people are waiting for the beta (admin only; 0 for everyone else and before the table exists). */
export async function countNewSignups() {
  const { count, error } = await sb.from("beta_signups").select("id", { count: "exact", head: true }).eq("status", "new");
  if (error) return 0;
  return count ?? 0;
}
