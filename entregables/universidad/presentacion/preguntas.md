# Preguntas probables · Presentación final

Doce preguntas del profesor o de compañeros, con respuesta corta y la fuente en el repo. Cuando el dato no existe, la respuesta lo dice. Cifras al 15 de diciembre de 2026: 113 pruebas unitarias (`npm test` en `movil/` sobre la rama `docs/entrega-curso`, 113 pasan y 0 fallan). El árbol de trabajo local tiene 16 pruebas más sin commit (129); no se cuentan.

Fechas: la copia demo guarda `"creada": "2026-12-15T03:36:58.162Z"` en `datos.json` (UTC, `entregables/universidad/demo/Garage Spaceboard demo.zip`). En hora de Panamá (UTC-5) es el 2026-12-14 22:36. La lámina 5 usa la fecha de Panamá.

## 1. ¿Por qué Haiku y no un solo modelo?

**Respuesta corta:** Separamos roles. Claude Code decide y revisa. Los subagentes Haiku hacen tareas acotadas con el código exacto en el brief. Los críticos son de solo lectura y califican. Un agente que programa y a la vez se aprueba no tiene contraste, así que el crítico y la señal determinista están fuera del que programa. Es una razón de diseño, no una medición.

**Lo que no sabemos:** el repo no compara Haiku con otro modelo ni mide calidad o costo por modelo. El modelo del líder (Opus) viene del encargo y el log no lo registra. Codex aparece como desarrollador de la primera etapa, con commits del 13 de noviembre al 3 de diciembre y sin registro después.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), secciones 1, 2 y 6.

## 2. ¿Cómo evitaste que los agentes se aprobaran solos?

**Respuesta corta:** Hay tres barreras.

- Una señal determinista decide: `npm run tipos`, `npm run lint`, `npm test` y, en cambios de interfaz, `npm run qa`. Un subagente que dice «terminé» no cuenta.
- El crítico es de solo lectura, y el líder acepta o descarta cada hallazgo con una razón.
- Los commits son locales. El push y la publicación los hace Angel.

**Lo que no sabemos (límite):** el crítico también es un agente, no un revisor humano. El CI corre tipos, lint y test, pero no `npm run qa`. El pre-commit corre tipos y lint, no las pruebas.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), secciones 2 y 5 (lección 4); [.github/workflows/ci.yml](../../../.github/workflows/ci.yml); [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 5; [entregables/universidad/README.md](../README.md).

## 3. ¿Qué pasa con la privacidad de los datos?

**Respuesta corta:** Los datos quedan en el teléfono, en SQLite local, sin cuenta ni servidor propio en el corte actual. La copia ZIP la exporta la persona y decide dónde guardarla. El servidor MCP abre una base en memoria con `PRAGMA query_only` y no abre la red. La función en la nube y DeepSeek no están conectados.

**Lo que no sabemos (límite):** si el asistente corre en la nube, la respuesta viaja a ese proveedor. El servidor no controla eso, y el repo lo dice así. No hay auditoría de seguridad externa.

**Fuentes:** [docs/specs/architecture.md](../../../docs/specs/architecture.md), secciones 1, 2 y 3; [movil/MCP.md](../../../movil/MCP.md), líneas sobre red y solo lectura.

## 4. ¿Por qué MCP?

**Respuesta corta:** Para consultar el garaje desde un asistente que la persona ya tiene, como Claude Desktop o Claude Code, sin construir IA propia ni un servidor. Es de solo lectura, con seis herramientas: `listar_carros`, `resumen_del_carro`, `historial`, `hoja_de_vida`, `recordatorios` y `precios_anteriores`.

**Lo que no sabemos:** la pestaña IA de la app no responde todavía; muestra la hoja de vida para el mecánico, sin respuestas simuladas. Si la gente usa el servidor MCP, no lo medimos. Solo está en `devDependencies`.

**Fuentes:** [movil/mcp/garaje-mcp.mts](../../../movil/mcp/garaje-mcp.mts) (seis `registerTool`); [movil/MCP.md](../../../movil/MCP.md), línea 3; [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 3.

## 5. ¿Qué falló?

**Respuesta corta:** Estos fallos están en el log.

1. **Regresión parcial:** se hizo commit antes de correr la regresión completa de QA, dos veces. Falló `carga-rapida` y `rutas-semanal`, y después `pinturas`. Desde entonces `npm run qa` completo va antes de cualquier commit de interfaz.
2. **Verde falso del QA:** con Metro en `CI=1` no se recargaba el código, así que el QA pasaba sin probar el cambio. Se reinició Metro sin esa variable.
3. **Fecha UTC en las pruebas del servidor MCP:** la prueba dependía de la zona horaria. Se fijó `America/Panama`.
4. **Hallazgos falsos del crítico:** «fecha futura» y «fuente Wikipedia» se contrastaron con el repo y se descartaron.

**Lo que no sabemos:** el log no dice cómo se detectó el verde falso. La lista es lo que quedó escrito.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), sección 5 (errores 1, 2, 3 y 6).

## 6. ¿Cómo sabes que las pruebas sirven (mutaciones)?

**Respuesta corta:** Hay 158 pruebas que pasan hoy con `npm test` en la rama entregada. Un crítico aplicó mutaciones al código para ver si las pruebas fallaban: M3a, M3b, M4 y M6. Además, `npm run qa` ya atrapó dos episodios de regresión real (pregunta 5).

**Lo que no sabemos:** el log no confirma cuántas mutaciones detectó la prueba. Dice «mutaciones detectadas» sin desglosar cuántas pasaron, y marca «falta confirmar el resultado». No hay que afirmar más de lo que el registro sostiene. Para cerrarlo: repetir las cuatro mutaciones y anotar el resultado de cada una.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), sección 5 (error 4, lección 5) y sección 6; pruebas en [movil/pruebas/](../../../movil/pruebas/).

## 7. ¿Qué hizo el humano?

**Respuesta corta:** Angel decidió el producto, aprobó cada bloque y se reservó el push, la publicación y las cuentas. El 9 de diciembre dio el GO para que el líder decidiera sin preguntar, con la regla de consultar lo que sale del repo. El 11 de diciembre hubo una prueba de uso con tres personas.

**Lo que no sabemos (límite):** la prueba de uso fue simulada y con n = 3, según el log; con tan pocas personas el cambio es ruido. La revisión en iPhone sigue pendiente, con una persona, prevista para el 16 de diciembre.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), secciones 1 y 3; [REVISION-IPHONE.md](../../../REVISION-IPHONE.md); [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 5.

## 8. ¿Cuánto costó?

**Respuesta corta:** No hay dato de costo en el repo. No se registran tokens, facturación ni horas por agente, así que no damos una cifra. El único costo con monto en el repo es la cuenta de Apple Developer (US$99). Los viajes automáticos están pospuestos porque la requieren.

**Lo que no sabemos:** el costo de IA en dólares y el tiempo que Angel invirtió. Si el profesor lo pide, decir que no se midió.

**Fuentes:** [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md) (no tiene sección de costos); [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 3 (fila de ubicación).

## 9. ¿Por qué SQLite local y no un servidor?

**Respuesta corta:** La app es local-first: cada teléfono tiene su base y no hay cuenta ni sincronización. El esquema usa expo-sqlite con 7 migraciones versionadas por `PRAGMA user_version`, en [movil/src/datos/garaje.ts](../../../movil/src/datos/garaje.ts). Para sacar los datos del teléfono está la copia ZIP, y la exporta la persona.

**Lo que no sabemos:** el repo no documenta pruebas de rendimiento con muchos registros. Los límites de la copia son 2 GB en total, 9,999 fotos, 25 MB por foto y 32 MB de datos.

**Fuentes:** [docs/specs/architecture.md](../../../docs/specs/architecture.md), secciones 1 y 3; [docs/specs/data-model.md](../../../docs/specs/data-model.md), sección 1.

## 10. ¿Ya funciona en iPhone?

**Respuesta corta:** Todavía no. Lo verificado es la vista web en Chrome a 390 y 320 px, y el emulador Android con Expo Go 58. La revisión en iPhone es el último paso del sprint, con una persona, el miércoles 16 de diciembre.

**Lo que no sabemos:** cómo se comporta en iOS la barra con vidrio, los avisos y la ubicación. No hay prueba en iPhone en el repo.

**Fuentes:** [REVISION-IPHONE.md](../../../REVISION-IPHONE.md), encabezado; [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 5.

## 11. ¿Por qué el QA visual no corre en el CI?

**Respuesta corta:** El QA necesita Metro y un navegador en la máquina. El CI de GitHub corre en `ubuntu-latest` solo tipos, lint y test. Por eso el QA se corre en local antes de cada commit que cambie la interfaz.

**Lo que no sabemos:** si el QA entra al CI. El log lo marca como pendiente. Mientras tanto, un cambio de interfaz que no pase el QA completo no lo detecta el CI.

**Fuentes:** [.github/workflows/ci.yml](../../../.github/workflows/ci.yml); [docs/specs/architecture.md](../../../docs/specs/architecture.md), sección 5 («Riesgo principal»); [docs/AI-DEVELOPMENT-LOG.md](../../../docs/AI-DEVELOPMENT-LOG.md), sección 5, lección 1.

## 12. ¿Hay usuarios reales o datos reales?

**Respuesta corta:** No. La necesidad no está validada con personas: las entrevistas todavía no se hicieron. Los datos de prueba son ficticios, y la copia de la demo también. La prueba de uso del 11 de diciembre fue simulada.

**Lo que no sabemos:** si alguien usaría o pagaría la app. El outcome lo marca como hipótesis, y así lo presentamos.

**Fuentes:** [docs/specs/outcome.md](../../../docs/specs/outcome.md), secciones 1 y 2; [AGENTS.md](../../../AGENTS.md) («Los datos de prueba son ficticios»); [entregables/universidad/demo/](../demo/).
