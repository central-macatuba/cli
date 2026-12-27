import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDebugFetch, debug, info, isDebugEnabled, safeHttpTarget } from "../src/core/logger.js";
import { writeOutput } from "../src/core/output.js";
import { runDoctor } from "../src/commands/doctor.js";

const ENV_KEYS = ["CM_DEBUG", "CM_VERBOSE", "CM_QUIET", "XDG_CONFIG_HOME", "CM_PROFILE"] as const;
let saved: Record<string, string | undefined>;
let stderr: string[];
let stdout: string[];

beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
  stderr = [];
  stdout = [];
  vi.spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => { stderr.push(String(chunk)); return true; });
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { stdout.push(String(chunk)); return true; });
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  process.exitCode = undefined;
});

describe("debug logging", () => {
  it("treats CM_DEBUG and CM_VERBOSE as aliases, either one enabling debug", () => {
    expect(isDebugEnabled({})).toBe(false);
    expect(isDebugEnabled({ CM_DEBUG: "1" })).toBe(true);
    expect(isDebugEnabled({ CM_VERBOSE: "1" })).toBe(true);
    expect(isDebugEnabled({ CM_DEBUG: "0", CM_VERBOSE: "1" })).toBe(true);
    expect(isDebugEnabled({ CM_DEBUG: "true" })).toBe(false);
  });

  it("writes sanitized [cm:debug] lines to stderr only", () => {
    process.env.CM_DEBUG = "1";
    debug("stage\u001b[31mred\u0007\nsecond line");
    expect(stdout).toEqual([]);
    expect(stderr.join("")).toBe("[cm:debug] stage\\u001b[31mred\\u0007\\nsecond line\n");
  });

  it("stays silent when debug is not enabled", () => {
    debug("hidden");
    expect(stderr).toEqual([]);
  });

  it("--quiet suppresses info but never explicit debug", () => {
    process.env.CM_QUIET = "1";
    process.env.CM_DEBUG = "1";
    info("informational");
    debug("explicit");
    expect(stderr.join("")).toBe("[cm:debug] explicit\n");
  });

  it("keeps stdout JSON clean while debug is on", () => {
    process.env.CM_VERBOSE = "1";
    debug("diagnostic");
    writeOutput({ ok: true }, { json: true });
    expect(JSON.parse(stdout.join(""))).toEqual({ ok: true });
    expect(stderr.join("")).toContain("[cm:debug] diagnostic");
  });

  it("logs HTTP host+path, status and duration without query, headers or body", async () => {
    process.env.CM_DEBUG = "1";
    const baseFetch = vi.fn(async () => new Response("{}", { status: 200 })) as unknown as typeof fetch;
    const wrapped = createDebugFetch("api", baseFetch);
    await wrapped("https://user:pass@publica.api.centralmacatuba.qzz.io/api/tempo/verificar?token=secret-value#frag", {
      method: "GET",
      headers: { authorization: "Bearer secret-value" },
    });
    const log = stderr.join("");
    expect(log).toMatch(/^\[cm:debug\] api GET https:\/\/publica\.api\.centralmacatuba\.qzz\.io\/api\/tempo\/verificar -> 200 \(\d+ ms\)\n$/);
    expect(log).not.toContain("secret-value");
    expect(log).not.toContain("token=");
    expect(log).not.toContain("user:pass");
  });

  it("logs network errors without leaking the query", async () => {
    process.env.CM_DEBUG = "1";
    const baseFetch = vi.fn(async () => { throw new Error("boom"); }) as unknown as typeof fetch;
    await expect(createDebugFetch("oidc token-poll", baseFetch)(
      "https://id.centralmacatuba.qzz.io/oauth2/token?code=secret-value",
      { method: "POST", body: "device_code=secret-value" },
    )).rejects.toThrow("boom");
    const log = stderr.join("");
    expect(log).toContain("oidc token-poll POST https://id.centralmacatuba.qzz.io/oauth2/token -> network-error");
    expect(log).not.toContain("secret-value");
  });

  it("strips credentials, query and fragment from displayed targets", () => {
    expect(safeHttpTarget("https://user:pass@example.com/a/b?x=1#y")).toBe("https://example.com/a/b");
  });

  it("doctor reports debug mode, profile and effective endpoints", async () => {
    const directory = await mkdtemp(join(process.cwd(), ".tmp-doctor-"));
    try {
      process.env.XDG_CONFIG_HOME = directory;
      process.env.CM_DEBUG = "1";
      await runDoctor(true);
      const report = JSON.parse(stdout.join(""));
      expect(report.debug).toEqual({ enabled: true, quiet: false });
      expect(report.profile).toBe("default");
      expect(report.endpoints).toEqual({
        apiBaseUrl: "https://publica.api.centralmacatuba.qzz.io",
        cmIdIssuer: "https://id.centralmacatuba.qzz.io",
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
