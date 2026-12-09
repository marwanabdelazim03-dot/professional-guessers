"use client";

import { useEffect, useRef, useState } from "react";

type Line = { kind: "in" | "out" | "warn" | "flag" | "title"; text: string };

const FLAG = "PG{pr0f3ssi0n4l_gu3ss3rs_w3lc0m3_t0_pr0f3ssi0n4l_gu3ss3rs}";

const FS: Record<string, string | null> = {
  "/": null,
  "/home": null,
  "/home/guesser": null,
  "/home/guesser/notes": null,
  "/home/guesser/flag.txt":
    "congratulations. you stopped guessing and started looking.\n" + FLAG,
  "/home/guesser/readme.txt":
    "PROFESSIONAL GUESSERS — GUESS ENGINE v2.6\n" +
    "-----------------------------------------\n" +
    "This shell is a sandbox. Everything here is fake except the flag.\n" +
    "Try: ls, cat, cd, pwd, whoami, hint, history, clear.",
  "/home/guesser/.env":
    "TEAM=professional_guessers\nMOTTO=we_are_just_guessing_professionally\nFLAG_LOCATION=definitely_not_here",
  "/home/guesser/notes/method.txt":
    "01 recon before guesswork\n02 hypothesis, then hammer\n03 the flag is a lie until proven\n04 automate the boring guesses\n05 write the writeup",
  "/home/guesser/notes/last_ctf.txt":
    "rank 3/214 · 9 solves · 1 first blood · lost to the crypto team again",
  "/home/guesser/challenges": null,
  "/home/guesser/challenges/web_101": "rooted by: 0xOracle · time 00:12:41",
  "/home/guesser/challenges/pwn_400": "unresolved. nullbyte_ghost is on it.",
};

const TREE: Record<string, string[]> = {
  "/": ["home"],
  "/home": ["guesser"],
  "/home/guesser": ["notes", "challenges", "flag.txt", "readme.txt", ".env"],
  "/home/guesser/notes": ["method.txt", "last_ctf.txt"],
  "/home/guesser/challenges": ["web_101", "pwn_400"],
};

const BANNER = [
  "  ██████╗  ██████╗     ██████╗ ██╗   ██╗███████╗███████╗███████╗",
  " ██╔════╝ ██╔════╝    ██╔══██╗██║   ██║██╔════╝██╔════╝██╔════╝",
  " ██║  ███╗██║  ███╗   ██████╔╝██║   ██║█████╗  ███████╗███████╗",
  " ██║   ██║██║   ██║   ██╔══██╗██║   ██║██╔══╝  ╚════██║╚════██║",
  " ╚██████╔╝╚██████╔╝   ██║  ██║╚██████╔╝███████╗███████║███████║",
  "  ╚═════╝  ╚═════╝    ╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚══════╝╚══════╝",
];

const INTRO: Line[] = [
  { kind: "title", text: BANNER.join("\n") },
  { kind: "out", text: "GUESS ENGINE v2.6 — Professional Guessers sandbox" },
  { kind: "out", text: "Type 'help' for commands. Type 'ls' to look around." },
  { kind: "warn", text: "Everything here is fake. Except one thing." },
  { kind: "out", text: "" },
];

export function Terminal() {
  const [cwd, setCwd] = useState("/home/guesser");
  const [lines, setLines] = useState<Line[]>(INTRO);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [foundFlag, setFoundFlag] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, busy]);

  const push = (items: Line[]) => setLines((prev) => [...prev, ...items]);

  const resolve = (arg: string): string => {
    if (!arg) return cwd;
    if (arg.startsWith("/")) return arg.replace(/\/+$/, "") || "/";
    const parts = (cwd === "/" ? "" : cwd).split("/").filter(Boolean);
    for (const seg of arg.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") parts.pop();
      else parts.push(seg);
    }
    return "/" + parts.join("/");
  };

  const run = (raw: string) => {
    const cmd = raw.trim();
    push([{ kind: "in", text: `${cwd} $ ${cmd}` }]);
    if (!cmd) return;

    setHistory((h) => [...h, cmd]);
    setHistIdx(-1);

    const [name, ...rest] = cmd.split(/\s+/);
    const arg = rest.join(" ");

    switch (name) {
      case "help":
        push([
          {
            kind: "out",
            text:
              "AVAILABLE COMMANDS\n" +
              "  ls [dir]        list files\n" +
              "  cd <dir>        change directory (.. to go up)\n" +
              "  pwd             print working directory\n" +
              "  cat <file>      print a file\n" +
              "  whoami          who you are\n" +
              "  id              operative record\n" +
              "  hint            a professional guess\n" +
              "  history         your previous guesses\n" +
              "  echo <text>     say something\n" +
              "  clear           wipe the screen\n" +
              "  banner          show the logo again",
          },
        ]);
        break;

      case "ls": {
        const target = resolve(arg.replace(/^-la?$/, "").trim());
        const kids = TREE[target];
        if (!kids) {
          push([{ kind: "warn", text: `ls: ${arg || target}: no such directory` }]);
        } else {
          push([
            {
              kind: "out",
              text: kids
                .map((k) => (FS[`${target === "/" ? "" : target}/${k}`] === null ? `${k}/` : k))
                .join("   "),
            },
          ]);
        }
        break;
      }

      case "cd": {
        const target = resolve(arg);
        if (TREE[target]) setCwd(target);
        else push([{ kind: "warn", text: `cd: ${arg}: no such directory` }]);
        break;
      }

      case "pwd":
        push([{ kind: "out", text: cwd }]);
        break;

      case "cat": {
        const target = resolve(arg);
        const content = FS[target];
        if (content === undefined)
          push([{ kind: "warn", text: `cat: ${arg}: no such file` }]);
        else if (content === null)
          push([{ kind: "warn", text: `cat: ${arg}: is a directory` }]);
        else {
          push([{ kind: /flag/i.test(target) ? "flag" : "out", text: content }]);
          if (/flag/i.test(target)) setFoundFlag(true);
        }
        break;
      }

      case "whoami":
        push([{ kind: "out", text: "guesser — a professional one" }]);
        break;

      case "id":
        push([
          {
            kind: "out",
            text: "uid=1337(guesser) gid=1337(professional_guessers) groups=1337(ctf),0(wheel-of-guesses)",
          },
        ]);
        break;

      case "hint":
        push([
          {
            kind: "warn",
            text: "professional guess #1: the flag is not in .env. it is in a file literally named flag.txt.",
          },
        ]);
        break;

      case "history":
        push([
          {
            kind: "out",
            text: history.map((h, i) => `  ${String(i + 1).padStart(3, " ")}  ${h}`).join("\n"),
          },
        ]);
        break;

      case "echo":
        push([{ kind: "out", text: arg }]);
        break;

      case "banner":
        push([{ kind: "title", text: BANNER.join("\n") }]);
        break;

      case "clear":
        setLines([]);
        break;

      case "sudo":
        push([
          {
            kind: "warn",
            text: "guesser is not in the sudoers file. this incident has been professionally guessed.",
          },
        ]);
        break;

      case "flag":
      case "flags":
        push([
          {
            kind: "warn",
            text: "nice try. run 'ls', then read what you find.",
          },
        ]);
        break;

      default:
        push([
          {
            kind: "warn",
            text: `${name}: command not found — but that was a good guess. try 'help'.`,
          },
        ]);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    run(input);
    setInput("");
  };

  return (
    <div className="hud-corners relative border border-line bg-[#0b0b0e]">
      {/* title bar */}
      <div className="flex items-center justify-between border-b border-line bg-panel/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-hot" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#c9a227]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#3ddc84]" />
          <span className="ml-3 font-mono text-[10px] tracked text-steel">
            guess-engine — bash — 92×24
          </span>
        </div>
        <div className="font-mono text-[10px] tracked text-steel">{cwd}</div>
      </div>

      {/* screen */}
      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        className="crt h-[520px] cursor-text overflow-y-auto px-5 py-5 font-mono text-[12.5px] leading-[1.75]"
      >
        {lines.map((l, i) => (
          <pre
            key={i}
            className={`whitespace-pre-wrap break-words ${
              l.kind === "in"
                ? "text-bone"
                : l.kind === "warn"
                  ? "text-[#c9a227]"
                  : l.kind === "flag"
                    ? "text-hot glow-text"
                    : l.kind === "title"
                      ? "text-hot text-[9px] leading-[1.15] sm:text-[11px]"
                      : "text-ash"
            }`}
          >
            {l.text}
          </pre>
        ))}

        {busy && <pre className="text-steel">…</pre>}

        <form onSubmit={onSubmit} className="mt-1 flex items-center gap-2">
          <span className="shrink-0 text-hot">{cwd} $</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                const next = histIdx < 0 ? history.length - 1 : histIdx - 1;
                if (next >= 0) {
                  setHistIdx(next);
                  setInput(history[next]);
                }
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                const next = histIdx + 1;
                if (next >= history.length) {
                  setHistIdx(-1);
                  setInput("");
                } else {
                  setHistIdx(next);
                  setInput(history[next]);
                }
              }
            }}
            spellCheck={false}
            autoComplete="off"
            aria-label="Terminal input"
            className="flex-1 bg-transparent text-bone caret-transparent focus:outline-none"
          />
          <span className="caret -ml-2 h-[15px] w-[8px] shrink-0 bg-hot" />
        </form>
      </div>

      {/* status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-panel/80 px-4 py-3">
        <div className="font-mono text-[10px] tracked text-steel">
          {foundFlag ? (
            <span className="text-hot">FLAG CAPTURED — NICE GUESS</span>
          ) : (
            <>STATUS: <span className="text-ash">UNRESOLVED</span></>
          )}
        </div>
        {foundFlag ? (
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(FLAG)}
            className="border border-blood px-4 py-2 font-mono text-[10px] tracked text-blood transition-colors hover:bg-blood hover:text-ink"
          >
            Copy flag
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run("ls")}
            className="border border-line px-4 py-2 font-mono text-[10px] tracked text-ash transition-colors hover:border-blood/60 hover:text-blood"
          >
            Run ls
          </button>
        )}
      </div>
    </div>
  );
}
