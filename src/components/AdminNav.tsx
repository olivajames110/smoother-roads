import { useEffect, useState, type ReactNode } from "react";
import { countNewSignups } from "../lib/beta";
import { signOut } from "../lib/comments";
import { countReportsSince, reportsSeenAt } from "../lib/reports";

export type AdminTab = "site" | "admin" | "reports" | "beta";

/** The admin's menu, the same on every admin page (and on the home page while signed in): one link per admin page,
 *  the open one marked, with the number of new smoothing requests and of people waiting for the beta. */
export function AdminNav({ current, className, children, onSignOut }: { current: AdminTab; className?: string; children?: ReactNode; onSignOut?: () => void }) {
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
  const tabs: { id: AdminTab; label: string; href: string; count?: number }[] = [
    { id: "site", label: "Map", href: base },
    { id: "admin", label: "Comments and areas", href: base + "?admin" },
    { id: "reports", label: "Smoothing requests", href: base + "reports", count: current === "reports" ? 0 : fresh.reports },
    { id: "beta", label: "Beta sign-ups", href: base + "beta-requests", count: fresh.beta },
  ];

  return (
    <nav className={"dev-bar admin-nav" + (className ? " " + className : "")} aria-label="Admin pages">
      <span className="dev">DEV</span>
      <div className="admin-tabs">
        {tabs.map((t) => (
          <a key={t.id} href={t.href} className={t.id === current ? "on" : ""} aria-current={t.id === current ? "page" : undefined}>
            {t.label}
            {!!t.count && <b className="dev-count">{t.count > 99 ? "99+" : t.count}</b>}
          </a>
        ))}
        {children}
      </div>
      <span className="grow" />
      <button onClick={onSignOut ?? (() => signOut().then(() => location.reload()))}>Sign out</button>
    </nav>
  );
}
