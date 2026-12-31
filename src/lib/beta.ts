import atc from "../assets/beta/honda-atc250es-big-red.jpg";
import atv from "../assets/beta/yamaha-bear-tracker-250.jpg";
import goKart from "../assets/beta/honda-odyssey.jpg";
import rallyCar from "../assets/beta/subaru-wrx.jpg";
import roadster from "../assets/beta/ducati-scrambler.jpg";
import sportBike from "../assets/beta/ducati-panigale.jpg";
import atcLarge from "../assets/beta/honda-atc250es-big-red-large.jpg";
import atvLarge from "../assets/beta/yamaha-bear-tracker-250-large.jpg";
import goKartLarge from "../assets/beta/honda-odyssey-large.jpg";
import rallyCarLarge from "../assets/beta/subaru-wrx-large.jpg";
import roadsterLarge from "../assets/beta/ducati-scrambler-large.jpg";
import sportBikeLarge from "../assets/beta/ducati-panigale-large.jpg";
import { loadAreas } from "./data";
import { centerOf } from "./geo";
import { ensureVisitor, sb } from "./supabase";

// Beta sign-ups (supabase/038_beta_signups.sql): the form at /smoother-roads/beta adds a row; only the admin reads them
// (/smoother-roads/beta-requests) and emails the beta download by hand.

export type SimTime = "" | "under-1-month" | "1-6-months" | "over-6-months";
export type Control = "wheel" | "controller" | "keyboard" | "stick";
export type UsedBefore = "" | "no" | "locations" | "locations-gps";
export type Packaging = "" | "one" | "three" | "no-preference";
export type Interest = "locations" | "gps" | "vehicles";
export type Vehicle = "sport-bike" | "roadster" | "rally-car" | "atv" | "atc" | "go-kart";
export type Activity = "places" | "routes" | "hill-climbs" | "circuits" | "rallies" | "free-drive" | "own-places" | "own-routes" | "gps-nav" | "gps-other"; // the last three: what Street GPS is for (supabase/042, 043)
export type RoadType = "city" | "suburbs" | "mountain" | "winding" | "scenic";
export type PlayFrequency = "" | "daily" | "few-a-week" | "weekly" | "few-a-month" | "rarely";
export type SignupStatus = "new" | "sent";

export interface SignupForm {
  name: string;
  email: string;
  sim_time: SimTime;
  play_frequency: PlayFrequency; // how often they play the sim (supabase/048)
  controls: Control[];
  used_before: UsedBefore;
  packaging: Packaging;
  packaging_why: string;
  interests: Interest[];
  vehicles_use: Vehicle[]; // most likely to use (supabase/039_beta_signup_vehicles.sql)
  vehicles_top: Vehicle[]; // most excited to try: up to 3, no order
  // supabase/040_beta_signup_locations.sql
  gps_other: string; // their own words when "Other" is ticked for Street GPS (supabase/044)
  vehicles_wish: string; // other vehicles they would like to see
  locations_explore: string[]; // area ids they expect to explore; OWN_PLACES = places of their own
  locations_own: string; // what type of places those are
  locations_wish: string[]; // area ids they wish for in the future
  locations_wish_other: string; // places typed into the search that are not on the site, separated by ", "
  activities: Activity[]; // supabase/041_beta_signup_activities.sql
  road_types: RoadType[]; // the kind of roads they most like to drive (supabase/046)
  note: string;
}

export interface Signup extends SignupForm {
  id: string;
  status: SignupStatus;
  created_at: string;
}

export const PLAY_FREQUENCIES: { id: PlayFrequency; label: string }[] = [
  { id: "daily", label: "Most days" },
  { id: "few-a-week", label: "A few times a week" },
  { id: "weekly", label: "About once a week" },
  { id: "few-a-month", label: "A few times a month" },
  { id: "rarely", label: "Less often" },
];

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

// folders: what the player would see in the Community folder (drawn as a small folder tree on the form);
// inside: what a folder holds, shown dimmed after its name
export const PACKAGING: { id: Packaging; label: string; hint: string; folders?: { name: string; inside: string }[] }[] = [
  { id: "three", label: "Three folders", hint: "The zip holds three folders. Drag all three into Community, or only the parts you want.",
    folders: [
      { name: "smoother-roads-locations", inside: "every location" },
      { name: "smoother-roads-gps", inside: "Street GPS" },
      { name: "smoother-roads-vehicles-sport", inside: "the vehicles" },
    ],
  },
  { id: "one", label: "One folder", hint: "The zip holds one folder with everything in it. One thing to drag into Community.",
    folders: [{ name: "smoother-roads", inside: "every location, Street GPS and the vehicles" }],
  },
  { id: "no-preference", label: "No preference", hint: "" },
];

// "Why three folders?" / "Why one folder?": reasons to click, added to the free text
export const PACKAGING_WHY: Partial<Record<Packaging, { title: string; reasons: string[] }>> = {
  three: {
    title: "Why three folders?",
    reasons: ["I only want some of the parts", "Saves disk space", "Smaller updates", "Easier to remove one part", "I already have vehicles", "I don't need the GPS"],
  },
  one: {
    title: "Why one folder?",
    reasons: ["Simpler install", "One thing to update", "I want everything anyway", "Less clutter in Community", "Nothing to forget"],
  },
};

export const INTERESTS: { id: Interest; label: string }[] = [
  { id: "vehicles", label: "Vehicles" },
  { id: "locations", label: "Locations (smoothed roads)" },
  { id: "gps", label: "Street GPS" },
];

// The vehicles of the pack: the type is the label, the real model goes under it (pictures: SmootherRoadsVehicles/images/thumbnails)
export const VEHICLES: { id: Vehicle; label: string; model: string; image: string; large: string }[] = [
  { id: "sport-bike", label: "Sport bike", model: "Ducati Panigale", image: sportBike, large: sportBikeLarge },
  { id: "roadster", label: "Roadster", model: "Ducati Scrambler", image: roadster, large: roadsterLarge },
  { id: "rally-car", label: "Rally car", model: "2015 Subaru WRX", image: rallyCar, large: rallyCarLarge },
  { id: "atv", label: "4-Wheel ATV", model: "2004 Yamaha Bear Tracker 250", image: atv, large: atvLarge },
  { id: "atc", label: "3-Wheel ATC", model: "1985 Honda ATC 250ES Big Red", image: atc, large: atcLarge },
  { id: "go-kart", label: "Go-kart", model: "1984 Honda Odyssey", image: goKart, large: goKartLarge },
];
export const TOP_VEHICLES = 3;

// What there is to do in the mod (the Street GPS lists), each with a line saying what it means
export const ACTIVITIES: { id: Activity; label: string; hint: string }[] = [
  { id: "places", label: "Places", hint: "Landmarks and spots worth visiting, already picked out and saved for you in every location. Choose one in Street GPS, then teleport there or get directions." },
  { id: "routes", label: "Routes", hint: "Hand-picked short drives with a start and an end, set at the best time of day." },
  { id: "hill-climbs", label: "Hill Climbs", hint: "One mountain road, smooth from the base to the top, like Pikes Peak, Mt. Fuji and Stelvio Pass." },
  { id: "circuits", label: "Circuits", hint: "Race tracks to lap, like Laguna Seca." },
  { id: "rallies", label: "Rally Stages", hint: "Fast point-to-point runs on narrow roads, like Ouninpohja in Finland." },
  { id: "free-drive", label: "Free driving", hint: "No plan: spawn in a town or city and drive wherever you like." },
];
// Asked only when Street GPS is ticked; stored in the same column as the activities
export const GPS_USES: { id: Activity; label: string; hint: string }[] = [
  { id: "gps-nav", label: "Turn-by-turn navigation", hint: "Pick a destination and follow the directions on the live map." },
  { id: "own-places", label: "Saving locations", hint: "Save any spot you find as a favorite, then come back to it with one click." },
  { id: "own-routes", label: "Creating routes", hint: "Set your own start and end, and drive it with turn-by-turn directions." },
  { id: "gps-other", label: "Other", hint: "" },
];

// The kind of road they most like to drive: tells which locations to build next
export const ROAD_TYPES: { id: RoadType; label: string }[] = [
  { id: "city", label: "City streets" },
  { id: "suburbs", label: "Suburbs and small towns" },
  { id: "mountain", label: "Mountain roads and hill climbs" },
  { id: "winding", label: "Winding country roads" },
  { id: "scenic", label: "Scenic nature and coast" },
];

// ---- locations on the form ----
export interface BetaPlace {
  id: string;
  name: string; // "Tokyo, Japan"
  short: string; // "Tokyo"
  country: string;
  lat: number;
  lon: number;
}

/** In locations_explore: "places of my own", not one of the listed locations. */
export const OWN_PLACES = "own";

// The locations of the beta, by a piece of the area's name on the site (the ones that passed the load test of 2026-12-30,
// plus San Diego and Las Vegas). Every other area on the site (requested, in progress, being reworked) is a "wish".
const IN_BETA = [
  "tulsa", "winslow", "copenhagen", "geelong", "denver", "osaka", "montreal", "tokyo", "odawara", "edmonton", "pikes peak",
  "courchevel", "mount fuji", "mount washington", "revelstoke", "quebec", "québec", "vesuvius", "sept-iles", "sept-îles",
  "cypress", "nuuk", "uummannaq", "san diego", "las vegas", "amalfi", "stelvio", "laguna seca", "ouninpohja",
];
// Beta locations that may not be on the site's list yet (new in 0.6.7): added unless an area with that name piece exists
const NEW_IN_BETA: (BetaPlace & { match: string })[] = [
  { match: "quebec", id: "quebec-city-qc", name: "Quebec City, QC", short: "Quebec City", country: "Canada", lat: 46.8093, lon: -71.2084 },
  { match: "downtown", id: "edmonton-downtown-ab", name: "Edmonton, AB (downtown)", short: "Edmonton (downtown)", country: "Canada", lat: 53.5425, lon: -113.4961 },
  { match: "revelstoke", id: "mount-revelstoke-bc", name: "Mount Revelstoke, BC", short: "Mount Revelstoke", country: "Canada", lat: 51.0054, lon: -118.1981 },
  { match: "cypress", id: "cypress-bowl-bc", name: "Cypress Bowl Road, BC", short: "Cypress Bowl Road", country: "Canada", lat: 49.3467, lon: -123.1931 },
  { match: "nuuk", id: "nuuk-greenland", name: "Nuuk, Greenland", short: "Nuuk", country: "Greenland", lat: 64.1814, lon: -51.6941 },
  { match: "denver", id: "denver-co", name: "Denver, CO", short: "Denver", country: "United States", lat: 39.7392, lon: -104.9903 },
  { match: "laguna seca", id: "laguna-seca-ca", name: "Laguna Seca, CA", short: "Laguna Seca", country: "United States", lat: 36.5841, lon: -121.7535 },
  { match: "ouninpohja", id: "ouninpohja-finland", name: "Ouninpohja, Finland", short: "Ouninpohja", country: "Finland", lat: 61.74, lon: 24.95 },
  { match: "amalfi", id: "amalfi-coast-italy", name: "Amalfi Coast, Italy", short: "Amalfi Coast", country: "Italy", lat: 40.6333, lon: 14.6029 },
  { match: "stelvio", id: "stelvio-pass-italy", name: "Stelvio Pass, Italy", short: "Stelvio Pass", country: "Italy", lat: 46.5287, lon: 10.4531 },
  { match: "uummannaq", id: "uummannaq-greenland", name: "Uummannaq, Greenland", short: "Uummannaq", country: "Greenland", lat: 70.6747, lon: -52.1264 },
];

let placesJob: Promise<{ beta: BetaPlace[]; wish: BetaPlace[] }> | undefined;

/** The site's areas, split into the beta's locations and the ones still wished for. */
export function loadBetaPlaces() {
  placesJob ??= loadAreas().then((areas) => {
    const beta: BetaPlace[] = [];
    const wish: BetaPlace[] = [];
    // the same place can be on the site twice (the published list and an older request): one name, one entry
    const seen = new Set<string>();
    const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    for (const a of areas) {
      if (a.hidden || a.local || a.status === "unable") continue;
      const [lat, lon] = centerOf(a.shape);
      const name = a.name.toLowerCase();
      // "Edmonton, AB (south)" keeps its bracket: there are two Edmontons
      const first = a.name.split(",")[0];
      const bracket = a.name.match(/\(.+\)/)?.[0];
      // a road number in the name ("Amalfi Coast Highway (SS163)") is dropped; any other bracket is added once
      const short = name.includes("amalfi") ? "Amalfi Coast" : first + (bracket && !first.includes(bracket) ? " " + bracket : "");
      if (seen.has(plain(short))) continue;
      seen.add(plain(short));
      (IN_BETA.some((k) => name.includes(k)) ? beta : wish).push({ id: a.id, name: a.name, short, country: a.country || "Other", lat, lon });
    }
    for (const { match, ...p } of NEW_IN_BETA) if (!beta.some((b) => b.name.toLowerCase().includes(match))) beta.push(p);
    // one Edmonton on the form (Jim, 2026-12-31), whichever of the site's Edmonton areas there are: the downtown one's spot
    const ed = beta.filter((b) => plain(b.short).startsWith("edmonton"));
    if (ed.length) {
      const at = beta.indexOf(ed[0]);
      const one = { id: "edmonton-ab", name: "Edmonton, AB", short: "Edmonton", country: "Canada", lat: 53.5425, lon: -113.4961 };
      return { beta: beta.flatMap((b, n) => (n === at ? [one] : ed.includes(b) ? [] : [b])), wish };
    }
    return { beta, wish };
  });
  return placesJob;
}

export const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Adds the sign-up. "again" = this email address is already on the list (nothing was changed). */
export async function sendSignup(form: SignupForm): Promise<"ok" | "again"> {
  await ensureVisitor();
  const { error } = await sb.from("beta_signups").insert({
    ...form,
    name: form.name.trim(),
    email: form.email.trim(),
    packaging_why: form.packaging_why.trim(),
    gps_other: form.activities.includes("gps-other") ? form.gps_other.trim() : "",
    vehicles_wish: form.vehicles_wish.trim(),
    locations_own: form.locations_explore.includes(OWN_PLACES) ? form.locations_own.trim() : "",
    locations_wish_other: form.locations_wish_other.trim(),
    note: form.note.trim(),
  });
  if (!error) return "ok";
  if (error.code === "23505") return "again";
  if (error.code === "42P01" || error.code === "PGRST205") throw new Error("Sign-ups aren't open yet. Please try again later.");
  if (error.code === "P0001") throw new Error("Too many sign-ups from this browser today. Please try again tomorrow.");
  throw new Error("That didn't go through. Please check your answers and try again.");
}

// Local dev only (?demo, like the home page's sample data): sample sign-ups, so the admin list can be seen without signing in
export const BETA_DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has("demo");
const DEMO_ROWS: Signup[] = [
  { id: "1", name: "RallyFan88", email: "rallyfan88@example.com", sim_time: "over-6-months", play_frequency: "", controls: ["wheel"], used_before: "locations-gps", packaging: "three", packaging_why: "I only want the vehicles and the GPS, my drive is nearly full.", interests: ["vehicles", "gps"], vehicles_use: ["rally-car", "sport-bike"], vehicles_top: ["rally-car", "go-kart", "atc"], gps_other: "", vehicles_wish: "A pickup truck", locations_explore: ["tokyo-japan", "own"], locations_own: "My home town in Ohio", locations_wish: ["rome-italy"], locations_wish_other: "Lisbon", activities: ["hill-climbs", "routes"], road_types: ["mountain", "winding"], note: "", status: "new", created_at: new Date(Date.now() - 36e5).toISOString() },
  { id: "2", name: "Mika", email: "mika@example.com", sim_time: "1-6-months", play_frequency: "", controls: ["controller", "keyboard"], used_before: "no", packaging: "one", packaging_why: "", interests: ["locations"], vehicles_use: ["atv"], vehicles_top: ["atv"], gps_other: "", vehicles_wish: "", locations_explore: ["tokyo-japan", "osaka-japan"], locations_own: "", locations_wish: ["rome-italy", "athens-greece"], locations_wish_other: "", activities: ["places"], road_types: ["city"], note: "Looking forward to Tokyo at night.", status: "new", created_at: new Date(Date.now() - 2 * 864e5).toISOString() },
  { id: "3", name: "Dan", email: "dan@example.com", sim_time: "", play_frequency: "", controls: [], used_before: "locations", packaging: "one", packaging_why: "", interests: [], vehicles_use: [], vehicles_top: [], gps_other: "", vehicles_wish: "", locations_explore: [], locations_own: "", locations_wish: [], locations_wish_other: "", activities: [], road_types: [], note: "", status: "sent", created_at: new Date(Date.now() - 5 * 864e5).toISOString() },
];

export async function fetchSignups() {
  if (BETA_DEMO) return DEMO_ROWS;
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
