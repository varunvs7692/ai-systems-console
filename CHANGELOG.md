# Changelog

All notable changes to **AI Systems Console** are documented in this file based on tagged releases and git history.

## [Unreleased]

## [0.3.1] - 2027-01-01

### Changed
- Upgraded license from MIT to **Apache License, Version 2.0** (added `NOTICE`, `CITATION.cff`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and issue/PR templates). Prior releases (`<= v0.3.0`) remain MIT-licensed.
- Aligned BibTeX year (`2026--2027`), synced `package-lock.json` (`0.3.1`, `Apache-2.0`), and added `author`/`homepage`/`repository`/`bugs`/`keywords` metadata to `package.json`.
- Added subtle upstream attribution footer to the UI (`App.tsx`) and Markdown snapshot exports (`snapshot.ts`), plus README BibTeX / badge snippets.

### Security
- Fixed CodeQL `js/incomplete-sanitization` in `src/utils/snapshot.ts` (`cleanText` now escapes backslashes `\` alongside `|` and `` ` ``).
- Added `.github/workflows/codeql.yml` (JavaScript/TypeScript; `0` open alerts).

## [0.3.0] - 2026-12-31

### Added
- Keyboard-first `CommandPalette` (`Ctrl+K` / `Cmd+K`), `ErrorBoundary`, JSON/Markdown snapshot export, polling pause/resume toggle, and `SECURITY.md`.
