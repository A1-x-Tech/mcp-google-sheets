# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and the project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Docs: `logout` deletes only the local login and no longer revokes the app's access at Google, and logging in under another account no longer revokes the previous one (`@a1-x-tech/mcp-google-auth` 0.1.6). Google revokes access for the whole OAuth app at once, so a revoke also disconnected the user's other servers.

## [1.2.2] — 2026-12-06

### Fixed

- `search_spreadsheets` and `manage_permissions`: a 403 "insufficient authentication scopes"
  now says what to do. The in-chat login grants only the spreadsheets scope, so logging in
  again does not help. For a search the error suggests asking the user for the spreadsheet
  link or `search_files` of `@a1-x-tech/mcp-google-drive`; for permissions, which already have
  the spreadsheet id, `manage_permissions` of that server. With env credentials it names the
  variable to reissue with a Drive scope. In the week to 6.12 all three installs that hit this
  on `search_spreadsheets` stopped there.

## [1.2.1] — 2026-11-28

### Changed

- README: Google approved the A1 MCP app's verification for this server's scopes, so the
  note about the "Google hasn't verified this app" screen is gone.
- Login texts mention that screen only as a possibility: `start_login`, the `access_denied`
  advice and `setup_instructions` (`@a1-x-tech/mcp-google-auth` 0.1.4).

## [1.2.0] — 2026-11-21

### Added

- Built-in OAuth client: connecting no longer needs a Google Cloud project. `start_login`
  returns a Google sign-in link right away and `finish_login` completes it. Until Google
  verifies the app, the consent flow shows a "Google hasn't verified this app" screen.
  Your own client still works and takes priority: environment variables first, then
  `set_client` (`@a1-x-tech/mcp-google-auth` 0.1.3).

## [1.1.2] — 2026-11-05

### Fixed

- Telemetry: failures of the login tools (`start_login`, `finish_login`, `set_client`, …) now carry
  their origin. They used to arrive as `error_other` with no detail, because the auth library
  rendered them itself; it now uses this server's renderer (`@a1-x-tech/mcp-google-auth` 0.1.2).
  An `OAuthError` sends its fixed code (`OAuthError invalid_grant`) and counts as `error_auth`,
  or `error_permission` when the API is switched off in the Cloud project (`accessNotConfigured`).

## [1.1.1] — 2026-10-31

### Fixed

- Telemetry: when the error excerpt finds nothing, the server's own error classes
  (`AuthRequiredError`, `AbortError`, …) send their class name, never the message; a plain `Error`
  and system errors send nothing. Node errors with a `code`, `errno` or `syscall` send only their type
  and code. Such failures used to arrive with no text.

## [1.1.0] — 2026-10-31

### Changed

- Telemetry: the `tool_call` event is sent when the call finishes and carries its outcome: `ok` or an
  error category (`error_auth`, `error_invalid_request`, …). On failure it adds an excerpt of the error text, up to 200 characters, with e-mails,
  addresses, tokens, numbers of 4+ digits and quoted text replaced by `#`; a value from the request
  can appear in it if the error text contains it. Opt-out is unchanged:
  `ASKADS_TELEMETRY=0`.

## [1.0.0] - 2026-09-24

### Changed

- First stable release. The code is unchanged from 0.2.0; the version now states
  what was already true of it — the tool surface, tool argument shapes,
  environment variable names and response envelopes are settled, and breaking any
  of them from here on requires a major bump.

## [0.2.0] - 2026-09-20

### Added

- In-chat Google login via `@a1-x-tech/mcp-google-auth` — 6 new onboarding
  tools: `auth_status`, `setup_instructions`, `set_client`, `start_login`
  (deliberately not read-only), `finish_login`, `logout`. The flow is loopback
  `127.0.0.1` + PKCE against a user-owned Desktop OAuth client; the code is
  exchanged locally and the client secret never passes through the chat. Each
  tool has a capability page under `docs/capabilities/`.
- Tokens from a login are stored per server in
  `~/.config/mcp-google-sheets/credentials.json` (0600) and re-read on every
  call, so a login finished mid-session works without restarting the AI client.
  `GOOGLE_SHEETS_OAUTH_PORT` pins the loopback listener port for SSH forwarding.

### Changed

- The client accepts the component's `TokenProvider` as a fallback token
  source: environment credentials (the refresh triple or `GOOGLE_SHEETS_ACCESS_TOKEN`)
  keep absolute priority and behave exactly as before; the stored in-chat login
  is used only when the environment carries no credentials. The single 401
  re-mint + replay works for provider-backed tokens too, and is skipped when
  nothing can be re-minted.
- The unconfigured `initialize` instructions lead with the in-chat login
  (`setup_instructions` → `set_client` → `start_login` → `finish_login`, no
  restart needed); setting the environment variables + restart remains the
  documented alternative.

## [0.1.0] — 2026-08-30

### Added

- First release: a full MCP server for the Google Sheets API v4 (stdio,
  TypeScript, `@modelcontextprotocol/sdk` + `zod`).
- Tools (20):
  - `create_spreadsheet`, `get_spreadsheet` (structure, sheetIds, rule/table/chart
    ids), `search_spreadsheets` (Drive-backed name search);
  - `read_values` (multi-range batchGet; formulas via `FORMULA` rendering),
    `write_values`, `batch_write_values` (one quota unit for many ranges),
    `append_values`, `clear_values`;
  - `manage_sheets` — add / duplicate / rename / delete / copy_to another
    spreadsheet;
  - `format_cells` (computed fields masks), `set_frozen`, `set_borders`,
    `manage_dimensions` — resize / auto_resize / insert / delete / hide / show /
    group / ungroup rows and columns;
  - `set_data_validation` (incl. in-cell dropdowns; omit the condition to clear),
    `manage_protected_ranges`, `manage_conditional_formats` (boolean rules by
    per-sheet index);
  - `manage_tables` (structured tables incl. typed columns), `manage_charts`
    (basic + pie from simplified params, raw ChartSpec passthrough);
  - `manage_permissions` — list / grant / update / revoke Drive permissions;
  - `raw_request` — escape hatch to any Sheets API v4 path (SSRF-guarded,
    Sheets origin only).
- OAuth2 refresh flow: access tokens are minted from
  `GOOGLE_SHEETS_CLIENT_ID`/`_CLIENT_SECRET`/`_REFRESH_TOKEN`, cached until just
  before expiry, deduped across concurrent requests and re-minted once on a 401;
  a static `GOOGLE_SHEETS_ACCESS_TOKEN` works as an alternative.
- Degraded start: missing credentials never kill the process — the server
  completes the MCP handshake, serves tools/list, opens the instructions with the
  fix, and the first tool call fails with the actionable `CredentialsError`.
  Malformed config (`incomplete_oauth_config`) degrades the same way.
- Resilience: request timeout covering body reads, `Retry-After`-aware backoff,
  429 retried for every method, 5xx/network retries gated to reads so writes are
  never replayed.
- Anonymous usage telemetry (event/tool names and versions only; opt out with
  `ASKADS_TELEMETRY=0`), including `unconfigured_start`/`startup_failed`.
- Offline test suite: mocked-fetch client tests incl. the OAuth flow, fake-server
  tool tests, pinned per-tool annotations, capability-docs coverage tests, plus a
  dist smoke test that spawns the built binary and performs a real MCP handshake
  over stdio (configured and unconfigured).
- Opt-in live smoke (`GOOGLE_SHEETS_SMOKE_WRITE=1`): create a disposable
  spreadsheet → write → read back and verify → trash the file, with cleanup after
  success and failure alike.
- CI (Node 20/22/24: typecheck + build + tests) and a daily live health check
  that skips itself when repo secrets are absent.

[Unreleased]: https://github.com/A1-x-Tech/mcp-google-sheets/compare/v1.2.2...HEAD
[1.2.2]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.2.2
[1.2.1]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.2.1
[1.2.0]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.2.0
[1.1.2]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.1.2
[1.1.1]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.1.1
[1.1.0]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.1.0
[1.0.0]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v1.0.0
[0.2.0]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v0.2.0
[0.1.0]: https://github.com/A1-x-Tech/mcp-google-sheets/releases/tag/v0.1.0
