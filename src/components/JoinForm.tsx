"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { safeFetch as fetch } from "@/lib/api-client";

type Option = { slug: string; label: string };

const PLATFORMS = [
  "CTFtime",
  "TryHackMe",
  "Hack The Box",
  "PicoCTF",
  "PortSwigger Web Security Academy",
  "pwn.college",
  "Root-Me",
  "CryptoHack",
  "Other",
];

const EXPERIENCE = ["Beginner", "Intermediate", "Advanced", "Competitive / national level"];
const COMMITMENT = ["2–4 hours / week", "5–8 hours / week", "9–15 hours / week", "15+ hours / week"];

type Form = {
  fullName: string;
  email: string;
  country: string;
  city: string;
  university: string;
  academicYear: string;
  handle: string;
  platforms: string[];
  domains: string[];
  otherInterests: string;
  experienceLevel: string;
  previousCompetitions: string;
  previousTeams: string;
  github: string;
  linkedin: string;
  portfolio: string;
  writeupsUrl: string;
  projects: string;
  certifications: string;
  motivation: string;
  contribution: string;
  learningGoals: string;
  teamAvailability: string;
  timeCommitment: string;
  website: string;
};

const EMPTY: Form = {
  fullName: "",
  email: "",
  country: "",
  city: "",
  university: "",
  academicYear: "",
  handle: "",
  platforms: [],
  domains: [],
  otherInterests: "",
  experienceLevel: "",
  previousCompetitions: "",
  previousTeams: "",
  github: "",
  linkedin: "",
  portfolio: "",
  writeupsUrl: "",
  projects: "",
  certifications: "",
  motivation: "",
  contribution: "",
  learningGoals: "",
  teamAvailability: "Yes",
  timeCommitment: "",
  website: "",
};

const STEPS = [
  { n: 1, label: "Personal" },
  { n: 2, label: "Background" },
  { n: 3, label: "Portfolio" },
  { n: 4, label: "Motivation" },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const URL_RE = /^https?:\/\/[^\s]+\.[^\s]+/i;

const fieldBase =
  "mt-1.5 w-full border border-line bg-ink/60 px-3 py-2.5 text-[13px] text-bone placeholder:text-steel/70 focus:border-blood/60 focus:outline-none";

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="block">
      <span className="mono text-[9px] tracked text-ash">{children}</span>
      {hint && <span className="mono ml-2 text-[8px] tracked text-steel">{hint}</span>}
    </span>
  );
}

export function JoinForm({ domains }: { domains: Option[] }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: number; at: string } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const toggle = (key: "platforms" | "domains", value: string) => {
    const list = form[key];
    set(key, list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const validateStep = (n: number) => {
    const e: Record<string, string> = {};
    if (n === 1) {
      if (form.fullName.trim().length < 2) e.fullName = "Enter your full name.";
      if (!EMAIL.test(form.email.trim())) e.email = "Enter a valid email address.";
      if (form.country.trim().length < 2) e.country = "Country is required.";
    }
    if (n === 2) {
      if (form.handle.trim().length < 2) e.handle = "Enter your CTF handle.";
      if (form.domains.length === 0) e.domains = "Select at least one domain.";
      if (!form.experienceLevel) e.experienceLevel = "Select your experience level.";
    }
    if (n === 3) {
      for (const key of ["github", "linkedin", "portfolio", "writeupsUrl"] as const) {
        if (form[key] && !URL_RE.test(form[key])) {
          e[key] = "Use a full URL starting with https://";
        }
      }
    }
    if (n === 4) {
      if (form.motivation.trim().length < 40)
        e.motivation = "At least 40 characters, please — we actually read these.";
      if (!form.timeCommitment) e.timeCommitment = "Select a realistic commitment.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => {
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    if (!validateStep(4)) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        setServerError(data.message || "Could not submit the application.");
        if (data.errors) {
          const first = Object.keys(data.errors)[0];
          const stepFor: Record<string, number> = {
            fullName: 1, email: 1, country: 1,
            handle: 2, domains: 2, experienceLevel: 2,
            github: 3, linkedin: 3, portfolio: 3, writeupsUrl: 3,
            motivation: 4,
          };
          if (first && stepFor[first]) setStep(stepFor[first]);
        }
        return;
      }
      setSubmitted({ id: data.id, at: data.submittedAt });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setServerError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const err = (key: string) =>
    errors[key] ? (
      <span className="mono mt-1 block text-[9px] text-hot">{errors[key]}</span>
    ) : null;

  const review = useMemo(
    () => [
      ["Name", form.fullName],
      ["Email", form.email],
      ["Location", [form.city, form.country].filter(Boolean).join(", ")],
      ["University", form.university || "—"],
      ["Handle", form.handle ? `@${form.handle}` : "—"],
      ["Domains", form.domains.join(", ") || "—"],
      ["Experience", form.experienceLevel || "—"],
      ["Platforms", form.platforms.join(", ") || "—"],
      ["Commitment", form.timeCommitment || "—"],
      ["Team CTFs", form.teamAvailability],
      ["GitHub", form.github || "—"],
      ["LinkedIn", form.linkedin || "—"],
      ["Writeups", form.writeupsUrl || "—"],
    ],
    [form],
  );

  if (submitted) {
    return (
      <div className="mx-auto max-w-[720px]">
        <div className="border border-line bg-coal p-8 sm:p-10">
          <div className="mono flex items-center gap-2 text-[9px] tracked text-blood">
            <span className="led" /> APPLICATION RECEIVED
          </div>
          <h2 className="mt-4 text-[clamp(1.6rem,3.4vw,2.2rem)] font-semibold text-bone">
            You are in the review queue.
          </h2>
          <p className="mt-4 text-[14px] leading-[1.85] text-ash">
            Thanks, {form.fullName.split(" ")[0] || "operator"}. Your application
            is stored with reference <span className="text-bone">PG-APP-{String(submitted.id).padStart(4, "0")}</span>{" "}
            and reviewed by the core team. We respond within 14 days.
          </p>
          <div className="mono mt-6 grid gap-2 border-t border-line pt-4 text-[9px] tracked text-steel sm:grid-cols-2">
            <span>SUBMITTED {new Date(submitted.at).toLocaleString("en-GB")}</span>
            <span>STATUS: PENDING REVIEW</span>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/" className="btn-signal">Back to HQ</Link>
            <Link href="/engine" className="btn-signal btn-ghost">Try the guess engine</Link>
          </div>
        </div>
        <p className="mono mt-4 text-[8px] leading-relaxed tracked text-steel">
          WE NEVER PUBLISH APPLICATION DATA. IT IS VISIBLE ONLY TO ADMINISTRATORS.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
      {/* progress */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="mono text-[9px] tracked text-steel">APPLICATION PROGRESS</div>
        <ol className="mt-4 space-y-1">
          {STEPS.map((s) => {
            const state = step === s.n ? "current" : step > s.n ? "done" : "todo";
            return (
              <li
                key={s.n}
                className={`flex items-center gap-3 border-l-2 py-2.5 pl-3 ${
                  state === "current"
                    ? "border-blood bg-blood/[0.06]"
                    : state === "done"
                      ? "border-signal/50"
                      : "border-line"
                }`}
              >
                <span
                  className={`mono text-[9px] ${
                    state === "current" ? "text-blood" : state === "done" ? "text-signal" : "text-steel"
                  }`}
                >
                  {String(s.n).padStart(2, "0")}
                </span>
                <span className={`text-[12px] ${state === "todo" ? "text-steel" : "text-bone"}`}>
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mono mt-5 border-t border-line pt-4 text-[8px] leading-relaxed tracked text-steel">
          TAKES ABOUT 8 MINUTES.
          <br />
          SHORT HONEST ANSWERS BEAT LONG GENERIC ONES.
        </div>
      </aside>

      {/* form */}
      <div className="border border-line bg-coal">
        <div className="mono flex items-center justify-between border-b border-line px-5 py-3 text-[9px] tracked">
          <span className="text-ash">STEP {step} / 4 — {STEPS[step - 1].label.toUpperCase()}</span>
          <span className="text-steel">PG://RECRUITMENT</span>
        </div>

        <div className="p-5 sm:p-7">
          {step === 1 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <Label>Full name *</Label>
                <input
                  value={form.fullName}
                  onChange={(e) => set("fullName", e.target.value)}
                  placeholder="Youssef Adel"
                  className={fieldBase}
                />
                {err("fullName")}
              </label>
              <label className="block sm:col-span-2">
                <Label hint="Used for the team's response">Email address *</Label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="you@example.com"
                  className={fieldBase}
                />
                {err("email")}
              </label>
              <label className="block">
                <Label>Country *</Label>
                <input
                  value={form.country}
                  onChange={(e) => set("country", e.target.value)}
                  placeholder="Egypt"
                  className={fieldBase}
                />
                {err("country")}
              </label>
              <label className="block">
                <Label>City</Label>
                <input
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                  placeholder="Cairo"
                  className={fieldBase}
                />
              </label>
              <label className="block">
                <Label>University / Organisation</Label>
                <input
                  value={form.university}
                  onChange={(e) => set("university", e.target.value)}
                  placeholder="Sohag National University"
                  className={fieldBase}
                />
              </label>
              <label className="block">
                <Label hint="optional">Academic year</Label>
                <input
                  value={form.academicYear}
                  onChange={(e) => set("academicYear", e.target.value)}
                  placeholder="3rd year / graduate"
                  className={fieldBase}
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6">
              <label className="block">
                <Label>CTF username / handle *</Label>
                <input
                  value={form.handle}
                  onChange={(e) => set("handle", e.target.value)}
                  placeholder="0xOracle"
                  className={fieldBase}
                />
                {err("handle")}
              </label>

              <div>
                <Label>Main technical domains *</Label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {domains.map((d) => {
                    const on = form.domains.includes(d.label);
                    return (
                      <button
                        key={d.slug}
                        type="button"
                        onClick={() => toggle("domains", d.label)}
                        aria-pressed={on}
                        className={`mono border px-3 py-2 text-[9px] tracked-sm transition-colors ${
                          on
                            ? "border-blood bg-blood/10 text-bone"
                            : "border-line text-ash hover:border-blood/40"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
                {err("domains")}
              </div>

              <div>
                <Label hint="select any that apply">CTF platforms used</Label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => {
                    const on = form.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggle("platforms", p)}
                        aria-pressed={on}
                        className={`mono border px-3 py-2 text-[9px] tracked-sm transition-colors ${
                          on
                            ? "border-blood bg-blood/10 text-bone"
                            : "border-line text-ash hover:border-blood/40"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <Label>CTF experience level *</Label>
                <select
                  value={form.experienceLevel}
                  onChange={(e) => set("experienceLevel", e.target.value)}
                  className={fieldBase}
                >
                  <option value="">Select…</option>
                  {EXPERIENCE.map((x) => (
                    <option key={x} value={x}>{x}</option>
                  ))}
                </select>
                {err("experienceLevel")}
              </label>

              <label className="block">
                <Label hint="optional">Other technical interests</Label>
                <input
                  value={form.otherInterests}
                  onChange={(e) => set("otherInterests", e.target.value)}
                  placeholder="malware analysis, radio, compilers…"
                  className={fieldBase}
                />
              </label>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <Label hint="optional">Previous CTF competitions</Label>
                  <textarea
                    value={form.previousCompetitions}
                    onChange={(e) => set("previousCompetitions", e.target.value)}
                    rows={3}
                    placeholder="Event, year, placement…"
                    className={`${fieldBase} resize-none`}
                  />
                </label>
                <label className="block">
                  <Label hint="optional">Previous team experience</Label>
                  <textarea
                    value={form.previousTeams}
                    onChange={(e) => set("previousTeams", e.target.value)}
                    rows={3}
                    placeholder="Teams you played with, roles…"
                    className={`${fieldBase} resize-none`}
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-5 sm:grid-cols-2">
              {(
                [
                  ["github", "GitHub profile"],
                  ["linkedin", "LinkedIn profile"],
                  ["portfolio", "Personal portfolio (optional)"],
                  ["writeupsUrl", "CTF writeups link"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block">
                  <Label>{label}</Label>
                  <input
                    value={form[key]}
                    onChange={(e) => set(key, e.target.value)}
                    placeholder="https://…"
                    className={fieldBase}
                  />
                  {err(key)}
                </label>
              ))}
              <label className="block sm:col-span-2">
                <Label hint="optional">Relevant projects</Label>
                <textarea
                  value={form.projects}
                  onChange={(e) => set("projects", e.target.value)}
                  rows={3}
                  placeholder="Tools, research, CTF challenge repos…"
                  className={`${fieldBase} resize-none`}
                />
              </label>
              <label className="block sm:col-span-2">
                <Label hint="optional">Certifications</Label>
                <input
                  value={form.certifications}
                  onChange={(e) => set("certifications", e.target.value)}
                  placeholder="OSCP in progress, eJPT…"
                  className={fieldBase}
                />
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-6">
              <label className="block">
                <Label>Why do you want to join Professional Guessers? *</Label>
                <textarea
                  value={form.motivation}
                  onChange={(e) => set("motivation", e.target.value)}
                  rows={4}
                  placeholder="Be specific. What are you stuck on, and what are you chasing?"
                  className={`${fieldBase} resize-none`}
                />
                {err("motivation")}
              </label>
              <label className="block">
                <Label hint="optional">What can you contribute to the community?</Label>
                <textarea
                  value={form.contribution}
                  onChange={(e) => set("contribution", e.target.value)}
                  rows={3}
                  placeholder="Writeups, mentoring, tooling, organisation…"
                  className={`${fieldBase} resize-none`}
                />
              </label>
              <label className="block">
                <Label hint="optional">Current learning goals</Label>
                <textarea
                  value={form.learningGoals}
                  onChange={(e) => set("learningGoals", e.target.value)}
                  rows={3}
                  className={`${fieldBase} resize-none`}
                />
              </label>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <Label>Comfortable with team CTFs?</Label>
                  <select
                    value={form.teamAvailability}
                    onChange={(e) => set("teamAvailability", e.target.value)}
                    className={fieldBase}
                  >
                    {["Yes", "Sometimes", "Prefer solo / not sure"].map((x) => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <Label>Realistic weekly time *</Label>
                  <select
                    value={form.timeCommitment}
                    onChange={(e) => set("timeCommitment", e.target.value)}
                    className={fieldBase}
                  >
                    <option value="">Select…</option>
                    {COMMITMENT.map((x) => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>
                  {err("timeCommitment")}
                </label>
              </div>

              <div className="border border-line bg-ink/40 p-4">
                <div className="mono text-[9px] tracked text-blood">REVIEW BEFORE SUBMITTING</div>
                <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {review.map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="mono text-[8px] tracked text-steel">{k}</dt>
                      <dd className="truncate text-[12px] text-bone">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* honeypot — hidden from humans */}
              <label className="hidden" aria-hidden>
                Website
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={(e) => set("website", e.target.value)}
                />
              </label>

              {serverError && (
                <div className="border border-hot/50 bg-hot/[0.06] p-3">
                  <p className="mono text-[10px] text-hot">{serverError}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
          <button
            type="button"
            onClick={back}
            disabled={step === 1}
            className="mono border border-line px-4 py-2.5 text-[9px] tracked text-ash transition-colors hover:border-blood/40 hover:text-bone disabled:opacity-35"
          >
            ← BACK
          </button>
          <div className="flex items-center gap-3">
            <span className="mono hidden text-[8px] tracked text-steel sm:block">
              {step} / 4
            </span>
            {step < 4 ? (
              <button type="button" onClick={next} className="btn-signal">
                CONTINUE →
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={submitting} className="btn-signal">
                {submitting ? "SUBMITTING…" : "SUBMIT APPLICATION"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
