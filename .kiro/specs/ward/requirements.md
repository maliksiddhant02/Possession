# Requirements: ward

> Generated in Kiro by the team on 2026-12-04 from the code and `docs/plan.md` §14 (R3, T5).  Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

The Ward decides whether a spell may go anywhere near real hardware. It runs six checks, and each rejection comes with a sentence a person can read. Code: `packages/core/src/ward/ward.ts`.

The six checks, with the labels the UI shows: `words` (Every word is known), `caps` (Pins can do what's asked), `pins` (Only granted pins), `stack` (Stack effects add up), `loops` (Every loop rests), `rehearsal` (Ghost rehearsal).

## Requirements

### Requirement 1: Known words

**User Story:** As a maker, I want a misspelt or invented word caught before the chip sees it.

#### Acceptance Criteria

1. WHEN a spell uses a word the VM doesn't know THEN the Ward SHALL reject it and name the word.
2. WHEN the unknown word is close to a known one or a part name THEN the Ward SHALL suggest it.

### Requirement 2: Pins that can do the job

**User Story:** As a student, I want the Ward to refuse `pwm!` on a pin that can't do PWM.

#### Acceptance Criteria

1. WHEN a spell asks a pin to do something its chip can't (for example PWM on an input-only pin, or touch on a pin with no touch sensor) THEN the Ward SHALL reject it, naming the pin and the capability.
2. A pin's capabilities SHALL come from the board's pin table (`packages/core/src/boards/boards.ts`), not from the spell.

### Requirement 3: Only granted pins

**User Story:** As a person who owns the board, I want a spell to touch only the pins it declared, like an app asking for permissions.

#### Acceptance Criteria

1. WHEN a spell names a pin outside its manifest THEN the Ward SHALL reject it before running (static check).
2. WHEN the rehearsal reaches a pin outside the manifest THEN the VM SHALL trap the access and the Ward SHALL reject the spell (dynamic check).
3. WHEN no manifest is given THEN the Ward SHALL grant exactly the pins the spell names, and the UI SHALL show them.

### Requirement 4: Stack effects that add up

**User Story:** As a student, I want a word's comment to be true.

#### Acceptance Criteria

1. WHEN a definition's inferred stack effect differs from its `( before -- after )` comment THEN the Ward SHALL reject it.
2. WHEN `requireEffects` is set (conjured spells) and a definition has no comment THEN the Ward SHALL reject it.
3. WHEN the branches of an `if` leave different depths THEN the Ward SHALL reject it.
4. WHEN a loop changes the stack depth on each pass THEN the Ward SHALL reject it.

### Requirement 5: Loops that rest

**User Story:** As a maker, I want the chip never to freeze.

#### Acceptance Criteria

1. WHEN a `begin` loop has no `ms` or `pause` in its body THEN the Ward SHALL reject it.
2. WHEN a habit (a haunted word) has no `ms` or `pause` THEN the Ward SHALL reject it, since it runs forever.

### Requirement 6: Rehearsal

**User Story:** As a student, I want a spell to be tried on the ghost board before the chip sees it.

#### Acceptance Criteria

1. THE Ward SHALL run the spell on the ghost board for 4 seconds of simulated time by default, and for 2 seconds in Summon.
2. WHEN the rehearsal raises an error THEN the Ward SHALL reject the spell and report the error.
3. The rehearsal SHALL report the pins touched and the events it produced, so the UI can show them.

### Requirement 7: Reasons a person can read

**User Story:** As a student, I want to know why my spell was refused, in plain words.

#### Acceptance Criteria

1. Every rejection SHALL come with a one-sentence reason.
2. THE report SHALL name the first failing check, so the UI can show the planchette recoiling.

### Requirement 8: Soundness, checked by properties

**User Story:** As a judge, I want evidence that the Ward's promises hold for inputs nobody wrote by hand.

#### Acceptance Criteria

1. FOR any board and any random sequence of pin actions, an accepted spell SHALL touch only the pins it was granted (`ward.prop.test.ts`).
2. FOR any random rejected-by-design spell, a haunted word that never waits SHALL be rejected.
3. FOR any straight-line definition, the inferred stack effect SHALL match what the VM does.
4. The Ward SHALL bind its verdict to the exact text it checked. Casting any other text is refused (see transport-webserial).

## Differences from the plan

- `docs/plan.md` R3.5 names a 5-second rehearsal. The built default is 4 seconds, and Summon uses 2.
- The plan's R3.4 says "loops must contain `ms` or `pause`". The built rule also applies to haunted words, which is stricter.
