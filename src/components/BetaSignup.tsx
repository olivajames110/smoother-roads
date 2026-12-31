import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CONTROLS,
  EMAIL_OK,
  INTERESTS,
  PACKAGING,
  PACKAGING_WHY,
  sendSignup,
  SIM_TIMES,
  USED_BEFORE,
  type SignupForm,
} from "../lib/beta";

const EMPTY: SignupForm = {
  name: "",
  email: "",
  sim_time: "",
  controls: [],
  used_before: "",
  packaging: "",
  packaging_why: "",
  interests: [],
  note: "",
};

/** The two beta pages share the look of the beta survey: its fonts are loaded only on these pages. */
export function useSurveyFonts() {
  useEffect(() => {
    const id = "sv-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&display=swap";
    document.head.appendChild(link);
  }, []);
}

function Part({ n, title, lead, children }: { n: number; title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="sv-part">
      <header>
        <div className="sv-pn">Part {n}</div>
        <h2>{title}</h2>
        {lead && <p>{lead}</p>}
      </header>
      {children}
    </section>
  );
}

function Question({ n, title, tag, hint, children }: { n: number; title: string; tag: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="sv-q">
      <legend>
        <span className="sv-qn">{n}</span>
        <span className="sv-qt">{title}</span>
        <span className="sv-tag">{tag}</span>
      </legend>
      {hint && <p className="sv-hint">{hint}</p>}
      {children}
    </fieldset>
  );
}

const FOLDER = (
  <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true">
    <path d="M1 3a2 2 0 0 1 2-2h4.2l2 2.2H17a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" fill="currentColor" />
  </svg>
);

/** What an answer means on disk: the Community folder with the mod's folder(s) in it. */
function FolderTree({ folders }: { folders: { name: string; inside: string }[] }) {
  return (
    <span className="sv-tree" role="img" aria-label={"In your Community folder: " + folders.map((f) => f.name).join(", ")}>
      <span className="sv-tree-root">
        {FOLDER}
        Community
      </span>
      {folders.map((f) => (
        <span key={f.name} className="sv-tree-item">
          {FOLDER}
          <code>{f.name}</code>
          <i>{f.inside}</i>
        </span>
      ))}
    </span>
  );
}

/** The survey's answer rows: a real radio or checkbox in a bordered row. */
function Choices<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { id: T; label: string; hint?: string; folders?: { name: string; inside: string }[] }[];
  value: T | T[];
  onChange: (id: T) => void;
}) {
  const many = Array.isArray(value);
  return (
    <div className="sv-opts">
      {options.map((o) => (
        <label key={o.id} className="sv-opt">
          <input
            type={many ? "checkbox" : "radio"}
            name={name}
            checked={many ? value.includes(o.id) : value === o.id}
            onChange={() => onChange(o.id)}
          />
          <span>
            {o.label}
            {o.hint && <small>{o.hint}</small>}
            {o.folders && <FolderTree folders={o.folders} />}
          </span>
        </label>
      ))}
    </div>
  );
}

/** /smoother-roads/beta: sign up for the beta. The dev gets the answers and emails the download. */
export function BetaSignup() {
  useSurveyFonts();
  const [form, setForm] = useState<SignupForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"" | "ok" | "again">("");
  const [tried, setTried] = useState(false);

  const set = (p: Partial<SignupForm>) => setForm((f) => ({ ...f, ...p }));
  const any = <K extends "controls" | "interests">(k: K, id: SignupForm[K][number]) => {
    const list = form[k] as string[];
    set({ [k]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } as Partial<SignupForm>);
  };

  // As in the survey: after a one-answer question is clicked with the mouse, the page scrolls so the next question's
  // first answer lands under the mouse (not after a keyboard choice)
  const page = useRef<HTMLDivElement>(null);
  const mouseY = useRef<number | null>(null);
  const toNext = (target: EventTarget) => {
    const y = mouseY.current;
    mouseY.current = null;
    if (!(target instanceof HTMLInputElement) || target.type !== "radio" || y == null) return;
    // after the page has redrawn: an answer can add or remove the question that follows it
    requestAnimationFrame(() => {
      const all = Array.from(page.current?.querySelectorAll("fieldset.sv-q") ?? []);
      const next = all[all.indexOf(target.closest("fieldset.sv-q")!) + 1];
      const el = next?.querySelector("label, .sv-chip, input, textarea");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      page.current?.scrollBy({ top: r.top + r.height / 2 - y, behavior: smooth ? "smooth" : "auto" });
    });
  };

  // "Why three folders?" / "Why one folder?": a click on a reason adds it to the text (a second click takes it out again)
  const why = PACKAGING_WHY[form.packaging];
  const noWhy = form.packaging === "no-preference";
  const parts = () => form.packaging_why.split(/\s*[.;]\s+|\s*\n+\s*/).map((s) => s.trim().replace(/\.$/, "")).filter(Boolean);
  const hasReason = (r: string) => parts().some((p) => p.toLowerCase() === r.toLowerCase());
  const toggleReason = (r: string) => {
    const list = hasReason(r) ? parts().filter((p) => p.toLowerCase() !== r.toLowerCase()) : [...parts(), r];
    set({ packaging_why: list.length ? (list.join(". ") + ".").slice(0, 500) : "" });
  };

  const nameOk = form.name.trim().length > 0;
  const emailOk = EMAIL_OK.test(form.email.trim());
  const base = import.meta.env.BASE_URL;

  const submit = () => {
    setTried(true);
    if (!nameOk || !emailOk) {
      document.querySelector(".sv")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (busy) return;
    setError("");
    setBusy(true);
    sendSignup(form)
      .then((r) => {
        setDone(r);
        document.querySelector(".sv")?.scrollTo({ top: 0 });
      })
      .catch((e: Error) => setError(e.message || "That didn't go through. Please try again."))
      .finally(() => setBusy(false));
  };

  return (
    <div className="sv" ref={page}>
      <main className="sv-wrap">
        <div className="sv-top">
          <a className="sv-home" href={base}>
            Smoother Roads
          </a>
          <h1>{done ? (done === "ok" ? "You're on the list" : "You're already on the list") : "Smoother Roads beta sign-up"}</h1>
          {done ? (
            <>
              <p>
                {done === "ok"
                  ? "Thank you for signing up. I'll email the beta download to "
                  : "This email address was signed up before. The beta download goes to "}
                <b>{form.email.trim()}</b>.
              </p>
              <div className="sv-box">
                <h2>What happens next</h2>
                <p>The email comes from me personally, so it can take a little while. Check your spam folder too.</p>
              </div>
              <div className="sv-send">
                <a className="sv-btn" href={base}>
                  See where you can drive
                </a>
              </div>
            </>
          ) : (
            <>
              <p>
                The beta has what is coming in 1.0.0: the new free vehicles, Street GPS and the locations, in one download. Sign up and
                I'll email you the download.
              </p>
              <div className="sv-box">
                <h2>Only your name and email are needed.</h2>
                <p>The other questions are optional. They help me decide how to package the release.</p>
              </div>
            </>
          )}
        </div>

        {!done && (
          <form
            className="sv-form"
            noValidate
            onMouseDown={(e) => (mouseY.current = e.clientY)}
            onKeyDown={() => (mouseY.current = null)}
            onChange={(e) => toNext(e.target)}
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Part n={1} title="About you">
              <Question n={1} title="Your name or handle" tag="Required">
                <input type="text" maxLength={60} autoComplete="nickname" value={form.name} onChange={(e) => set({ name: e.target.value })} />
                {tried && !nameOk && <p className="sv-err">Please enter a name or handle.</p>}
              </Question>
              <Question n={2} title="Your email" tag="Required" hint="Only used to send you the beta. It is never shown on the site or shared.">
                <input
                  type="text"
                  inputMode="email"
                  maxLength={200}
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => set({ email: e.target.value })}
                />
                {tried && !emailOk && <p className="sv-err">Please enter a valid email address. The download is sent there.</p>}
              </Question>
              <Question n={3} title="What do you drive with?" tag="Choose any">
                <Choices name="controls" options={CONTROLS} value={form.controls} onChange={(id) => any("controls", id)} />
              </Question>
              <Question n={4} title="Have you used Smoother Roads before?" tag="Choose one">
                <Choices name="used_before" options={USED_BEFORE} value={form.used_before} onChange={(id) => set({ used_before: id })} />
              </Question>
              <Question n={5} title="How long have you used Microsoft Flight Simulator 2024?" tag="Choose one">
                <Choices name="sim_time" options={SIM_TIMES} value={form.sim_time} onChange={(id) => set({ sim_time: id })} />
              </Question>
            </Part>

            <Part n={2} title="How the mod should be offered" lead="1.0.0 will have locations, Street GPS and vehicles. I haven't decided how to package them.">
              <Question n={6} title="Which would you prefer?" tag="Choose one">
                {/* a different answer starts its "why" again: the suggested reasons belong to one answer */}
                <Choices name="packaging" options={PACKAGING} value={form.packaging} onChange={(id) => set({ packaging: id, packaging_why: "" })} />
              </Question>
              {form.packaging !== "no-preference" && (
                <Question n={7} title={why?.title ?? "Why that one?"} tag={why ? "Pick or write" : "Free text"}>
                  {why && (
                    <div className="sv-chips" role="group" aria-label="Add to your answer">
                      {why.reasons.map((r) => (
                        <button key={r} type="button" className={"sv-chip" + (hasReason(r) ? " on" : "")} aria-pressed={hasReason(r)} onClick={() => toggleReason(r)}>
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                  <textarea rows={3} maxLength={500} value={form.packaging_why} onChange={(e) => set({ packaging_why: e.target.value })} />
                </Question>
              )}
              <Question n={noWhy ? 7 : 8} title="What are you most interested in?" tag="Choose any">
                <Choices name="interests" options={INTERESTS} value={form.interests} onChange={(id) => any("interests", id)} />
              </Question>
              <Question n={noWhy ? 8 : 9} title="Anything else?" tag="Free text">
                <textarea rows={3} maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
              </Question>
            </Part>

            <div className="sv-send">
              <button className="sv-btn" disabled={busy}>
                {busy ? "Sending…" : "Sign up for the beta"}
              </button>
              <p className={error || (tried && (!nameOk || !emailOk)) ? "sv-err" : ""}>
                {error || (tried && (!nameOk || !emailOk) ? "Please fill in your name and a valid email first." : "I'll email the download to the address above.")}
              </p>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
