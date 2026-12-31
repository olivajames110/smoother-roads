import { useState, type ReactNode } from "react";
import logoFull from "../assets/logo-full.png";
import {
  CONTROLS,
  EMAIL_OK,
  INTERESTS,
  PACKAGING,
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

function Question({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="bs-q">
      <legend>
        <span className="bs-n">{n}</span>
        {title}
        {hint && <span className="bs-hint">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

/** One row of choices; a click on the chosen one of a "choose one" question clears it. */
function Choices<T extends string>({
  options,
  value,
  onChange,
  column,
}: {
  options: { id: T; label: string; hint?: string }[];
  value: T | T[];
  onChange: (id: T) => void;
  column?: boolean;
}) {
  const many = Array.isArray(value);
  return (
    <div className={"bs-opts" + (column ? " col" : "")} role={many ? "group" : "radiogroup"}>
      {options.map((o) => {
        const on = many ? value.includes(o.id) : value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role={many ? "checkbox" : "radio"}
            aria-checked={on}
            className={"bs-opt" + (on ? " on" : "")}
            onClick={() => onChange(o.id)}
          >
            <i className={many ? "box" : "dot"} />
            <span>
              {o.label}
              {o.hint && <small>{o.hint}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** /smoother-roads/beta: sign up for the beta. The dev gets the answers and emails the download. */
export function BetaSignup() {
  const [form, setForm] = useState<SignupForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"" | "ok" | "again">("");
  const [tried, setTried] = useState(false);

  const set = (p: Partial<SignupForm>) => setForm((f) => ({ ...f, ...p }));
  const one = <K extends "sim_time" | "used_before" | "packaging">(k: K, id: SignupForm[K]) =>
    set({ [k]: form[k] === id ? "" : id } as Partial<SignupForm>);
  const any = <K extends "controls" | "interests">(k: K, id: SignupForm[K][number]) => {
    const list = form[k] as string[];
    set({ [k]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } as Partial<SignupForm>);
  };

  const nameOk = form.name.trim().length > 0;
  const emailOk = EMAIL_OK.test(form.email.trim());
  const base = import.meta.env.BASE_URL;

  const submit = () => {
    setTried(true);
    if (!nameOk || !emailOk || busy) return;
    setError("");
    setBusy(true);
    sendSignup(form)
      .then(setDone)
      .catch((e: Error) => setError(e.message || "That didn't go through. Please try again."))
      .finally(() => setBusy(false));
  };

  return (
    <div className="bs">
      <div className="bs-page">
        <a className="bs-logo" href={base} title="Smoother Roads: coverage map">
          <img src={logoFull} alt="Smoother Roads" />
        </a>

        {done ? (
          <section className="bs-card bs-done">
            <h1>{done === "ok" ? "You're on the list" : "You're already on the list"}</h1>
            <p>
              {done === "ok"
                ? "Thank you for signing up. I'll email the beta download to "
                : "This email address was signed up before. The beta download goes to "}
              <strong>{form.email.trim()}</strong>.
            </p>
            <p className="bs-mut">The email comes from me personally, so it can take a little while. Check your spam folder too.</p>
            <a className="btn" href={base}>
              See where you can drive
            </a>
          </section>
        ) : (
          <form
            className="bs-card"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <header className="bs-head">
              <span className="bs-tag">Beta</span>
              <h1>Try the Smoother Roads beta</h1>
              <p>
                The beta has what is coming in 1.0.0: the new free vehicles, Street GPS and the locations, in one download. Sign up and
                I'll email you the download.
              </p>
            </header>

            <Question n={1} title="Your name or handle">
              <input
                className={"input" + (tried && !nameOk ? " bad" : "")}
                maxLength={60}
                autoComplete="nickname"
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
              />
              {tried && !nameOk && <p className="bs-err">Please enter a name or handle.</p>}
            </Question>

            <Question n={2} title="Your email">
              <input
                className={"input" + (tried && !emailOk ? " bad" : "")}
                type="email"
                maxLength={200}
                autoComplete="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
              />
              {tried && !emailOk ? (
                <p className="bs-err">Please enter a valid email address. The download is sent there.</p>
              ) : (
                <p className="bs-note">Only used to send you the beta. It is never shown on the site or shared.</p>
              )}
            </Question>

            <Question n={3} title="How should the mod be offered?" hint="Choose one">
              <Choices column options={PACKAGING} value={form.packaging} onChange={(id) => one("packaging", id)} />
              <textarea
                className="bs-why"
                maxLength={500}
                placeholder="Why that one? (optional)"
                value={form.packaging_why}
                onChange={(e) => set({ packaging_why: e.target.value })}
              />
            </Question>

            <Question n={4} title="What are you most interested in?" hint="Choose any">
              <Choices options={INTERESTS} value={form.interests} onChange={(id) => any("interests", id)} />
            </Question>

            <Question n={5} title="What do you drive with?" hint="Choose any">
              <Choices options={CONTROLS} value={form.controls} onChange={(id) => any("controls", id)} />
            </Question>

            <Question n={6} title="Have you used Smoother Roads before?" hint="Choose one">
              <Choices options={USED_BEFORE} value={form.used_before} onChange={(id) => one("used_before", id)} />
            </Question>

            <Question n={7} title="How long have you used Microsoft Flight Simulator 2024?" hint="Choose one">
              <Choices options={SIM_TIMES} value={form.sim_time} onChange={(id) => one("sim_time", id)} />
            </Question>

            <Question n={8} title="Anything else?" hint="Optional">
              <textarea maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
            </Question>

            <footer className="bs-foot">
              {error && <p className="bs-err">{error}</p>}
              <button className="btn cyan block" disabled={busy}>
                {busy ? "Sending…" : "Sign up for the beta"}
              </button>
              <p className="bs-note">Only your name and email are required.</p>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
