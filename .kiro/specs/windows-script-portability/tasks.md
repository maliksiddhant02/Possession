# Tasks: Windows script portability

- [x] 1. Replace `URL.pathname` path construction in `scripts/check-claims.ts` with Node's native file-URL and path utilities.
  - Derive the test, server, README, and report paths from native paths.
  - Use the operating system's temporary directory for the Vitest report.
  - Keep the report path safe when a directory name contains spaces.

- [x] 2. Replace `URL.pathname` path construction in `scripts/bundle-api.ts` with Node's native file-URL and path utilities.
  - Preserve both bundle destinations and all Rolldown options.

- [x] 3. Correct the tagged README test claim from 73 to 77.
  - Do not change unrelated README copy or claims.

- [x] 4. Validate section 3.1.
  - Run `npm run check-claims` and require success.
  - Run `npm run bundle:api` and require both bundles to finish.
  - Run `npm test` and require 77 passing tests.
  - Run `npm run typecheck` and require no errors.
  - Confirm no dependency changed.
