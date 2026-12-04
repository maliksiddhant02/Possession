# Possession Forth subset

Generated in Kiro on 2026-12-04 from `packages/core/src/forth/vm.ts`.

This is the language implemented by the ghost VM. The real ESP32forth prelude in `packages/core/src/boards/prelude.ts` supplies the portable board and background-behavior words used by Possession. Automated tests cover the ghost behavior, but there is not yet a complete ghost-versus-chip differential suite.

## Source forms

| Form | Meaning |
|---|---|
| decimal, `$hex` | signed 32-bit number literals |
| `( ... )`, `\\ ...` | block and line comments |
| `." text"` | print a string |
| `: name ... ;` | define a colon word |
| `' name`, `['] name` | push a word's execution token |
| `variable name`, `n constant name` | memory cell and constant |
| `defer name`, `' target is name` | deferred word and assignment |

Definitions may declare stack effects immediately after their name, for example `: blink ( -- ) ... ;`. The Ward compares concrete inferred effects with these declarations.

## Compiler control words

- Branching: `if else then`
- Indefinite loops: `begin until again`, `begin while repeat`
- Counted loops: `do loop +loop i j`
- Definition control: `exit recurse`
- Parsing forms: `: ; ' ['] is variable constant defer`

## Runtime words

### Stack

`dup drop swap over rot -rot nip tuck 2dup 2drop ?dup depth >r r> r@`

### Arithmetic

`+ - * / mod */ negate abs 1+ 1- 2* 2/ min max random`

Arithmetic uses signed 32-bit cells. `/` truncates toward zero. Division by zero is an error.

### Logic and comparison

`= <> < > <= >= 0= 0< 0> and or xor invert lshift rshift true false within`

True is `-1`; false is `0`.

### Memory

`@ ! +!`

Addresses come only from variables created in the current VM.

### Output and dynamic execution

`. .s emit cr space execute`

`execute` calls the word identified by an execution token. Indirect board operations are intentionally relevant to Ward analysis and must not be assumed statically safe.

### Time

`ms pause ticks`

`ms` sleeps for the requested simulated milliseconds. `pause` yields for one simulated millisecond. In the ghost, `ticks` is the VM's simulated time; the real prelude maps it to ESP32forth uptime, so programs that depend on absolute ticks can differ after a board has been running.

### Board

`on off toggle pwm! pwm@ touch@ pressed? tone quiet servo! rgb!`

Aliases: `glow` = `pwm!`, `feel` = `touch@`, `wail` = `tone`, `hush` = `quiet`.

The selected board also installs available named parts as constants, such as `led`, `onboard`, `pad`, `button`, `buzzer`, and `servo`. Not every board has every part or capability. `rgb!` is available only when the selected board has an onboard RGB pin.

### Background behaviors

`haunt haunt-too banish`

`haunt` replaces the active background behaviors. `haunt-too` adds one in the next firmware-compatible spirit slot. `banish` clears them. A behavior must yield through `ms` or `pause` on every path.

## Limits and errors

- Data stack: 64 cells by default.
- Call frames: 256 maximum.
- Non-yielding task slice: 200,000 operations by default.
- Whole-run operation budget: unlimited unless a caller such as the Ward configures it.
- Runtime faults include stack underflow/overflow, division by zero, invalid addresses or execution tokens, unset deferred words, busy loops, budget exhaustion, missing devices, and rejected pin access.

## Wire constraints

Before real-chip casting, the Ward and transport reject control bytes other than tab/line endings, line breaks inside `."` strings, and normalized physical lines over 200 UTF-8 bytes. Each colon definition is sent on one physical line.
