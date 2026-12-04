# Windows script portability

## Summary

`npm run check-claims` and `npm run bundle:api` construct filesystem paths from `URL.pathname`. On Windows, file URLs produce pathnames such as `/C:/...`, so both commands fail. `check-claims` also writes its Vitest report to the Unix-only `/tmp` directory. The README test claim is stale at 73 while the suite contains 77 tests.

## Current behavior

1. WHEN either affected command runs on Windows, THEN invalid `/C:/...` filesystem paths cause file access or bundling to fail.
2. WHEN `npm run check-claims` runs on a system without `/tmp`, THEN its fixed report path causes Vitest or the report read to fail.
3. WHEN claim validation reaches the README test claim, THEN it reports 73 documented tests against 77 passing tests.

## Expected behavior

1. WHEN either affected command runs on Windows, macOS, or Linux, THEN THE SYSTEM SHALL convert module file URLs into valid native filesystem paths.
2. WHEN `npm run check-claims` creates its Vitest report, THEN THE SYSTEM SHALL place it in the operating system's temporary directory.
3. WHEN `npm run check-claims` compares the test claim after a 77-test passing run, THEN THE SYSTEM SHALL find the README claim accurate.
4. WHEN the scripts are corrected, THEN THE SYSTEM SHALL use only Node.js and existing project dependencies.

## Unchanged behavior

- `check-claims` still runs the tests, fails if tests fail, checks every tagged README claim, and exits nonzero for inaccurate claims.
- `bundle:api` still emits one ESM `conjure.js` bundle for Séance Studio and one for Summon with the existing banner.
- macOS and Linux remain supported.
- No dependency is added.

## Scope

- `scripts/check-claims.ts`
- `scripts/bundle-api.ts`
- The incorrect README test-count claim only

## Acceptance criteria

- `npm run check-claims` finishes successfully on Windows and reports that all claims match.
- `npm run bundle:api` finishes successfully on Windows and writes both expected bundles.
- `npm test` reports 77 passing tests before section 3.2 adds its new test.
- `npm run typecheck` reports no errors.
- `package.json` and the lockfile gain no dependency.
