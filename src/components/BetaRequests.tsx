import { useEffect, useMemo, useState } from "react";
import { amAdmin, signIn, signOut } from "../lib/comments";
import { ago } from "../lib/format";
import {
  CONTROLS,
  deleteSignup,
  fetchSignups,
  INTERESTS,
  PACKAGING,
  setSignupStatus,
  SIM_TIMES,
  USED_BEFORE,
  type Signup,
  type SignupStatus,
} from "../lib/beta";

type Filter = SignupStatus | "all";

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
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [rows, setRows] = useState<Signup[]>([]);
  const [filter, setFilter] = useState<Filter>("new");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const refresh = async () => {
    const ok = await amAdmin();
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

  if (!ready) return <div className="admin">Loading…</div>;
  if (!admin) return <SignIn onDone={refresh} />;

  const base = import.meta.env.BASE_URL;
  const waiting = rows.filter((r) => r.status === "new").map((r) => r.email);

  return (
    <div className="admin bq">
      <div className="admin-top">
        <h1>Beta sign-ups</h1>
        <nav className="rp-nav">
          <a href={base + "beta"}>The form</a>
          <a href={base}>View site</a>
          <button onClick={() => run(Promise.resolve())}>Refresh</button>
          <button onClick={() => run(signOut())}>Sign out</button>
        </nav>
      </div>
      <p className="mut">People who asked for the beta. Email the download, then mark the row Sent.</p>

      <h2>One folder or three</h2>
      <div className="bq-tally">
        {tally.map((t) => (
          <div key={t.id} className="bq-bar">
            <span>{t.label}</span>
            <i>
              <b style={{ width: t.pct + "%" }} />
            </i>
            <strong>
              {t.n} ({t.pct}%)
            </strong>
          </div>
        ))}
      </div>

      <div className="bq-tools">
        <div className="rp-filters" role="tablist" aria-label="Status">
          {(
            [
              { id: "new", label: "Waiting" },
              { id: "sent", label: "Sent" },
              { id: "all", label: "All" },
            ] as { id: Filter; label: string }[]
          ).map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} className={"rp-filter" + (filter === f.id ? " on" : "")} onClick={() => setFilter(f.id)}>
              {f.label}
              <b>{counts[f.id]}</b>
            </button>
          ))}
        </div>
        <button className="btn sm" disabled={!waiting.length} onClick={() => copy("all", waiting.join(", "))}>
          {copied === "all" ? "Copied" : `Copy the ${waiting.length} waiting emails`}
        </button>
      </div>
      {error && <p className="admin-err">{error}</p>}

      {shown.length === 0 && <p className="rp-empty">{rows.length ? "Nobody here." : "No sign-ups yet."}</p>}
      {shown.map((r) => {
        const facts = [
          r.packaging && "Prefers: " + labelOf(PACKAGING, r.packaging),
          r.interests.length > 0 && "Interested in: " + r.interests.map((i) => labelOf(INTERESTS, i)).join(", "),
          r.controls.length > 0 && "Drives with: " + r.controls.map((c) => labelOf(CONTROLS, c)).join(", "),
          r.used_before && "Used Smoother Roads: " + labelOf(USED_BEFORE, r.used_before),
          r.sim_time && "MSFS 2024: " + labelOf(SIM_TIMES, r.sim_time),
        ].filter(Boolean) as string[];
        return (
          <article key={r.id} className={"admin-row bq-row" + (r.status === "sent" ? " off" : "")}>
            <div className="admin-meta">
              <strong>{r.name}</strong>
              <a href={"mailto:" + r.email}>{r.email}</a>
              <button className="bq-link" onClick={() => copy(r.id, r.email)}>
                {copied === r.id ? "Copied" : "Copy"}
              </button>
              <span className="mut">{ago(new Date(r.created_at).getTime())}</span>
              <span className="spacer" />
              <button className={"btn sm" + (r.status === "new" ? " cyan" : "")} onClick={() => run(setSignupStatus(r.id, r.status === "new" ? "sent" : "new"))}>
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
            {r.note && <p>{r.note}</p>}
          </article>
        );
      })}
    </div>
  );
}
