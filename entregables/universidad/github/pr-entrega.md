## Qué trae

Documentación de la entrega final del curso, escrita por subagentes Haiku con briefs del Tech Lead (Claude Code) y verificada por dos críticos separados contra el repo:

- Specs en `docs/specs/`: outcome, architecture, business-rules, api, acceptance-criteria y data-model.
- `docs/AI-DEVELOPMENT-LOG.md`: equipo de agentes, método, bitácora y tabla de autoría de commits.
- `CHANGELOG.md` desde el historial de git.
- Diagrama de arquitectura final (`entregables/universidad/arquitectura-final.svg`).
- Índice de la entrega (`entregables/universidad/README.md`), issues listos para crear y la presentación.
- Copia de demostración con datos ficticios para el servidor MCP (`movil/mcp/copia-demo.mts`).

## Cómo se verificó

- Un crítico de hechos comparó cada tabla, columna, firma, título de prueba, hash y enlace citado con el repo. Sus hallazgos se corrigieron y una segunda revisión los confirmó.
- `npm run tipos`, `npm run lint` y `npm test` en `movil/` pasan.

## Para revisar (humano)

- [ ] Las specs describen la app tal como la conoces.
- [ ] La tabla de autoría del AI Log es razonable (es una heurística por sesión; el método y sus límites están en el log).
- [ ] La presentación cabe en 4 minutos.
