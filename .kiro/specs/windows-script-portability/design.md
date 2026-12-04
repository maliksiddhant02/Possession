# Design: Windows script portability

## Root cause

Both scripts treat `new URL(...).pathname` as a native path. That happens to resemble a valid POSIX path, but a Windows file URL pathname has a leading slash before the drive letter. `check-claims` separately assumes the POSIX `/tmp` directory exists. String concatenation also makes platform separators implicit.

## Approach

Use Node's standard library throughout:

- Convert the repository URL with `fileURLToPath` from `node:url`.
- Construct child paths with `join` from `node:path` instead of string concatenation.
- Get the temporary directory with `tmpdir` from `node:os`, then build the report filename with `join`.
- Keep the existing script behavior and generated bundle locations.
- Correct only the README's tagged test count, from 73 to 77.

This approach uses native path conversion rather than stripping a leading slash, which would be Windows-specific and could break POSIX paths. It adds no dependency.

## `check-claims.ts`

Resolve the repository root once as a native path. Derive the core test directory, MCP server, README, and temporary JSON report path with `join`. Pass the native report path to Vitest in a form that remains one command argument even if the temporary directory contains spaces. Read the same derived report path.

The claim calculations, output, and exit rules remain unchanged.

## `bundle-api.ts`

Resolve the repository root once as a native path. Build the Rolldown input and each app output path with `join`. Preserve the app list, platform, output format, banner, and logging.

## Error handling and cleanup

No new error policy is required. Existing command failures should continue to propagate. A uniquely named report is unnecessary because this script is a single local check and preserves its current overwrite behavior.

## Validation

Run on Windows:

1. `npm run check-claims`, expecting all claims to match.
2. `npm run bundle:api`, expecting both bundle messages and files at their existing locations.
3. `npm test`, expecting all tests to pass.
4. `npm run typecheck`, expecting no errors.
5. Inspect dependency manifests to confirm no dependency was added.

The use of Node's cross-platform URL, path, and temporary-directory APIs provides the macOS and Linux regression guarantee; CI or a later run on those systems can confirm it directly.
