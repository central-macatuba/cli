import { translateText } from "./i18n.js";
import { sanitizeTerminalText } from "./output.js";

/**
 * Diagnostic logging goes to stderr only, so stdout (including --json)
 * stays machine-readable. Debug is enabled by --debug/--verbose or
 * CM_DEBUG=1/CM_VERBOSE=1 (aliases; either one turns it on). --quiet /
 * CM_QUIET=1 suppresses informational messages only: it never silences
 * debug output that was explicitly requested.
 */
export function isDebugEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.CM_DEBUG === "1" || env.CM_VERBOSE === "1";
}

export function isQuietEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.CM_QUIET === "1";
}

export function info(message: string): void {
  if (isQuietEnabled()) return;
  process.stderr.write(`${sanitizeTerminalText(translateText(message))}\n`);
}

export function debug(message: string): void {
  if (!isDebugEnabled()) return;
  const safe = sanitizeTerminalText(message).replace(/\n/g, "\\n").replace(/\t/g, "\\t");
  process.stderr.write(`[cm:debug] ${safe}\n`);
}

/** Origin + path only: never credentials, query string or fragment. */
export function safeHttpTarget(value: string | URL): string {
  try {
    const url = typeof value === "string" ? new URL(value) : value;
    return url.pathname === "/" ? url.origin : `${url.origin}${url.pathname}`;
  } catch {
    return String(value).split(/[?#]/, 1)[0] ?? "";
  }
}

export function debugHttp(
  label: string,
  method: string,
  target: string | URL,
  status: number | null,
  durationMs: number,
): void {
  debug(
    `${label} ${method.toUpperCase()} ${safeHttpTarget(target)} -> ` +
    `${status === null ? "network-error" : status} (${Math.max(0, Math.round(durationMs))} ms)`,
  );
}

/**
 * Fetch wrapper that logs only label, method, host+path (no query),
 * status and duration. Headers, bodies and credentials are never logged.
 */
export function createDebugFetch(label: string, baseFetch?: typeof fetch): typeof fetch {
  return async (input, init) => {
    const startedAt = Date.now();
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    const target = input instanceof Request ? input.url : String(input);
    try {
      const response = await (baseFetch ?? globalThis.fetch)(input, init);
      debugHttp(label, method, target, response.status, Date.now() - startedAt);
      return response;
    } catch (error) {
      debugHttp(label, method, target, null, Date.now() - startedAt);
      throw error;
    }
  };
}
