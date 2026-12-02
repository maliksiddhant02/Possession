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
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(52px, 6.6vw, 104px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.02em"
    fontVariation: "font-stretch 75%"
  headline:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(36px, 4.4vw, 64px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.015em"
    fontVariation: "font-stretch 78%"
  title:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.1
    fontVariation: "font-stretch 85%"
  body:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  silkscreen-state:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.1em"
  code:
    fontFamily: "JetBrains Mono, ui-monospace, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.6
  board-lettering:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "board texture only"
    fontWeight: 400
rounded:
  pad: "4px"
  panel: "6px"
  chip: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  gutter: "clamp(20px, 4vw, 56px)"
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

The Ouija board is a printed circuit board. Deep purple soldermask is the ground, faint copper traces show through it, warm white silkscreen carries every word, and gold ENIG pads are the only things that invite a press. The system refuses the grey SaaS hero, the feature-card grid and numbered steps: the story (wish, planchette spells the code, the Ward checks it, the bench runs it, a real chip obeys) is told as one trace with a pulse running along it, not as a list of boxes.

Density is calm and tool-like. The landing is a wide stage with a 3D bench on the left-to-right fade of the soldermask, the alphabet arced in silkscreen around it, and the headline plus a wish field on a gold pad beside it. The Studio and Familiar apps are three-column workbenches in the same material. Everything is dark, flat and printed; depth comes from tonal layers of mask, not from lifted cards.

**Key Characteristics:**
- One ground (purple soldermask), one action colour (gold), one ink (warm silkscreen white).
- Green and red carry exactly two meanings: safe and blocked.
- Condensed heavy grotesque for voice, serif only as the board's own lettering, mono only for code and pin names.
- Printed, not glowing: the only light is the gold pulse and the planchette.
- One vocabulary across surfaces: "practice board" for the simulator, "Blocked" when the Ward stops something, "Stopped" only when the user pauses.

## Colors

Strategy: committed dark. Purple mask fields carry the page; gold is rare and always actionable; semantic green/red are held back for verdicts.

### Primary
- **Gold ENIG Pad** (#e2b65c): the action colour. Primary buttons, focus ring, caret, selected tab underline, selected chip, planchette, lit pads in the pulse. Hover lifts to a lighter gold (#f2cd7d). Text on gold is a near-black brown (#2b1b04).

### Neutral
- **Soldermask** (#24123a): page ground. Deeper (#170b26) for inputs, console, top bar and recessed bands; lit (#2f1a4a) for gradient highlights; stage (#150a22) behind the 3D bench.
- **Panel** (#1d0f30) and **Raised Panel** (#2a1742): side panels and nested surfaces.
- **Copper** (#46296b): traces, scrollbars, tab rails and the bare unplated pad of a disabled primary button.
- **Silkscreen** (#f4eee2) for ink; **Soft Silkscreen** (#d9cfe3) for secondary text; **Muted Silkscreen** (#a898bb) for placeholders and inactive state. Hairlines are silkscreen at 12% and 26% alpha.

### Semantic
- **Safe Green** (#6fe0a3): safe, running on real hardware, passing checks.
- **Blocked Red** (#ff8070): blocked by the Ward, errors, the planchette's recoil.

### Named Rules
**The Gold Means Press Rule.** Gold is the only action colour and also marks the selected item. It never decorates.
**The Two Verdicts Rule.** Green and red mean safe and blocked, nothing else. Never use them for brand, category or emphasis.
**The Bare Copper Rule.** A disabled primary button is unplated copper (#46296b with muted text), never faded gold. Disabled means the pad is not there.

## Typography

**Display Font:** Bricolage Grotesque Variable (Segoe UI, system-ui fallback), condensed via font-stretch 75-88%
**Body Font:** Bricolage Grotesque Variable
**Code Font:** JetBrains Mono (ui-monospace, Consolas)
**Board Lettering:** Instrument Serif (Georgia fallback), canvas texture only

**Character:** a heavy condensed grotesque that reads like stencilled board legend, against quiet body copy. The serif exists only where the board itself is lettered (alphabet arcs, numbers, GOOD BYE, YES and NO). Mono appears only for Forth code, console output and pin or fabrication text.

### Hierarchy
- **Display** (800, clamp(52px, 6.6vw, 104px), 0.9, stretch 75%): landing hero headline only.
- **Headline** (800, clamp(36px, 4.4vw, 64px), 0.95, stretch 78%): landing section heads.
- **Title** (700, 22px, 1.1, stretch 85%): trace step titles; Safety title 16px, logo 19px at 800.
- **Body** (400, 15px, 1.5): app default; landing leads at 17-20px, ledes capped near 34-46ch.
- **Label** (600, 14px): buttons, field labels, tabs, chips.
- **Silkscreen state** (700, 12px, 0.1em tracking, uppercase, colour only): state words in Familiar. Panel headings in Studio use a 13px uppercase tracked muted style.
- **Code** (400, 13px, 1.6): Forth spells, console, receipts.

### Named Rules
**The Board Owns the Serif Rule.** Instrument Serif is printed on the 3D board and nowhere in DOM UI.
**The Pin Names Only Rule.** Mono is for code, console, pin and fabrication text, never for decorative labels.

## Layout

Page gutter is fluid (clamp(20px, 4vw, 56px)). Landing hero is a 5fr / 7fr grid at min(100svh - 64px, 900px) with the stage fading in from the left via a mask gradient; sections use clamp(80px, 10vw, 140px) vertical padding. Studio is a fixed three-column grid (290px, flexible, 340px) under a 60px top bar. Spacing rhythm is 6 / 8 / 12 / 16 / 24px. Under 960px the hero stacks, the trace pulse runs vertically, and the spelling card becomes static; under 900px the top bar wraps; at 560px the wish field stacks. Touch targets are 38px in apps and 44-48px on the landing.

## Elevation & Depth

Flat and tonal. Depth is layered mask colours (deep, mask, panel, raised) and hairline borders, not shadows. Shadows exist only on floating things.

### Shadow Vocabulary
- **Floating** (`0 18px 44px rgba(6,1,14,0.6)`): toast, the landing spelling card.
- **Resting** (`0 1px 2px rgba(6,1,14,0.5), 0 2px 8px rgba(6,1,14,0.3)`): defined token for small raised items.
- **Plated pad** (inset highlight 0 1px 0 and inset 0 -2px 0 on gold): gives a primary button its plated bevel.
- **Focus** (`0 0 0 3px` gold at 16%): input and wish-field focus; keyboard focus is a 2px gold outline, 2px offset.

### Named Rules
**The Printed Not Lifted Rule.** Cards do not float at rest. Only toasts, the spelling card and 3D objects cast shadow.

## Shapes

Small, board-like corners: 4px on buttons, inputs and loop nodes; 6px on panels, receipts and the Safety card; full pill only for suggestion chips. Pads are rectangles (34x21 with 3px corners). Receipts carry a pin-1 dot. Traces are 3px rounded lines with 45-degree bends. Status icons sit in 30px circles.

## Components

### Buttons
- **Shape:** 4px corners, 38px tall (48px large), 14px/600 label.
- **Primary:** gold pad with plated bevel. Hover lightens gold; active presses down 1px. Disabled becomes bare copper.
- **Secondary:** transparent with a 26% silkscreen outline; hover tints 6%. **Ghost** drops the outline.
- **Focus:** 2px gold outline, 2px offset.

### Chips
Pill suggestions (32px). Unselected: outlined silkscreen. Selected (aria-pressed): gold border, gold-soft fill, gold text.

### Inputs / Fields
Deep-mask fill, 26% silkscreen border, 4px corners. Focus: gold border plus soft gold halo. The wish field is a bordered row holding the input and a gold Try it pad. Selects use a gold chevron.

### Safety card
The single status block, because it is the safety verdict. Safe or Blocked: tinted fill, tinted border, 30px circular icon, expandable checks. A block recoils the card once (translateX, 420ms).

### State words
Everywhere else, state is a silkscreen word: uppercase, tracked, colour only (muted, green, red), no pill or background.

### Navigation
Top bar on deep mask, 60px, bottom hairline. App switcher tabs are muted with a gold underline when active. Landing nav is sticky, 64px, translucent stage with blur.

### The Pulse Trace
A 3px copper trace with one gold pulse running along it; each pad lights gold as the pulse passes, then returns to copper. Used for the story and, as a ring, for the Familiar loop.

### The Planchette
Glides letter to letter across the board, recoils (red) when the Ward blocks.

## Do's and Don'ts

### Do:
- **Do** use gold (#e2b65c) only for pressable and selected things.
- **Do** write one vocabulary: "practice board", "Blocked" for Ward stops, "Stopped" only when the user pauses.
- **Do** print state as uppercase silkscreen words in colour only; keep the Safety card as the only status block.
- **Do** use the single motion grammar: one gold pulse along copper traces, planchette glides and recoils, 160ms eased state changes (cubic-bezier(0.16, 1, 0.3, 1)).
- **Do** honour reduced motion through the global rule in base.css (durations collapse to 0.001ms).
- **Do** keep Instrument Serif on the board texture and mono on code and pin names.

### Don't:
- **Don't** build the grey SaaS hero, the feature-card grid or numbered-step lists.
- **Don't** fade a disabled gold button; render bare copper.
- **Don't** use green or red for anything but safe and blocked.
- **Don't** say "Stopped" for a Ward block or "simulator" for the practice board.
- **Don't** add decorative shadows to resting surfaces.
- **Don't** introduce a second accent colour.

<!-- Not canonized (defects the build carries): the uppercase tracked 13px panel headings in Studio (.h2) and 12px badge style are used as state and panel labels only, not as a kicker or eyebrow pattern for new surfaces. The landing has no glyph icons beyond inline SVG; the rgba hard-coded hexes (#ffe2a3 pulse, #d8ad57 board gold) are one-offs and not tokens. -->
