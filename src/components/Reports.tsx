import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { amAdmin, signIn, signOut } from "../lib/comments";
import { ago } from "../lib/format";
import {
  deleteReport,
  fetchReports,
  markReportsSeen,
  REPORT_STATUSES,
  setReportStatus,
  type ReportStatus,
  type SmoothingReport,
} from "../lib/reports";

type Filter = ReportStatus | "all";

const COLOR: Record<ReportStatus, string> = {
  submitted: "#7c3aed",
  planned: "#2563eb",
  in_progress: "#d97706",
  done: "#16a34a",
  declined: "#667085",
};
const LABEL = Object.fromEntries(REPORT_STATUSES.map((s) => [s.id, s.label])) as Record<ReportStatus, string>;
const title = (r: SmoothingReport) => [r.street, r.place].filter(Boolean).join(", ") || "Unnamed road";
const coordsOf = (r: SmoothingReport) => `${r.lat.toFixed(6)}, ${r.lon.toFixed(6)}`;

/** The same map as the home page (OpenStreetMap tiles), one dot per request, coloured by status. */
function ReportsMap({
  rows,
  selected,
  onSelect,
}: {
  rows: SmoothingReport[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef("");
  const pick = useRef(onSelect);
  pick.current = onSelect;

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false, attributionControl: false, worldCopyJump: true, minZoom: 2 });
    L.control.zoom({ position: "topright" }).addTo(m);
    L.control.attribution({ position: "bottomright", prefix: false }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    m.setView([30, -40], 2);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const onResize = () => m.invalidateSize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      m.remove();
      map.current = null;
    };
  }, []);

  // the dots; the view fits them whenever the set shown changes (a filter, a refresh with new rows)
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const r of rows) {
      const on = r.id === selected;
      L.circleMarker([r.lat, r.lon], {
        radius: on ? 11 : 7,
        color: "#ffffff",
        weight: on ? 3 : 2,
        fillColor: COLOR[r.status],
        fillOpacity: 1,
      })
        .bindTooltip(title(r), { direction: "top", offset: [0, -8] })
        .on("click", () => pick.current(r.id))
        .addTo(g);
    }
    const key = rows.map((r) => r.id).join(",");
    if (key !== fitted.current) {
      fitted.current = key;
      if (rows.length === 1) m.setView([rows[0].lat, rows[0].lon], 16);
      else if (rows.length) m.fitBounds(L.latLngBounds(rows.map((r) => [r.lat, r.lon] as [number, number])), { padding: [60, 60], maxZoom: 16 });
    }
  }, [rows, selected]);

  // picking a request moves the map to it
  useEffect(() => {
    const r = rows.find((x) => x.id === selected);
    if (r && map.current) map.current.flyTo([r.lat, r.lon], Math.max(map.current.getZoom(), 17), { duration: 0.6 });
  }, [selected]);

  return <div ref={el} className="rp-map" aria-label="Map of smoothing requests" />;
}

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
      <h1>Smoothing requests</h1>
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

/** /smoother-roads/reports: the "Request smoothing" spots sent from the Street GPS, on a map, with a status the dev sets. */
export function Reports() {
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [rows, setRows] = useState<SmoothingReport[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const list = useRef<HTMLDivElement>(null);

  const refresh = async () => {
    const ok = await amAdmin();
    setAdmin(ok);
    if (ok) {
      setRows(await fetchReports());
      markReportsSeen(); // the sidebar badge on the home page starts again from now
    }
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

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) => (filter === "all" || r.status === filter) && (!q || (title(r) + " " + r.note + " " + coordsOf(r)).toLowerCase().includes(q)),
    );
  }, [rows, filter, query]);

  const run = (job: Promise<unknown>) => {
    setError("");
    return job.then(refresh).catch((e: Error) => setError(e.message || "That didn't work"));
  };

  const select = (id: string) => {
    setSelected(id);
    // a dot clicked on the map: bring its card into view
    requestAnimationFrame(() => list.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  };

  if (!ready) return <div className="admin">Loading…</div>;
  if (!admin) return <SignIn onDone={refresh} />;

  const base = import.meta.env.BASE_URL;

  return (
    <div className="rp">
      <aside className="rp-side">
        <header className="rp-head">
          <div className="rp-title">
            <h1>Smoothing requests</h1>
            <span className="rp-total">{rows.length}</span>
          </div>
          <p className="rp-lead">Spots drivers sent from the Street GPS. They see the status you set here.</p>
          <nav className="rp-nav">
            <a href={base}>View site</a>
            <a href={base + "?admin"}>Admin page</a>
            <button onClick={() => run(Promise.resolve())}>Refresh</button>
            <button onClick={() => run(signOut())}>Sign out</button>
          </nav>
        </header>

        <div className="rp-tools">
          <input className="input" placeholder="Search street, note or coordinates" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="rp-filters" role="tablist" aria-label="Status">
            {([{ id: "all", label: "All" }, ...REPORT_STATUSES] as { id: Filter; label: string }[]).map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} className={"rp-filter" + (filter === f.id ? " on" : "")} onClick={() => setFilter(f.id)}>
                {f.id !== "all" && <i style={{ background: COLOR[f.id] }} />}
                {f.label}
                <b>{counts[f.id] ?? 0}</b>
              </button>
            ))}
          </div>
          {error && <p className="admin-err">{error}</p>}
        </div>

        <div className="rp-list" ref={list}>
          {shown.length === 0 && <p className="rp-empty">{rows.length ? "Nothing matches." : "No requests yet."}</p>}
          {shown.map((r) => {
            const on = r.id === selected;
            return (
              <article key={r.id} data-id={r.id} className={"rp-card" + (on ? " on" : "")} onClick={() => setSelected(r.id)}>
                <div className="rp-card-top">
                  <i className="rp-dot" style={{ background: COLOR[r.status] }} />
                  <div className="rp-card-text">
                    <strong>{title(r)}</strong>
                    <span>
                      {r.kind === "area" ? "1 sq mile area · " : "This road · "}
                      {ago(new Date(r.created_at).getTime())}
                      {r.version ? ` · GPS ${r.version}` : ""}
                    </span>
                  </div>
                  <span className="rp-chip" style={{ color: COLOR[r.status], borderColor: COLOR[r.status] }}>
                    {LABEL[r.status]}
                  </span>
                </div>
                {r.note && <p className="rp-note">{r.note}</p>}
                {on && (
                  <div className="rp-more" onClick={(e) => e.stopPropagation()}>
                    <div className="rp-status" role="group" aria-label="Set status">
                      {REPORT_STATUSES.map((s) => (
                        <button
                          key={s.id}
                          className={r.status === s.id ? "on" : ""}
                          style={r.status === s.id ? { background: COLOR[s.id], borderColor: COLOR[s.id] } : undefined}
                          onClick={() => r.status !== s.id && run(setReportStatus(r.id, s.id))}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="rp-acts">
                      <code>{coordsOf(r)}</code>
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(coordsOf(r));
                          setCopied(r.id);
                          setTimeout(() => setCopied(""), 1500);
                        }}
                      >
                        {copied === r.id ? "Copied" : "Copy"}
                      </button>
                      <a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=18/${r.lat}/${r.lon}`}>
                        OpenStreetMap
                      </a>
                      <span className="rp-grow" />
                      <button
                        className="rp-del"
                        onClick={() => {
                          if (confirm("Delete this request?")) run(deleteReport(r.id)).then(() => setSelected(null));
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </aside>

      <ReportsMap rows={shown} selected={selected} onSelect={select} />
    </div>
  );
}
