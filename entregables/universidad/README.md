# Entrega del proyecto final — Garage Spaceboard

Tópicos Especiales II (UTP, FISC, 1GS-241), II semestre 2026. Pregunta del curso: ¿cómo usar IA con multiagentes para acelerar el ciclo completo de desarrollo sin sacrificar calidad?

Garage Spaceboard es la bitácora privada de un carro (mantenimiento, combustible, gastos, recordatorios, viajes), hecha en Expo + TypeScript + SQLite local. La desarrolló un equipo de agentes de IA dirigido por Angel: Claude Code como Tech Lead, Codex como Developer en la primera etapa y subagentes Haiku como mano de obra, con críticos separados que verifican contra pruebas.

## Qué pide la guía y dónde está

| La guía pide | Dónde está | Estado |
|---|---|---|
| Repositorio Git con uso de branch | Este repo; ramas `feat/mcp-garaje`, `docs/entrega-curso` y `fix/auditoria` (merges `--no-ff` 4e45acb y 4733e86) | Hecho en local; el push lo corre Angel ([publicar.ps1](github/publicar.ps1)) |
| Issues | [github/issues.json](github/issues.json): 13 hechos (con sus commits) y 8 abiertos | Listos; se crean con `publicar.ps1` |
| Commits identificables (humano, agente) | Tabla de autoría en [AI-DEVELOPMENT-LOG.md](../../docs/AI-DEVELOPMENT-LOG.md), generada con [autoria-commits.py](autoria-commits.py) | Hecho. Los commits no llevan firma de IA por regla del director; la autoría se documenta en el log |
| PRs / equivalente | Merges `--no-ff` revisados: `feat/mcp-garaje` (4e45acb) y `docs/entrega-curso` + `fix/auditoria` (4733e86); descripción en [pr-entrega.md](github/pr-entrega.md) | Hecho en local; las ramas se suben con `publicar.ps1` |
| Pruebas automatizadas | `npm run qa`: 10 recorridos de Playwright contra la app web ([movil/qa](../../movil/qa)) | Hecho |
| Pruebas unitarias | `npm test`: 158 pruebas con `node --test` ([movil/pruebas](../../movil/pruebas)) | Hecho |
| Historial de cambios | [CHANGELOG.md](../../CHANGELOG.md) | Hecho |
| Modelo de datos | [docs/specs/data-model.md](../../docs/specs/data-model.md) | Hecho |
| Diagrama de arquitectura (final) | [arquitectura-final.svg](arquitectura-final.svg) · original: [arquitectura-garage-spaceboard.svg](arquitectura-garage-spaceboard.svg) | Hecho |
| README | [README.md](../../README.md) y [movil/README.md](../../movil/README.md) | Hecho |
| AI Development Log | [docs/AI-DEVELOPMENT-LOG.md](../../docs/AI-DEVELOPMENT-LOG.md) | Hecho |
| Specs: outcome | [docs/specs/outcome.md](../../docs/specs/outcome.md) | Hecho |
| Specs: architecture | [docs/specs/architecture.md](../../docs/specs/architecture.md) | Hecho |
| Specs: business-rules | [docs/specs/business-rules.md](../../docs/specs/business-rules.md) | Hecho |
| Specs: api | [docs/specs/api.md](../../docs/specs/api.md) | Hecho |
| Specs: acceptance criteria | [docs/specs/acceptance-criteria.md](../../docs/specs/acceptance-criteria.md) | Hecho |
| Specs: ai-log | [docs/AI-DEVELOPMENT-LOG.md](../../docs/AI-DEVELOPMENT-LOG.md) | Hecho |
| Specs adicionales | [movil/MCP.md](../../movil/MCP.md), [movil/COPIAS.md](../../movil/COPIAS.md), [movil/CONSUMO.md](../../movil/CONSUMO.md), [movil/FICHA-CARRO.md](../../movil/FICHA-CARRO.md), [DISENO.md](../../DISENO.md) | Hecho |
| MCP para integrar IA generativa | Servidor MCP del garaje ([movil/MCP.md](../../movil/MCP.md)); Context7 por MCP durante el desarrollo | Hecho |
| Presentación (máx. 5 láminas) y demo | [presentacion/](presentacion/) | Ver carpeta |

## Demo en vivo (2 minutos)

1. App: `cd movil && npx expo start --port 8081` y abrir en Expo Go o en `http://localhost:8081`.
2. MCP: registrar el servidor con la copia de demostración (datos ficticios) y preguntarle a Claude:
   ```powershell
   claude mcp add --transport stdio garaje -- node "<repo>\movil\mcp\garaje-mcp.mts" "<repo>\entregables\universidad\demo\Garage Spaceboard demo.zip"
   ```
   Pregunta sugerida: «¿Cuánto gasté en mi carro este mes y qué servicio le toca?».

## Antes del 16 de diciembre, 5:30 p. m. (lo hace Angel)

1. Correr `pwsh entregables/universidad/github/publicar.ps1`: push de main y ramas, e issues.
2. Dar acceso al profesor: el repo es privado (invitarlo como colaborador o cambiar la visibilidad).
3. Subir a Teams el enlace del repo y el PDF de la presentación.
