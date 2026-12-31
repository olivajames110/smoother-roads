import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BetaPlace } from "../lib/beta";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface Found {
  name: string; // "Lisbon, Portugal"
  where: string; // "City" / "Region" / "Country"
}

/** Places anywhere in the world for what was typed (Photon, the OpenStreetMap search-as-you-type service; no key needed). */
async function findPlaces(q: string, signal: AbortSignal): Promise<Found[]> {
  const layers = ["city", "locality", "district", "county", "state", "country"].map((l) => "&layer=" + l).join("");
  const res = await fetch("https://photon.komoot.io/api/?limit=6&lang=en" + layers + "&q=" + encodeURIComponent(q), { signal });
  if (!res.ok) return [];
  const json: { features: { properties: { name?: string; state?: string; country?: string; type?: string } }[] } = await res.json();
  const out: Found[] = [];
  for (const f of json.features ?? []) {
    const p = f.properties;
    if (!p.name) continue;
    const name = [p.name, p.state, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(", ").slice(0, 80);
    const where = p.type === "country" ? "Country" : p.type === "state" || p.type === "county" ? "Region" : "City or town";
    if (!out.some((o) => o.name === name)) out.push({ name, where });
  }
  return out;
}

/** Pick locations by name.
 *  Without `search`: a small world map (one dot each) with every name listed under it, grouped by country; both show the
 *  same choice.
 *  With `search`: no map and no list. A search box suggests places while typing: the ones on the list first, then places
 *  anywhere in the world; the chosen ones show as chips. A place that is not on the list goes into custom / onCustom. */
export function LocationPick({
  places,
  value,
  onChange,
  label,
  search,
  custom = [],
  onCustom,
}: {
  places: BetaPlace[];
  value: string[];
  onChange: (v: string[]) => void;
  label: string;
  search?: boolean;
  custom?: string[];
  onCustom?: (v: string[]) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const dots = useRef(new Map<string, L.CircleMarker>());
  const state = useRef({ value, onChange });
  state.current = { value, onChange };
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);

  const toggle = (id: string) => {
    const { value: v, onChange: change } = state.current;
    change(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  };

  const groups = useMemo(() => {
    const by = new Map<string, BetaPlace[]>();
    for (const p of places) by.set(p.country, [...(by.get(p.country) ?? []), p]);
    return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([country, list]) => ({ country, list: list.sort((a, b) => a.name.localeCompare(b.name)) }));
  }, [places]);

  // suggestions: names (or countries) that hold what was typed, names starting with it first; then "add as typed"
  const typed = text.trim();
  const matches = useMemo(() => {
    const key = plain(typed);
    if (!key) return [];
    return places
      .filter((p) => !value.includes(p.id) && (plain(p.name).includes(key) || plain(p.country).includes(key)))
      .sort((a, b) => Number(plain(b.short).startsWith(key)) - Number(plain(a.short).startsWith(key)) || a.short.localeCompare(b.short))
      .slice(0, 8);
  }, [typed, places, value]);
  const canAdd = !!onCustom && typed.length > 1 && !places.some((p) => plain(p.short) === plain(typed)) && !custom.some((c) => plain(c) === plain(typed));

  // places from anywhere, a moment after the typing stops
  const [found, setFound] = useState<Found[]>([]);
  useEffect(() => {
    setFound([]);
    if (!search || typed.length < 3) return;
    const stop = new AbortController();
    const t = setTimeout(() => findPlaces(typed, stop.signal).then(setFound, () => {}), 250);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [typed, search]);
  const world = found.filter((f) => !custom.includes(f.name) && !matches.some((m) => plain(f.name).startsWith(plain(m.short) + ",") || plain(f.name) === plain(m.short)));
  const rows = matches.length + world.length + (canAdd ? 1 : 0);

  const choose = (i: number) => {
    if (i < matches.length) {
      toggle(matches[i].id);
    } else if (i < matches.length + world.length) onCustom?.([...custom, world[i - matches.length].name]);
    else if (canAdd) onCustom!([...custom, typed.slice(0, 60)]);
    else return;
    setText("");
    setAt(0);
  };

  useEffect(() => {
    if (!el.current) return; // no map with the search box
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, worldCopyJump: true, minZoom: 1, scrollWheelZoom: false });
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

  const chosen = places.filter((p) => value.includes(p.id));

  return (
    <div className="sv-locs">
      {search && (
        <div className="sv-find">
          <input
            type="text"
            role="combobox"
            aria-expanded={open && rows > 0}
            aria-label={label + ": search"}
            autoComplete="off"
            placeholder="Start typing a city, town or country"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setAt(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (rows) setAt((at + (e.key === "ArrowDown" ? 1 : rows - 1)) % rows);
              } else if (e.key === "Enter") {
                e.preventDefault(); // never sends the form
                choose(at);
              } else if (e.key === "Escape") setOpen(false);
            }}
          />
          {open && rows > 0 && (
            <ul className="sv-sug" role="listbox">
              {matches.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === at} className={i === at ? "on" : ""} onMouseEnter={() => setAt(i)} onMouseDown={(e) => (e.preventDefault(), choose(i))}>
                  {p.short}
                  <small>{p.country} · already requested</small>
                </li>
              ))}
              {world.map((f, k) => {
                const i = matches.length + k;
                return (
                  <li key={f.name} role="option" aria-selected={i === at} className={i === at ? "on" : ""} onMouseEnter={() => setAt(i)} onMouseDown={(e) => (e.preventDefault(), choose(i))}>
                    {f.name}
                    <small>{f.where}</small>
                  </li>
                );
              })}
              {canAdd && (
                <li role="option" aria-selected={at === rows - 1} className={at === rows - 1 ? "on" : ""} onMouseEnter={() => setAt(rows - 1)} onMouseDown={(e) => (e.preventDefault(), choose(rows - 1))}>
                  Add “{typed}”
                  <small>As typed</small>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
      {!search && <div ref={el} className="sv-lmap" aria-label={label + ": map"} />}
      {search ? (
        (chosen.length > 0 || custom.length > 0) && (
          <div className="sv-picked">
            {chosen.map((p) => (
              <button key={p.id} type="button" className="sv-chip on" title="Remove" onClick={() => toggle(p.id)}>
                {p.short} <b aria-hidden="true">×</b>
              </button>
            ))}
            {custom.map((c) => (
              <button key={c} type="button" className="sv-chip on" title="Remove" onClick={() => onCustom?.(custom.filter((x) => x !== c))}>
                {c} <b aria-hidden="true">×</b>
              </button>
            ))}
          </div>
        )
      ) : (
        groups.map((g) => (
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
        ))
      )}
      {!search && places.length === 0 && <p className="sv-hint">Loading the locations…</p>}
    </div>
  );
}
