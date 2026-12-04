# Familiar closed-loop requirements

## Goal checks

1. WHEN a supported goal is entered, THE SYSTEM SHALL propose a board-aware deterministic check over hand, pad, LED, onboard light, buzzer, servo, or button signals.
2. WHEN a check line uses tracking, inverse tracking, conditional expectation, change count, threshold reach, or range syntax, THE SYSTEM SHALL parse and evaluate it deterministically.
3. WHEN a condition lacks enough matching samples or a result set is empty, THE SYSTEM SHALL fail rather than claim success.
4. WHEN checks are displayed, THE SYSTEM SHALL provide plain-language descriptions of parsed lines.

## Binding loop

5. WHEN binding starts, THE SYSTEM SHALL generate a draft, Ward-check and rehearse it, measure it, evaluate the check, and retain an `Attempt` with draft, report, trace, verdict, and lesson.
6. WHEN the Ward rejects a draft, THE SYSTEM SHALL skip measurement and make the rejection available for revision.
7. WHEN a measurement fails, THE SYSTEM SHALL revise online from the attempt evidence or apply supported offline calibration/timing corrections.
8. WHEN touch calibration is possible, THE SYSTEM SHALL derive idle and touched medians from labeled trace phases and retry with that calibration.
9. WHEN touch input does not change enough to calibrate, THE SYSTEM SHALL stop with a wiring diagnosis rather than repeat useless attempts.
10. WHEN no attempt succeeds, THE SYSTEM SHALL stop after at most four attempts.
11. WHEN an attempt succeeds, THE SYSTEM SHALL return its accepted draft, report, check, trace, and all attempts.

## Chip measurement

12. WHEN a real or demo chip is measured, THE SYSTEM SHALL cast through `Possession` with the exact Ward report before sampling.
13. WHEN pad or button behavior is tested, THE SYSTEM SHALL provide away/touch or release/press cues and collect corresponding traces.
14. WHEN ordinary output behavior is tested, THE SYSTEM SHALL sample for the implemented five-second watch window.
15. WHEN three consecutive reads fail or cancellation is requested, THE SYSTEM SHALL fail or abort measurement without claiming success.
16. WHEN a check depends on onboard RGB, THE SYSTEM SHALL report that current chip measurement cannot observe it.

## Familiar app

17. WHEN the user starts a known, measurable goal, THE SYSTEM SHALL offer demo or WebSerial connection, show live readings and attempt results, and allow stopping.
18. WHEN a goal succeeds, THE SYSTEM SHALL show the winning spell, run it on the ghost, allow exact-report persistence on a live board, and offer a Studio share link.
19. WHEN online revision occurs, THE SYSTEM SHALL send bounded summary evidence and Ward/check failure context; the current adapter does not send the full trace.
20. WHEN an invalid check exists, THE SYSTEM SHALL block before casting; current code can defer parse failure until after measurement.
