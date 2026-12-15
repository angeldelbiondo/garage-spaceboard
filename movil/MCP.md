# Servidor MCP del garaje

Permite consultar el garaje desde tu asistente de IA (Claude Desktop, Claude Code o cualquier cliente MCP). Lee una **copia** de la app (el ZIP de «Tus datos → Guardar copia») y responde preguntas sobre tus carros: cuánto gastaste, qué te toca, el historial para el mecánico. No pide cuenta, no cobra una API propia y no escribe nada.

## Resultado

La persona pregunta en lenguaje natural («¿cuándo le cambié el aceite al Corolla y cuánto pagué?») y su asistente responde con las cifras de su propia bitácora, con los mismos cálculos de la app. Mientras la IA dentro de la app espera la fase 6 (suscripción y DeepSeek, ver RUTA en el vault), este camino es gratis: la persona usa el asistente que ya tiene.

## Arquitectura

```
Asistente (Claude Desktop / Claude Code)
   │ MCP sobre stdio (JSON-RPC)
   ▼
mcp/garaje-mcp.mts ── herramientas de solo lectura
   │ prepararCopia(): valida el ZIP con las mismas reglas que «Restaurar copia»
   ▼
SQLite en memoria (node:sqlite) ── src/datos/* y src/rutas/*: la misma lógica de la app, sin Expo
```

- Una copia es una foto fija: el servidor responde con los datos del día en que se creó la copia y lo dice en cada respuesta.
- El servidor no abre la red. Lo que el asistente haga con la respuesta depende del cliente: si el modelo corre en la nube, la respuesta viaja a ese proveedor.

## Reglas de negocio

1. **Solo lectura.** Ninguna herramienta modifica la copia ni el teléfono. La base en memoria se abre con `PRAGMA query_only` después de cargarla: el motor rechaza cualquier escritura.
2. **Lo estimado se dice.** El km estimado con viajes lleva «≈» y «estimado»; el consumo de referencia lleva su fuente. Igual que en la app. Excepción: `hoja_de_vida` devuelve el mismo texto que la app comparte con el mecánico, que dice «unos 30 km más en 1 viaje»: «unos» ya marca la aproximación en lenguaje llano.
3. **Medidas de Panamá.** Dinero `$57.00`, km con separador de miles `45,020 km`, consumo `6.7 L/100 km`.
4. **Fecha de referencia explícita.** Los cálculos usan `hoy` (por defecto, el día local del equipo) y la respuesta lo nombra, junto con el día local en que se creó la copia (no la fecha UTC: una copia de las 9 p. m. en Panamá es de ese día).
5. **Carro ambiguo no se adivina.** Si hay más de un carro y no se indica cuál, la herramienta responde con error recuperable y la lista de apodos.
6. **Copia inválida, salida clara.** Una copia ajena, dañada o de una versión más nueva se rechaza con el mismo motivo que muestra la app, y el servidor no arranca.

## API (herramientas)

| Herramienta | Entrada | Devuelve |
|---|---|---|
| `listar_carros` | — | Apodo, marca, modelo, año e id de cada carro |
| `resumen_del_carro` | `carro?` | Kilometraje, gasto del mes, consumo, costo por km y próximo servicio |
| `historial` | `carro?`, `tipo?`, `desde?`, `hasta?`, `limite?` | Registros del más nuevo al más viejo: fecha, tipo, título, km y monto |
| `hoja_de_vida` | `carro?` | El mismo texto que «Resumen para tu mecánico» |
| `recordatorios` | `carro?` | Recordatorios activos con su estado («Ya toca») y lo que falta |
| `precios_anteriores` | `carro?`, `trabajo?` | Último precio de cada trabajo o pieza |

`carro` acepta el id o el apodo (sin distinguir mayúsculas). `tipo` es uno de `mantenimiento`, `reparacion`, `combustible`, `odometro`, `falla` o `nota`. Las fechas van como `AAAA-MM-DD`.

## Cómo usarlo

1. En la app: **Tus datos → Guardar copia**. Pasa el ZIP a tu computadora.
2. Prueba que abre: `npm --silent run mcp -- "C:\ruta\Garage Spaceboard 2026-12-14.zip"` (queda esperando al cliente; ciérralo con Ctrl+C). En la configuración del cliente usa `node` directo, no `npm run`: npm escribe en stdout y rompe el canal MCP.
3. Regístralo en tu asistente:
   - **Claude Code:** `claude mcp add --transport stdio garaje -- node "C:\ruta\App Carhub\movil\mcp\garaje-mcp.mts" "C:\ruta\copia.zip"`
   - **Claude Desktop:** en `%APPDATA%\Claude\claude_desktop_config.json`, dentro de `mcpServers`:
     ```json
     "garaje": { "command": "node", "args": ["C:\\ruta\\App Carhub\\movil\\mcp\\garaje-mcp.mts", "C:\\ruta\\copia.zip"] }
     ```
     Cierra y vuelve a abrir Claude Desktop.

Requiere Node 22.18 o más nuevo (corre TypeScript sin compilar; probado en Node 24.11). El servidor carga el ZIP completo en memoria, fotos incluidas, aunque no las usa: con copias de cientos de MB conviene más RAM (pendiente: descartar las fotos al leer). SDK: `@modelcontextprotocol/server` 2.5 (licencia MIT), en devDependencies para que no entre en la app.

## Criterios de aceptación

- `npm test` incluye `pruebas/mcp.test.mts`. Con una copia de ejemplo, comprueba cada herramienta con valores exactos, el error de carro ambiguo y el de carro inexistente, y el rechazo de una copia ajena.
- Un cliente MCP real (`StdioClientTransport`) arranca `mcp/garaje-mcp.mts` con un ZIP y lista las 6 herramientas.
- `npm run tipos` y `npm run lint` pasan con el código del servidor incluido.
- Ninguna herramienta ejecuta `INSERT`, `UPDATE` ni `DELETE` sobre la base cargada (prueba: conteos iguales antes y después de llamar a todas).
