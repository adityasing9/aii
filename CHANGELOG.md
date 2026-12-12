# Changelog

All notable changes to this project will be documented in this file.

## [1.0.1] - 2026-12-12

### Changed
- Replaced the multi-line ASCII startup banner box and tagline with a minimal single-line startup header.
- Added Jupyter Notebook and Jupyter Terminal setup instructions for Windows, Linux, macOS, and Android (Termux) in `README.md`.

## [1.0.0] - 2026-12-12

### Added
- Initial release of `aii` AI terminal assistant.
- Pollinations anonymous text API integration (`https://text.pollinations.ai/`) with `encodeURIComponent`, request timeouts, and graceful handling for HTTP 402, 429, 500, 503, and network errors.
- Interactive terminal UI with branding, color/Unicode auto-detection, `--plain` fallback, spinner, word wrapping, and markdown/code block formatting.
- Study mode (`/study`, `--study`), programming mode (`/code`, `--code`), and answer length controls (`/short`, `/normal`, `/detail`).
- Bounded in-memory conversation history (`/history`, `/new`).
- Single-question CLI mode and piped `stdin` support.
- Automated test suite using `node:test` and `node:assert`.
