// The Studio, as a visual builder: drag parts and behaviours onto the board, tune them on the
// right, and it runs in the simulator immediately. Upload sends it to a real board.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  COLOUR_NAMES,
  ForthError,
  Possession,
  SerialLink,
  WardRefusal,
  NoReplyError,
  capVerb,
  composeSpell,
  conjure,
  decodeShare,
  encodeShare,
  httpSpirit,
  offlineConjure,
  understood,
  partPins,
  pinName,
  pinTable,
  ward,
  type BlockChoice,
  type BoardId,
  type Cap,
  type LinkEntry,
  type Manifest,
  type PartId,
} from "@possession/core";
import {
  Bench,
  BoardSelect,
  CodeWindow,
  Console,
  HoldButton,
  I,
  Safety,
  Splitter,
  Guide,
  guideSeen,
  Toolbar,
  ToolButton,
  TopBar,
  useBuzzerSound,
  useGhostRunner,
  type BenchApi,
  type ConsoleLine,
  type GuideStep,
} from "@possession/ui";
import { BEHAVIOURS, COLOURS, PARTS, behaviour, builtIn, unavailable, type Behaviour, type IconName } from "./blocks.ts";
import { SetupBoard } from "./SetupBoard.tsx";
import setupStyles from "./SetupBoard.module.css";
import { demoChip } from "./demoChip.ts";
import { FAMILIAR_URL } from "./links.ts";
import styles from "./Studio.module.css";

const remote = httpSpirit();
type LinkState = "none" | "connecting" | "uploading" | "live" | "error";
type Custom = { spell: string; title: string; from: "code" | "ai" | "shared" };

const PART_NAME: Record<PartId, string> = { led: "LED", buzzer: "Buzzer", servo: "Servo motor", pad: "Touch pad", button: "Push button", onboard: "Onboard light" };

// Speed slider (0 = slowest … 100 = fastest) ↔ the spirit's speed factor (2 = half as fast).
const toFactor = (v: number) => Math.pow(2, (50 - v) / 25);
const toSlider = (f: number) => Math.round(50 - 25 * Math.log2(f));

const GUIDE: GuideStep[] = [
  { target: "ask", title: "Say what it should do", body: "Type it in your own words, like “glow when my hand is near”, and press Make it. It writes the code and runs it straight away." },
  { target: "pick", title: "Or pick one", body: "Behaviours are ready made. Parts are what's on the board: a behaviour adds the parts it needs, and you can add more yourself." },
  { target: "stage", title: "This is a practice board", body: "A working 3D copy of a real one. Drag to look around. With a touch pad on it, hold the hand button to test it." },
  { target: "settings", title: "Adjust it here", body: "Change the speed, colour or light. The safety check reads every change before it runs, and the Code tab shows the code." },
  { target: "upload", title: "Send it to a real chip", body: "Plug in an ESP32 and press Upload. No board? Pick the demo chip to watch the upload anyway." },
];

function Icon({ name, size }: { name: IconName; size?: number }) {
  const C = I[name as keyof typeof I] ?? I.blink;
  return <C size={size} />;
}

export function Studio({ shared }: { shared?: string }) {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const pins = partPins(spec);
  const [runner, snap] = useGhostRunner(spec);

  const [parts, setParts] = useState<PartId[]>(["led"]);
  const [block, setBlock] = useState<BlockChoice>({ intent: "breathe", light: "led", speed: 1, word: "boo", colour: "purple" });
  const [custom, setCustom] = useState<Custom | null>(null);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [running, setRunning] = useState(true);
  const [tab, setTab] = useState<"settings" | "code">("settings");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [api, setApi] = useState<BenchApi | null>(null);
  const [dropLabel, setDropLabel] = useState<string | null>(null);
  const [overCanvas, setOverCanvas] = useState(false);
  const [handDown, setHandDown] = useState(false);
  const [buttonDown, setButtonDown] = useState(false);
  const [sound, setSound] = useState(false);
  const [spirit, setSpirit] = useState<{ online: boolean }>({ online: false });
  const [link, setLink] = useState<LinkState>("none");
  const [chipLog, setChipLog] = useState<LinkEntry[]>([]);
  const [toast, setToast] = useState<string>();
  const linkRef = useRef<SerialLink | null>(null);
  const [setup, setSetup] = useState<{ open: boolean; reason?: string }>({ open: false });
  const possessionRef = useRef<Possession | null>(null);
  const handTarget = useRef(0);
  const [demo, setDemo] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [leftTab, setLeftTab] = useState<"behaviours" | "parts">("behaviours");
  const [guide, setGuide] = useState(() => !guideSeen("studio"));
  const chooseDlg = useRef<HTMLDialogElement>(null);
  const codeDlg = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = chooseDlg.current;
    if (!d) return;
    if (choosing && !d.open) d.showModal();
    if (!choosing && d.open) d.close();
  }, [choosing]);

  useBuzzerSound(runner.source, pins.buzzer, sound);
  const say = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), 4000);
  }, []);

  useEffect(() => localStorage.setItem("possession.board", boardId), [boardId]);
  useEffect(() => void remote.status().then((s) => setSpirit({ online: s.online })), []);
  useEffect(() => {
    if (!shared) return;
    const s = decodeShare(shared);
    if (!s) return;
    if (s.board in BOARDS) setBoardId(s.board);
    setCustom({ spell: s.spell, title: s.title, from: "shared" });
  }, [shared]);

  // Board change: keep only parts the new board has.
  useEffect(() => {
    setParts((p) => p.filter((id) => id in partPins(spec)));
    setSelected(null);
  }, [spec]);

  // Ease the simulated hand toward the pad while "Hold hand over pad" is pressed.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const b = runner.ghost.board;
      if (!b.script) b.hand += (handTarget.current - b.hand) * 0.09;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runner]);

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

  const draft = useMemo(() => (custom ? null : composeSpell(spec, block)), [custom, spec, block]);
  const spell = custom?.spell ?? draft!.spell;
  const report = useMemo(() => ward(spell, spec, { manifest }), [spell, spec, manifest]);

  // Say what's missing in plain words.
  const missing = useMemo(() => {
    const byPin = new Map(spec.parts.map((p) => [p.pin, p.id]));
    return report.requested.map((r) => byPin.get(r.pin)).filter((id): id is PartId => !!id && !onBench.has(id));
  }, [report, spec, onBench]);
  const reason = missing.length ? `Add the ${missing.map((m) => PART_NAME[m]).join(" and ")} to the board first.` : undefined;

  // Live preview: whenever the spell changes and passes, run it in the simulator.
  useEffect(() => {
    if (!running || !report.ok) {
      runner.reset(spec);
      return;
    }
    const granted = report.manifest;
    runner.reset(spec, undefined, (pin: number, cap: Cap, word: string, at) => {
      if (!(granted[pin] ?? []).includes(cap)) throw new ForthError("pin", `\`${word}\` tried to ${capVerb(cap)} ${pinName(spec, pin)}, which wasn't allowed`, at);
    });
    runner.load(spell);
  }, [spell, report, running, spec, runner]);


  const needsFor = (b: Behaviour, light: "led" | "onboard") =>
    b.needs.map((n) => (n === "light" ? light : n)).filter((n): n is PartId => n !== "onboard" && !builtIn(spec).includes(n as PartId));

  const applyBehaviour = (b: Behaviour) => {
    const why = unavailable(b, spec);
    if (why) return say(`${why}.`);
    const light = block.light === "onboard" && "onboard" in pins ? "onboard" : "led";
    setParts((p) => [...new Set([...p, ...needsFor(b, light)])]);
    setCustom(null);
    setBlock((prev) => ({ ...prev, intent: b.intent, light }));
    setRunning(true);
    setTab("settings");
  };

  const addPart = (id: PartId) => {
    const p = PARTS.find((x) => x.id === id)!;
    const why = unavailable(p, spec);
    if (why) return say(`${why}.`);
    if (builtIn(spec).includes(id)) return say(`The ${PART_NAME[id].toLowerCase()} is built into this board.`);
    setParts((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSelected(id);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setOverCanvas(false);
    setDropLabel(null);
    try {
      const d = JSON.parse(e.dataTransfer.getData("text/plain")) as { kind: "part" | "behaviour"; id: string };
      if (d.kind === "part") addPart(d.id as PartId);
      else applyBehaviour(behaviour(d.id as Behaviour["intent"])!);
    } catch {
      /* not ours */
    }
  };

  const onGenerate = async () => {
    const text = prompt.trim() || "breathe like it's alive";
    setGenerating(true);
    try {
      if (spirit.online) {
        const out = await conjure(text, spec, { mode: "online", remote });
        const byPin = new Map(spec.parts.map((p) => [p.pin, p.id]));
        const need = out.report.requested.map((r) => byPin.get(r.pin)).filter((id): id is PartId => !!id && id !== "onboard" && !builtIn(spec).includes(id));
        setParts((p) => [...new Set([...p, ...need])]);
        setCustom({ spell: out.draft.spell, title: out.draft.title, from: "ai" });
      } else {
        const d = offlineConjure(text, { board: spec });
        if (!understood(text)) say("I didn't recognise that, so it's blinking. Try words like breathe, heartbeat, siren, candle or glow when near.");
        const b = behaviour(d.intent);
        if (b) {
          const light = d.params.light === "onboard" ? "onboard" : "led";
          setParts((p) => [...new Set([...p, ...needsFor(b, light)])]);
          setCustom(null);
          setBlock((prev) => ({
            ...prev,
            intent: d.intent,
            light,
            speed: typeof d.params.speed === "number" ? d.params.speed : 1,
            word: typeof d.params.word === "string" ? d.params.word : prev.word,
            colour: COLOUR_NAMES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(text)) ?? prev.colour,
          }));
        } else {
          setCustom({ spell: d.spell, title: d.title, from: "ai" });
        }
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
    if (demo) return uploadDemo();
    if (linkRef.current?.open) return uploadReal();
    setChoosing(true);
  };

  const uploadDemo = async () => {
    setDemo(true);
    possessionRef.current = new Possession(demoChip((e) => setChipLog((log) => [...log.slice(-300), e])), spec);
    setLink("uploading");
    const res = await possessionRef.current.cast(spell, report);
    if (!res.ok) {
      setLink("error");
      return say("The demo chip didn't accept it.");
    }
    lastSent.current = `true|${spell}`;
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
      setLink("live");
      say(`Running on your ${spec.short}. Changes you make now go straight to the board.`);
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
  useEffect(() => {
    if (link !== "live" || !possessionRef.current) return;
    const key = `${running && report.ok}|${spell}`;
    if (key === lastSent.current) return;
    const p = possessionRef.current;
    const id = window.setTimeout(async () => {
      if (syncing.current) return;
      syncing.current = true;
      try {
        if (!running || !report.ok) await p.banish();
        else {
          const res = await p.cast(spell, report);
          if (!res.ok) say(`The board didn't accept it: ${res.lines[res.failedAt ?? 0]?.result.error ?? "no answer"}`);
        }
        lastSent.current = key;
      } catch (e) {
        say((e as Error).message);
      } finally {
        syncing.current = false;
      }
    }, 350);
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
    const url = `${location.origin}${location.pathname}#/studio?s=${encodeShare({ board: boardId, title: custom?.title ?? behaviour(block.intent)?.name ?? "Spell", spell })}`;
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

  const current = custom ? undefined : behaviour(block.intent);
  const output: ConsoleLine[] = [
    ...snap.output.split("\n").filter(Boolean).slice(-80).map((t) => ({ kind: "out" as const, text: t })),
    ...snap.errors.slice(-5).map((t) => ({ kind: "err" as const, text: t })),
    ...chipLog.slice(-80).map((e) => ({ kind: e.dir, text: e.text })),
  ];
  const lightOptions = "onboard" in pins;
  const sel = selected ? spec.parts.find((p) => p.id === selected) : undefined;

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
            <button type="button" className="btn btn--icon" onClick={() => void onShare()} title="Copy a link" aria-label="Copy a link">
              <I.share size={18} />
            </button>
            <button type="button" className="btn btn--icon" onClick={() => setGuide(true)} title="Show the guide" aria-label="Show the guide">
              ?
            </button>
            {link === "live" && !demo && (
              <button
                type="button"
                className="btn"
                onClick={() => void onKeep()}
                disabled={keeping || !report.ok}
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
              disabled={!report.ok || link === "connecting" || link === "uploading"}
              title={spec.firmware.status === "possessable" ? "Send to a board connected by USB" : `${spec.short}: practice board only for now`}
            >
              <I.upload size={16} /> {link === "uploading" ? "Uploading…" : link === "connecting" ? "Choose port…" : "Upload to board"}
            </button>
          </>
        }
      />

      <main className={styles.grid}>
        <Splitter name="studio-left" side="left" initial={290} label="Resize the left panel" />
        <Splitter name="studio-right" side="right" initial={340} label="Resize the right panel" />
        {/* ── Add panel ─────────────────────────────────────────── */}
        <aside className={styles.left}>
          <h2 className={styles.h2}>What should it do?</h2>
          <p className={styles.intro}>Studio writes the code from your words and runs it straight away. Then you can adjust it and upload it to your chip.</p>
          <form
            className={styles.ask}
            data-guide="ask"
            onSubmit={(e) => {
              e.preventDefault();
              void onGenerate();
            }}
          >
            <textarea
              className={styles.promptInput}
              value={prompt}
              rows={3}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Type it in your own words, like “breathe like it's alive”"
              aria-label="Describe what it should do"
            />
            <div className={styles.askFoot}>
              <span>Enter to make it</span>
              <button type="submit" className="btn btn--primary" disabled={generating}>
                {generating ? "Working…" : "Make it"}
              </button>
            </div>
          </form>
          <div className={styles.pickHead} data-guide="pick">
            <p className={styles.or}>Or pick one</p>
            <div className={styles.segment} role="group" aria-label="Show">
              <button type="button" aria-pressed={leftTab === "behaviours"} onClick={() => setLeftTab("behaviours")}>
                Behaviours
              </button>
              <button type="button" aria-pressed={leftTab === "parts"} onClick={() => setLeftTab("parts")}>
                Parts
              </button>
            </div>
          </div>
          {leftTab === "behaviours" ? (
            <div className={styles.behaviours}>
              {BEHAVIOURS.map((b) => {
                const why = unavailable(b, spec);
                const on = !custom && block.intent === b.intent;
                return (
                  <button
                    key={b.intent}
                    type="button"
                    className={`${styles.bCard} ${on ? styles.bOn : ""}`}
                    disabled={!!why}
                    title={why ?? "Drag onto the board, or click"}
                    draggable={!why}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "behaviour", id: b.intent }));
                      setDropLabel(b.name);
                    }}
                    onDragEnd={() => setDropLabel(null)}
                    onClick={() => applyBehaviour(b)}
                  >
                    <span className={styles.bName}>{b.name}</span>
                    <span className={styles.bAbout}>{why ?? b.about}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <p className={styles.moreNote}>A behaviour adds the parts it needs. Add more here, or drag them onto the board. Click one that's on the board to move or remove it.</p>
            <div className={styles.partGrid}>
              {PARTS.map((p) => {
                const why = unavailable(p, spec);
                const inBoard = builtIn(spec).includes(p.id);
                const added = parts.includes(p.id) || inBoard;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`${styles.partCard} ${added ? styles.added : ""}`}
                    disabled={!!why}
                    title={why ?? (inBoard ? "Built into this board" : "Drag onto the board, or click")}
                    draggable={!why && !added}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "part", id: p.id }));
                      setDropLabel(p.name);
                    }}
                    onDragEnd={() => setDropLabel(null)}
                    onClick={() => (added ? setSelected(p.id) : addPart(p.id))}
                  >
                    <span className={styles.partName}>{p.name}</span>
                    <span className={styles.partState}>{why ? "Not on this board" : inBoard ? "Built in" : added ? "On the board" : "Add"}</span>
                  </button>
                );
              })}
            </div>
            </>
          )}
        </aside>

        {/* ── Stage ─────────────────────────────────────────────── */}
        <section
          className={`${styles.stage} ${overCanvas ? styles.over : ""}`}
          data-guide="stage"
          onDragOver={(e) => {
            e.preventDefault();
            setOverCanvas(true);
          }}
          onDragLeave={() => setOverCanvas(false)}
          onDrop={onDrop}
        >
          <Bench spec={spec} source={runner.source} parts={parts} selected={selected} onSelect={setSelected} onReady={setApi} possessed={link === "live" && !demo} showHand={onBench.has("pad")} editable />


          <div className={styles.status}>
            <span className={`${styles.dot} ${running && report.ok ? (link === "live" ? styles.dotLive : styles.dotRun) : ""}`} />
            {!running ? "Stopped" : !report.ok ? "Blocked" : link === "live" ? (demo ? "Running on the demo chip (simulated)" : `Running on your ${spec.short}`) : "Running on the practice board"}
          </div>

          {dropLabel && (
            <div className={styles.dropHint}>
              Drop to add <strong>{dropLabel}</strong>
            </div>
          )}


          <div className={styles.toolbar}>
            <Toolbar api={api}>
              {onBench.has("pad") && (
                <HoldButton
                  label="Hold hand over pad"
                  icon={<I.hand size={18} />}
                  active={handDown}
                  onHold={(d) => {
                    handTarget.current = d ? 1 : 0;
                    setHandDown(d);
                  }}
                />
              )}
              {pins.button !== undefined && onBench.has("button") && (
                <HoldButton
                  label="Press button"
                  icon={<I.press size={18} />}
                  active={buttonDown}
                  onHold={(d) => {
                    runner.source.setHeld(pins.button, d);
                    setButtonDown(d);
                  }}
                />
              )}
              {onBench.has("buzzer") && <ToolButton label={sound ? "Sound on" : "Sound off"} onClick={() => setSound((s) => !s)} icon={<I.buzzer size={18} />} />}
            </Toolbar>
          </div>
        </section>

        {/* ── Settings ─────────────────────────────────────────── */}
        <aside className={styles.right} data-guide="settings">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" className="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}>
              Settings
            </button>
            <button type="button" role="tab" className="tab" aria-selected={tab === "code"} onClick={() => setTab("code")}>
              Code
            </button>
          </div>

          <Safety report={report} reason={reason} />

          {tab === "settings" && (
            <>
              {sel && (
                <section className={styles.section}>
                  <div className={styles.sectionHead}>
                    <Icon name={(PARTS.find((p) => p.id === sel.id)?.icon ?? "onboard") as IconName} />
                    <h3>{PART_NAME[sel.id]}</h3>
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => setSelected(null)} aria-label="Close">
                      <I.cross size={16} />
                    </button>
                  </div>
                  <p className={styles.text}>
                    Connected to <strong>{pinName(spec, sel.pin)}</strong>. {sel.onboard ? "Built into the board." : "Drag it on the board to move it."}
                  </p>
                  {!sel.onboard && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setParts((p) => p.filter((x) => x !== sel.id));
                        setSelected(null);
                      }}
                    >
                      <I.trash size={16} /> Remove from board
                    </button>
                  )}
                </section>
              )}

              {custom ? (
                <section className={styles.section}>
                  <h3>{custom.title}</h3>
                  <p className={styles.text}>{custom.from === "code" ? "You're editing the code." : custom.from === "shared" ? "Someone shared this with you." : "Made from what you typed."}</p>
                  <button type="button" className="btn" onClick={() => setCustom(null)}>
                    Back to blocks
                  </button>
                </section>
              ) : (
                current && (
                  <section className={styles.section}>
                    <div className={styles.sectionHead}>
                      <Icon name={current.icon} />
                      <h3>{current.name}</h3>
                    </div>
                    <p className={styles.text}>{current.about}</p>

                    {current.needs.includes("light") && lightOptions && (
                      <div className="field">
                        Light
                        <div className={styles.segment}>
                          {(["led", "onboard"] as const).map((l) => (
                            <button key={l} type="button" aria-pressed={block.light === l} onClick={() => setBlock((b) => ({ ...b, light: l }))}>
                              {l === "led" ? "LED" : "Onboard light"}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {current.speed && (
                      <label className="field">
                        Speed
                        <input className="range" type="range" min={0} max={100} value={toSlider(block.speed ?? 1)} onChange={(e) => setBlock((b) => ({ ...b, speed: toFactor(Number(e.target.value)) }))} />
                        <span className={styles.ends}>
                          <span>Slow</span>
                          <span>Fast</span>
                        </span>
                      </label>
                    )}

                    {current.word && (
                      <label className="field">
                        Word
                        <input className="input" value={block.word ?? ""} maxLength={8} onChange={(e) => setBlock((b) => ({ ...b, word: e.target.value.replace(/[^a-z]/gi, "") }))} />
                      </label>
                    )}

                    {current.colour && (
                      <div className="field">
                        Colour
                        <div className={styles.swatches}>
                          {Object.entries(COLOURS).map(([name, hex]) => (
                            <button key={name} type="button" className={styles.swatch} style={{ background: hex }} aria-label={name} aria-pressed={block.colour === name} onClick={() => setBlock((b) => ({ ...b, colour: name }))} />
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )
              )}
            </>
          )}

          {tab === "code" && (
            <section className={styles.codeTab}>
              <div className={styles.codeHead}>
                <p className={styles.text}>This is the code your board runs, written in Forth. You can edit it. It's checked as you type.</p>
                <button type="button" className="btn" onClick={() => codeDlg.current?.showModal()}>
                  Open large
                </button>
              </div>
              <div className={styles.code}>
                <CodeWindow
                  value={spell}
                  onChange={(v) => setCustom({ spell: v, title: "Your code", from: "code" })}
                  marks={report.firstFailure?.at ? [{ span: report.firstFailure.at, kind: "error", title: report.firstFailure.detail }] : []}
                  label="Forth code"
                  minRows={8}
                />
              </div>
              <h3 className={styles.h3}>Output</h3>
              <div className={styles.output}>
                <Console lines={output} empty="Anything the board prints shows up here." />
              </div>
            </section>
          )}
        </aside>
      </main>
      <dialog ref={codeDlg} className={styles.codeDialog} aria-labelledby="code-title" onClick={(e) => e.target === e.currentTarget && codeDlg.current?.close()}>
        <div className={styles.codeDialogHead}>
          <h2 id="code-title">The code your board runs</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={() => codeDlg.current?.close()} aria-label="Close">
            <I.cross size={18} />
          </button>
        </div>
        <Safety report={report} reason={reason} compact />
        <CodeWindow
          value={spell}
          onChange={(v) => setCustom({ spell: v, title: "Your code", from: "code" })}
          marks={report.firstFailure?.at ? [{ span: report.firstFailure.at, kind: "error", title: report.firstFailure.detail }] : []}
          label="Forth code, large"
          minRows={16}
        />
      </dialog>
      <dialog ref={chooseDlg} className={setupStyles.dialog} onClose={() => setChoosing(false)} aria-labelledby="upload-title">
        <h2 id="upload-title">Send it to a chip</h2>
        <div className={styles.behaviours}>
          <button
            type="button"
            className={styles.bCard}
            disabled={!SerialLink.supported()}
            onClick={() => {
              setChoosing(false);
              void uploadReal();
            }}
          >
            <span className={styles.bName}>My board</span>
            <span className={styles.bAbout}>{SerialLink.supported() ? "An ESP32 plugged in by USB. First time with this board? Use Set up board first." : "Needs Chrome or Edge on a computer."}</span>
          </button>
          <button
            type="button"
            className={styles.bCard}
            onClick={() => {
              setChoosing(false);
              void uploadDemo();
            }}
          >
            <span className={styles.bName}>Demo chip</span>
            <span className={styles.bAbout}>No board? Watch the same upload go to a simulated chip. The 3D board shows what it does.</span>
          </button>
        </div>
        <div className={setupStyles.actions}>
          <button type="button" className="btn" onClick={() => setChoosing(false)}>
            Cancel
          </button>
        </div>
      </dialog>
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
