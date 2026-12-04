// The offline spirit: turns plain English into Forth without any AI service. It knows a set of
// habits, reads modifiers ("faster", "scared", "on the onboard LED", "in red") and swaps parts the
// board doesn't have. Every spell it writes declares its stack effects and rests in every loop,
// so the Ward can prove it before it runs. (A property test checks that for every habit × board.)

import type { BoardSpec, PartId } from "../boards/types.ts";
import { partPins } from "../boards/boards.ts";

export interface SpellDraft {
  title: string;
  intent: IntentId;
  spell: string;
  explanation: string;
  source: "offline" | "llm";
  /** Notes like "your Pico has no touch pad, so I used the button". */
  notes: string[];
  params: Record<string, number | string>;
}

export interface Calibration {
  idle: number;
  touched: number;
}

export interface OfflineContext {
  board: BoardSpec;
  calibration?: Calibration;
  /** Overrides from a revision (e.g. speed). */
  tweak?: { speed?: number };
  /** Build from blocks instead of words: the visual builder sets these directly. */
  force?: BlockChoice;
  /** Use the onboard light unless the words ask for the external LED (Studio: most people wire nothing). */
  preferOnboard?: boolean;
}

/** What a builder block specifies. Anything left out falls back to the defaults. */
export interface BlockChoice {
  intent: IntentId;
  light?: "led" | "onboard";
  /** 1 = normal, 0.5 = twice as fast, 2 = half as fast. */
  speed?: number;
  /** Morse message. */
  word?: string;
  colour?: string;
  count?: number;
  /** Optional extras to leave alone, because something else is using them. */
  without?: PartId[];
}

export type IntentId =
  | "banish"
  | "touch-glow"
  | "touch-alarm"
  | "touch-light"
  | "button-toggle"
  | "morse"
  | "heartbeat"
  | "breathe"
  | "candle"
  | "siren"
  | "wave"
  | "rainbow"
  | "colour"
  | "steady"
  | "possessed"
  | "count"
  | "blink";

interface Intent {
  id: IntentId;
  title: string;
  match: (s: string) => boolean;
}

const has = (s: string, re: RegExp) => re.test(s);

const BLINKS = /\b(blink|blinks|blinking|flash|flashes|flashing|wink|strobe|on and off)\b/;

export const INTENTS: Intent[] = [
  { id: "banish", title: "Banish", match: (s) => has(s, /\b(stop|banish|enough|be quiet|shut up|go away|exorcis|turn (it )?off|all off|rest now)\b/) },
  { id: "touch-glow", title: "Glow when near", match: (s) => has(s, /\b(closer|nearer|near|approach|proximity|hover)\b/) && !has(s, /\b(scream|alarm|buzz|beep|wail|sound)\b/) },
  { id: "touch-alarm", title: "Scream when touched", match: (s) => has(s, /\b(touch|touched|touches|touching|feel|feels|finger|pad)\b/) && has(s, /\b(scream|alarm|buzz|beep|wail|sound|shriek|cry)\b/) },
  { id: "touch-light", title: "Light when touched", match: (s) => has(s, /\b(touch|touched|touches|touching|feel|feels|finger|pad)\b/) },
  { id: "button-toggle", title: "Button toggles the light", match: (s) => has(s, /\b(button|press|pressed|presses|pressing|click|boot)\b/) },
  { id: "morse", title: "Morse", match: (s) => has(s, /\b(sos|morse|signal|tap out)\b/) },
  { id: "breathe", title: "Breathe", match: (s) => has(s, /\b(breath|breathe|breathing|fade|fading|sleep|sleeping|slowly glow)\b/) },
  { id: "heartbeat", title: "Heartbeat", match: (s) => has(s, /\b(heart|heartbeat|beat|beating|pulse|pulsing|alive|lub)\b/) },
  { id: "candle", title: "Candle", match: (s) => has(s, /\b(candle|flicker|flickering|fire|flame|torch|sparkle|sparkling|twinkle|twinkling)\b/) },
  { id: "siren", title: "Siren", match: (s) => has(s, /\b(siren|alarm|scream|police|wail|warning|shriek|beep|buzz|buzzer|noise)\b/) },
  { id: "rainbow", title: "Rainbow", match: (s) => has(s, /\b(rainbow|colou?rs|disco|party|cycle)\b/) },
  { id: "colour", title: "Colour", match: (s) => has(s, /\b(red|green|blue|purple|violet|orange|white|pink|cyan|yellow|magenta|teal)\b/) },
  { id: "steady", title: "Light on", match: (s) => !has(s, BLINKS) && has(s, /\b(turn|switch|put|keep|leave|stay|stays)\b.*\bon\b|\blights? on$|\b(steady|night ?light|lamp|dim|dimmer|dimly)\b/) },
  { id: "wave", title: "Wave", match: (s) => has(s, /\b(wave|waving|sweep|nod|servo|motor|arm|swing|spin|rotate)\b/) },
  { id: "possessed", title: "Possessed", match: (s) => has(s, /\b(possess|possessed|haunt|haunted|chaos|demon|evil|crazy|glitch|twitch|spooky|ghost|scary|creepy|scare|lightning|thunder|storm)\b/) },
  { id: "count", title: "Count", match: (s) => has(s, /\bcount\b/) },
  { id: "blink", title: "Blink", match: () => true },
];

const COLOURS: Record<string, [number, number, number]> = {
  red: [255, 0, 0],
  green: [0, 255, 40],
  blue: [0, 60, 255],
  purple: [140, 0, 255],
  violet: [140, 0, 255],
  orange: [255, 90, 0],
  white: [255, 255, 255],
  pink: [255, 40, 140],
  cyan: [0, 230, 255],
  teal: [0, 200, 160],
  yellow: [255, 200, 0],
  magenta: [255, 0, 200],
};

const MORSE: Record<string, string> = {
  a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--",
  n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..",
};

export function detectIntent(request: string): Intent {
  const s = request.toLowerCase();
  return INTENTS.find((i) => i.match(s))!;
}

/** False when nothing in the request was recognised and Blink is only the fallback. */
export function understood(request: string): boolean {
  return detectIntent(request).id !== "blink" || BLINKS.test(request.toLowerCase());
}

function speedOf(s: string): number {
  let f = 1;
  if (/\b(very|super|really|extremely|insanely)\s+(fast|quick|quickly|scared|nervous)\b|\bstrobe\b/.test(s)) f = 0.3;
  else if (/\b(faster|fast|quick|quickly|rapid|rapidly|scared|panic|panicked|panicking|frantic|nervous|excited|terrified)\b/.test(s)) f = 0.5;
  else if (/\b(very|super|really)\s+(slow|slowly|calm|sleepy)\b/.test(s)) f = 3;
  else if (/\b(slower|slow|slowly|calm|calmly|sleepy|lazy|lazily|gentle|gently|peaceful|relaxed)\b/.test(s)) f = 2;
  return f;
}

const ms = (base: number, f: number) => Math.max(2, Math.round(base * f));

export function offlineConjure(request: string, ctx: OfflineContext): SpellDraft {
  const s = request.toLowerCase();
  const board = ctx.board;
  const parts = partPins(board);
  const hasPart = (p: PartId) => p in parts;
  const notes: string[] = [];
  const f = ctx.force;
  let intent = f ? INTENTS.find((i) => i.id === f.intent)! : detectIntent(request);
  const sane = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(8, Math.max(0.1, n)) : undefined);
  const speed = (sane(ctx.tweak?.speed) ?? 1) * (sane(f?.speed) ?? speedOf(s));

  const spare = (p: PartId) => !f?.without?.includes(p);

  // Which light? "onboard"/"built-in" picks the onboard one (or anything but an explicitly external LED
  // when preferOnboard is set), unless it can't dim and the habit needs to.
  const wantsOnboard = f
    ? f.light === "onboard"
    : /\b(onboard|on-board|built-in|builtin|board led|board light)\b/.test(s) || (!!ctx.preferOnboard && !/\b(external|breadboard|wired|red led|gpio ?\d+|pin \d+)\b/.test(s));
  let light: "led" | "onboard" = wantsOnboard && hasPart("onboard") ? "onboard" : "led";
  const onboardDims = board.rgbPin !== parts.onboard && board.headers.some((h) => h.pins.some((p) => p.n === parts.onboard && p.caps.includes("pwm")));
  const dimmable = light === "led" || onboardDims || board.id !== "uno";
  const rgbOnboard = light === "onboard" && board.rgbPin === parts.onboard;

  // Part substitutions.
  if ((intent.id === "touch-glow" || intent.id === "touch-light" || intent.id === "touch-alarm") && !hasPart("pad")) {
    notes.push(`The ${board.short} can't sense touch, so I listen to the button instead.`);
    intent = INTENTS.find((i) => i.id === (intent.id === "touch-alarm" ? "button-toggle" : "button-toggle"))!;
  }
  if ((intent.id === "rainbow" || intent.id === "colour") && board.rgbPin === undefined) {
    notes.push(`The ${board.short} has no RGB LED, so the colours become a breath on the ${light === "onboard" ? "onboard LED" : "LED"}.`);
    intent = INTENTS.find((i) => i.id === "breathe")!;
  }
  if (rgbOnboard && !["rainbow", "colour", "banish", "possessed", "count"].includes(intent.id)) {
    // The S3's onboard light is addressable: drive it with rgb!, so map brightness to white-ish.
    notes.push("The onboard light on this board is an RGB LED, so I drive it with `rgb!`.");
  }
  // Every habit that writes brightness through `setLevel` needs a pin that can dim.
  const DIMS: IntentId[] = ["breathe", "heartbeat", "candle", "possessed", "touch-glow", "touch-light", "touch-alarm", "steady"];
  if (!dimmable && DIMS.includes(intent.id)) {
    notes.push(`${board.short} pin ${parts.onboard} can't dim, so I use the external LED.`);
    light = "led";
  }

  // Brightness writer for the chosen light, as Forth source taking ( duty -- ).
  const L = light;
  const setLevel = rgbOnboard ? "dup dup rgb!" : `${L} pwm!`;
  const params: Record<string, number | string> = { speed, light: L };
  const header = (title: string) => `\\ ${title}: made offline for the ${board.short}\n`;

  let title = intent.title;
  let spell = "";
  let explanation = "";

  switch (intent.id) {
    case "banish": {
      const lines = ["banish"];
      if (hasPart("led")) lines.push("0 led pwm!");
      if (hasPart("onboard")) lines.push(board.rgbPin === parts.onboard ? "0 0 0 rgb!" : "onboard off");
      if (hasPart("buzzer")) lines.push("buzzer quiet");
      spell = header("Banish") + lines.join("\n");
      explanation = "Stops the background habit and puts every light and sound to rest.";
      break;
    }
    case "steady": {
      const level = /\b(dim|dimmer|dimly|night ?light|low|soft|softly)\b/.test(s) ? 60 : 255;
      spell = header("Light on") + `${level} ${setLevel}`;
      explanation = level === 255 ? "Turns the light on and leaves it on." : "Turns the light on, dimly, and leaves it on.";
      break;
    }
    case "blink": {
      const t = ms(500, speed);
      params.period = t;
      spell =
        header("Blink") +
        (rgbOnboard
          ? `variable lit\n: blink ( -- )\n  lit @ 0= dup lit !\n  if 255 255 255 rgb! else 0 0 0 rgb! then\n  ${t} ms ;\n' blink haunt`
          : `: blink ( -- )\n  ${L} toggle\n  ${t} ms ;\n' blink haunt`);
      explanation = `Flips the ${L === "led" ? "LED" : "onboard LED"} every ${t} ms, forever, in the background.`;
      break;
    }
    case "breathe": {
      const step = ms(4, speed);
      params.step = step;
      spell =
        header("Breathe") +
        `: breathe ( -- )\n  256 0 do i ${setLevel} ${step} ms loop\n  0 255 do i ${setLevel} ${step} ms -1 +loop ;\n' breathe haunt`;
      explanation = `Fades the light up and down over about ${((512 * step) / 1000).toFixed(1)} s, like slow breathing.`;
      break;
    }
    case "heartbeat": {
      const rest = ms(700, speed);
      const beat = ms(90, Math.min(1, speed + 0.3));
      params.rest = rest;
      spell =
        header("Heartbeat") +
        `: beat ( duty -- )\n  ${setLevel} ${beat} ms\n  0 ${setLevel} ;\n: heartbeat ( -- )\n  255 beat ${ms(120, speed)} ms\n  140 beat ${rest} ms ;\n' heartbeat haunt`;
      explanation = `A lub (full) and a dub (softer), then a ${rest} ms rest${speed < 1 ? ": it's frightened" : speed > 1 ? ": it's calm" : ""}.`;
      title = speed < 1 ? "Heartbeat (scared)" : speed > 1 ? "Heartbeat (calm)" : "Heartbeat";
      break;
    }
    case "morse": {
      const word = (f?.word?.toLowerCase().replace(/[^a-z]/g, "").slice(0, 8) || (/\b(?:say|spell|signal|tap out|morse(?: for)?)\s+"?([a-z]{1,8})"?/.exec(s)?.[1] ?? "sos")).replace(/^(the|a)$/, "sos");
      const unit = ms(150, speed);
      params.word = word;
      const letters = [...word].filter((c) => MORSE[c]);
      const body = letters.map((c) => [...MORSE[c]].map((m) => (m === "." ? "dit" : "dah")).join(" ") + ` ${unit * 2} ms`).join("\n  ");
      const on = rgbOnboard ? "255 255 255 rgb!" : `${L} on`;
      const off = rgbOnboard ? "0 0 0 rgb!" : `${L} off`;
      spell =
        header(`Morse: ${word.toUpperCase()}`) +
        `: dit ( -- ) ${on} ${unit} ms ${off} ${unit} ms ;\n: dah ( -- ) ${on} ${unit * 3} ms ${off} ${unit} ms ;\n: message ( -- )\n  ${body}\n  ${unit * 6} ms ;\n' message haunt`;
      title = `Morse: ${word.toUpperCase()}`;
      explanation = `Taps out ${word.toUpperCase()} in Morse with a ${unit} ms dot, then pauses and repeats.`;
      break;
    }
    case "candle": {
      spell =
        header("Candle") +
        `: flicker ( -- )\n  120 random 135 + ${setLevel}\n  ${ms(60, speed)} random ${ms(30, speed)} + ms ;\n' flicker haunt`;
      explanation = "Random brightness between 135 and 255 at random short intervals: a candle in a draught.";
      break;
    }
    case "siren": {
      const st = ms(4, speed);
      spell =
        header("Siren") +
        `: rise ( -- ) 1400 500 do i buzzer tone ${st} ms 20 +loop ;\n: fall ( -- ) 500 1400 do i buzzer tone ${st} ms -20 +loop ;\n` +
        (spare("led") ? `: siren ( -- )\n  255 led pwm! rise\n  0 led pwm! fall ;\n' siren haunt` : `: siren ( -- ) rise fall ;\n' siren haunt`);
      explanation = "Sweeps the buzzer from 500 Hz to 1.4 kHz and back, flashing the LED on each rise.";
      break;
    }
    case "wave": {
      const st = ms(12, speed);
      spell =
        header("Wave") +
        `: wave ( -- )\n  180 0 do i servo servo! ${st} ms 5 +loop\n  0 180 do i servo servo! ${st} ms -5 +loop ;\n' wave haunt`;
      explanation = "Sweeps the servo from 0° to 180° and back, like a slow wave.";
      break;
    }
    case "rainbow": {
      const st = ms(8, speed);
      spell =
        header("Rainbow") +
        `: ramp ( phase -- n ) dup 128 < if 2* else 255 swap - 2* then 0 max 255 min ;\n: rainbow ( -- )\n  256 0 do\n    i ramp  i 85 + 255 and ramp  i 170 + 255 and ramp  rgb!\n    ${st} ms\n  loop ;\n' rainbow haunt`;
      explanation = "Walks the onboard RGB LED around the colour wheel, three phases a third apart.";
      break;
    }
    case "colour": {
      const name = f?.colour && COLOURS[f.colour] ? f.colour : (Object.keys(COLOURS).find((c) => new RegExp(`\\b${c}\\b`).test(s)) ?? "purple");
      const [r, g, b] = COLOURS[name];
      spell = header(`Colour: ${name}`) + `${r} ${g} ${b} rgb!`;
      title = `Colour: ${name}`;
      explanation = `Sets the onboard RGB LED to ${name}.`;
      break;
    }
    case "possessed": {
      const lines = [`: twitch ( -- )`, `  200 random 55 + ${setLevel}`];
      if (hasPart("servo") && spare("servo")) lines.push("  4 random 0= if 180 random servo servo! then");
      if (hasPart("buzzer") && spare("buzzer")) lines.push("  12 random 0= if 2000 random 200 + buzzer tone else buzzer quiet then");
      lines.push(`  ${ms(90, speed)} random ${ms(20, speed)} + ms ;`, "' twitch haunt");
      spell = header("Possessed") + lines.join("\n");
      explanation = "Random flickers, twitches and chirps: the board is not entirely itself.";
      break;
    }
    case "count": {
      const n = Math.min(50, f?.count ?? Number(/count (?:to |up to )?(\d+)/.exec(s)?.[1] ?? 10));
      params.n = n;
      spell = header("Count") + `: count ( n -- ) 1+ 1 do i . ${ms(250, speed)} ms loop cr ;\n${n} count`;
      explanation = `Prints 1 to ${n} on the console, a beat apart.`;
      break;
    }
    case "button-toggle": {
      spell =
        header("Button toggles the light") +
        `: watch ( -- )\n  button pressed? if\n    ${rgbOnboard ? "255 0 60 rgb!" : `${L} toggle`} 250 ms\n  then\n  20 ms ;\n' watch haunt`;
      explanation = "Checks the button every 20 ms and flips the light on each press.";
      break;
    }
    case "touch-light":
    case "touch-alarm":
    case "touch-glow": {
      const cal = touchNumbers(board, ctx);
      params.idle = cal.idle;
      params.touched = cal.touched;
      const mid = Math.round((cal.idle + cal.touched) / 2);
      const cmp = cal.touched > cal.idle ? ">" : "<";
      const calNote = ctx.calibration
        ? `calibrated from what the pad really read (${cal.idle} idle → ${cal.touched} touched)`
        : `${board.short} touch reads ${cal.idle} idle → ${cal.touched} touched`;
      if (intent.id === "touch-glow") {
        const span = cal.touched - cal.idle || 1;
        spell =
          header("Glow when near") +
          `\\ ${calNote}\n: nearness ( -- n )\n  pad touch@ ${cal.idle} - 255 ${span} */\n  0 max 255 min ;\n: glow-near ( -- )\n  nearness ${setLevel}\n  ${ms(20, speed)} ms ;\n' glow-near haunt`;
        explanation = `Maps the pad reading to brightness: the closer your hand, the brighter the light (${calNote}).`;
      } else if (intent.id === "touch-light") {
        spell =
          header("Light when touched") +
          `\\ ${calNote}\n: touched? ( -- flag ) pad touch@ ${mid} ${cmp} ;\n: watch ( -- )\n  touched? if 255 else 0 then ${setLevel}\n  ${ms(20, speed)} ms ;\n' watch haunt`;
        explanation = `Lights up while the pad reads ${cmp === ">" ? "above" : "below"} ${mid} (${calNote}).`;
      } else {
        spell =
          header("Scream when touched") +
          `\\ ${calNote}\n: touched? ( -- flag ) pad touch@ ${mid} ${cmp} ;\n: watch ( -- )\n  touched? if\n    880 buzzer tone${spare(L) ? ` 255 ${setLevel}` : ""}\n  else\n    buzzer quiet${spare(L) ? ` 0 ${setLevel}` : ""}\n  then\n  ${ms(20, speed)} ms ;\n' watch haunt`;
        explanation = `Screams (880 Hz) and lights up while the pad is touched (${calNote}).`;
      }
      break;
    }
  }

  if (!f && intent.id === "blink" && !INTENTS.slice(0, -1).some((i) => i.match(s))) {
    notes.push("Offline, I know: blink, breathe, heartbeat, candle, Morse, siren, wave, rainbow, colours, touch and button habits, count, possessed. With an API key the online spirit can write anything.");
  }

  return { title, intent: intent.id, spell: spell.trim() + "\n", explanation, source: "offline", notes, params };
}

/** What the spirit believes a touch looks like on this board. */
function touchNumbers(board: BoardSpec, ctx: OfflineContext): Calibration {
  if (ctx.calibration) return ctx.calibration;
  if (!board.touch) return { idle: 70, touched: 12 };
  return { idle: board.touch.idle, touched: Math.round(board.touch.idle + (board.touch.touched - board.touch.idle) * 0.85) };
}

/** Example requests for the UI's suggestion chips, per board. */
export function suggestions(board: BoardSpec): string[] {
  const parts = partPins(board);
  const out = ["make it breathe like it's alive", "a heartbeat, but scared", "flicker like a candle", "tap out SOS"];
  if ("pad" in parts) out.push("glow brighter the closer my hand gets", "scream when I touch the pad");
  else out.push("toggle the light when I press the button");
  if (board.rgbPin !== undefined) out.push("cycle the rainbow on the onboard light");
  out.push("wave the servo slowly", "be possessed");
  return out;
}

/** Build a spell from a builder block (no words to parse). */
export function composeSpell(board: BoardSpec, block: BlockChoice): SpellDraft {
  return offlineConjure("", { board, force: block });
}

/** The part a behaviour needs to itself, and the extras it uses if they're free. */
export function claims(b: BlockChoice): { own: PartId; extras: PartId[] } {
  const light = b.light ?? "led";
  if (b.intent === "siren") return { own: "buzzer", extras: ["led"] };
  if (b.intent === "touch-alarm") return { own: "buzzer", extras: [light] };
  if (b.intent === "wave") return { own: "servo", extras: [] };
  if (b.intent === "rainbow" || b.intent === "colour") return { own: "onboard", extras: [] };
  return { own: light, extras: b.intent === "possessed" ? ["servo", "buzzer"] : [] };
}

/**
 * Several behaviours in one program, running side by side. Each must own a different part. `base` is
 * a program they're added to, with the parts it already uses; `free` is what's on the board.
 */
export function composeSpells(board: BoardSpec, blocks: BlockChoice[], free: ReadonlySet<PartId>, base?: { spell: string; uses: PartId[] }): string {
  const taken = new Set<PartId>([...blocks.map((b) => claims(b).own), ...(base?.uses ?? [])]);
  const spells = blocks.map((b) => {
    const { extras } = claims(b);
    const without = extras.filter((p) => taken.has(p) || !free.has(p));
    for (const p of extras) taken.add(p);
    return composeSpell(board, { ...b, without }).spell;
  });
  if (base && !blocks.length) return base.spell;
  if (!base && spells.length < 2) return spells[0] ?? "";
  return ["banish\n", ...(base ? [base.spell] : []), ...spells.map((s) => s.replace(/ haunt$/m, " haunt-too"))].join("\n");
}

export const COLOUR_NAMES = Object.keys(COLOURS);
