import { useEffect, useState, type ReactNode } from "react";
import logo from "../assets/logo.jpg";
import { countNewSignups } from "../lib/beta";
import { signOut } from "../lib/comments";
import { countReportsSince, reportsSeenAt } from "../lib/reports";
import { Icon } from "./Icon";

export type AdminTab = "site" | "admin" | "reports" | "beta";

interface Tab {
  id: AdminTab;
  label: string;
  href: string;
  icon: string;
  count?: number;
}

/** Every admin page, with the number of new smoothing requests and of people waiting for the beta. */
function useAdminTabs(current: AdminTab): Tab[] {
  const [fresh, setFresh] = useState({ reports: 0, beta: 0 });

  useEffect(() => {
    let live = true;
    const load = () =>
      Promise.all([countReportsSince(reportsSeenAt()).catch(() => 0), countNewSignups()]).then(
        ([reports, beta]) => live && setFresh({ reports, beta }),
      );
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  const base = import.meta.env.BASE_URL;
  return [
    { id: "site", label: "Map", href: base, icon: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>' },
    {
      id: "admin",
      label: "Comments and areas",
      href: base + "?admin",
      icon: '<path d="M4 5h16v11H9l-5 4z"/>',
    },
    {
      id: "reports",
      label: "Smoothing requests",
      href: base + "reports",
      icon: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
      count: current === "reports" ? 0 : fresh.reports,
    },
    {
      id: "beta",
      label: "Beta sign-ups",
      href: base + "beta-requests",
      icon: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.700 6 6M17 8v6M14 11h6"/>',
      count: fresh.beta,
    },
  ];
}

const countText = (n: number) => (n > 99 ? "99+" : n);

/** The admin's menu as one floating bar: on the home page while signed in. */
export function AdminNav({ current, className, children, onSignOut }: { current: AdminTab; className?: string; children?: ReactNode; onSignOut?: () => void }) {
  const tabs = useAdminTabs(current);
  return (
    <nav className={"dev-bar admin-nav" + (className ? " " + className : "")} aria-label="Admin pages">
      <span className="dev">DEV</span>
      <div className="admin-tabs">
        {tabs.map((t) => (
          <a key={t.id} href={t.href} className={t.id === current ? "on" : ""} aria-current={t.id === current ? "page" : undefined}>
            {t.label}
            {!!t.count && <b className="dev-count">{countText(t.count)}</b>}
          </a>
        ))}
        {children}
      </div>
      <span className="grow" />
      <button onClick={onSignOut ?? (() => signOut().then(() => location.reload()))}>Sign out</button>
    </nav>
  );
}

/** The dashboard every admin page sits in: the menu down the left, a header with the page's title and actions, then the
 *  page. fill = the page takes the whole area itself (the smoothing requests map); survey = the beta survey's colors. */
export function AdminShell({
  current,
  title,
  lead,
  actions,
  children,
  fill,
  survey,
  onSignOut,
}: {
  current: AdminTab;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  fill?: boolean;
  survey?: boolean;
  onSignOut?: () => void;
}) {
  const tabs = useAdminTabs(current);
  return (
    <div className={"dash" + (survey ? " sv-vars" : "")}>
      <aside className="dash-side">
        <a className="dash-brand" href={import.meta.env.BASE_URL}>
          <img src={logo} alt="" />
          <span>
            Smoother Roads
            <small>Admin</small>
          </span>
        </a>
        <nav className="dash-nav" aria-label="Admin pages">
          {tabs.map((t) => (
            <a key={t.id} href={t.href} className={t.id === current ? "on" : ""} aria-current={t.id === current ? "page" : undefined}>
              <Icon d={t.icon} size={17} />
              <span>{t.label}</span>
              {!!t.count && <b className="dev-count">{countText(t.count)}</b>}
            </a>
          ))}
        </nav>
        <button className="dash-out" onClick={onSignOut ?? (() => signOut().then(() => location.reload()))}>
          <Icon d='<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>' size={17} />
          <span>Sign out</span>
        </button>
      </aside>
      <div className="dash-main">
        <header className="dash-head">
          <div className="dash-title">
            <h1>{title}</h1>
            {lead && <p>{lead}</p>}
          </div>
          {actions && <div className="dash-actions">{actions}</div>}
        </header>
        <div className={"dash-body" + (fill ? " fill" : "")}>{children}</div>
      </div>
    </div>
  );
}

/** A number with its label, for the row of figures at the top of a dashboard page. */
export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="dash-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
