---
name: centralmacatuba-cli
description: Use the official Central Macatuba - CLI (@centralmacatuba/cli) to query Central Macatuba public services, check service status and authenticate with CM ID from the terminal.
---

# Central Macatuba - CLI

The Central Macatuba - CLI is the official command-line interface for the Central Macatuba ecosystem, an independent project with no link to the Prefeitura Municipal de Macatuba. This skill is the operating manual for the published CLI; it does not bundle the binary.

## Install and verify

Requires Node.js 22.22.2 or newer. The pinned release for this skill is `@centralmacatuba/cli@0.1.7`, published on npm and GitHub Packages. Install it globally, or run it without installing:

```sh
npm install --global @centralmacatuba/cli@0.1.7
centralmacatuba --version   # 0.1.7
cm --help                   # cm is an equivalent short alias
# or, without a global install:
npx --yes --package @centralmacatuba/cli@0.1.7 cm --help
```

Confirm names and options against the installed version with `cm --help` and `cm help <command>` before scripting against them. Official documentation: https://cli.centralmacatuba.qzz.io/ (describes CLI 0.1.7).

The interface defaults to Brazilian Portuguese (`pt-BR`); command and option names are stable across languages. Use `cm language set en` or `CM_LANGUAGE=en` for English messages.

## Command map

- `version`, `doctor [--fix]`, `integrations`: installed version, local environment diagnostics, integration requirements.
- `api ...`: public API through the bundled official SDK (`@centralmacatuba/api@0.1.2`, exact dependency — no separate SDK install). Namespaces: `health`, `status`, `servicos`, `endpoints`, `avisos`, `calendario`, `dominios`, `informacoes`, `jornal`, `links`, `mapa`, `novidades`, `paginas`, `redicionador`, `sos`, `tempo`, plus the English `services` catalog alias. Run `cm api endpoints` for the full operation list of the installed SDK.
- `status [--group all|core|host|mcraft] [--filter <term>]`: consolidated service availability.
- `monitor ...`: WebSocket relay monitor (`status`, `services`, `incidents`, `history`, `verify`).
- `mcraft ...`, `host ...`: public Mcraft platform and Central Macatuba - HOST queries (read-only).
- `wiki ...`, `forum ...`: public MediaWiki documentation and Discourse forum queries.
- `config path|list|validate|get <key>|set <key> <value>`: local configuration and named profiles.
- `id login|whoami|logout|status|verify`: CM ID authentication (below).
- `completion <shell>`, `update check`, `self-update`: shell completion and CLI updates.

## Verified examples

```sh
cm doctor
cm --json doctor
cm api endpoints
cm api health verify
cm api jornal search --param q=Macatuba
cm api calendario generate --year 2026 --format pdf
cm api calendario generate --year 2026 --format pdf --return url
cm api mapa search Macatuba
cm api mapa verify --type mapas --format 2d
cm status
cm status --group core
cm --json status
cm monitor incidents
cm mcraft maps list
cm host status
cm wiki search Macatuba
cm forum topics --limit 10
cm config path
cm config validate
```

Notes that matter when scripting:

- Global options: `--json` (structured output on stdout), `--profile <name>`, `--debug`/`--verbose` (aliases; sanitized `[cm:debug]` diagnostics on stderr only, stdout/`--json` stay clean; equivalent to `CM_DEBUG=1`/`CM_VERBOSE=1`), `--quiet` (never silences explicitly requested debug), `--no-color`.
- `api` methods accept repeatable `--param chave=valor` query parameters and `--output <file>` to save JSON responses.
- Calendar: `--format json|pdf|png` with `--return blob|url`; `blob` (default for pdf/png) saves the file locally, `url` returns the JSON `{ano, formato, url}` with the public R2 file URL. `--return url` with `--format json` is rejected.
- Map catalog: `--format 2d|3d|360` is only valid with `--type mapas`; without `--format` the whole catalog is returned.
- SOS: `--notifications-granted` sends the consent header only when explicitly given. The SOS module is not an emergency dispatch or attendance service and receives no emergency calls; direct emergencies to 190, 193 or 192.

## CM ID authentication

Login uses OAuth 2.0 Device Authorization with OIDC discovery against the official issuer `https://id.centralmacatuba.qzz.io`. The CLI ships the generated client ID of the registered official native client as the default (public client, scopes `openid profile offline_access`); no manual client registration is needed, and the CLI never registers OAuth clients dynamically. A user-set `id.clientId` in the active profile overrides the default.

```sh
cm id verify    # validate OIDC discovery and local client configuration
cm id login     # authorize the device in the browser
cm id status    # local session state
cm id whoami    # authenticated account
cm id logout    # remove the local vault and request token revocation
cm id logout --local-only   # remove only the local vault
```

Security rules:

- After browser authorization the CLI validates the ID Token ES256 signature, issuer, audience and expiration. Access/refresh tokens live in a local vault encrypted with AES-256-GCM and an scrypt-derived key, protected by a local passphrase of at least 12 characters asked without echo. For non-interactive runs, provide `CM_ID_PASSPHRASE` through a secret manager; never put it in files or shell history.
- The CLI never prints tokens in commands, output or logs. Do not ask users to paste tokens, passphrases or client secrets into chat or config files; config keys that look like secrets are rejected.
- Custom issuers are blocked by default: `id.issuer` plus explicit `id.allowCustomIssuer true` in the profile, and every discovered OIDC endpoint must stay on the same HTTPS origin. There is one CM ID vault per installation; log out before authenticating another profile.
- The public API is anonymous and does not validate CM ID tokens: the session is not attached to `api` calls, and no private or administrative API is exposed by this CLI. Do not attempt to use the CLI for private APIs, secrets or internal infrastructure.

## Configuration and environments

Config lives at `$XDG_CONFIG_HOME/centralmacatuba/config.json` when `XDG_CONFIG_HOME` is set, otherwise `~/.config/centralmacatuba/config.json`. Language preference is global; other values are per profile (`cm config set profile <name>` selects or creates one; `--profile <name>` selects per run).

Debug is not an environment: there is no `CM_ENV` in the CLI. To target a development environment, create a named profile with its own `api.baseUrl` (and `id.issuer` with `id.allowCustomIssuer true` when needed) and select it explicitly. `cm doctor` reports debug mode, the active profile and the effective endpoints, so the environment is never silent.

## Availability

This APM package installs the skill manual only; it does not install the CLI binary. The runtime is `@centralmacatuba/cli@0.1.7` from npm (which pulls `@centralmacatuba/api@0.1.2` and `@centralmacatuba/status@0.1.0`), requiring Node.js 22.22.2 or newer and network access to the public Central Macatuba services for query commands.
