# Requirements: studio-ui

> Generated in Kiro by the team on 2026-12-04 from the code, `docs/plan.md` §14 (R5, R6, T7, T8, T10) and `PRODUCT.md`.  Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

Séance Studio is App 1, the education app: a landing page as a scroll story (`#/`) and the Studio itself (`#/studio`). It shows the Ouija board, the 3D bench and the ghost board, and it is where a spell is written, checked and uploaded. Code: `apps/seance-studio/src/`, `packages/ui/src/`.

## Requirements

### Requirement 1: The ghost board

**User Story:** As a student without a kit, I want to see my spell work on a board on screen.

#### Acceptance Criteria

1. THE ghost board SHALL draw the parts of the chosen board: an LED, an RGB LED, a touch pad, the BOOT button, a buzzer and a servo.
2. THE ghost board SHALL work in any modern browser with no hardware, including on mobile.
3. WHEN the user drags a part onto the bench THEN it SHALL show see-through, with its wire, where it will land.
4. A board SHALL hold one of each part, and each part SHALL have its own fixed pin.

### Requirement 2: Spell in, verdict out

**User Story:** As a student, I want to type what I want and see the Forth, the Ward's verdict and the rehearsal.

#### Acceptance Criteria

1. The user SHALL be able to type a request, or pick a behaviour from the list.
2. WHEN a spell is shown THEN the Ward's verdict SHALL appear as a printed word, and any reasons SHALL be in plain English.
3. WHEN the Ward passes a spell THEN the rehearsal SHALL run on the ghost board before the spell is offered for the chip.
4. Behaviours SHALL stack: a new one is added with `haunt-too`, up to four, with a Reset button.

### Requirement 3: Upload only what was checked

**User Story:** As a maker, I want the chip to get only a spell that has passed.

#### Acceptance Criteria

1. THE Upload control SHALL be offered only for a spell the Ward has passed.
2. WHEN the user chooses Upload THEN the spell SHALL go through `cast` (see transport-webserial), with the same report.
3. WHEN there is no board THEN the user SHALL be able to choose the Demo chip, a simulated board (`ChooseChip`).
4. WHEN a board is connected THEN Keep on board SHALL save the program so it runs on power-up.

### Requirement 4: Shared programs

**User Story:** As a teacher, I want a program to open in Studio, with the parts it needs.

#### Acceptance Criteria

1. A share link SHALL open Studio with the program and the parts it needs.
2. WHEN a shared program is opened THEN its parts SHALL NOT be replaced by the defaults.

### Requirement 5: Plain language and first-run help

**User Story:** As a student, I want words I understand, and a short tour the first time.

#### Acceptance Criteria

1. Copy SHALL be plain English first. The spooky look carries the theme, not the labels.
2. THE first run of Studio and Summon SHALL show a guide, which the ? button replays.
3. An unrecognised word in a request SHALL be said to be unrecognised.

### Requirement 6: Accessibility and motion

**User Story:** As a user with reduced motion or keyboard only, I want the interface to work for me.

#### Acceptance Criteria

1. THE interface SHALL respect the reduced-motion setting.
2. Every control SHALL be reachable by keyboard.
3. Touch targets SHALL be at least 44 pixels.
4. Every spooky label SHALL have a plain text label next to it.

### Requirement 7: Voice input

**User Story:** As a student, I want to speak a request.

#### Acceptance Criteria

1. WHERE the browser supports the Web Speech API THEN the user SHALL be able to speak a request.

### Requirement 8: Grimoire

**User Story:** As a student, I want to save a spell that worked, under a name.

#### Acceptance Criteria

1. The user SHALL be able to save a working spell to a named Grimoire, kept in the browser.

## Differences from the plan

- R6.2 (voice input) is not in the code. No Web Speech code exists in `apps/` or `packages/`. Requirement 7 stays open.
- R6.5 (Grimoire) is only partly built. Share links exist (`packages/core/src/share.ts`), but there is no saved library. Requirement 8 stays open.
- The plan's "Possess" button is called Upload in the build.
