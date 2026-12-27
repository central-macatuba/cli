import { ensureConfigFile, getConfigPath, readConfig, validateConfigFile } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { isDebugEnabled, isQuietEnabled, safeHttpTarget } from "../core/logger.js";
import { DEFAULT_API_BASE_URL } from "../integrations/api-sdk.js";
import { DEFAULT_ISSUER } from "../auth/oidc.js";

export async function runDoctor(json = false, fix = false): Promise<void> {
  const configPath = getConfigPath();
  let fixed = false;
  if (fix) fixed = await ensureConfigFile(configPath);
  const configValidation = await validateConfigFile(configPath);
  const configFileExists = configValidation.exists;

  // Effective environment, never silent: active profile and the endpoints
  // commands would actually use (origin+path only, no query/credentials).
  let profile: string | null = configValidation.activeProfile ?? null;
  let apiBaseUrl: string | null = null;
  let cmIdIssuer: string | null = null;
  try {
    const config = await readConfig(configPath);
    profile = config.activeProfile;
    const values = config.profiles[config.activeProfile] ?? {};
    apiBaseUrl = safeHttpTarget(values["api.baseUrl"] || DEFAULT_API_BASE_URL);
    cmIdIssuer = safeHttpTarget(values["id.issuer"] || DEFAULT_ISSUER);
  } catch {
    // Invalid config/profile: endpoints stay null instead of guessing.
  }

  const report = {
    cli: "Central Macatuba CLI",
    node: {
      version: process.version,
      supported: (() => { const [major = 0, minor = 0, patch = 0] = process.versions.node.split(".").map(Number); return major > 22 || (major === 22 && (minor > 22 || (minor === 22 && patch >= 2))); })(),
    },
    platform: process.platform,
    architecture: process.arch,
    debug: { enabled: isDebugEnabled(), quiet: isQuietEnabled() },
    profile,
    endpoints: { apiBaseUrl, cmIdIssuer },
    config: {
      path: configPath,
      exists: configFileExists,
      valid: configValidation.valid,
      issues: configValidation.issues,
      fixed,
    },
  };

  const pt = getCurrentLanguage() === "pt-BR";
  const unavailable = pt ? "indisponível (configuração inválida)" : "unavailable (invalid configuration)";
  writeOutput(json ? report : [
    report.cli,
    `Node.js: ${report.node.version} (${report.node.supported ? (pt ? "compatível" : "supported") : (pt ? "incompatível — é necessário Node.js 22.22.2+" : "unsupported — Node.js 22+ is required")})`,
    `${pt ? "Plataforma" : "Platform"}: ${report.platform}/${report.architecture}`,
    `Debug: ${report.debug.enabled ? (pt ? "ativo" : "enabled") : (pt ? "inativo" : "disabled")}${report.debug.quiet ? " (--quiet)" : ""}`,
    `${pt ? "Perfil ativo" : "Active profile"}: ${report.profile ?? unavailable}`,
    `${pt ? "API (endpoint efetivo)" : "API (effective endpoint)"}: ${report.endpoints.apiBaseUrl ?? unavailable}`,
    `${pt ? "CM ID (issuer efetivo)" : "CM ID (effective issuer)"}: ${report.endpoints.cmIdIssuer ?? unavailable}`,
    `${pt ? "Configuração" : "Config"}: ${report.config.path} (${report.config.exists ? (pt ? "presente" : "present") : (pt ? "ainda não criada" : "not created yet")})`,
    `${pt ? "Validação" : "Validation"}: ${report.config.valid ? (pt ? "válida" : "valid") : (pt ? "inválida" : "invalid")}`,
    ...(fixed ? [pt ? "Arquivo de configuração padrão criado." : "Default configuration file created."] : []),
    ...report.config.issues,
  ].join("\n"), { json });

  if (!report.node.supported || !report.config.valid) process.exitCode = 1;
}
