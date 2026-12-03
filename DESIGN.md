---
name: Possession
description: A spirit board printed in bone on crimson-lit velvet. Say a wish, the planchette spells Forth, the Ward checks it, a real ESP32 obeys.
colors:
  velvet: "#12040a"
  velvet-deep: "#0b0206"
  velvet-lit: "#26101a"
  panel: "#1a0810"
  panel-raised: "#241019"
  copper: "#3a1a24"
  bone: "#f4e3e3"
  bone-soft: "#d9c4c7"
  bone-muted: "#a88f95"
  crimson: "#c72c41"
  crimson-hover: "#db4257"
  crimson-text: "#ea6b7e"
  safe-green: "#6fe0a3"
  blocked-orange: "#ff8a5b"
typography:
  display:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "clamp(56px, 7vw, 108px)"
    fontWeight: 400
    lineHeight: 0.94
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "clamp(40px, 4.4vw, 68px)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.01em"
  verdict:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.05
  question:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.1
  said:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.2
  wordmark:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Mona Sans Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Mona Sans Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  code:
    fontFamily: "Monaspace Neon, ui-monospace, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.55
  silkscreen-label:
    fontFamily: "Monaspace Neon, ui-monospace, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  pad: "4px"
  panel: "6px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  gutter: "clamp(20px, 5vw, 72px)"
components:
  button-primary:
    backgroundColor: "{colors.crimson}"
    textColor: "{colors.bone}"
    rounded: "{rounded.pad}"
    height: "38px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.crimson-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.bone-muted}"
  button-primary-large:
    backgroundColor: "{colors.crimson}"
    textColor: "{colors.bone}"
    rounded: "{rounded.pad}"
    height: "48px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.pad}"
    height: "38px"
    padding: "0 16px"
  input:
    backgroundColor: "{colors.velvet-deep}"
    textColor: "{colors.bone}"
    rounded: "{rounded.pad}"
    padding: "9px 12px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
  verdict-safe:
    textColor: "{colors.safe-green}"
    typography: "{typography.verdict}"
  verdict-blocked:
    textColor: "{colors.blocked-orange}"
    typography: "{typography.verdict}"
  printed-row:
    backgroundColor: "transparent"
    textColor: "{colors.bone-soft}"
    padding: "11px 0 11px 28px"
  written-line:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    padding: "0 0 8px 0"
---

# Design System: Possession

## Overview

**Creative North Star: "The Spirit Board, Fabricated"**

A spirit board printed in pale bone on near-black velvet, lit by one crimson. The 3D board is velvet-black with bone lettering, faint traces and crimson via dots; YES and NO are pale plaques and the planchette's lens is crimson. The system refuses the grey SaaS hero, the feature-card grid and numbered steps. The story (wish, planchette spells the code, the Ward checks it, the bench runs it, a real chip obeys) is told by one 3D board that the page scrolls over, not by a list of boxes. The circuit-board idea survives only as faint traces and via dots; it is no longer a gold-pad PCB.

Density is calm and tool-like. The landing is a scroll story over one fixed, full-viewport 3D canvas; the copy sits on the left or right behind a scrim gradient, and the camera swings round the board to the other side. The Studio and Summon apps are three-column workbenches in the same material. Everything is dark, flat and printed; depth comes from tonal layers of velvet, not from lifted cards.

**Key Characteristics:**
- 60 / 30 / 10: velvet ground, bone ink, crimson as the one action colour.
- Green and hot orange carry exactly two meanings: safe and blocked.
- Three faces, one job each. IM Fell English, 17th-century print, is the board's voice: the board's own lettering, the wordmark, headings, panel questions, behaviour and part names, examples, the wishes you type and verdict words. Mona Sans is everything you operate or read at length: buttons, tabs, labels, body, explanations. Monaspace Neon, Mona Sans's own monospace sibling, is for code only.
- Printed, not glowing: the only light is crimson on the planchette and pads, plus a per-section light on the 3D board (orange on the Ward).
- One vocabulary across surfaces: "practice board" for the simulator, "Blocked" when the Ward stops something, "Stopped" only when the user pauses.

## Colors

Strategy: committed dark, "Crimson velvet night". Velvet carries the page (60), bone carries every word (30), crimson is rare and always actionable (10).

### Primary
- **Crimson** (#c72c41): the action colour. Primary buttons, focus ring, caret, selected tab and pick underlines, the selection dot, the planchette lens. Hover lifts to #db4257. Text on crimson is pale bone (#f4e3e3, 4.6:1). Crimson as small text on velvet uses the lighter **Crimson Text** (#ea6b7e): the italic "said" line, the select chevron, transmitted console lines.

### Neutral
- **Velvet** (#12040a): page ground and the stage behind the 3D bench. Deeper (#0b0206) for inputs, console and top bar; lit (#26101a) for gradient highlights.
- **Panel** (#1a0810) and **Raised Panel** (#241019): side panels and nested surfaces.
- **Copper** (#3a1a24): the bare unplated pad of a disabled primary button.
- **Bone** (#f4e3e3) for ink; **Soft Bone** (#d9c4c7) for secondary text; **Muted Bone** (#a88f95) for placeholders and inactive state. Hairlines are bone at 12% (`--line`) and 26% (`--line-2`) alpha; they are the only divider.

### Semantic
- **Safe Green** (#6fe0a3): safe, running on real hardware, passing checks.
- **Blocked Orange** (#ff8a5b): blocked by the Ward, errors, the planchette's recoil, the Ward-section light. Deliberately not red, so it never reads as the crimson button.

### Named Rules
**The Crimson Means Press Rule.** Crimson is the only action colour and also marks the selected item in the apps. It never decorates.
**The Two Verdicts Rule.** Green and orange mean safe and blocked, nothing else. Never use them for brand, category or emphasis.
**The Bare Copper Rule.** A disabled primary button is unplated copper (#3a1a24 with muted text), never faded crimson. Disabled means the pad is not there.

## Typography

**Display Font:** IM Fell English (Georgia fallback), weight 400 only, with its real italic for wishes, the said line and Summon's examples (`font-synthesis-style: none` stops fake italics elsewhere)
**Body / UI Font:** Mona Sans Variable (Segoe UI, system-ui fallback)
**Mono Font:** Monaspace Neon 400 and 600 (ui-monospace, Consolas)

**Character:** real 17th-century print type for the voice (landing headings, the panel questions, and the lettering printed on the 3D board texture), a clean variable grotesque for UI and the wordmark, and a wide squared mono for anything that is code or silkscreen. Font-stretch belongs to the wordmark alone; the serif is never stretched or bolded.

### Hierarchy
- **Display** (IM Fell 400, clamp(56px, 7vw, 108px), 0.94, -0.01em; 52px under 760px): landing hero headline.
- **Headline** (IM Fell 400, clamp(40px, 4.4vw, 68px), 1; 36px under 760px): landing section heads.
- **Question** (IM Fell 400, 24px, 1.1): app panel heads such as "What should it do?".
- **Said** (IM Fell italic 400, 26px, 1.2, crimson text): the wish echoed back on the landing.
- **Wordmark** (IM Fell 400, 26px, sentence case): "Possession" beside the planchette mark; it always links to the landing page.
- **Verdict** (IM Fell 400, 26px, 1.05; 28px for Summon's win/lose; 30px for the landing Ward stamp): the printed word "Safe to run" (green) or "Blocked" (orange).
- **Body** (Mona Sans 400, 15px, 1.5): app default; landing body 18px (16px under 760px), ledes 17-20px, capped near 34-42ch.
- **Label** (Mona Sans 600, 14px): buttons, field labels, tabs, picks, the "Or pick one" divider.
- **Code** (Monaspace Neon 400, 13px, 1.55-1.75): Forth spells, console, receipts.
- **Silkscreen label** (Monaspace Neon 600, 11-14px, 0.06-0.08em): receipt header, Ward stamp, pin names, and the bench loading label.

### Named Rules
**The Board Voice Rule.** IM Fell is the board speaking: on the board texture, in the wordmark, headings, names, examples, wishes and verdicts, always at weight 400. Never set buttons, tabs, labels or paragraphs in it, never bold or stretch it, and never put a small tracked-capitals label above anything (no eyebrows). Explanations a person reads (what Summon learned, body copy) stay in Mona Sans.
**The No Side-lines Rule.** No small muted line above, below or beside a heading, a list row or a button: no eyebrow, no intro under a panel question, no keyboard hint, no footnote under a section, no description under every list row, no tag after a label. If a line matters, it goes in the main text at reading size; if it only explains, it goes in the first-run guide or a tooltip. Status the person needs (a block's reason, an attempt's verdict) stays, at reading size.
**The Printed Lists Rule.** Lists of choices (behaviours, parts, examples, attempts, the landing's Ward bad ideas) are rows divided by 1px `--line` rules, with no border, radius, fill or icon tile.
**The Planchette Lens Rule.** Selection is a 14px ring left of the row: empty bone ring on hover, bone ring with a crimson centre dot when chosen (the Ward list uses the orange `--bad` dot).
**The Pin Names Only Rule.** Mono is for code, console, receipts, pin and fabrication text, never for decorative labels.

## Layout

The landing gutter is fluid (clamp(20px, 5vw, 72px)). It is the shared 60px top bar, sticky, over seven `[data-cam]` sections (hero 130vh, the rest 140vh), each owning a camera keyframe. There is no tall spelling section. The copy column is max 500px, on the left or the right (`RIGHT` in Landing.tsx), behind a scrim on the same side (velvet at 94% at the edge fading to clear at 56%). Under 760px the copy scrolls normally under the board, the scrim turns vertical (strongest at the bottom), and the camera centres the board and pulls back.

Studio is a fixed three-column grid (290px, flexible, 340px) under a 60px top bar that wraps under 900px. The left column is one flow: the "What should it do?" typing box, then Behaviours and Parts as two tabs, with Reset beside them. Behaviours and parts stack, so each chosen one is a plaque. There is no first-run hint card. Summon follows the same shape: the goal, Start directly under it, "Or try one" examples, then examples. Its right panel says what has to be true ("It works when"), then tells each try as a short story, with the numbers it changed struck out. Spacing rhythm is 6 / 8 / 12 / 16 / 24px. Touch targets are 38px in apps with a 44px minimum on `pointer: coarse` (buttons, tabs, icon buttons) and 44px always on the landing wish field and picks; the Summon checkbox is 22px inside a 44px row.

## Elevation & Depth

Flat and tonal. Depth is layered velvet tones (deep, ground, panel, raised) and hairline rules, not shadows. Shadows exist only on floating things. Status labels over the 3D stage are bare text with a soft dark text-shadow (`0 1px 10px`) for legibility; the toolbar is a flat dark strip with no border or shadow.

### Shadow Vocabulary
- **Floating** (`0 18px 44px rgba(4,0,2,0.6)`): toast.
- **Resting** (`0 1px 2px rgba(4,0,2,0.5), 0 2px 8px rgba(4,0,2,0.3)`): defined token for small raised items.
- **Pressed pad** (inset 0 1px 0 white at 18% and inset 0 -2px 0 black at 25% on crimson): gives a primary button its bevel.
- **Focus** (`0 0 0 3px` crimson at 20%): input and wish-field focus; keyboard focus is a 2px crimson outline, 2px offset.

### Named Rules
**The Printed Not Lifted Rule.** There are no cards: nothing is boxed or floats at rest. Only toasts and 3D objects cast shadow.

## Shapes

Small, board-like corners: 4px on buttons and selects; 6px on panels and the drop overlay. Lists, verdicts, receipts, picks and the written lines carry no radius or border; only status dots are round; the chosen plaque has 4px corners. Receipts carry a pin-1 dot. The logo `Mark` is a bone planchette, point up, with the lens cut out (32 box, shown at 28px). The favicon is the same planchette on a #12040a rounded square with a larger eye.

## Components

### Buttons
- **Shape:** 4px corners, 38px tall (48px large), 14px/600 label.
- **Primary:** crimson pad with a bevel, bone text. Hover lightens to #db4257; active presses down 1px. Disabled becomes bare copper.
- **Secondary:** transparent with a 26% bone outline; hover tints 6%. **Ghost** drops the outline.
- **Focus:** 2px crimson outline, 2px offset. 44px minimum on coarse pointers.

### Picks and rows
Choices are printed in IM Fell with no rules between them. The chosen one is a **plaque**: bone fill, velvet text, 4px corners, like YES and NO on the board. It marks behaviours, parts, the light choice, Summon's examples and the landing picks. Tabs (Behaviours / Parts, Settings / Code) are underlined in crimson instead, so a tab never looks like a choice. Hover tints a row 7% bone.

### Lists
Landing lists point with a small planchette. Steps that happen in order are numbered in IM Fell, in crimson text. Sections use a list when they name several things, not a paragraph.

### Slider
A bone planchette on a thin line, with the two ends named beside it (Slow, Fast).

### Inputs / Fields
Selects keep the deep-velvet fill, 26% bone border and 4px corners; placeholders use muted bone; focus is a crimson border plus soft crimson halo; the chevron is crimson text. Inputs that ask "what should it do" (the landing wish, the Studio prompt) are written lines: underline only (`--line-2`, bone on focus), IM Fell text, with the action pad beside them.

### Verdict
The single status element: a printed word in IM Fell 24px (green "Safe to run" or orange "Blocked") at the foot of Studio's right panel, always in sight, with the reason when it's blocked. "Why?" opens the checks as plain lines, with no ticks. No tinted box. A block recoils it once (translateX, 420ms). Summon's win/lose result is the same at 28px.

### Status text
State is shown as coloured words (muted, green, orange) with no pill or background; a 9px dot may precede them.

### Folded sections
Secondary controls sit in `<details>` rows with a hairline above and a 15px/600 summary, so the first screen holds only the question, the answer box and the picks.

### Navigation
Top bar on deep velvet, 60px, bottom hairline; the wordmark links home (the TopBar `home` prop; Summon passes the Studio URL). App switcher tabs are muted with a crimson underline when active. Every page uses this same `TopBar`: logo, Studio and Summon on the left, and only the right side changes (section links and Open Studio on the landing page, tools in the apps).

### The Scroll Story (landing)
One fixed 3D canvas and seven `[data-cam]` sections in order: hero, spell, ward, practice, real board, boards, goal. Each owns a camera keyframe: what it looks at, how far round, up and back it stands, light colour and glow. Progress is a float section index read by scroll.ts at the viewport middle. The camera holds while a section is read and orbits to the next keyframe in the gap between them, critically damped (maath `easing.damp`, 0.45s). It visits both sides of the board. Light colour is per section and turns orange on the Ward. A `?snap` URL switch snaps the camera for tuning and recording; reduced motion does the same. A video slot (`REAL_CLIP`, currently empty and showing a dev-only placeholder) is reserved for real ESP32 footage.

### Printed-in headings
Each section prints on first reach: the heading wipes in left to right (clip-path inset, 1100ms), then the rest of the copy settles in (opacity, 700ms, 350ms delay). It happens once.

### The Planchette
A 3D planchette with a crimson lens. The spelling does not scrub with scroll: reaching the spell section starts the code typing on its own clock (28 ms a letter) and the planchette follows, lands on YES, and recoils on NO in the Ward section.

### Proximity rings
On the practice board the ghost hand is replaced by three thin bone rings over the touch pad. They descend and tighten as the simulated hand gets nearer, and fade out when it leaves.

### The refusal (landing Ward section)
Three bad ideas in IM Fell italic. Picking one lifts the planchette, which comes back down on NO; then an orange ink stroke crosses the idea out and the board answers "No." with the reason.

## Do's and Don'ts

### Do:
- **Do** use crimson (#c72c41) only for pressable and selected things; use #ea6b7e when crimson must be small text.
- **Do** write one vocabulary: "practice board", "Blocked" for Ward stops, "Stopped" only when the user pauses.
- **Do** print the Safety verdict as a word above a rule; other state is coloured words.
- **Do** mark the chosen thing with a bone plaque. No rings, dots or ruled rows.
- **Do** use the motion grammar: camera shots between sections, planchette glide and recoil, print-in headings, 160ms eased state changes (cubic-bezier(0.16, 1, 0.3, 1)).
- **Do** honour reduced motion: durations collapse to 0.001ms (base.css) and the landing camera snaps.
- **Do** keep IM Fell for display, panel questions and the board texture, Mona Sans for UI, mono for code and pin names.
- **Do** keep touch targets at 44px minimum on coarse pointers.

### Don't:
- **Don't** build the grey SaaS hero, the feature-card grid or numbered-step lists, and don't box choices in cards, pills or icon tiles.
- **Don't** fade a disabled crimson button; render bare copper.
- **Don't** use green or orange for anything but safe and blocked, and never show blocked in crimson or red.
- **Don't** say "Stopped" for a Ward block or "simulator" for the practice board.
- **Don't** add decorative shadows to resting surfaces.
- **Don't** introduce a second accent colour, a second display face, or font-stretch beyond the wordmark.

<!-- Not canonized (defects the build carries): The drop-shadow on the landing board SVGs, the hard-coded rgba(18,4,10,*) scrim stops, the #2c111d / #160710 / #1e0a13 board-texture hexes and the --warn amber (#f2b84b) are one-offs, not tokens. -->
