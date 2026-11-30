import { useEffect, useState } from "react";
import { countReportsSince, reportsSeenAt } from "../lib/reports";
import { useStore } from "../lib/store";
import { HoverTip } from "./HoverTip";
import { Icon } from "./Icon";

const FLAG = '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>';

/** Admin only, beside the download button: opens the smoothing requests page; the badge counts the requests
 *  sent from the Street GPS since that page was last opened on this browser. */
export function ReportsButton() {
  const admin = useStore((s) => s.admin);
  const [fresh, setFresh] = useState(0);

  useEffect(() => {
    if (!admin) return;
    let live = true;
    const load = () =>
      countReportsSince(reportsSeenAt()).then(
        (n) => live && setFresh(n),
        () => {},
      );
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [admin]);

  if (!admin) return null;
  const tip = fresh ? `Smoothing requests: ${fresh} new` : "Smoothing requests";
  return (
    <HoverTip className="ibtn-tip" tip={tip} place="below">
      <a className="ibtn rp-btn" aria-label={tip} href={import.meta.env.BASE_URL + "reports"}>
        <Icon d={FLAG} size={18} />
        {fresh > 0 && <span className="rp-badge">{fresh > 99 ? "99+" : fresh}</span>}
      </a>
    </HoverTip>
  );
}
