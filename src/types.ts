/**
 * The server talks to the Google Sheets API v4 (https://sheets.googleapis.com,
 * REST over JSON). Auth is Google OAuth 2.0: a Bearer access token, minted
 * on demand from a refresh token via https://oauth2.googleapis.com/token
 * (or a static short-lived access token, mostly for testing). The Drive API v3
 * (https://www.googleapis.com) is an internal dependency only — spreadsheet
 * search and permission management have no Sheets API equivalent.
 */

/** How written strings are interpreted (API wire values, passed through). */
export type ValueInputOption = "USER_ENTERED" | "RAW";

/** How read values are rendered (API wire values, passed through). FORMULA returns the formula text. */
export type ValueRenderOption = "FORMATTED_VALUE" | "UNFORMATTED_VALUE" | "FORMULA";

/** How dates/times are rendered for UNFORMATTED_VALUE reads (API wire values, passed through). */
export type DateTimeRenderOption = "SERIAL_NUMBER" | "FORMATTED_STRING";

/** Whether the outer array of a values matrix is rows or columns (API wire values). */
export type MajorDimension = "ROWS" | "COLUMNS";

/** Row or column dimension for structural operations (API wire values). */
export type DimensionKind = "ROWS" | "COLUMNS";

export interface GoogleSheetsConfig {
  /** OAuth2 client id (refresh flow). */
  clientId?: string;
  /** OAuth2 client secret (refresh flow). Treated as a secret. */
  clientSecret?: string;
  /** OAuth2 refresh token, exchanged for access tokens. Treated as a secret. */
  refreshToken?: string;
  /** Static access token (short-lived, ~1h). Used only when the refresh triple is absent. Treated as a secret. */
  accessToken?: string;
  /** Sheets API root. Defaults to https://sheets.googleapis.com. */
  apiBase: string;
  /** Per-request timeout in milliseconds. Defaults to 60_000. */
  timeoutMs?: number;
  /** Max retries for transient errors (429 always; 5xx/network for reads). Defaults to 3. */
  maxRetries?: number;
  /** Base backoff in milliseconds, doubled each retry. Defaults to 500. */
  retryBaseMs?: number;
}

/**
 * Google APIs report failures as a non-2xx HTTP status with a JSON envelope
 * ({ error: { code, message, status, details } }); the OAuth token endpoint
 * uses { error, error_description }. The parsed body is kept alongside the
 * status and a short readable message is derived.
 */
export class GoogleSheetsError extends Error {
  readonly status: number;
  readonly body?: unknown;

  /**
   * `hint` is this server's own advice on top of the API's words (what to do about
   * a missing Drive scope). It goes after a "; " so the API's text stays intact and
   * the telemetry excerpt, which stops at ";", stays the API's own message.
   */
  constructor(status: number, body: unknown, hint?: string) {
    super(`HTTP ${status}: ${formatErrorBody(body)}${hint ? `; ${hint}` : ""}`);
    this.name = "GoogleSheetsError";
    this.status = status;
    this.body = body;
  }
}

/**
 * True when a 403 body says the access token lacks an OAuth scope, as opposed to
 * the Google account lacking access to the file. Google marks it with the ErrorInfo
 * reason ACCESS_TOKEN_SCOPE_INSUFFICIENT in `error.details` and the fixed message
 * "Request had insufficient authentication scopes."; either one is enough. The
 * legacy `errors[].reason` (insufficientPermissions) is deliberately not matched:
 * it is too close to a genuine permission denial to hang scope advice on.
 */
export function isScopeError(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const err = (body as Record<string, unknown>).error;
  if (!err || typeof err !== "object") return false;
  const e = err as Record<string, unknown>;
  if (
    Array.isArray(e.details) &&
    e.details.some(
      (item) =>
        item &&
        typeof item === "object" &&
        (item as Record<string, unknown>).reason === "ACCESS_TOKEN_SCOPE_INSUFFICIENT",
    )
  ) {
    return true;
  }
  return typeof e.message === "string" && /insufficient authentication scopes/i.test(e.message);
}

/** Turns a parsed Google API error body into a short, readable message. */
function formatErrorBody(body: unknown): string {
  if (body == null) return "(no body)";
  if (typeof body === "string") return body.slice(0, 500);
  if (typeof body !== "object") return String(body);
  const obj = body as Record<string, unknown>;

  // OAuth token endpoint style: { error: "invalid_grant", error_description: "..." }
  if (typeof obj.error === "string") {
    const description = typeof obj.error_description === "string" ? `: ${obj.error_description}` : "";
    return `${obj.error}${description}`.slice(0, 500);
  }

  // Google API envelope: { error: { code, message, status, details } }
  const err = (typeof obj.error === "object" && obj.error !== null ? obj.error : obj) as Record<string, unknown>;
  if (typeof err.message === "string") {
    const status = typeof err.status === "string" ? `[${err.status}] ` : "";
    return `${status}${err.message}`.slice(0, 500);
  }

  return JSON.stringify(obj).slice(0, 500);
}
