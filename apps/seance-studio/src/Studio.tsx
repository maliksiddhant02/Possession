// The Studio, as a visual builder: drag parts and behaviours onto the board, tune them on the
// right, and it runs in the simulator immediately. Upload sends it to a real board.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BOARDS,
  COLOUR_NAMES,
  ForthError,
  Possession,
  SerialLink,
  WardRefusal,
  NoReplyError,
  capVerb,
  claims,
  composeSpells,
  conjure,
  RESTING,
  SpiritReply,
  decodeShare,
  demoChip,
  encodeShare,
  httpSpirit,
  offlineConjure,
  understood,
  partPins,
  pinName,
  pinTable,
  ward,
  withPad,
  type BlockChoice,
  type BoardId,
  type BoardSpec,
  type Cap,
  type LinkEntry,
  type Manifest,
  type PartId,
  type SharedSpell,
  type WardReport,
} from "@possession/core";
import {
  Bench,
  BoardSelect,
  ChooseChip,
  CodeWindow,
  Console,
  I,
  Safety,
  Splitter,
  Guide,
  guideSeen,
  Toolbar,
  ToolButton,
  TryButtons,
  tryHint,
  TopBar,
  useBuzzerSound,
  useGhostRunner,
  type BenchApi,
  type ConsoleLine,
  type GuideStep,
} from "@possession/ui";
import { BEHAVIOURS, COLOURS, PARTS, behaviour, builtIn, unavailable, type Behaviour } from "./blocks.ts";
import { SetupBoard } from "./SetupBoard.tsx";
import { FAMILIAR_URL } from "./links.ts";
import { laugh, SoundButton } from "./Sound.tsx";
import styles from "./Studio.module.css";

const remote = httpSpirit();
type LinkState = "none" | "connecting" | "uploading" | "live" | "error";
type Custom = { spell: string; title: string; from: "code" | "ai" | "shared"; pad?: SharedSpell["pad"] };

const PART_NAME: Record<PartId, string> = { led: "LED", buzzer: "Buzzer", servo: "Servo motor", pad: "Touch pad", button: "Push button", onboard: "Onboard light" };

const inWords = (id: PartId) => (id === "led" ? "LED" : PART_NAME[id].toLowerCase());

// Speed slider (0 = slowest … 100 = fastest) ↔ the spirit's speed factor (2 = half as fast).
const toFactor = (v: number) => Math.pow(2, (50 - v) / 25);
const toSlider = (f: number) => Math.round(50 - 25 * Math.log2(f));

const GUIDE: GuideStep[] = [
  { target: "ask", title: "Say what it should do", body: "Type it in your own words, like “glow when my hand is near”, and press Make it. It writes the code and runs it straight away." },
  { target: "pick", title: "Or pick one", body: "Behaviours are ready made. Pick a few and they run together. Parts are what's on the board: a behaviour adds the ones it needs, and you can put more on yourself." },
  { target: "stage", title: "This is a practice board", body: "A working 3D copy of a real one. Drag to look around. Your cursor is the hand: move it to the touch pad and see what happens." },
  { target: "settings", title: "Adjust it here", body: "Change the speed, colour or light. The safety check reads every change before it runs, and the Code tab shows the code." },
  { target: "upload", title: "Send it to a real chip", body: "Plug in an ESP32 and press Upload. No board? Pick the demo chip to watch the upload anyway." },
];

const DEFAULTS = { light: "onboard", speed: 1, word: "boo", colour: "purple" } as const;

/** The parts a program lights, sounds or moves. */
const movesOf = (spec: BoardSpec, spell: string): PartId[] => {
  const byPin = new Map(spec.parts.map((p) => [p.pin, p.id]));
  return ward(spell, spec).requested.map((r) => byPin.get(r.pin)).filter((id): id is PartId => !!id && id !== "pad" && id !== "button");
};

/** The parts a program needs added to the board. */
function partsFor(spec: BoardSpec, report: WardReport): PartId[] {
  const byPin = new Map(spec.parts.map((p) => [p.pin, p.id]));
  return report.requested.map((r) => byPin.get(r.pin)).filter((id): id is PartId => !!id && id !== "onboard" && !builtIn(spec).includes(id));
}

const NO_IMAGE = new Image();
NO_IMAGE.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const showModal = (d: HTMLDialogElement | null) => {
  if (d && !d.open) d.showModal();
};

/** A titled box that also opens in a large window. `foot` shows only there. */
function Enlarge({ title, className, foot, children }: { title: string; className: string; foot?: ReactNode; children: ReactNode }) {
  const [large, setLarge] = useState(false);
  return (
    <section className={styles.box}>
      <div className={styles.boxHead}>
        <h3>{title}</h3>
        <button type="button" className="btn btn--ghost btn--icon" onClick={() => setLarge(true)} title="Open in a larger window" aria-label={`Open ${title.toLowerCase()} in a larger window`}>
          <I.expand size={18} />
        </button>
      </div>
      <div className={className}>{children}</div>
      {large && (
        <dialog ref={showModal} className={styles.large} aria-label={title} onClose={() => setLarge(false)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
          <div className={styles.largeIn}>
            <div className={styles.boxHead}>
              <h2>{title}</h2>
              <button type="button" className="btn btn--ghost btn--icon" onClick={(e) => e.currentTarget.closest("dialog")?.close()} title="Close" aria-label="Close">
                <I.cross size={18} />
              </button>
            </div>
            <div className={styles.largeBody}>{children}</div>
            {foot}
          </div>
        </dialog>
      )}
    </section>
  );
}

/** `wish` is what someone typed on the landing page: Studio opens with it already made.
    `install` opens Set up board, for Summon's button. */
export function Studio({ shared, wish, install }: { shared?: string; wish?: string; install?: boolean }) {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const pins = partPins(spec);
  const [runner, snap] = useGhostRunner(spec);

  const [parts, setParts] = useState<PartId[]>([]);
  /** The behaviours running side by side. */
  const [blocks, setBlocks] = useState<BlockChoice[]>(() => (shared || wish ? [] : [{ intent: "breathe", ...DEFAULTS }]));
  /** A program the behaviours are added to: shared, typed, or edited by hand. */
  const [custom, setCustom] = useState<Custom | null>(null);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [running, setRunning] = useState(true);
  const [tab, setTab] = useState<"settings" | "code">("settings");
  const [prompt, setPrompt] = useState(wish ?? "");
  const [generating, setGenerating] = useState(false);
  /** It didn't understand the last request. */
  const [lost, setLost] = useState(false);
  const [api, setApi] = useState<BenchApi | null>(null);
  /** The parts that what you're dragging would add. The board shows them see-through. */
  const [incoming, setIncoming] = useState<PartId[]>([]);
  const [sound, setSound] = useState(true);
  const [spirit, setSpirit] = useState<{ online: boolean }>({ online: false });
  const [link, setLink] = useState<LinkState>("none");
  const [chipLog, setChipLog] = useState<LinkEntry[]>([]);
  const [toast, setToast] = useState<string>();
  const linkRef = useRef<SerialLink | null>(null);
  const [setup, setSetup] = useState<{ open: boolean; reason?: string }>({ open: !!install });
  const possessionRef = useRef<Possession | null>(null);
  const [demo, setDemo] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [leftTab, setLeftTab] = useState<"behaviours" | "parts">("behaviours");
  const [guide, setGuide] = useState(() => !guideSeen("studio") && !install);


  // Clicking a part on the 3D board brings its row into sight.
  const partList = useRef<HTMLUListElement>(null);
  useEffect(() => void partList.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }), [selected]);

  useBuzzerSound(runner.source, pins.buzzer, sound && running && parts.includes("buzzer"));
  const say = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), Math.max(4000, m.length * 60));
  }, []);

  useEffect(() => localStorage.setItem("possession.board", boardId), [boardId]);
  useEffect(() => {
    void remote.status().then((s) => {
      setSpirit({ online: s.online });
      if (!wish) return;
      history.replaceState(null, "", "#/studio"); // so a refresh doesn't make it again
      void onGenerate(wish, s.online);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Board change: keep only parts the new board has.
  useEffect(() => {
    setParts((p) => p.filter((id) => id in partPins(spec)));
    setSelected(null);
  }, [spec]);
  // After the one above, so a shared program keeps its parts.
  useEffect(() => {
    if (!shared) return;
    const s = decodeShare(shared);
    if (!s) return;
    if (s.board in BOARDS) {
      setBoardId(s.board);
      setParts(partsFor(BOARDS[s.board], ward(s.spell, BOARDS[s.board])));
    }
    setCustom({ spell: s.spell, title: s.title, from: "shared", pad: s.pad });
  }, [shared]);

  // What's on the bench is what the spell may use.
  const onBench = useMemo(() => new Set<PartId>([...parts, ...builtIn(spec)]), [parts, spec]);
  const manifest = useMemo<Manifest>(() => {
    const table = pinTable(spec);
    const pinsOf = partPins(spec);
    const m: Manifest = {};
    for (const id of onBench) {
      const pin = pinsOf[id];
      if (pin !== undefined) m[pin] = [...(table.get(pin)?.caps ?? [])];
    }
    return m;
  }, [onBench, spec]);

  const baseSpell = custom?.spell;
  const baseUses = useMemo(() => (baseSpell === undefined ? [] : movesOf(spec, baseSpell)), [spec, baseSpell]);
  const spell = useMemo(
    () => composeSpells(spec, blocks, onBench, baseSpell === undefined ? undefined : { spell: baseSpell, uses: baseUses }),
    [spec, blocks, onBench, baseSpell, baseUses],
  );
  const idle = !spell.trim();
  const report = useMemo(() => ward(spell, spec, { manifest }), [spell, spec, manifest]);

  // Say what's missing in plain words.
  const missing = useMemo(() => {
    const byPin = new Map(spec.parts.map((p) => [p.pin, p.id]));
    return report.requested.map((r) => byPin.get(r.pin)).filter((id): id is PartId => !!id && !onBench.has(id));
  }, [report, spec, onBench]);
  const reason = missing.length ? `Add the ${missing.map(inWords).join(" and ")} to the board first.` : undefined;

  // Live preview: whenever the spell changes and passes, run it in the simulator.
  useEffect(() => {
    if (!running || !report.ok) {
      runner.reset(spec);
      return;
    }
    const granted = report.manifest;
    runner.reset(withPad(spec, custom?.pad), undefined, (pin: number, cap: Cap, word: string, at) => {
      if (!(granted[pin] ?? []).includes(cap)) throw new ForthError("pin", `\`${word}\` tried to ${capVerb(cap)} ${pinName(spec, pin)}, which wasn't allowed`, at);
    });
    runner.load(spell);
  }, [spell, report, running, spec, runner, custom?.pad]);


  const needsFor = (b: Behaviour, light: "led" | "onboard") =>
    b.needs.map((n) => (n === "light" ? light : n)).filter((n): n is PartId => n !== "onboard" && !builtIn(spec).includes(n as PartId));

  const tune = (b: BlockChoice, change: Partial<BlockChoice>) => setBlocks((all) => all.map((x) => (x.intent === b.intent ? { ...x, ...change } : x)));

  /** Add a behaviour to what's running. Only one that needs the same part makes way for it. */
  const add = (next: BlockChoice) => {
    const b = behaviour(next.intent)!;
    const why = unavailable(b, spec);
    if (why) return say(`${why}.`);
    if (custom?.from === "code" && !report.ok) return say("Fix your code first, or press Reset to start again.");
    const { own } = claims(next);
    const clash = custom && baseUses.includes(own) ? custom : undefined;
    if (clash?.from === "code") return say(`Your code already uses the ${inWords(own)}. Press Reset to start again.`);
    const rivals = blocks.filter((x) => x.intent !== next.intent && claims(x).own === own);
    const kept = blocks.filter((x) => !rivals.includes(x));
    setParts((p) => [...new Set([...p, ...needsFor(b, next.light ?? "onboard")])]);
    if (clash) setCustom(null);
    setBlocks(kept.some((x) => x.intent === next.intent) ? kept.map((x) => (x.intent === next.intent ? next : x)) : [...kept, next]);
    setRunning(true);
    setTab("settings");
    const gone = clash?.title ?? (rivals[0] && behaviour(rivals[0].intent)!.name);
    if (gone) say(`${b.name} replaced ${gone}: both need the ${inWords(own)}.`);
  };
  const applyBehaviour = (b: Behaviour) => add(blocks.find((x) => x.intent === b.intent) ?? { intent: b.intent, ...DEFAULTS });

  /** Use a whole program, keeping the behaviours that don't need its parts. */
  const setBase = (c: Custom) => {
    const uses = movesOf(spec, c.spell);
    setParts((p) => [...new Set([...p, ...partsFor(spec, ward(c.spell, spec))])]);
    setBlocks(blocks.filter((b) => !uses.includes(claims(b).own)));
    setCustom(c);
  };

  const reset = () => {
    setBlocks([]);
    setCustom(null);
    setParts([]);
    setSelected(null);
  };

  const addPart = (id: PartId) => {
    const p = PARTS.find((x) => x.id === id)!;
    const why = unavailable(p, spec);
    if (why) return say(`${why}.`);
    if (builtIn(spec).includes(id)) return say(`The ${PART_NAME[id].toLowerCase()} is built into this board.`);
    setParts((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSelected(id);
  };

  /** Take a part off the board, and whatever can't work without it. */
  const removePart = (id: PartId) => {
    setParts((p) => p.filter((x) => x !== id));
    setBlocks(blocks.filter((b) => claims(b).own !== id && !((id === "pad" || id === "button") && behaviour(b.intent)!.needs.includes(id))));
    if (selected === id) setSelected(null);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIncoming([]);
    try {
      const d = JSON.parse(e.dataTransfer.getData("text/plain")) as { kind: "part" | "behaviour"; id: string };
      if (d.kind === "part") addPart(d.id as PartId);
      else applyBehaviour(behaviour(d.id as Behaviour["intent"])!);
    } catch {
      /* not ours */
    }
  };

  const onGenerate = async (words = prompt, online = spirit.online) => {
    const text = words.trim() || "breathe like it's alive";
    setGenerating(true);
    try {
      let ai = false;
      if (online) {
        try {
          const out = await conjure(text, spec, { mode: "online", remote });
          // If the Ward refused every AI try but a built-in behaviour covers it, use that instead.
          if (out.report.ok || !understood(text)) {
            setBase({ spell: out.draft.spell, title: out.draft.title, from: "ai" });
            if (out.report.ok && out.draft.explanation) say(out.draft.explanation);
            ai = true;
          }
        } catch (e) {
          if (e instanceof SpiritReply) return say(e.message);
          say(RESTING);
        }
      }
      if (!ai) {
        if (!understood(text)) return setLost(true);
        const d = offlineConjure(text, { board: spec, preferOnboard: true });
        if (d.intent === "banish") reset();
        else if (behaviour(d.intent)) {
          add({
            intent: d.intent,
            light: d.params.light === "onboard" ? "onboard" : "led",
            speed: typeof d.params.speed === "number" ? d.params.speed : 1,
            word: typeof d.params.word === "string" ? d.params.word : DEFAULTS.word,
            colour: COLOUR_NAMES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(text)) ?? DEFAULTS.colour,
          });
        } else setBase({ spell: d.spell, title: d.title, from: "ai" });
      }
      setRunning(true);
      setTab("settings");
    } catch (e) {
      say((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  // Nothing connected yet: ask whether it's a real board or the demo chip.
  const onUpload = async () => {
    if (!report.ok) return say("Fix what's blocked first.");
    if (spec.firmware.status !== "possessable") return say(`You can't send to the ${spec.short} yet. It works on the practice board.`);
    laugh();
    if (demo) return uploadDemo();
    if (linkRef.current?.open) return uploadReal();
    setChoosing(true);
  };

  const uploadDemo = async () => {
    setDemo(true);
    possessionRef.current = new Possession(demoChip(spec, (e) => setChipLog((log) => [...log.slice(-300), e])), spec);
    setLink("uploading");
    const res = await possessionRef.current.cast(spell, report);
    if (!res.ok) {
      setLink("error");
      return say("The demo chip didn't accept it.");
    }
    lastSent.current = `true|${spell}`;
      lastPins.current = report.requested.map((r) => r.pin);
    setLink("live");
    setTab("code");
    say("Sent to the demo chip. The Output lists every line it was sent, the same as a real board gets.");
  };

  const uploadReal = async () => {
    if (!SerialLink.supported()) return say("Uploading needs Chrome or Edge on a computer.");
    setDemo(false);
    try {
      if (!linkRef.current?.open) {
        setLink("connecting");
        const l = new SerialLink();
        l.onEntry((e) => setChipLog((log) => [...log.slice(-300), e]));
        l.onUnplugged(() => {
          linkRef.current = null;
          possessionRef.current = null;
          setLink("none");
          say("The board was unplugged.");
        });
        await l.connect();
        linkRef.current = l;
      }
      if (!possessionRef.current || possessionRef.current.board.id !== spec.id) possessionRef.current = new Possession(linkRef.current, spec);
      setLink("uploading");
      const res = await possessionRef.current.cast(spell, report);
      if (!res.ok) {
        setLink("error");
        const err = res.lines[res.failedAt ?? 0]?.result.error ?? "no answer";
        if (/no answer/i.test(err)) {
          setSetup({ open: true, reason: "The board stopped answering. If you moved the cable to the board's other USB port, install the latest firmware once; it works on both ports." });
        } else say(`The board didn't accept it: ${err}`);
        return;
      }
      lastSent.current = `true|${spell}`;
      lastPins.current = report.requested.map((r) => r.pin);
      setLink("live");
      say(`Running on your ${spec.short}. Changes you make now go straight to the board. It forgets them when unplugged: press Keep on board to save it.`);
    } catch (e) {
      if (e instanceof NoReplyError) {
        linkRef.current = null;
        possessionRef.current = null;
        setLink("none");
        setSetup({ open: true, reason: "Your board is connected, but it isn't running Possession's firmware yet." });
        return;
      }
      if ((e as Error).name === "NotFoundError") say("No board picked. No board? Press Upload and pick the demo chip.");
      else say(e instanceof WardRefusal ? e.message : (e as Error).message || "No board picked.");
      setLink(linkRef.current?.open ? "live" : "none");
    }
  };

  // Once a board is live, it follows every change: new behaviour, speed, colour, Run/Stop.
  const syncing = useRef(false);
  const lastSent = useRef("");
  const lastPins = useRef<number[]>([]);
  useEffect(() => {
    if (link !== "live" || !possessionRef.current) return;
    const on = running && report.ok && !idle;
    const key = `${on}|${spell}`;
    if (key === lastSent.current) return;
    const p = possessionRef.current;
    const pinsNow = report.requested.map((r) => r.pin);
    let id = 0;
    const sync = async () => {
      if (syncing.current) return void (id = window.setTimeout(sync, 200));
      syncing.current = true;
      try {
        // Something was taken away: put its light or sound to rest first.
        if (!on || lastPins.current.some((pin) => !pinsNow.includes(pin))) await p.banish();
        lastPins.current = on ? pinsNow : [];
        if (on) {
          const res = await p.cast(spell, report);
          if (!res.ok) say(`The board didn't accept it: ${res.lines[res.failedAt ?? 0]?.result.error ?? "no answer"}`);
        }
        lastSent.current = key;
      } catch (e) {
        say((e as Error).message);
      } finally {
        syncing.current = false;
      }
    };
    id = window.setTimeout(sync, 350);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spell, report, running, link]);

  const [keeping, setKeeping] = useState(false);
  const onKeep = async () => {
    if (!possessionRef.current || !report.ok) return;
    setKeeping(true);
    try {
      const res = await possessionRef.current.keep(spell, report);
      say(res.ok ? "Saved to the board. It will run this whenever it has power, even with no computer." : "Couldn't save it to the board. Try again.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      setKeeping(false);
    }
  };

  const onShare = async () => {
    const url = `${location.origin}${location.pathname}#/studio?s=${encodeShare({ board: boardId, title: [...(custom ? [custom.title] : []), ...blocks.map((b) => behaviour(b.intent)!.name)].join(" + "), spell, pad: custom?.pad })}`;
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied.");
    } catch {
      say(url);
    }
  };

  const toggleRun = async () => {
    if (running) {
      setRunning(false);
    } else setRunning(true);
  };

  const output: ConsoleLine[] = [
    ...snap.output.split("\n").filter(Boolean).slice(-80).map((t) => ({ kind: "out" as const, text: t })),
    ...snap.errors.slice(-5).map((t) => ({ kind: "err" as const, text: t })),
    ...chipLog.slice(-80).map((e) => ({ kind: e.dir, text: e.text })),
  ];
  /** Whether the program waits for this part. */
  const reads = (id: PartId) => report.requested.some((r) => r.pin === pins[id]);
  const hint = running && report.ok ? (link === "live" && !demo ? undefined : tryHint(reads("pad"), reads("button"))) : undefined;
  const lightOptions = "onboard" in pins;

  return (
    <div className={styles.studio}>
      <TopBar
        apps={[
          { href: "#/studio", label: "Studio", about: "You describe it, it writes the code", active: true },
          { href: FAMILIAR_URL, label: "Summon", about: "You set a goal, it tests until it works" },
        ]}
        right={
          <>
            <BoardSelect value={boardId} onChange={setBoardId} />
            <button type="button" className="btn" onClick={() => void toggleRun()}>
              {running ? <I.stop size={16} /> : <I.play size={16} />} {running ? "Stop" : "Run"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await linkRef.current?.disconnect().catch(() => undefined);
                linkRef.current = null;
                possessionRef.current = null;
                setDemo(false);
                setLink("none");
                setSetup({ open: true });
              }}
              title="Install Possession's firmware on an ESP32 or ESP32-S3"
            >
              Set up board
            </button>
            <button type="button" className="btn" onClick={() => void onShare()} disabled={idle} title="Copy a link that opens this, running, on anyone's computer">
              <I.share size={16} /> Share
            </button>
            <SoundButton />
            <button type="button" className="btn btn--icon" onClick={() => setGuide(true)} title="Show the guide" aria-label="Show the guide">
              ?
            </button>
            {link === "live" && !demo && (
              <button
                type="button"
                className="btn"
                onClick={() => void onKeep()}
                disabled={keeping || !report.ok || idle}
                title="Save it to the board, so it runs whenever the board has power, with no computer"
              >
                {keeping ? "Saving…" : "Keep on board"}
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              data-guide="upload"
              onClick={() => void onUpload()}
              disabled={!report.ok || idle || link === "connecting" || link === "uploading"}
              title={spec.firmware.status === "possessable" ? "Send to a board connected by USB" : `${spec.short}: practice board only for now`}
            >
              <I.upload size={16} /> {link === "uploading" ? "Uploading…" : link === "connecting" ? "Choose port…" : "Upload to board"}
            </button>
          </>
        }
      />

      <main className={styles.grid}>
        <Splitter name="studio-left" side="left" initial={306} label="Resize the left panel" />
        <Splitter name="studio-right" side="right" initial={356} label="Resize the right panel" />
        {/* ── Add panel ─────────────────────────────────────────── */}
        <aside className={styles.left}>
          <h2 className={styles.h2}>What should it do?</h2>
          <form
            className="ask"
            data-guide="ask"
            onSubmit={(e) => {
              e.preventDefault();
              void onGenerate();
            }}
          >
            <textarea
              value={prompt}
              rows={3}
              onChange={(e) => {
                setPrompt(e.target.value);
                setLost(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Type it in your own words, like “breathe like it's alive”"
              aria-label="Describe what it should do"
            />
            <div className="ask__foot">
              <button type="submit" className="btn btn--primary" disabled={generating}>
                {generating ? "Working…" : "Make it"}
              </button>
            </div>
          </form>
          {lost && (
            <p className={styles.lost} role="alert">
              I don't know how to do that yet. Try “turn on the light”, “a scared heartbeat” or “beep when I touch it”, or pick one below.
            </p>
          )}
          <div className={styles.pickHead} data-guide="pick">
            <div className="segment" role="group" aria-label="Show">
              <button type="button" aria-pressed={leftTab === "behaviours"} onClick={() => setLeftTab("behaviours")}>
                Behaviours
              </button>
              <button type="button" aria-pressed={leftTab === "parts"} onClick={() => setLeftTab("parts")}>
                Parts
              </button>
            </div>
            <button type="button" className={styles.reset} onClick={reset} disabled={idle && !parts.some((p) => p !== "led")} title="Remove every behaviour, and every part but the LED">
              Reset
            </button>
          </div>
          {leftTab === "behaviours" ? (
            <div className={styles.behaviours}>
              {BEHAVIOURS.map((b) => {
                const why = unavailable(b, spec);
                const on = blocks.find((x) => x.intent === b.intent);
                return (
                  <button
                    key={b.intent}
                    type="button"
                    className="plaque"
                    aria-pressed={!!on}
                    disabled={!!why}
                    title={why ? `${why}.` : on ? "Click to remove it." : `${b.about} Click, or drag onto the board.`}
                    draggable={!why}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "behaviour", id: b.intent }));
                      setIncoming(needsFor(b, "led"));
                    }}
                    onDragEnd={() => setIncoming([])}
                    onClick={() => (on ? setBlocks(blocks.filter((x) => x !== on)) : applyBehaviour(b))}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className={styles.behaviours}>
              {PARTS.filter((p) => !builtIn(spec).includes(p.id)).map((p) => {
                const why = unavailable(p, spec);
                const on = parts.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="plaque"
                    aria-pressed={on}
                    disabled={!!why}
                    title={why ? `${why}.` : on ? "It's on the board. Click to take it off." : "Click, or drag onto the board."}
                    draggable={!why && !on}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "part", id: p.id }));
                      setIncoming([p.id]);
                      e.dataTransfer.setDragImage(NO_IMAGE, 0, 0); // the board shows it instead
                    }}
                    onDragEnd={() => setIncoming([])}
                    onClick={() => (on ? removePart(p.id) : addPart(p.id))}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* ── Stage ─────────────────────────────────────────────── */}
        <section
          className={styles.stage}
          data-guide="stage"
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          <Bench spec={spec} source={runner.source} parts={parts} selected={selected} onSelect={setSelected} onReady={setApi} onHand={runner.setHand} incoming={incoming} possessed={link === "live" && !demo} showHand={onBench.has("pad")} editable />


          <div className={styles.status}>
            <span className={`${styles.dot} ${running && report.ok && !idle ? (link === "live" ? styles.dotLive : styles.dotRun) : ""}`} />
            {idle ? "Nothing running" : !running ? "Stopped" : !report.ok ? "Blocked" : link === "live" ? (demo ? "Running on the demo chip (simulated)" : `Running on your ${spec.short}`) : "Running on the practice board"}
          </div>
          {hint && <p className={styles.hint}>{hint}</p>}

          <div className={styles.toolbar}>
            <Toolbar api={api}>
              <TryButtons runner={runner} pad={reads("pad")} button={reads("button") ? pins.button : undefined} />
              {onBench.has("buzzer") && <ToolButton label={sound ? "Sound on" : "Sound off"} onClick={() => setSound((s) => !s)} icon={<I.buzzer size={18} />} />}
            </Toolbar>
          </div>
        </section>

        {/* ── Settings ─────────────────────────────────────────── */}
        <aside className={styles.right} data-guide="settings">
          <div className="segment" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}>
              Settings
            </button>
            <button type="button" role="tab" aria-selected={tab === "code"} onClick={() => setTab("code")}>
              Code
            </button>
          </div>

          {tab === "settings" && (
            <>
              {(parts.length > 0 || selected) && (
                <section className={styles.section}>
                  <h3>On the board</h3>
                  <p className={styles.text}>Drag a part on the board to move it.</p>
                  <ul ref={partList} className={styles.parts}>
                    {spec.parts
                      .filter((p) => parts.includes(p.id) || selected === p.id)
                      .map((p) => (
                        <li key={p.id}>
                          <button type="button" className="plaque" aria-pressed={selected === p.id} onClick={() => setSelected(selected === p.id ? null : p.id)} title="Show it on the board">
                            {PART_NAME[p.id]} <span>{pinName(spec, p.pin)}</span>
                          </button>
                          {parts.includes(p.id) ? (
                            <button type="button" className="btn btn--ghost btn--icon" onClick={() => removePart(p.id)} title={`Take the ${inWords(p.id)} off the board`} aria-label={`Take the ${inWords(p.id)} off the board`}>
                              <I.cross size={16} />
                            </button>
                          ) : (
                            <span>Built in</span>
                          )}
                        </li>
                      ))}
                  </ul>
                </section>
              )}
              {[...blocks].reverse().map((b) => {
                const info = behaviour(b.intent)!;
                const busy = claims(b).extras.filter((p) => onBench.has(p) && (baseUses.includes(p) || blocks.some((o) => o !== b && claims(o).own === p)));
                return (
                  <section key={b.intent} className={styles.section}>
                    <div className={styles.sectionHead}>
                      <h3>{info.name}</h3>
                      <button type="button" className="btn btn--ghost btn--icon" onClick={() => setBlocks(blocks.filter((x) => x !== b))} title={`Remove ${info.name}`} aria-label={`Remove ${info.name}`}>
                        <I.cross size={16} />
                      </button>
                    </div>
                    <p className={styles.text}>
                      {info.about}
                      {busy.length > 0 && ` Something else is using the ${busy.map(inWords).join(" and ")}, so this leaves it alone.`}
                    </p>

                    {info.needs.includes("light") && lightOptions && (
                      <div className={styles.choice} role="group" aria-label="Light">
                          {(["led", "onboard"] as const).map((l) => (
                            <button key={l} type="button" aria-pressed={b.light === l} onClick={() => add({ ...b, light: l })}>
                              {l === "led" ? "LED" : "Onboard light"}
                            </button>
                          ))}
                      </div>
                    )}

                    {info.speed && (
                      <div className={styles.speed}>
                        <span>Slow</span>
                        <input className="range" type="range" aria-label="Speed" min={0} max={100} value={toSlider(b.speed ?? 1)} onChange={(e) => tune(b, { speed: toFactor(Number(e.target.value)) })} />
                        <span>Fast</span>
                      </div>
                    )}

                    {info.word && (
                      <label className="field">
                        Word
                        <input className="input" value={b.word ?? ""} maxLength={8} onChange={(e) => tune(b, { word: e.target.value.replace(/[^a-z]/gi, "") })} />
                      </label>
                    )}

                    {info.colour && (
                        <div className={styles.swatches} role="group" aria-label="Colour">
                          {Object.entries(COLOURS).map(([name, hex]) => (
                            <button key={name} type="button" className={styles.swatch} style={{ background: hex }} aria-label={name} aria-pressed={b.colour === name} onClick={() => tune(b, { colour: name })} />
                          ))}
                        </div>
                    )}
                  </section>
                );
              })}
              {custom && (
                <section className={styles.section}>
                  <div className={styles.sectionHead}>
                    <h3>{custom.title}</h3>
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => setCustom(null)} title={`Remove ${custom.title}`} aria-label={`Remove ${custom.title}`}>
                      <I.cross size={16} />
                    </button>
                  </div>
                  <p className={styles.text}>{custom.from === "code" ? "You're editing the code." : custom.from === "shared" ? "Someone shared this with you." : "Made from what you typed."}</p>
                </section>
              )}
              {idle && <p className={styles.empty}>Nothing's running. Pick a behaviour, or type what you want.</p>}
            </>
          )}

          {tab === "code" && (
            <section className={styles.codeTab}>
              <Enlarge title="Forth code" className={styles.code} foot={<Safety report={report} reason={reason} compact />}>
                <CodeWindow
                  value={spell}
                  onChange={(v) => {
                    // The text is the whole program, so the behaviours are part of it now.
                    setCustom({ spell: v, title: "Your code", from: "code", pad: custom?.pad });
                    setBlocks([]);
                  }}
                  marks={report.firstFailure?.at ? [{ span: report.firstFailure.at, kind: "error", title: report.firstFailure.detail }] : []}
                  label="Forth code"
                  minRows={8}
                />
              </Enlarge>
              <Enlarge title="Output" className={styles.output}>
                <Console lines={output} empty="Anything the board prints shows up here." />
              </Enlarge>
            </section>
          )}

          <div className={styles.verdict}>
            <Safety report={report} reason={reason} />
          </div>
        </aside>
      </main>
      <ChooseChip
        open={choosing}
        onClose={() => setChoosing(false)}
        onChoose={(which) => void (which === "real" ? uploadReal() : uploadDemo())}
        title="Send it to a chip"
        board={spec}
        real="An ESP32 plugged in by USB. First time with this board? Use Set up board first."
        demo="No board? Watch the same upload go to a simulated chip. The 3D board shows what it does."
      />
      <Guide id="studio" steps={GUIDE} open={guide} onClose={() => setGuide(false)} />
      <SetupBoard open={setup.open} reason={setup.reason} board={boardId} onClose={() => setSetup({ open: false })} onInstalled={() => say("Firmware installed. Click Upload to board.")} />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
