---
name: Possession
description: A Ouija board fabricated as a circuit board. Say a wish, the planchette spells Forth, the Ward checks it, a real ESP32 obeys.
colors:
  soldermask: "#24123a"
  soldermask-deep: "#170b26"
  soldermask-lit: "#2f1a4a"
  stage: "#150a22"
  panel: "#1d0f30"
  panel-raised: "#2a1742"
  copper: "#46296b"
  silkscreen: "#f4eee2"
  silkscreen-soft: "#d9cfe3"
  silkscreen-muted: "#a898bb"
  gold-pad: "#e2b65c"
  gold-pad-hover: "#f2cd7d"
  gold-ink: "#2b1b04"
  safe-green: "#6fe0a3"
  blocked-red: "#ff8070"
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
  title:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "23px"
    fontWeight: 400
    lineHeight: 1
  said:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.2
  body:
    fontFamily: "Overpass Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Overpass Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  silkscreen-state:
    fontFamily: "Overpass Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.1em"
  code:
    fontFamily: "Martian Mono Variable, ui-monospace, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.75
  silkscreen-label:
    fontFamily: "Martian Mono Variable, ui-monospace, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  pad: "4px"
  panel: "6px"
  chip: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  gutter: "clamp(20px, 5vw, 72px)"
components:
  button-primary:
    backgroundColor: "{colors.gold-pad}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.pad}"
    height: "38px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.gold-pad-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.silkscreen-muted}"
  button-primary-large:
    backgroundColor: "{colors.gold-pad}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.pad}"
    height: "48px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.silkscreen}"
    rounded: "{rounded.pad}"
    height: "38px"
    padding: "0 16px"
  input:
    backgroundColor: "{colors.soldermask-deep}"
    textColor: "{colors.silkscreen}"
    rounded: "{rounded.pad}"
    padding: "9px 12px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
  safety-card-safe:
    backgroundColor: "{colors.safe-green}"
    textColor: "{colors.safe-green}"
    rounded: "{rounded.panel}"
    padding: "14px"
  safety-card-blocked:
    backgroundColor: "{colors.blocked-red}"
    textColor: "{colors.blocked-red}"
    rounded: "{rounded.panel}"
    padding: "14px"
  chip-pick:
    backgroundColor: "transparent"
    textColor: "{colors.silkscreen-soft}"
    rounded: "{rounded.chip}"
    height: "32px"
    padding: "0 12px"
---

# Design System: Possession

## Overview

**Creative North Star: "The Spirit Board, Fabricated"**

The Ouija board is a printed circuit board. Deep purple soldermask is the ground, faint copper traces show through it, warm white silkscreen carries every word, and gold ENIG pads are the only things that invite a press. The system refuses the grey SaaS hero, the feature-card grid and numbered steps. The story (wish, planchette spells the code, the Ward checks it, the bench runs it, a real chip obeys) is told by one 3D board that the page scrolls over, not by a list of boxes.

Density is calm and tool-like. The landing is a scroll story over one fixed, full-viewport 3D canvas; the copy sits in a left column behind a fixed scrim gradient and each section moves the camera. The Studio and Familiar apps are three-column workbenches in the same material. Everything is dark, flat and printed; depth comes from tonal layers of mask, not from lifted cards.

**Key Characteristics:**
- One ground (purple soldermask), one action colour (gold), one ink (warm silkscreen white).
- Green and red carry exactly two meanings: safe and blocked.
- Three voices: IM Fell English for display and the board's own lettering, Overpass for UI and body, Martian Mono for code, pin names and silkscreen labels.
- Printed, not glowing: the only light is gold on the planchette and pads, plus a per-section light on the 3D board (red on the Ward).
- One vocabulary across surfaces: "practice board" for the simulator, "Blocked" when the Ward stops something, "Stopped" only when the user pauses.

## Colors

Strategy: committed dark. Purple mask fields carry the page; gold is rare and always actionable; semantic green and red are held back for verdicts.

### Primary
- **Gold ENIG Pad** (#e2b65c): the action colour. Primary buttons, focus ring, caret, selected tab underline, the logo ring, the planchette, the italic "said" line on the landing. Hover lifts to a lighter gold (#f2cd7d). Text on gold is a near-black brown (#2b1b04).

### Neutral
- **Soldermask** (#24123a): page ground. Deeper (#170b26) for inputs, console, top bar and recessed bands; lit (#2f1a4a) for gradient highlights; stage (#150a22) behind the 3D bench and the landing.
- **Panel** (#1d0f30) and **Raised Panel** (#2a1742): side panels and nested surfaces.
- **Copper** (#46296b): traces, scrollbars, tab rails and the bare unplated pad of a disabled primary button.
- **Silkscreen** (#f4eee2) for ink; **Soft Silkscreen** (#d9cfe3) for secondary text; **Muted Silkscreen** (#a898bb) for placeholders (including the Studio prompt) and inactive state. Hairlines are silkscreen at 12% and 26% alpha.

### Semantic
- **Safe Green** (#6fe0a3): safe, running on real hardware, passing checks.
- **Blocked Red** (#ff8070): blocked by the Ward, errors, the planchette's recoil, the Ward-section light.

### Named Rules
**The Gold Means Press Rule.** Gold is the only action colour and also marks the selected item in the apps. It never decorates.
**The Two Verdicts Rule.** Green and red mean safe and blocked, nothing else. Never use them for brand, category or emphasis.
**The Bare Copper Rule.** A disabled primary button is unplated copper (#46296b with muted text), never faded gold. Disabled means the pad is not there.

## Typography

**Display Font:** IM Fell English (Georgia fallback), weight 400 only, with its italic for the "said" line
**Body / UI Font:** Overpass Variable (Segoe UI, system-ui fallback)
**Mono Font:** Martian Mono Variable (ui-monospace, Consolas)

**Character:** real 17th-century print type for the voice (headings, the logo, and the lettering printed on the 3D board texture), highway-signage Overpass for quiet engineering copy, and a wide squared mono for anything that is code or silkscreen. No font-stretch and no heavy weights on display.

### Hierarchy
- **Display** (IM Fell 400, clamp(56px, 7vw, 108px), 0.94, -0.01em; 52px under 760px): landing hero headline.
- **Headline** (IM Fell 400, clamp(40px, 4.4vw, 68px), 1; 36px under 760px): landing section heads.
- **Title / logo** (IM Fell 400, 23px, 1): "Possession" beside the gold ring.
- **Said** (IM Fell italic 400, 26px, 1.2, gold): the wish echoed back on the landing.
- **Body** (Overpass 400, 15px, 1.5): app default; landing body 18px (16px under 760px), ledes 17-20px, capped near 34-42ch.
- **Label** (Overpass 600, 14px): buttons, field labels, tabs, chips.
- **Silkscreen state** (Overpass 700, 12px, 0.1em tracking, uppercase, colour only): state words in Familiar. Studio panel headings are a 13px uppercase tracked muted style.
- **Code** (Martian Mono 400, 13px, 1.7-1.75): Forth spells, console, receipts.
- **Silkscreen label** (Martian Mono 600, 11-14px, 0.06-0.08em): receipt header, Ward stamp, pin names, and the bench loading label ("Setting up the board...", 12px uppercase).

### Named Rules
**The Print Voice Rule.** Display headings are IM Fell at weight 400, in the DOM and on the board. Never bold or stretch them, and never set UI controls in it.
**The Pin Names Only Rule.** Mono is for code, console, receipts, pin and fabrication text, never for decorative labels.

## Layout

The landing gutter is fluid (clamp(20px, 5vw, 72px)). It is a 64px sticky nav over seven `[data-cam]` sections (hero 130vh, the rest 160vh, tall ones 280vh), each owning a camera keyframe. The copy column is max 500px on the left, sticky while the camera holds, behind a fixed scrim (stage ink at 94% on the left edge fading to clear at 56%). Under 760px the copy scrolls normally under the board, the scrim turns vertical (strongest at the bottom), and the camera centres the board and pulls back. Studio is a fixed three-column grid (290px, flexible, 340px) under a 60px top bar that wraps under 900px. Spacing rhythm is 6 / 8 / 12 / 16 / 24px. Touch targets are 38px in apps with a 44px minimum on `pointer: coarse` (buttons, tabs, icon buttons) and 44px always on the landing wish field and chips; the Familiar checkbox is 22px inside a 44px row.

## Elevation & Depth

Flat and tonal. Depth is layered mask colours (deep, mask, panel, raised) and hairline borders, not shadows. Shadows exist only on floating things.

### Shadow Vocabulary
- **Floating** (`0 18px 44px rgba(6,1,14,0.6)`): toast.
- **Resting** (`0 1px 2px rgba(6,1,14,0.5), 0 2px 8px rgba(6,1,14,0.3)`): defined token for small raised items.
- **Plated pad** (inset highlight 0 1px 0 and inset 0 -2px 0 on gold): gives a primary button its plated bevel.
- **Focus** (`0 0 0 3px` gold at 16%): input and wish-field focus; keyboard focus is a 2px gold outline, 2px offset.

### Named Rules
**The Printed Not Lifted Rule.** Cards do not float at rest. Only toasts and 3D objects cast shadow.

## Shapes

Small, board-like corners: 4px on buttons, inputs and loop nodes; 6px on panels, receipts, the wish field and the Safety card; full pill only for suggestion chips. Pads are rectangles (34x21 with 3px corners). Receipts carry a pin-1 dot. The logo is a single gold ring (a via, or the planchette's lens): a 20px SVG circle with a 5-unit stroke in a 24 box. The favicon is the same ring on a #24123a rounded square.

## Components

### Buttons
- **Shape:** 4px corners, 38px tall (48px large), 14px/600 label.
- **Primary:** gold pad with plated bevel. Hover lightens gold; active presses down 1px. Disabled becomes bare copper.
- **Secondary:** transparent with a 26% silkscreen outline; hover tints 6%. **Ghost** drops the outline.
- **Focus:** 2px gold outline, 2px offset. 44px minimum on coarse pointers.

### Chips
Pill suggestions (32px in apps, 44px on the landing). Unselected: outlined silkscreen. Selected (aria-pressed): in the apps, gold border, gold-soft fill, gold text; on the landing, a full-ink border (see not-canonized).

### Inputs / Fields
Deep-mask fill, 26% silkscreen border, 4px corners; placeholders use muted silkscreen. Focus: gold border plus soft gold halo. The landing wish field is a 6px-cornered bordered row holding the input and a gold Try it pad. Selects use a gold chevron.

### Safety card
The single status block, because it is the safety verdict. Safe or Blocked: tinted fill, tinted border, 30px circular icon, expandable checks. A block recoils the card once (translateX, 420ms).

### State words
Everywhere else, state is a silkscreen word: uppercase, tracked, colour only (muted, green, red), no pill or background.

### Navigation
Studio top bar on deep mask, 60px, bottom hairline; app switcher tabs are muted with a gold underline when active. Landing nav is sticky, 64px, translucent stage ink.

### The Scroll Story (landing)
One fixed 3D canvas and seven `[data-cam]` sections in order: hero, spell, ward, practice, real board, boards, goal. Each owns a camera keyframe (position, look-at, light colour, glow). Progress is a float section index read by scroll.ts at the viewport middle. The camera holds for the first half of a section, then eases to the next keyframe (smoothstep), critically damped (maath `easing.damp3`, 0.5s). Light colour is per section and turns red on the Ward. A `?snap` URL switch snaps the camera for tuning and recording; reduced motion does the same. A video slot (`REAL_CLIP`, currently empty and showing a dev-only placeholder) is reserved for real ESP32 footage.

### Printed-in headings
Each section prints on first reach: the heading wipes in left to right (clip-path inset, 1100ms), then the rest of the copy settles in (opacity, 700ms, 350ms delay). It happens once.

### The Planchette
A 3D planchette spells the code letter by letter as you scroll the spell section, lands on YES, and recoils (red) on NO in the Ward section.

### Proximity rings
On the practice board the ghost hand is replaced by three thin silkscreen rings over the touch pad. They descend and tighten as the simulated hand gets nearer, and fade out when it leaves.

### The Receipt
Mask-filled panel with a 55% silkscreen border and a pin-1 dot, a mono header, mono code, and a red mono "Blocked" stamp that settles in beneath it.

## Do's and Don'ts

### Do:
- **Do** use gold (#e2b65c) only for pressable and selected things.
- **Do** write one vocabulary: "practice board", "Blocked" for Ward stops, "Stopped" only when the user pauses.
- **Do** print state as uppercase silkscreen words in colour only; keep the Safety card as the only status block.
- **Do** use the motion grammar: scroll-driven camera, planchette glide and recoil, print-in headings, 160ms eased state changes (cubic-bezier(0.16, 1, 0.3, 1)).
- **Do** honour reduced motion: durations collapse to 0.001ms (base.css) and the landing camera snaps.
- **Do** keep IM Fell for display and the board texture, Overpass for UI, mono for code and pin names.
- **Do** keep touch targets at 44px minimum on coarse pointers.

### Don't:
- **Don't** build the grey SaaS hero, the feature-card grid or numbered-step lists.
- **Don't** fade a disabled gold button; render bare copper.
- **Don't** use green or red for anything but safe and blocked.
- **Don't** say "Stopped" for a Ward block or "simulator" for the practice board.
- **Don't** add decorative shadows to resting surfaces.
- **Don't** introduce a second accent colour, a second display face, or font-stretch.

<!-- Not canonized (defects the build carries): the uppercase tracked 13px Studio panel headings (.h2) and 12px state style are panel and state labels only, not a kicker or eyebrow pattern for new surfaces. Landing chips mark selection with an ink border rather than gold, which diverges from the apps; it is not a rule. The drop-shadow on the landing board SVGs, hard-coded hexes (#ffe2a3, #d8ad57, rgba(21,10,34,*) scrim stops) are one-offs, not tokens. -->
