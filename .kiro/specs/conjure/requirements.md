# Conjure requirements

## Offline generation

1. WHEN an English request matches a supported intent, THE SYSTEM SHALL generate a titled Forth spell, explanation, notes, parameters, and source marker for the selected board.
2. WHEN speed, mood, light, colour, Morse text, count, or touch calibration is present, THE SYSTEM SHALL apply the supported modifier to the generated spell.
3. WHEN a selected board lacks a requested part or capability, THE SYSTEM SHALL substitute a supported behavior where possible and explain the substitution.
4. WHEN multiple behavior blocks own different parts, THE SYSTEM SHALL compose them with `haunt-too` and suppress optional outputs already claimed by another behavior.
5. WHEN an offline request is not understood, THE SYSTEM SHALL expose that fact through `understood` while `offlineConjure` retains its blink fallback and explanatory note.

## Online generation

6. WHEN online generation is requested, THE SYSTEM SHALL ask the remote spirit for a draft and run that draft through the Ward with stack-effect declarations required.
7. WHEN the Ward rejects an online draft, THE SYSTEM SHALL send the previous spell and rejection reasons back and retry at most twice, retaining every attempt.
8. WHEN no remote spirit is supplied or offline mode is selected, THE SYSTEM SHALL use deterministic offline generation.
9. WHEN HTTP status is unavailable, THE SYSTEM SHALL report the online spirit as unavailable without crashing the application.

## Prompt and server

10. WHEN a prompt is built, THE SYSTEM SHALL derive the available vocabulary and board parts from current code and include stack, pin, and resting rules.
11. WHEN the server receives an empty request, a request over 500 characters, or an unknown board, THE SYSTEM SHALL return a client error without calling the provider.
12. WHEN an IP exceeds 20 accepted requests in an hour or the process exceeds its configured daily request count, THE SYSTEM SHALL return a rate-limit response.
13. WHEN the provider succeeds, THE SYSTEM SHALL extract JSON and return title, spell, and explanation without exposing the API key.
14. WHEN deployed, THE SYSTEM SHALL expose the shared handler through both Vite middleware and generated Vercel functions.

## Trust boundary and gaps

15. WHEN provider output may reach hardware, THE SYSTEM SHALL require a consumer-side Ward report and `Possession` exact-text check; the raw HTTP endpoint does not itself provide that guarantee.
16. WHEN optional previous/check/trace input or provider JSON is malformed, THE SYSTEM SHALL validate and reject it cleanly; complete runtime validation is not yet implemented.
17. WHEN a daily spending cap is claimed, THE SYSTEM SHALL measure spending or tokens rather than only process-local request count; that cap is not yet implemented.
