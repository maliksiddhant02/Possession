// Séance Studio: speak → the Ward → the ghost board → (optionally) a real chip.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  ForthError,
  Possession,
  SerialLink,
  WardRefusal,
  capVerb,
  conjure,
  decodeShare,
  encodeShare,
  httpSpirit,
  partPins,
  pinName,
  pinTable,
  suggestions,
  tokenize,
  ward,
  type BoardId,
  type Cap,
  type LinkEntry,
  type Manifest,
  type SpellDraft,
  type WardReport,
} from "@possession/core";
import {
  Bench,
  BoardPicker,
  CodeWindow,
  Console,
  Icon,
  Ouija,
  TopBar,
  WardPanel,
  linkToConsole,
  useBuzzerSound,
  useGhostRunner,
  type CodeMark,
  type ConsoleLine,
  type OuijaTarget,
} from "@possession/ui";
import { FAMILIAR_URL } from "./links.ts";
import styles from "./Studio.module.css";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const remote = httpSpirit();

type Phase = "idle" | "conjuring" | "warding" | "running";
type LinkState = "none" | "connecting" | "binding" | "possessed" | "error";

interface GrimoireEntry {
  id: string;
  title: string;
  board: BoardId;
  spell: string;
  at: number;
}

const STARTER = `\\ Speak above, or write Forth here.
: breathe ( -- )
  256 0 do i led pwm! 4 ms loop
  0 255 do i led pwm! 4 ms -1 +loop ;
' breathe haunt
`;

function loadGrimoire(): GrimoireEntry[] {
  try {
    return JSON.parse(localStorage.getItem("possession.grimoire") ?? "[]") as GrimoireEntry[];
  } catch {
    return [];
  }
}

/** Words to put on the Ouija rail: the spell's words in order, without numbers or comments. */
function railWords(spell: string): string[] {
  const out: string[] = [];
  for (const t of tokenize(spell)) {
    if (t.kind !== "word") continue;
    if (!out.includes(t.text)) out.push(t.text);
  }
  return out;
}

export function Studio({ shared }: { shared?: string }) {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const parts = partPins(spec);
  const [runner, snap] = useGhostRunner(spec);

  const [request, setRequest] = useState("");
  const [spell, setSpell] = useState(STARTER);
  const [draft, setDraft] = useState<SpellDraft | undefined>();
  const [report, setReport] = useState<WardReport | undefined>();
  const [revealed, setRevealed] = useState(6);
  const [revoked, setRevoked] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>("idle");
  const [ouija, setOuija] = useState<OuijaTarget>({ kind: "rest" });
  const [spirit, setSpirit] = useState<{ online: boolean; model?: string; use: "offline" | "online" }>({ online: false, use: "offline" });
  const [hand, setHand] = useState(0);
  const [sound, setSound] = useState(false);
  const [tab, setTab] = useState<"ghost" | "chip" | "words">("ghost");
  const [linkState, setLinkState] = useState<LinkState>("none");
  const [chipLog, setChipLog] = useState<LinkEntry[]>([]);
  const [toast, setToast] = useState<string | undefined>();
  const [grimoire, setGrimoire] = useState<GrimoireEntry[]>(loadGrimoire);
  const [listening, setListening] = useState(false);
  const linkRef = useRef<SerialLink | null>(null);
  const possessionRef = useRef<Possession | null>(null);
  const conjuring = useRef(false);

  useBuzzerSound(runner.source, parts.buzzer, sound);

  const say = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), 3600);
  }, []);

  useEffect(() => {
    localStorage.setItem("possession.board", boardId);
  }, [boardId]);

  useEffect(() => {
    void remote.status().then((s) => setSpirit({ ...s, use: s.online ? "online" : "offline" }));
  }, []);

  // A shared spell arrives in the URL.
  useEffect(() => {
    if (!shared) return;
    const s = decodeShare(shared);
    if (!s) return;
    if (s.board in BOARDS) setBoardId(s.board);
    setSpell(s.spell);
    setDraft({ title: s.title, intent: "blink", spell: s.spell, explanation: "A spell someone shared with you. The Ward checks it before anything runs.", source: "offline", notes: [], params: {} });
  }, [shared]);

  // The manifest: everything the spell asks for, minus what the person revoked.
  const manifestFor = useCallback(
    (r: WardReport | undefined): Manifest | undefined => {
      if (!r || !revoked.size) return undefined;
      const m: Manifest = {};
      for (const req of r.requested) m[req.pin] = req.caps.filter((c) => !revoked.has(`${req.pin}:${c}`));
      return m;
    },
    [revoked],
  );

  // On first load, rehearse the starter spell so the bench is alive.
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !report?.ok || report.spell !== spell) return;
    booted.current = true;
    rehearse(spell, report);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  // Live Ward on every edit (debounced), unless a conjuring is streaming in.
  useEffect(() => {
    if (conjuring.current) return;
    const id = window.setTimeout(() => {
      const first = ward(spell, spec);
      const m = manifestFor(first);
      setReport(m ? ward(spell, spec, { manifest: m }) : first);
    }, 260);
    return () => window.clearTimeout(id);
  }, [spell, spec, manifestFor]);

  // Board change: fresh ghost, banish the old habit.
  useEffect(() => {
    runner.reset(spec);
    setPhase("idle");
    setRevoked(new Set());
  }, [spec, runner]);

  useEffect(() => {
    runner.setHand(hand / 100);
  }, [hand, runner]);

  const rehearse = useCallback(
    (text = spell, r = report) => {
      if (!r || r.spell !== text || !r.ok) {
        setOuija({ kind: "no" });
        say(r?.reasons[0] ? `The Ward refused it: ${r.reasons[0]}` : "Let the Ward finish first.");
        return false;
      }
      const granted = r.manifest;
      runner.reset(spec, undefined, (pin: number, cap: Cap, word: string, at) => {
        if (!(granted[pin] ?? []).includes(cap)) throw new ForthError("pin", `\`${word}\` tried to ${capVerb(cap)} ${pinName(spec, pin)}, which wasn't granted`, at);
      });
      runner.setHand(hand / 100);
      const res = runner.load(text);
      if (!res.ok) {
        say(res.errors[0]?.message ?? "It didn't compile.");
        return false;
      }
      setPhase("running");
      return true;
    },
    [spell, report, runner, spec, hand, say],
  );

  const onConjure = useCallback(
    async (text = request) => {
      if (!text.trim() || phase === "conjuring") return;
      conjuring.current = true;
      setPhase("conjuring");
      setRevoked(new Set());
      setRevealed(0);
      setReport(undefined);
      setOuija({ kind: "rest" });
      try {
        const outcome = await conjure(text, spec, { mode: spirit.use, remote });
        const full = outcome.draft.spell;
        setDraft(outcome.draft);
        // Let the spell arrive like it's being spelled out.
        const words = railWords(full);
        const step = Math.max(3, Math.ceil(full.length / 70));
        for (let n = 0; n <= full.length; n += step) {
          const partial = full.slice(0, n);
          setSpell(partial);
          const last = railWords(partial).pop();
          if (last) setOuija({ kind: "word", index: Math.max(0, words.indexOf(last)) });
          await sleep(14);
        }
        setSpell(full);
        setPhase("warding");
        setReport(outcome.report);
        for (let k = 1; k <= 6; k++) {
          setRevealed(k);
          await sleep(120);
        }
        setOuija({ kind: outcome.report.ok ? "yes" : "no" });
        if (outcome.report.ok) {
          await sleep(500);
          conjuring.current = false;
          rehearse(full, outcome.report);
        } else {
          setPhase("idle");
        }
        if (outcome.tries.length > 1) say(`The spirit needed ${outcome.tries.length} tries: the Ward sent it back with reasons.`);
      } catch (e) {
        say((e as Error).message);
        setPhase("idle");
      } finally {
        conjuring.current = false;
      }
    },
    [request, phase, spec, spirit.use, rehearse, say],
  );

  const onBanish = useCallback(async () => {
    runner.load("banish");
    runner.reset(spec);
    setPhase("idle");
    setOuija({ kind: "rest" });
    if (possessionRef.current && linkState === "possessed") await possessionRef.current.banish();
  }, [runner, spec, linkState]);

  const onPossess = useCallback(async () => {
    if (!report?.ok || report.spell !== spell) return say("The Ward has to pass this exact spell first.");
    if (spec.firmware.status !== "possessable") return say(`The ${spec.short} is ghost-only for now: ${spec.firmware.note}`);
    if (!SerialLink.supported()) return say("Possessing a real board needs WebSerial (desktop Chrome or Edge).");
    try {
      if (!linkRef.current?.open) {
        setLinkState("connecting");
        const link = new SerialLink();
        link.onEntry((e) => setChipLog((l) => [...l.slice(-400), e]));
        await link.connect();
        linkRef.current = link;
        possessionRef.current = new Possession(link, spec);
      }
      if (possessionRef.current?.board.id !== spec.id) possessionRef.current = new Possession(linkRef.current!, spec);
      setTab("chip");
      setLinkState("binding");
      const res = await possessionRef.current!.cast(spell, report);
      if (!res.ok) {
        setLinkState("error");
        const failed = res.lines[res.failedAt ?? 0];
        say(`The chip didn't accept: ${failed?.line ?? "the prelude"} → ${failed?.result.error ?? "no answer"}`);
        return;
      }
      setLinkState("possessed");
      rehearse();
      say(`Possessed. The ${spec.short} is running it; the ghost mirrors what it should be doing.`);
    } catch (e) {
      if (e instanceof WardRefusal) say(e.message);
      else say((e as Error).message || "No port chosen.");
      setLinkState(linkRef.current?.open ? "possessed" : "none");
    }
  }, [report, spell, spec, rehearse, say]);

  const onToggle = useCallback((pin: number, cap: Cap, on: boolean) => {
    // Revoking a permission takes effect at once: the running habit is stopped, not left to finish.
    if (!on) {
      runner.reset(spec);
      setPhase("idle");
      setOuija({ kind: "no" });
    }
    setRevoked((prev) => {
      const next = new Set(prev);
      if (on) next.delete(`${pin}:${cap}`);
      else next.add(`${pin}:${cap}`);
      return next;
    });
  }, [runner, spec]);

  const onSave = useCallback(() => {
    const entry: GrimoireEntry = { id: crypto.randomUUID(), title: draft?.title ?? "Untitled spell", board: boardId, spell, at: Date.now() };
    const next = [entry, ...grimoire].slice(0, 40);
    setGrimoire(next);
    localStorage.setItem("possession.grimoire", JSON.stringify(next));
    say(`Saved “${entry.title}” to the Grimoire.`);
  }, [draft, boardId, spell, grimoire, say]);

  const onShare = useCallback(async () => {
    const code = encodeShare({ board: boardId, title: draft?.title ?? "A spell", spell });
    const url = `${location.origin}${location.pathname}#/studio?s=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      say("Share link copied. Whoever opens it gets the spell and the Ward's verdict.");
    } catch {
      say(url);
    }
  }, [boardId, draft, spell, say]);

  const onListen = useCallback(() => {
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!SR) return say("This browser can't listen; type it instead.");
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    let final = "";
    rec.onresult = (e) => {
      final = Array.from(e.results).map((r) => r[0].transcript).join(" ");
      setRequest(final);
    };
    rec.onend = () => {
      setListening(false);
      if (final.trim()) void onConjure(final);
    };
    setListening(true);
    rec.start();
  }, [onConjure, say]);

  // Marks for the code window: the Ward's complaint, and the word the spirit is running now.
  const marks = useMemo<CodeMark[]>(() => {
    const m: CodeMark[] = [];
    const fail = report?.spell === spell ? report.firstFailure : undefined;
    if (fail?.at) m.push({ span: fail.at, kind: "error", title: fail.detail });
    if (phase === "running" && snap.active) m.push({ span: snap.active, kind: "active" });
    return m;
  }, [report, spell, phase, snap.active]);

  const words = useMemo(() => railWords(spell), [spell]);
  useEffect(() => {
    if (phase !== "running" || !snap.active) return;
    const tok = tokenize(spell).find((t) => t.start === snap.active!.start);
    const i = tok ? words.indexOf(tok.text) : -1;
    if (i >= 0) setOuija({ kind: "word", index: i });
  }, [snap.active, phase, spell, words]);

  const consoleLines: ConsoleLine[] = useMemo(() => {
    const out = snap.output
      .split("\n")
      .filter(Boolean)
      .slice(-200)
      .map((t) => ({ kind: "out" as const, text: t }));
    const errs = snap.errors.slice(-20).map((t) => ({ kind: "err" as const, text: t }));
    return [...out, ...errs];
  }, [snap.output, snap.errors]);

  const pins = pinTable(spec);
  const partName = (pin: number) => spec.parts.find((p) => p.pin === pin)?.id;
  const benchMarks = report?.requested.map((r) => ({ pin: r.pin, granted: r.caps.every((c) => (manifestFor(report)?.[r.pin] ?? r.caps).includes(c)) }));
  const possessable = spec.firmware.status === "possessable";
  const ouijaTone = ouija.kind === "no" ? "ember" : ouija.kind === "yes" || phase === "running" ? "ghost" : "idle";
  const ouijaCaption =
    phase === "conjuring" ? "the spirit is spelling" : phase === "warding" ? "the Ward deliberates" : phase === "running" ? `${linkState === "possessed" ? "possessing" : "rehearsing"} · ${snap.spiritWord ?? "main"}` : undefined;

  return (
    <div className={styles.studio}>
      <TopBar
        sub="Séance Studio"
        links={[
          { href: "#/", label: "How it works" },
          { href: "#/studio", label: "Studio", active: true },
          { href: FAMILIAR_URL, label: "Familiar" },
        ]}
        right={
          <>
            <button
              type="button"
              className={`tag ${spirit.use === "online" ? "tag--ember" : "tag--ghost"}`}
              style={{ cursor: spirit.online ? "pointer" : "default", background: "transparent" }}
              onClick={() => spirit.online && setSpirit((s) => ({ ...s, use: s.use === "online" ? "offline" : "online" }))}
              title={spirit.online ? "Switch between the online spirit (AI) and the offline spirit" : "No API key on the server: the offline spirit is answering"}
            >
              <span className="tag__dot" /> {spirit.use === "online" ? `online spirit · ${spirit.model}` : "offline spirit"}
            </button>
            <BoardPicker value={boardId} onChange={setBoardId} />
          </>
        }
      />

      <main className={styles.grid}>
        {/* ── left: incantation + spell ─────────────────────────────── */}
        <section className={`${styles.left} panel`}>
          <div className={styles.block}>
            <div className="label">01 · Incantation</div>
            <form
              className={styles.ask}
              onSubmit={(e) => {
                e.preventDefault();
                void onConjure();
              }}
            >
              <textarea
                className={styles.askInput}
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void onConjure();
                  }
                }}
                placeholder="Speak your will…  e.g. “make it breathe like it's alive”"
                rows={2}
                aria-label="What should the board do?"
              />
              <div className={styles.askRow}>
                <button type="button" className={`btn btn--icon ${listening ? "btn--ember" : ""}`} onClick={onListen} aria-label="Speak it" title="Speak it">
                  <Icon.mic on={listening} />
                </button>
                <button type="submit" className="btn btn--ember" disabled={!request.trim() || phase === "conjuring"}>
                  {phase === "conjuring" ? "Conjuring…" : "Conjure"}
                </button>
              </div>
            </form>
            <div className="chips">
              {suggestions(spec).slice(0, 6).map((s) => (
                <button
                  key={s}
                  type="button"
                  className="chip-suggest"
                  onClick={() => {
                    setRequest(s);
                    void onConjure(s);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className={`${styles.block} ${styles.spellBlock}`}>
            <div className={styles.spellHead}>
              <div>
                <div className="label">Spell {draft && <span className={styles.src}>· {draft.source === "llm" ? "online spirit" : "offline spirit"}</span>}</div>
                <h2 className={styles.spellTitle}>{draft?.title ?? "Breathe"}</h2>
              </div>
            </div>
            {draft?.explanation && <p className={styles.explain}>{draft.explanation}</p>}
            {draft?.notes.map((n) => (
              <p key={n} className={styles.note}>
                {n}
              </p>
            ))}
            <div className={styles.code}>
              <CodeWindow value={spell} onChange={(v) => setSpell(v)} marks={marks} label="Spell (Forth)" />
            </div>
            <div className={styles.actions}>
              <button type="button" className="btn btn--ghost" onClick={() => rehearse()} disabled={!report?.ok || report.spell !== spell}>
                Rehearse on ghost
              </button>
              <button
                type="button"
                className="btn btn--ember"
                onClick={() => void onPossess()}
                disabled={!report?.ok || report.spell !== spell || !possessable}
                title={!possessable ? `${spec.short}: ghost only for now` : "Send to a real board over WebSerial"}
              >
                <Icon.plug /> {linkState === "binding" ? "Binding…" : linkState === "connecting" ? "Choose port…" : "Possess"}
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => void onBanish()}>
                Banish
              </button>
              <span className={styles.spacer} />
              <button type="button" className="btn btn--quiet btn--icon" onClick={onSave} title="Save to the Grimoire" aria-label="Save to the Grimoire">
                <Icon.book />
              </button>
              <button type="button" className="btn btn--quiet btn--icon" onClick={() => void onShare()} title="Copy a share link" aria-label="Copy a share link">
                <Icon.share />
              </button>
            </div>
          </div>
        </section>

        {/* ── centre: the bench ─────────────────────────────────────── */}
        <section className={styles.stage} aria-label="The bench">
          <Bench
            spec={spec}
            source={runner.source}
            possessed={linkState === "possessed"}
            showHand={"pad" in parts && hand > 0}
            showReadout={"pad" in parts}
            marks={benchMarks}
          />
          <div className={styles.rail}>
            <Ouija words={words} target={ouija} tone={ouijaTone} caption={ouijaCaption} />
          </div>
          <div className={styles.hudBottom}>
            <span className={`tag ${linkState === "possessed" ? "tag--ember" : "tag--ghost"}`}>
              <span className={`tag__dot ${phase === "running" ? "tag__dot--live" : ""}`} />
              {linkState === "possessed" ? "possessed · real chip" : "ghost board"}
            </span>
            <span className="tag mono">t = {(snap.now / 1000).toFixed(1)} s</span>
            {"pad" in parts && (
              <label className={styles.hand}>
                <span className="label" style={{ whiteSpace: "nowrap" }}>hand → pad</span>
                <input type="range" min={0} max={100} value={hand} onChange={(e) => setHand(Number(e.target.value))} aria-label="How close your hand is to the touch pad" />
              </label>
            )}
            <span className={styles.tip}>drag · hover pins · press {spec.parts.find((p) => p.id === "button")?.onboard ? "BOOT" : "the button"}</span>
            <button type="button" className="btn btn--sm btn--quiet" onClick={() => setSound((s) => !s)} aria-pressed={sound} title="Hear the buzzer">
              <Icon.sound on={sound} /> {sound ? "sound on" : "sound off"}
            </button>
          </div>
        </section>

        {/* ── right: the Ward + board ───────────────────────────────── */}
        <aside className={`${styles.right} panel`}>
          <WardPanel report={report?.spell === spell || phase === "conjuring" ? report : undefined} revealed={revealed} onToggle={onToggle} granted={manifestFor(report)} partName={partName} />
          <div className={styles.boardInfo}>
            <div className="label">03 · The body</div>
            <div className={styles.boardName}>{spec.name}</div>
            <div className={styles.chip}>{spec.chip}</div>
            <div className={styles.fw}>
              <span className={`tag ${possessable ? "tag--ember" : ""}`}>{possessable ? `possessable · ${spec.firmware.name}` : `ghost only · ${spec.firmware.name} prelude to come`}</span>
            </div>
            <ul className={styles.facts}>
              {spec.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className={styles.partList}>
              {spec.parts.map((p) => (
                <div key={p.id} className={styles.partRow}>
                  <span className="mono">{p.id}</span>
                  <span className={styles.partPin}>{pinName(spec, p.pin)}</span>
                  <span className={styles.partCaps}>{(pins.get(p.pin)?.caps ?? []).filter((c) => c !== "adc").join(" · ")}</span>
                </div>
              ))}
            </div>
          </div>
          {grimoire.length > 0 && (
            <div className={styles.grimoire}>
              <div className="label">Grimoire</div>
              {grimoire.slice(0, 8).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={styles.gEntry}
                  onClick={() => {
                    setBoardId(g.board);
                    setSpell(g.spell);
                    setDraft({ title: g.title, intent: "blink", spell: g.spell, explanation: "From your Grimoire.", source: "offline", notes: [], params: {} });
                  }}
                >
                  <span>{g.title}</span>
                  <span className="mono">{BOARDS[g.board].short}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* ── bottom: console ───────────────────────────────────────── */}
        <section className={`${styles.bottom} panel`}>
          <div className="tabs" role="tablist">
            {(
              [
                ["ghost", "Ghost console"],
                ["chip", `Chip${linkState === "possessed" ? " ·  live" : ""}`],
                ["words", "Words"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className={styles.consoleBody}>
            {tab === "ghost" && <Console lines={consoleLines} empty="The ghost board's output appears here. Try “count to 5”." />}
            {tab === "chip" && (
              <Console
                lines={chipLog.map(linkToConsole)}
                empty={possessable ? "Not possessed yet. Flash ESP32forth, plug the board in, press Possess (Chrome/Edge)." : `${spec.short} is ghost-only for now.`}
              />
            )}
            {tab === "words" && (
              <div className={styles.words}>
                {report?.words.length ? (
                  report.words.map((w) => (
                    <div key={w.name} className={styles.wordRow}>
                      <span className={styles.wordName}>{w.name}</span>
                      <span className="mono">{w.declared ?? "—"}</span>
                      <span className={`mono ${w.ok ? styles.ok : styles.bad}`}>{w.inferred ? `does ${w.inferred}` : w.note}</span>
                      {report.hauntedWords.includes(w.name) && <span className="tag tag--ghost">haunted</span>}
                    </div>
                  ))
                ) : (
                  <div className={styles.empty}>Definitions and their proven stack effects appear here.</div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start(): void;
}
