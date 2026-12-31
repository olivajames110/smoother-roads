import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import logoFull from "../assets/logo-full.png";
import beforeAfter from "../assets/beta/locations-before-after.jpg";
import streetGps from "../assets/beta/street-gps.jpg";
import {
  ACTIVITIES,
  GPS_USES,
  CONTROLS,
  EMAIL_OK,
  fetchSignups,
  INTERESTS,
  loadBetaPlaces,
  OWN_PLACES,
  PACKAGING,
  PACKAGING_WHY,
  sendSignup,
  SIM_TIMES,
  TOP_VEHICLES,
  USED_BEFORE,
  VEHICLES,
  type BetaPlace,
  type Signup,
  type SignupForm,
  type Vehicle,
} from "../lib/beta";
import { LocationPick } from "./LocationPick";

const EMPTY: SignupForm = {
  name: "",
  email: "",
  sim_time: "",
  controls: [],
  used_before: "",
  packaging: "",
  packaging_why: "",
  interests: [],
  vehicles_use: [],
  vehicles_top: [],
  gps_other: "",
  vehicles_wish: "",
  locations_explore: [],
  locations_own: "",
  locations_wish: [],
  locations_wish_other: "",
  activities: [],
  note: "",
};

/** The two beta pages share the look of the beta survey: its fonts are loaded only on these pages. */
export function useSurveyFonts() {
  useEffect(() => {
    const id = "sv-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&display=swap";
    document.head.appendChild(link);
  }, []);
}

/** How many of a part's questions have an answer, read from the page: "3 of 5 answered". */
function answered(part: HTMLElement) {
  const qs = Array.from(part.querySelectorAll("fieldset.sv-q"));
  const done = qs.filter(
    (f) =>
      f.querySelector("input:checked, .sv-chip.on") ||
      Array.from(f.querySelectorAll<HTMLInputElement>('input[type="text"], textarea')).some((e) => e.value.trim()),
  ).length;
  return `${done} of ${qs.length} answered`;
}

/** One part of the form. A finished part can be folded away: with the button at its end (which opens the next part), or
 *  by a click on its heading. A folded part keeps its answers and shows how many questions were answered. */
function Part({
  n,
  title,
  lead,
  children,
  open,
  onToggle,
  onNext,
}: {
  n: number;
  title: string;
  lead?: string;
  children: ReactNode;
  open: boolean;
  onToggle: (summary: string) => void;
  onNext?: (summary: string) => void;
}) {
  const el = useRef<HTMLElement>(null);
  const [summary, setSummary] = useState("");
  const fold = (then: (s: string) => void) => {
    const s = el.current ? answered(el.current) : "";
    setSummary(s);
    then(s);
  };
  return (
    <section className={"sv-part" + (open ? "" : " folded")} ref={el} data-part={n}>
      <header>
        <button type="button" className="sv-fold" aria-expanded={open} onClick={() => fold(onToggle)}>
          <span>
            <span className="sv-pn">
              Part {n}
              {!open && summary && <i>{summary}</i>}
            </span>
            <h2>{title}</h2>
          </span>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
            <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && lead && <p>{lead}</p>}
      </header>
      <div className="sv-part-body" hidden={!open}>
        {children}
        {onNext && (
          <div className="sv-next">
            <button type="button" className="sv-btn ghost" onClick={() => fold(onNext)}>
              Done with this part
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function Question({
  n,
  title,
  tag,
  hint,
  required,
  boxed,
  children,
}: {
  boxed?: boolean; // in its own outlined panel, where several questions in a row look alike
  n: number;
  title: string;
  tag: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className={"sv-q" + (boxed ? " boxed" : "")}>
      <legend>
        <span className="sv-qn">{n}</span>
        <span className="sv-qt">
          {title}
          {required && (
            <span className="sv-req" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
        <span className="sv-tag">{tag}</span>
      </legend>
      {hint && <p className="sv-hint">{hint}</p>}
      {children}
    </fieldset>
  );
}

const FOLDER = (
  <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true">
    <path d="M1 3a2 2 0 0 1 2-2h4.2l2 2.2H17a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" fill="currentColor" />
  </svg>
);

/** What an answer means on disk: the Community folder with the mod's folder(s) in it. */
function FolderTree({ folders }: { folders: { name: string; inside: string }[] }) {
  return (
    <span className="sv-tree" role="img" aria-label={"In your Community folder: " + folders.map((f) => f.name).join(", ")}>
      <span className="sv-tree-root">
        {FOLDER}
        Community
      </span>
      {folders.map((f) => (
        <span key={f.name} className="sv-tree-item">
          {FOLDER}
          <code>{f.name}</code>
          <i>{f.inside}</i>
        </span>
      ))}
    </span>
  );
}

/** The survey's answer rows: a real radio or checkbox in a bordered row. */
function Choices<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: {
    id: T;
    label: string;
    hint?: string;
    folders?: { name: string; inside: string }[];
  }[];
  value: T | T[];
  onChange: (id: T) => void;
}) {
  const many = Array.isArray(value);
  return (
    <div className="sv-opts">
      {options.map((o) => (
        <label key={o.id} className="sv-opt">
          <input type={many ? "checkbox" : "radio"} name={name} checked={many ? value.includes(o.id) : value === o.id} onChange={() => onChange(o.id)} />
          <span>
            {o.label}
            {o.hint && <small>{o.hint}</small>}
            {o.folders && <FolderTree folders={o.folders} />}
          </span>
        </label>
      ))}
    </div>
  );
}

/** The vehicles as picture cards; with max, no more than that many can be chosen. */
function VehiclePick({ name, value, onChange, max }: { name: string; value: Vehicle[]; onChange: (v: Vehicle[]) => void; max?: number }) {
  const full = max != null && value.length >= max;
  return (
    <div className="sv-cars">
      {VEHICLES.map((v) => {
        const on = value.includes(v.id);
        return (
          <label key={v.id} className={"sv-car" + (!on && full ? " off" : "")}>
            <img src={v.image} alt="" loading="lazy" />
            <span className="sv-car-text">
              <input
                type="checkbox"
                name={name}
                checked={on}
                disabled={!on && full}
                onChange={() => onChange(on ? value.filter((x) => x !== v.id) : [...value, v.id])}
              />
              <span>
                {v.label}
                <small>{v.model}</small>
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** Top of the form: what is in the beta, with pictures. A part without a picture yet shows where one goes (local dev only). */
interface Shot {
  thumb: string;
  full: string;
  caption: string;
}

/** A picture opened large over the page: arrows (or the arrow keys) step through all of them, Esc or a click outside closes */
function Lightbox({ shots, at, onAt }: { shots: Shot[]; at: number; onAt: (i: number | null) => void }) {
  const shot = shots[at];
  const step = (d: number) => onAt((at + d + shots.length) % shots.length);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onAt(null);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", key);
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = was;
    };
  });
  return (
    <div className="sv-vars sv-light" role="dialog" aria-modal="true" aria-label={shot.caption} onClick={() => onAt(null)}>
      <button type="button" className="sv-light-x" aria-label="Close" autoFocus onClick={() => onAt(null)}>
        ×
      </button>
      <button
        type="button"
        className="sv-light-nav prev"
        aria-label="Previous picture"
        onClick={(e) => {
          e.stopPropagation();
          step(-1);
        }}
      >
        ‹
      </button>
      <figure onClick={(e) => e.stopPropagation()}>
        <img key={shot.full} src={shot.full} alt={shot.caption} />
        <figcaption>
          <strong>{shot.caption}</strong>
          <span>
            {at + 1} of {shots.length}
          </span>
        </figcaption>
      </figure>
      <button
        type="button"
        className="sv-light-nav next"
        aria-label="Next picture"
        onClick={(e) => {
          e.stopPropagation();
          step(1);
        }}
      >
        ›
      </button>
    </div>
  );
}

function WhatYouGet() {
  const parts: { title: string; text: string; shots: Shot[] }[] = [
    {
      title: "6 Free Sport Vehicles",
      text: "Six drivable vehicles built for these roads: a sport bike, a roadster, a rally car, a quad, a three-wheeler and a go-kart that can be swapped mid-drive.",
      shots: VEHICLES.map((v) => ({
        thumb: v.image,
        full: v.large,
        caption: `${v.label}: ${v.model}`,
      })),
    },
    {
      title: "Street GPS With Locations",
      text: "A satnav in a window on the toolbar. Get turn-by-turn directions on a live map, browse every location, place, route and hill climb in the Explore tab, and save your own places and routes to come back to.",
      shots: [{ thumb: streetGps, full: streetGps, caption: "Street GPS" }],
    },
    {
      title: "Improved Terrain & Cities",
      text: "Cities and towns where the broken scanned streets are replaced with a smooth, drivable surface, plus hill climbs like Pikes Peak, Mt. Fuji and Stelvio Pass, smoothed from the base to the top.",
      shots: [
        {
          thumb: beforeAfter,
          full: beforeAfter,
          caption: "Locations: the same street before and after",
        },
      ],
    },
  ];
  const all = parts.flatMap((p) => p.shots);
  // local dev only: ?shot=3 opens that picture straight away, for screenshots
  const [open, setOpen] = useState<number | null>(() => {
    const s = import.meta.env.DEV ? new URLSearchParams(location.search).get("shot") : null;
    return s == null ? null : Number(s);
  });
  return (
    <section className="sv-get" aria-label="What you'll get in this mod">
      <h2>In This Mod, This Is What You'll Get</h2>
      {parts.map((p) => (
        <article key={p.title} className="sv-get-item">
          <div className={"sv-get-pics" + (p.shots.length > 1 ? " many" : "")}>
            {p.shots.map((s) => (
              <button key={s.thumb} type="button" className="sv-get-pic" aria-label={`Enlarge: ${s.caption}`} onClick={() => setOpen(all.indexOf(s))}>
                <img src={s.thumb} alt="" loading="lazy" />
                {p.shots.length > 1 && <span>{s.caption.split(":")[0]}</span>}
              </button>
            ))}
          </div>
          <div>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </div>
        </article>
      ))}
      {/* on the body, so nothing on the page (the form column, the maps) can sit over it */}
      {open != null && createPortal(<Lightbox shots={all} at={open} onAt={setOpen} />, document.body)}
    </section>
  );
}

/** /smoother-roads/beta: sign up for the beta. The dev gets the answers and emails the download. */
export function BetaSignup() {
  useSurveyFonts();
  const [form, setForm] = useState<SignupForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"" | "ok" | "again">("");
  const [tried, setTried] = useState(false);
  const [places, setPlaces] = useState<{
    beta: BetaPlace[];
    wish: BetaPlace[];
  }>({ beta: [], wish: [] });

  useEffect(() => {
    loadBetaPlaces().then(setPlaces, () => {});
  }, []);

  // /beta?view=<id>: the dev looks at one sign-up in the form itself, filled in and read-only. Only an admin can read
  // sign-ups, so for anyone else nothing is found and the note says so.
  const viewId = new URLSearchParams(location.search).get("view");
  const [viewing, setViewing] = useState<Signup | "none" | null>(null);
  const formEl = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!viewId) return;
    fetchSignups()
      .then((rows) => {
        const r = rows.find((x) => x.id === viewId);
        setViewing(r ?? "none");
        if (!r) return;
        // rows from before a column was added have no value for it
        const got = r as unknown as Record<string, unknown>;
        setForm(Object.fromEntries(Object.entries(EMPTY).map(([k, empty]) => [k, got[k] ?? empty])) as unknown as SignupForm);
      })
      .catch(() => setViewing("none"));
  }, [viewId]);
  useEffect(() => {
    if (viewId) formEl.current?.setAttribute("inert", ""); // nothing in it can be changed or sent
  }, [viewId, done]);

  const set = (p: Partial<SignupForm>) => setForm((f) => ({ ...f, ...p }));
  const any = <K extends "controls" | "interests" | "activities">(k: K, id: SignupForm[K][number]) => {
    const list = form[k] as string[];
    set({
      [k]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    } as Partial<SignupForm>);
  };

  // As in the survey: after a one-answer question is clicked with the mouse, the page scrolls so the next question's
  // first answer lands under the mouse (not after a keyboard choice)
  const page = useRef<HTMLDivElement>(null);
  const mouseY = useRef<number | null>(null);
  const toNext = (target: EventTarget) => {
    const y = mouseY.current;
    mouseY.current = null;
    if (!(target instanceof HTMLInputElement) || target.type !== "radio" || y == null) return;
    // after the page has redrawn: an answer can add or remove the question that follows it
    requestAnimationFrame(() => {
      const all = Array.from(page.current?.querySelectorAll("fieldset.sv-q") ?? []);
      const next = all[all.indexOf(target.closest("fieldset.sv-q")!) + 1];
      const el = next?.querySelector("label, .sv-chip, input, textarea");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      page.current?.scrollBy({
        top: r.top + r.height / 2 - y,
        behavior: smooth ? "smooth" : "auto",
      });
    });
  };

  // "Why three folders?" / "Why one folder?": a click on a reason adds it to the text (a second click takes it out again)
  const why = PACKAGING_WHY[form.packaging];
  // no "why" question until three folders or one folder is chosen, and none for No preference
  const parts = () =>
    form.packaging_why
      .split(/\s*[.;]\s+|\s*\n+\s*/)
      .map((s) => s.trim().replace(/\.$/, ""))
      .filter(Boolean);
  const hasReason = (r: string) => parts().some((p) => p.toLowerCase() === r.toLowerCase());
  const toggleReason = (r: string) => {
    const list = hasReason(r) ? parts().filter((p) => p.toLowerCase() !== r.toLowerCase()) : [...parts(), r];
    set({
      packaging_why: list.length ? (list.join(". ") + ".").slice(0, 500) : "",
    });
  };

  const nameOk = form.name.trim().length > 0;
  const emailOk = EMAIL_OK.test(form.email.trim());
  const packOk = form.packaging !== "";
  const base = import.meta.env.BASE_URL;

  const submit = () => {
    if (viewId) return;
    setTried(true);
    if (!nameOk || !emailOk) {
      setFolded((f) => f.filter((x) => x !== 1)); // the name and email are in part 1
      document.querySelector(".sv")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!packOk) {
      setFolded((f) => f.filter((x) => x !== LAST_PART)); // the packaging question is in the last part
      requestAnimationFrame(() => page.current?.querySelector(`[data-part="${LAST_PART}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
      return;
    }
    if (busy) return;
    setError("");
    setBusy(true);
    sendSignup(form)
      .then((r) => {
        setDone(r);
        document.querySelector(".sv")?.scrollTo({ top: 0 });
      })
      .catch((e: Error) => setError(e.message || "That didn't go through. Please try again."))
      .finally(() => setBusy(false));
  };

  // parts that are folded away (see Part); the last part has no "Done with this part": the Sign up button follows it
  const [folded, setFolded] = useState<number[]>([]);
  const LAST_PART = 4;
  const fold = (n: number) => ({
    open: !folded.includes(n),
    onToggle: () => setFolded((f) => (f.includes(n) ? f.filter((x) => x !== n) : [...f, n])),
    onNext:
      n < LAST_PART
        ? () => {
            setFolded((f) => [...f.filter((x) => x !== n && x !== n + 1), n]);
            // once the part has folded, bring the next one to the top
            requestAnimationFrame(() => page.current?.querySelector(`[data-part="${n + 1}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
          }
        : undefined,
  });

  // questions are numbered in the order they show (some only show after an answer)
  let shown = 0;
  const q = () => ++shown;
  const own = form.locations_explore.includes(OWN_PLACES);

  return (
    <div className="sv" ref={page}>
      <main className={"sv-wrap" + (done ? "" : " split")}>
        <div className="sv-top">
          {done ? (
            <>
              <a className="sv-home" href={base}>
                Smoother Roads
              </a>
              <h1>{done === "ok" ? "You're on the list" : "You're already on the list"}</h1>
            </>
          ) : (
            <div className="sv-head">
              <div>
                <a className="sv-home" href={base}>
                  Smoother Roads
                </a>
                <h1>Smoother Roads beta sign-up</h1>
                <p>
                  The beta is an early copy of Smoother Roads 1.0.0. One download gives you everything below: the new free vehicles, Street GPS and the
                  locations. Sign up and I'll email it to you.
                </p>
              </div>
              <div className="sv-cat-box">
                <img className="sv-cat" src={logoFull} alt="" />
              </div>
            </div>
          )}
          {done ? (
            <>
              <p>
                {done === "ok"
                  ? "Thank you for signing up. I'll email the beta download to "
                  : "This email address was signed up before. The beta download goes to "}
                <b>{form.email.trim()}</b>.
              </p>
              <div className="sv-box">
                <h2>What happens next</h2>
                <p>The email comes from me personally, so it can take a little while. Check your spam folder too.</p>
              </div>
              <div className="sv-send">
                <a className="sv-btn" href={base}>
                  See where you can drive
                </a>
              </div>
            </>
          ) : (
            <WhatYouGet />
          )}
        </div>

        {!done && (
          <form
            ref={formEl}
            className={"sv-form" + (viewId ? " viewing" : "")}
            noValidate
            onMouseDown={(e) => (mouseY.current = e.clientY)}
            onKeyDown={() => (mouseY.current = null)}
            onChange={(e) => toNext(e.target)}
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {viewId && (
              <div className="sv-viewing">
                {viewing == null ? (
                  "Loading the sign-up…"
                ) : viewing === "none" ? (
                  "This sign-up couldn't be loaded. Sign in on the Beta sign-ups page first, then open it from there."
                ) : (
                  <>
                    <strong>{viewing.name}'s answers</strong>, as filled in on{" "}
                    {new Date(viewing.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Read-only.
                  </>
                )}
              </div>
            )}
            <Part n={1} {...fold(1)} title="About you">
              <Question n={q()} title="Your name or handle" tag="Required" required>
                <input type="text" maxLength={60} autoComplete="nickname" value={form.name} onChange={(e) => set({ name: e.target.value })} />
                {tried && !nameOk && <p className="sv-err">Please enter a name or handle.</p>}
              </Question>
              <Question n={q()} title="Your email" tag="Required" required hint="Only used to send you the beta. It is never shown on the site or shared.">
                <input
                  type="text"
                  inputMode="email"
                  maxLength={200}
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => set({ email: e.target.value })}
                />
                {tried && !emailOk && <p className="sv-err">Please enter a valid email address. The download is sent there.</p>}
              </Question>
              <Question n={q()} title="What do you drive with?" tag="Choose any">
                <Choices name="controls" options={CONTROLS} value={form.controls} onChange={(id) => any("controls", id)} />
              </Question>
              <Question n={q()} title="Have you used Smoother Roads before?" tag="Choose one">
                <Choices name="used_before" options={USED_BEFORE} value={form.used_before} onChange={(id) => set({ used_before: id })} />
              </Question>
              <Question n={q()} title="How long have you used Microsoft Flight Simulator 2024?" tag="Choose one">
                <Choices name="sim_time" options={SIM_TIMES} value={form.sim_time} onChange={(id) => set({ sim_time: id })} />
              </Question>
            </Part>

            <Part n={2} {...fold(2)} title="What you'll use">
              <Question n={q()} title="Which parts of the mod do you plan on using?" tag="Choose any">
                <Choices
                  name="interests"
                  options={INTERESTS}
                  value={form.interests}
                  onChange={(id) => {
                    // un-ticking Street GPS takes its follow-up answers with it
                    if (id === "gps" && form.interests.includes("gps"))
                      set({
                        interests: form.interests.filter((x) => x !== "gps"),
                        activities: form.activities.filter((x) => !GPS_USES.some((g) => g.id === x)),
                      });
                    else any("interests", id);
                  }}
                />
              </Question>
              {form.interests.includes("gps") && (
                <Question n={q()} title="What do you plan on using Street GPS for?" tag="Choose any">
                  <Choices name="gps_uses" options={GPS_USES} value={form.activities} onChange={(id) => any("activities", id)} />
                  {form.activities.includes("gps-other") && (
                    <textarea
                      className="sv-other"
                      rows={2}
                      maxLength={500}
                      autoFocus
                      aria-label="What else would you use Street GPS for?"
                      placeholder="What else would you use it for?"
                      value={form.gps_other}
                      onChange={(e) => set({ gps_other: e.target.value })}
                    />
                  )}
                </Question>
              )}
              <Question n={q()} title="Which activities interest you the most?" tag="Choose any">
                <Choices name="activities" options={ACTIVITIES} value={form.activities} onChange={(id) => any("activities", id)} />
              </Question>
              <Question n={q()} title="Which vehicles are you most likely going to use?" tag="Choose any">
                <VehiclePick name="vehicles_use" value={form.vehicles_use} onChange={(v) => set({ vehicles_use: v })} />
              </Question>
              <Question
                n={q()}
                title="Which are you most excited to try?"
                tag={`Up to ${TOP_VEHICLES}`}
                hint={`Your top ${TOP_VEHICLES}, in no particular order.`}
              >
                <VehiclePick name="vehicles_top" max={TOP_VEHICLES} value={form.vehicles_top} onChange={(v) => set({ vehicles_top: v })} />
              </Question>
              <Question n={q()} title="Any other vehicles you'd like to see in the future?" tag="Free text">
                <textarea rows={2} maxLength={500} value={form.vehicles_wish} onChange={(e) => set({ vehicles_wish: e.target.value })} />
              </Question>
            </Part>

            <Part n={3} {...fold(3)} title="Locations" lead="Click a dot on the map or a name under it.">
              <Question boxed n={q()} title="Which locations do you expect to explore?" tag="Choose any" hint="These are the locations in the beta.">
                <LocationPick
                  label="Locations you expect to explore"
                  places={places.beta}
                  value={form.locations_explore}
                  onChange={(v) => set({ locations_explore: v })}
                />
                <div className="sv-opts sv-own">
                  <h4>Not on the list?</h4>
                  <label className="sv-opt">
                    <input
                      type="checkbox"
                      checked={own}
                      onChange={() =>
                        set({
                          locations_explore: own ? form.locations_explore.filter((x) => x !== OWN_PLACES) : [...form.locations_explore, OWN_PLACES],
                        })
                      }
                    />
                    <span>
                      Places of my own
                      <small>Somewhere that isn't one of these locations: my home town, a favorite road.</small>
                    </span>
                  </label>
                  {own && (
                    <div className="sv-own-more">
                      <h5>If you don't mind sharing, what type of places?</h5>
                      <p className="sv-hint">
                        Keep it general, like “the town I grew up in” or “a coast road I know”. Please don't give your address or anyone else's. If you wouldn't
                        post it on a public forum for privacy reasons, don't tell me either.
                      </p>
                      <textarea
                        rows={2}
                        maxLength={500}
                        autoFocus
                        aria-label="What type of places?"
                        value={form.locations_own}
                        onChange={(e) => set({ locations_own: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </Question>
              <Question
                boxed
                n={q()}
                title="Which locations do you wish to see in the future?"
                tag="Add any"
                hint="Start typing and pick a place from the suggestions. Add as many as you like."
              >
                <LocationPick
                  search
                  label="Locations you wish to see"
                  places={places.wish}
                  value={form.locations_wish}
                  onChange={(v) => set({ locations_wish: v })}
                  custom={form.locations_wish_other ? form.locations_wish_other.split("; ") : []}
                  onCustom={(v) => set({ locations_wish_other: v.join("; ").slice(0, 500) })}
                />
              </Question>
            </Part>

            <Part
              n={4}
              {...fold(4)}
              title="How the mod should be offered"
              lead="1.0.0 will have locations, Street GPS and vehicles. I haven't decided how to package them."
            >
              <Question n={q()} title="Which would you prefer?" tag="Required" required>
                {/* a different answer starts its "why" again: the suggested reasons belong to one answer */}
                <Choices name="packaging" options={PACKAGING} value={form.packaging} onChange={(id) => set({ packaging: id, packaging_why: "" })} />
                {tried && !packOk && <p className="sv-err">Please choose one. “No preference” is fine.</p>}
              </Question>
              {why && (
                <Question n={q()} title={why.title} tag="Pick or write">
                  {why && (
                    <div className="sv-chips" role="group" aria-label="Add to your answer">
                      {why.reasons.map((r) => (
                        <button
                          key={r}
                          type="button"
                          className={"sv-chip" + (hasReason(r) ? " on" : "")}
                          aria-pressed={hasReason(r)}
                          onClick={() => toggleReason(r)}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                  <textarea rows={3} maxLength={500} value={form.packaging_why} onChange={(e) => set({ packaging_why: e.target.value })} />
                </Question>
              )}
              <Question n={q()} title="Anything else?" tag="Free text">
                <textarea rows={3} maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
              </Question>
            </Part>

            <div className="sv-send" hidden={!!viewId}>
              <button className="sv-btn" disabled={busy || !!viewId}>
                {busy ? "Sending…" : "Sign up for the beta"}
              </button>
              <p className={error || (tried && (!nameOk || !emailOk || !packOk)) ? "sv-err" : ""}>
                {error ||
                  (tried && (!nameOk || !emailOk)
                    ? "Please fill in your name and a valid email first."
                    : tried && !packOk
                      ? "Please answer “Which would you prefer?” first."
                      : "I'll email the download to the address above.")}
              </p>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
