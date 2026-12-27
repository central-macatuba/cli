---
"@centralmacatuba/cli": patch
---

Adicionar `--debug` como alias de `--verbose` (e `CM_DEBUG=1` como alias de `CM_VERBOSE=1`), com registros `[cm:debug]` sanitizados em stderr nas fronteiras HTTP (host+caminho sem query, status e duração; no CM ID, só etapa e issuer), sem poluir stdout/`--json`. `--quiet` suprime mensagens informativas, mas não debug explícito. `doctor` passa a reportar modo debug, perfil ativo e endpoints efetivos. Debug não é ambiente: sem `CM_ENV`, ambiente de desenvolvimento continua sendo um perfil nomeado.
