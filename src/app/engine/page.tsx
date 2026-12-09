import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Terminal } from "@/components/Terminal";
import { Reveal, SectionTag } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guess Engine",
  description:
    "A sandbox terminal from Professional Guessers. Run ls, read the files, capture the flag.",
};

const TIPS = [
  { k: "ls", v: "Look around before you assume anything. The answer is usually already listed." },
  { k: "cat", v: "Read what you found. Files named after what they contain are a gift." },
  { k: "hint", v: "We will help — but only after you have made a guess first." },
  { k: "flag", v: "Not a command. Never was. The flag is a file, not a shortcut." },
];

export default function EnginePage() {
  return (
    <>
      <PageHeader
        code="07"
        label="Guess Engine"
        title={<>A sandbox built for guessing.</>}
        description="A filesystem, a handful of files and exactly one flag. It is not hard — it is a warm-up. Look around, read what you find, and capture it in the known format."
        meta={["VERSION 2.6", "SANDBOX: ACTIVE", "FLAG FORMAT: PG{...}"]}
      />

      <div className="relative mx-auto max-w-[1360px] px-5 py-14 sm:px-8">
        <Reveal>
          <Terminal />
        </Reveal>

        <div className="mt-12 grid gap-px border border-line/70 bg-line/50 sm:grid-cols-2 lg:grid-cols-4">
          {TIPS.map((t, i) => (
            <Reveal key={t.k} as="article" delay={i * 70}>
              <div className="group h-full bg-coal p-7 transition-colors hover:bg-panel">
                <div className="mono text-[11px] tracked text-blood">$ {t.k}</div>
                <p className="mt-4 text-[13px] leading-[1.85] text-ash">{t.v}</p>
                <div className="mono mt-6 text-[8px] tracked text-steel opacity-0 transition-opacity group-hover:opacity-100">
                  COMMAND INDEX / {String(i + 1).padStart(2, "0")}
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={140}>
          <div className="hud-panel hud-corner mt-12 p-8 sm:p-10">
            <SectionTag>Flag format</SectionTag>
            <div className="mono mt-5 text-[clamp(1rem,3vw,1.8rem)] leading-relaxed text-hot glow-text">
              PG&#123;&lt;words_made_of_letters_and_digits&gt;&#125;
            </div>
            <p className="mt-5 max-w-[700px] text-[14px] leading-[1.9] text-ash">
              Every Professional Guessers flag is wrapped in PG&#123; … &#125;
              and written in the usual capture-the-flag style: lowercase,
              underscores, and the vowels traded for digits. If it does not look
              like that, it is not a flag — keep guessing.
            </p>
          </div>
        </Reveal>
      </div>
    </>
  );
}
