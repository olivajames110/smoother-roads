import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { amAdmin, signIn } from "../lib/comments";
import { ago } from "../lib/format";
import {
  ACTIVITIES,
  GPS_USES,
  BETA_DEMO,
  CONTROLS,
  deleteSignup,
  fetchSignups,
  INTERESTS,
  loadBetaPlaces,
  OWN_PLACES,
  PACKAGING,
  setSignupStatus,
  SIM_TIMES,
  USED_BEFORE,
  VEHICLES,
  type Signup,
  type SignupStatus,
} from "../lib/beta";
import { AdminShell, Stat } from "./AdminNav";
import { useSurveyFonts } from "./BetaSignup";

type Filter = SignupStatus | "all";

/** One sign-up, question by question in the form's order and wording; a question left blank shows a dash. */
function FullAnswers({ r, place, onClose }: { r: Signup; place: (id: string) => string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const acts = r.activities ?? [];
  const many = <T extends string>(list: { id: T; label: string }[], ids: T[] | undefined) =>
    (ids ?? []).filter((x) => list.some((o) => o.id === x)).map((x) => labelOf(list, x)).join(", ");
  const explore = r.locations_explore ?? [];
  const parts: { title: string; rows: [string, string | undefined][] }[] = [
    {
      title: "About you",
      rows: [
        ["Your name or handle", r.name],
        ["Your email", r.email],
        ["What do you drive with?", many(CONTROLS, r.controls)],
        ["Have you used Smoother Roads before?", r.used_before && labelOf(USED_BEFORE, r.used_before)],
        ["How long have you used Microsoft Flight Simulator 2024?", r.sim_time && labelOf(SIM_TIMES, r.sim_time)],
      ],
    },
    {
      title: "What you'll use",
      rows: [
        ["Which parts of the mod do you plan on using?", many(INTERESTS, r.interests)],
        ["What do you plan on using Street GPS for?", [many(GPS_USES, acts), r.gps_other && "“" + r.gps_other + "”"].filter(Boolean).join(": ")],
        ["Which activities interest you the most?", many(ACTIVITIES, acts)],
        ["Which vehicles are you most likely going to use?", many(VEHICLES, r.vehicles_use)],
        ["Which are you most excited to try?", many(VEHICLES, r.vehicles_top)],
        ["Any other vehicles you'd like to see in the future?", r.vehicles_wish],
      ],
    },
    {
      title: "Locations",
      rows: [
        ["Which locations do you expect to explore?", explore.map(place).join(", ")],
        ["If you don't mind sharing, what type of places?", r.locations_own],
        ["Which locations do you wish to see in the future?", [...(r.locations_wish ?? []).map(place), ...(r.locations_wish_other ? r.locations_wish_other.split("; ") : [])].join(" · ")],
      ],
    },
    {
      title: "How the mod should be offered",
      rows: [
        ["Which would you prefer?", r.packaging && labelOf(PACKAGING, r.packaging)],
        ["Why?", r.packaging_why],
        ["Anything else?", r.note],
      ],
    },
  ];
  return createPortal(
    <div className="sv-vars bq-full" role="dialog" aria-modal="true" aria-label={"Full answers of " + r.name} onClick={onClose}>
      <div className="bq-full-box" onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h2>{r.name}</h2>
            <p>
              {r.email} · signed up {new Date(r.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
              {r.status === "sent" ? "beta sent" : "waiting"}
            </p>
          </div>
          <button type="button" className="bq-full-x" aria-label="Close" autoFocus onClick={onClose}>
            ×
          </button>
        </header>
        {parts.map((p) => (
          <section key={p.title}>
            <h3>{p.title}</h3>
            <dl>
              {p.rows.map(([q, a]) => (
                <div key={q} className={a ? "" : "blank"}>
                  <dt>{q}</dt>
                  <dd>{a || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}

const labelOf = <T extends string>(list: { id: T; label: string }[], id: T) => list.find((o) => o.id === id)?.label ?? "";

function SignIn({ onDone }: { onDone: () => Promise<boolean> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="admin admin-login"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        setBusy(true);
        signIn(email, password)
          .then(onDone)
          .then((ok) => {
            if (!ok) setError("Signed in, but this account isn't an admin.");
          })
          .catch((err: Error) => setError(err.message || "Couldn't sign in"))
          .finally(() => setBusy(false));
      }}
    >
      <h1>Beta sign-ups</h1>
      <input className="input" type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input
        className="input"
        type="password"
        placeholder="Password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button className="btn cyan" disabled={!email || !password || busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      {error && <p className="admin-err">{error}</p>}
    </form>
  );
}

/** /smoother-roads/beta-requests: the admin's list of beta sign-ups. Email the download, then mark the row "Sent". */
export function BetaRequests() {
  useSurveyFonts();
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [rows, setRows] = useState<Signup[]>([]);
  const [filter, setFilter] = useState<Filter>("new");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  // area id -> name, for the locations people picked on the form
  const [placeName, setPlaceName] = useState(new Map<string, string>());

  useEffect(() => {
    loadBetaPlaces().then(
      (p) => setPlaceName(new Map([...p.beta, ...p.wish].map((x) => [x.id, x.short]))),
      () => {},
    );
  }, []);
  const place = (id: string) => (id === OWN_PLACES ? "Places of their own" : (placeName.get(id) ?? id));
  // the most picked locations of one answer, for a chart
  const topPlaces = (pick: (r: Signup) => string[] | undefined) => {
    const n = new Map<string, number>();
    for (const r of rows) for (const id of pick(r) ?? []) n.set(id, (n.get(id) ?? 0) + 1);
    const list = [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const top = Math.max(1, ...list.map((x) => x[1]));
    return list.map(([id, count]) => ({ id, label: place(id), n: count, pct: Math.round((100 * count) / top) }));
  };

  // the sign-up whose full answers are open (local dev: ?full=1 opens that sample row, for screenshots)
  const [full, setFull] = useState(() => (import.meta.env.DEV && new URLSearchParams(location.search).get("full")) || "");
  const refresh = async () => {
    const ok = BETA_DEMO || (await amAdmin());
    setAdmin(ok);
    if (ok) setRows(await fetchSignups());
    setReady(true);
    return ok;
  };

  useEffect(() => {
    refresh().catch((e: Error) => {
      setError(e.message || "Couldn't load the sign-ups");
      setReady(true);
    });
  }, []);

  const run = (job: Promise<unknown>) => {
    setError("");
    return job.then(refresh).catch((e: Error) => setError(e.message || "That didn't work"));
  };

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 1500);
  };

  const counts = useMemo(() => ({ all: rows.length, new: rows.filter((r) => r.status === "new").length, sent: rows.filter((r) => r.status === "sent").length }), [rows]);
  const shown = useMemo(() => rows.filter((r) => filter === "all" || r.status === filter), [rows, filter]);
  // the question the sign-up exists for: one folder or three
  const tally = useMemo(() => {
    const answered = rows.filter((r) => r.packaging);
    return PACKAGING.map((p) => {
      const n = answered.filter((r) => r.packaging === p.id).length;
      return { ...p, n, pct: answered.length ? Math.round((100 * n) / answered.length) : 0 };
    });
  }, [rows]);

  // how often each answer of a "choose any" question was picked, most picked first
  const tallyOf = <T extends string>(list: { id: T; label: string }[], pick: (r: Signup) => T[] | undefined) => {
    const out = list.map((o) => ({ ...o, n: rows.filter((r) => (pick(r) ?? []).includes(o.id)).length }));
    const top = Math.max(1, ...out.map((o) => o.n));
    return out.map((o) => ({ ...o, pct: Math.round((100 * o.n) / top) })).sort((a, b) => b.n - a.n);
  };

  if (!ready) return <div className="sv sv-wait">Loading…</div>;
  if (!admin) return <SignIn onDone={refresh} />;

  const base = import.meta.env.BASE_URL;
  const waiting = rows.filter((r) => r.status === "new").map((r) => r.email);

  const answered = tally.reduce((n, x) => n + x.n, 0);
  const lead3 = tally.find((x) => x.id === "three")!;
  const lead1 = tally.find((x) => x.id === "one")!;
  const charts: { title: string; note: string; bars: { id: string; label: string; n: number; pct: number }[]; share?: boolean }[] = [
    { title: "One folder or three", note: `${answered} answers`, bars: tally, share: true },
    { title: "Parts they plan to use", note: "Choose any", bars: tallyOf(INTERESTS, (r) => r.interests) },
    { title: "Activities that interest them", note: "Choose any", bars: tallyOf(ACTIVITIES, (r) => r.activities) },
    { title: "What Street GPS is for", note: "Choose any", bars: tallyOf(GPS_USES, (r) => r.activities) },
    { title: "Vehicles most likely to use", note: "Choose any", bars: tallyOf(VEHICLES, (r) => r.vehicles_use) },
    { title: "Most excited to try", note: "Up to 3 each", bars: tallyOf(VEHICLES, (r) => r.vehicles_top) },
    { title: "Locations they expect to explore", note: "Top 10", bars: topPlaces((r) => r.locations_explore) },
    { title: "Locations wished for", note: "Top 10", bars: topPlaces((r) => r.locations_wish) },
  ];

  return (
    <AdminShell
      survey
      current="beta"
      title="Beta sign-ups"
      lead={
        <>
          People who asked for the beta on <a href={base + "beta"}>the sign-up form</a>. Email the download, then mark the row Sent.
        </>
      }
      actions={
        <>
          <button className="bq-chip" onClick={() => run(Promise.resolve())}>
            Refresh
          </button>
          <button className="bq-chip go" disabled={!waiting.length} onClick={() => copy("all", waiting.join(", "))}>
            {copied === "all" ? "Copied" : `Copy the ${waiting.length} waiting emails`}
          </button>
        </>
      }
    >
      <div className="dash-stats">
        <Stat label="Waiting for the beta" value={counts.new} note="Not emailed yet" />
        <Stat label="Sent" value={counts.sent} />
        <Stat label="All sign-ups" value={counts.all} />
        <Stat label="Prefer three folders" value={lead3.pct + "%"} note={`${lead3.n} of ${answered} answers`} />
        <Stat label="Prefer one folder" value={lead1.pct + "%"} note={`${lead1.n} of ${answered} answers`} />
      </div>

      <div className="dash-cols">
        <section className="dash-card">
          <header className="dash-card-head">
            <h2>People</h2>
            <div className="bq-filters" role="tablist" aria-label="Status">
              {(
                [
                  { id: "new", label: "Waiting" },
                  { id: "sent", label: "Sent" },
                  { id: "all", label: "All" },
                ] as { id: Filter; label: string }[]
              ).map((f) => (
                <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? "on" : ""} onClick={() => setFilter(f.id)}>
                  {f.label}
                  <b>{counts[f.id]}</b>
                </button>
              ))}
            </div>
          </header>
          {error && <p className="sv-err">{error}</p>}
          {shown.length === 0 && <p className="bq-empty">{rows.length ? "Nobody here." : "No sign-ups yet."}</p>}
          {shown.map((r) => {
            const facts = [
              r.packaging && "Prefers: " + labelOf(PACKAGING, r.packaging),
              r.interests.length > 0 && "Plans to use: " + r.interests.map((i) => labelOf(INTERESTS, i)).join(", "),
              (r.activities ?? []).length > 0 && "Activities: " + r.activities.map((x) => labelOf([...ACTIVITIES, ...GPS_USES], x)).join(", "),
              // rows from before 039_beta_signup_vehicles.sql have no vehicle answers
              (r.vehicles_use ?? []).length > 0 && "Likely to drive: " + r.vehicles_use.map((v) => labelOf(VEHICLES, v)).join(", "),
              (r.vehicles_top ?? []).length > 0 && "Most excited for: " + r.vehicles_top.map((v) => labelOf(VEHICLES, v)).join(", "),
              (r.locations_explore ?? []).length > 0 && "Expects to explore: " + r.locations_explore.map(place).join(", "),
              (r.locations_wish ?? []).length > 0 && "Wishes for: " + r.locations_wish.map(place).join(", "),
              r.controls.length > 0 && "Drives with: " + r.controls.map((c) => labelOf(CONTROLS, c)).join(", "),
              r.used_before && "Used Smoother Roads: " + labelOf(USED_BEFORE, r.used_before),
              r.sim_time && "MSFS 2024: " + labelOf(SIM_TIMES, r.sim_time),
            ].filter(Boolean) as string[];
            return (
              <article key={r.id} className={"bq-row" + (r.status === "sent" ? " off" : "")}>
                <div className="bq-meta">
                  <strong>{r.name}</strong>
                  <a href={"mailto:" + r.email}>{r.email}</a>
                  <button className="bq-link" onClick={() => copy(r.id, r.email)}>
                    {copied === r.id ? "Copied" : "Copy"}
                  </button>
                  <span className="bq-when">{ago(new Date(r.created_at).getTime())}</span>
                  <span className="bq-grow" />
                  <button className="bq-chip" onClick={() => setFull(r.id)}>
                    View full answers
                  </button>
                  <a className="bq-chip" href={`${base}beta?view=${r.id}${BETA_DEMO ? "&demo" : ""}`} target="_blank" rel="noreferrer">
                    View in form
                  </a>
                  <button className={"bq-chip" + (r.status === "new" ? " go" : "")} onClick={() => run(setSignupStatus(r.id, r.status === "new" ? "sent" : "new"))}>
                    {r.status === "new" ? "Mark sent" : "Sent · undo"}
                  </button>
                  <button
                    className="bq-link del"
                    onClick={() => {
                      if (confirm(`Delete the sign-up of ${r.name}?`)) run(deleteSignup(r.id));
                    }}
                  >
                    Delete
                  </button>
                </div>
                {facts.length > 0 && (
                  <ul className="bq-facts">
                    {facts.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                )}
                {r.packaging_why && <p>Why: {r.packaging_why}</p>}
                {r.gps_other && <p>Street GPS, other use: {r.gps_other}</p>}
                {r.vehicles_wish && <p>Other vehicles: {r.vehicles_wish}</p>}
                {r.locations_own && <p>Their own places: {r.locations_own}</p>}
                {r.locations_wish_other && <p>Other locations: {r.locations_wish_other}</p>}
                {r.note && <p>{r.note}</p>}
              </article>
            );
          })}
        </section>

        {full && rows.some((r) => r.id === full) && <FullAnswers r={rows.find((r) => r.id === full)!} place={place} onClose={() => setFull("")} />}

        <div className="dash-stack">
          {charts.map((c) => (
            <section key={c.title} className="dash-card">
              <header className="dash-card-head">
                <h2>{c.title}</h2>
                <span className="dash-note">{c.note}</span>
              </header>
              <div className="bq-tally">
                {c.bars.length === 0 && <p className="bq-empty">No answers yet.</p>}
                {c.bars.map((b) => (
                  <div key={b.id} className="bq-bar">
                    <span>{b.label}</span>
                    <i>
                      <b style={{ width: b.pct + "%" }} />
                    </i>
                    <strong>{c.share ? `${b.n} (${b.pct}%)` : b.n}</strong>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
