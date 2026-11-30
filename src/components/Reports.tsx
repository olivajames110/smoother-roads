import { useEffect, useMemo, useState } from "react";
import { amAdmin, signIn, signOut } from "../lib/comments";
import { ago } from "../lib/format";
import {
  deleteReport,
  fetchReports,
  REPORT_STATUSES,
  setReportStatus,
  type ReportStatus,
  type SmoothingReport,
} from "../lib/reports";

type Filter = ReportStatus | "all";

/** ?reports: the "Request smoothing" spots sent from the Street GPS, with a status the dev sets (admin only). */
export function Reports() {
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [rows, setRows] = useState<SmoothingReport[]>([]);
  const [filter, setFilter] = useState<Filter>("submitted");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const refresh = async () => {
    const ok = await amAdmin();
    setAdmin(ok);
    if (ok) setRows(await fetchReports());
    setReady(true);
    return ok;
  };

  useEffect(() => {
    refresh().catch((e: Error) => {
      setError(e.message || "Couldn't load the requests");
      setReady(true);
    });
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);

  const run = (job: Promise<unknown>) => {
    setError("");
    return job.then(refresh).catch((e: Error) => setError(e.message || "That didn't work"));
  };

  if (!ready) return <div className="admin">Loading…</div>;

  if (!admin) {
    return (
      <form
        className="admin admin-login"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          signIn(email, password)
            .then(refresh)
            .then((ok) => {
              if (!ok) setError("Signed in, but this account isn't an admin.");
            })
            .catch((e: Error) => setError(e.message || "Couldn't sign in"))
            .finally(() => setBusy(false));
        }}
      >
        <h1>Smoothing requests</h1>
        <input
          className="input"
          type="email"
          placeholder="Email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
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

  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  return (
    <div className="admin reports">
      <div className="admin-top">
        <h1>Smoothing requests</h1>
        <a className="link" href={import.meta.env.BASE_URL}>
          View site
        </a>
        <a className="link" href={import.meta.env.BASE_URL + "?admin"}>
          Admin page
        </a>
        <button className="btn sm" onClick={() => run(signOut())}>
          Sign out
        </button>
      </div>
      <p className="mut">Spots drivers sent from the Street GPS (Feedback, Request smoothing). They see the status you set here.</p>
      {error && <p className="admin-err">{error}</p>}

      <div className="reports-filters">
        {([{ id: "all", label: "All" }, ...REPORT_STATUSES] as { id: Filter; label: string }[]).map((f) => (
          <button key={f.id} className={"btn sm" + (filter === f.id ? " cyan" : "")} onClick={() => setFilter(f.id)}>
            {f.label} ({counts[f.id] ?? 0})
          </button>
        ))}
        <span className="spacer" />
        <button className="btn sm" onClick={() => run(Promise.resolve())}>
          Refresh
        </button>
      </div>

      {shown.length === 0 && <p className="mut">Nothing here.</p>}
      {shown.map((r) => {
        const coords = `${r.lat.toFixed(6)}, ${r.lon.toFixed(6)}`;
        return (
          <div key={r.id} className={"admin-row reports-row s-" + r.status}>
            <div className="admin-meta">
              <strong>{[r.street, r.place].filter(Boolean).join(", ") || "Unnamed road"}</strong>
              <span className="mut">
                {ago(new Date(r.created_at).getTime())}
                {r.version ? ` · GPS ${r.version}` : ""}
              </span>
              <span className="spacer" />
              <select
                className="input"
                aria-label="Status"
                value={r.status}
                onChange={(e) => run(setReportStatus(r.id, e.target.value as ReportStatus))}
              >
                {REPORT_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            {r.note && <p>{r.note}</p>}
            <div className="reports-acts">
              <code>{coords}</code>
              <button
                className="btn sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(coords);
                  setCopied(r.id);
                }}
              >
                {copied === r.id ? "Copied" : "Copy"}
              </button>
              <a
                className="link"
                target="_blank"
                rel="noreferrer"
                href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=18/${r.lat}/${r.lon}`}
              >
                Open map
              </a>
              <span className="spacer" />
              <button
                className="btn sm"
                onClick={() => {
                  if (confirm("Delete this request?")) run(deleteReport(r.id));
                }}
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
