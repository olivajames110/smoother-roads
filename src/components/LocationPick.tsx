import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import type { BetaPlace } from "../lib/beta";

/** Pick locations on a small world map or from the names under it (grouped by country); both show the same choice. */
export function LocationPick({ places, value, onChange, label }: { places: BetaPlace[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const dots = useRef(new Map<string, L.CircleMarker>());
  const state = useRef({ value, onChange });
  state.current = { value, onChange };

  const toggle = (id: string) => {
    const { value: v, onChange: change } = state.current;
    change(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  };

  const groups = useMemo(() => {
    const by = new Map<string, BetaPlace[]>();
    for (const p of places) by.set(p.country, [...(by.get(p.country) ?? []), p]);
    return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([country, list]) => ({ country, list: list.sort((a, b) => a.name.localeCompare(b.name)) }));
  }, [places]);

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false, attributionControl: false, worldCopyJump: true, minZoom: 1, scrollWheelZoom: false });
    L.control.zoom({ position: "topright" }).addTo(m);
    L.control.attribution({ position: "bottomright", prefix: false }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 12,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    m.setView([30, 0], 1);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // one dot per place; a click on it is the same as a click on its name
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    for (const d of dots.current.values()) d.remove();
    dots.current.clear();
    for (const p of places) {
      const d = L.circleMarker([p.lat, p.lon], { radius: 7, weight: 2 }).addTo(m);
      d.bindTooltip(p.name, { direction: "top", offset: [0, -6] });
      d.on("click", () => toggle(p.id));
      dots.current.set(p.id, d);
    }
    if (places.length) m.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lon] as [number, number])), { padding: [24, 24], maxZoom: 5 });
  }, [places]);

  useEffect(() => {
    for (const [id, d] of dots.current) {
      const on = value.includes(id);
      d.setStyle(on ? { color: "#d9fbef", fillColor: "#2fae86", fillOpacity: 1 } : { color: "#17443a", fillColor: "#ffffff", fillOpacity: 0.9 });
      if (on) d.bringToFront();
    }
  }, [value, places]);

  return (
    <div className="sv-locs">
      <div ref={el} className="sv-lmap" aria-label={label + ": map"} />
      {groups.map((g) => (
        <div key={g.country} className="sv-lg">
          <h4>{g.country}</h4>
          <div className="sv-lw">
            {g.list.map((p) => (
              <label key={p.id} className="sv-lo">
                <input type="checkbox" checked={value.includes(p.id)} onChange={() => toggle(p.id)} />
                <span>{p.short}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      {places.length === 0 && <p className="sv-hint">Loading the locations…</p>}
    </div>
  );
}
