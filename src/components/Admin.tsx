import { useEffect, useState } from "react";
import { AdminShell, Stat } from "./AdminNav";
import {
  accessToken,
  addComment,
  amAdmin,
  setHidden,
  setNoPhotogrammetry,
  setRegionHidden,
  setStatus,
  signIn,
  signOut,
} from "../lib/comments";
import { loadAreas } from "../lib/data";
import { ago } from "../lib/format";
import { REASONS, STATUS } from "../lib/icons";
import type { Area, AreaComment, Reason, Status } from "../lib/types";
import { withLinks } from "./LinkedText";

function Reply({ area, to, onDone }: { area: Area; to: string; onDone: () => void }) {
  const [text, setText] = useState("");
  return (
    <div className="admin-reply">
      <input className="input" placeholder="Reply as DEV" value={text} onChange={(e) => setText(e.target.value)} />
      <button
        className="btn sm cyan"
        disabled={!text.trim()}
        onClick={async () => {
          await addComment(area.id, "Jim", "feedback", text.trim(), null, to);
          setText("");
          onDone();
        }}
      >
        Reply
      </button>
    </div>
  );
}

/** Copies the current session's access token (it expires; signing out revokes it). */
function TokenCopy() {
  const [msg, setMsg] = useState("");
  return (
    <div className="admin-token">
      <button
        className="btn sm"
        onClick={async () => {
          const t = await accessToken();
          if (!t) return setMsg("Not signed in");
          await navigator.clipboard.writeText(t.token);
          const at = new Date(t.expires).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
          setMsg(`Copied. Expires at ${at}; Sign out to revoke it sooner.`);
        }}
      >
        Copy auth token
      </button>
      {msg && <span className="mut">{msg}</span>}
    </div>
  );
}

export function Admin() {
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const ok = await amAdmin();
    setAdmin(ok);
    if (ok) setAreas(await loadAreas(true));
    setReady(true);
    return ok;
  };

  useEffect(() => {
    refresh();
  }, []);

  const run = (job: Promise<unknown>) =>
    job.then(refresh).catch((e: Error) => setError(e.message || "That didn't work"));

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
        <h1>Admin</h1>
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

  const thread = areas
    .flatMap((a) => a.comments.map((c): [Area, AreaComment] => [a, c]))
    .sort((x, y) => y[1].date - x[1].date);

  const listed = areas.filter((a) => !a.local);

  return (
    <AdminShell current="admin" title="Comments and areas" lead="Reply to or hide comments, and set each area's status." onSignOut={() => run(signOut())}>
      {error && <p className="admin-err">{error}</p>}
      <div className="dash-stats">
        <Stat label="Comments" value={thread.length} note={`${thread.filter(([, c]) => c.hidden).length} hidden`} />
        <Stat label="Areas" value={listed.length} note={`${listed.filter((a) => a.hidden).length} hidden`} />
        <Stat label="Released" value={listed.filter((a) => a.status === "released").length} />
        <Stat label="In progress" value={listed.filter((a) => a.status === "progress").length} />
        <Stat label="Requested" value={listed.filter((a) => a.status === "requested").length} />
      </div>

      <div className="dash-cols even">
        <section className="dash-card">
          <header className="dash-card-head">
            <h2>Comments</h2>
            <span className="dash-note">{thread.length}</span>
          </header>
      {thread.length === 0 && <p className="mut">Nothing yet.</p>}
      {thread.map(([a, c]) => (
        <div key={c.id} className={"admin-row" + (c.hidden ? " off" : "")}>
          <div className="admin-meta">
            <strong>{c.author}</strong>
            {c.dev && <span className="dev">DEV</span>}
            <span className={"tag t-" + c.type}>{c.type}</span>
            <span className="mut">
              {a.name} · {ago(c.date)}
              {c.pin ? ` · ${c.pin[0].toFixed(5)}, ${c.pin[1].toFixed(5)}` : ""}
            </span>
            <span className="spacer" />
            <button className="btn sm" onClick={() => run(setHidden(c.id, !c.hidden))}>
              {c.hidden ? "Show" : "Hide"}
            </button>
          </div>
          <p>{c.dev ? withLinks(c.text) : c.text}</p>
          <Reply area={a} to={c.id} onDone={refresh} />
        </div>
      ))}

        </section>

        <div className="dash-stack">
          <section className="dash-card">
            <header className="dash-card-head">
              <h2>Auth token</h2>
            </header>
            <TokenCopy />
          </section>
          <section className="dash-card">
            <header className="dash-card-head">
              <h2>Areas</h2>
              <span className="dash-note">{listed.length}</span>
            </header>
      {listed.map((a) => (
          <div key={a.id} className={"admin-status" + (a.hidden ? " off" : "")}>
            <span>
              {a.name}
              {a.hidden && " (hidden)"}
            </span>
            <select
              className="input"
              aria-label={"Status of " + a.name}
              value={a.status === "unable" ? "unable:" + (a.reason ?? "tried") : a.status}
              onChange={(e) => {
                const [s, r] = e.target.value.split(":") as [Status, Reason | undefined];
                run(setStatus(a.id, s, r));
              }}
            >
              {(["requested", "progress", "released"] as Status[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS[s].label}
                </option>
              ))}
              {(Object.keys(REASONS) as Reason[]).map((r) => (
                <option key={r} value={"unable:" + r}>
                  Unable · {REASONS[r].label}
                </option>
              ))}
            </select>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={!!a.noPhotogrammetry}
                onChange={() => run(setNoPhotogrammetry(a.id, !a.noPhotogrammetry))}
              />
              Not photogrammetry
            </label>
            <button className="btn sm" onClick={() => run(setRegionHidden(a.id, !a.hidden))}>
              {a.hidden ? "Show" : "Hide"}
            </button>
          </div>
        ))}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
