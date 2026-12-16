# Guion · Presentación del proyecto final

Garage Spaceboard · Tópicos Especiales II (UTP) · entrega del 16 de diciembre de 2026.

Límite: 4 minutos, 5 láminas. Este guion suma **3:20** con la demo en vivo y **3:00** sin ella: deja al menos 30 s de margen. Las láminas están en [diapositivas.pdf](diapositivas.pdf) y [diapositivas.pptx](diapositivas.pptx) (las notas del orador salen de este archivo).

| Lámina | Tiempo | Duración | Contenido |
| --- | --- | --- | --- |
| 1 | 0:00–0:30 | 30 s | Pregunta del curso, problema y solución |
| 2 | 0:30–1:05 | 35 s | Arquitectura original y final |
| 3 | 1:05–1:50 | 45 s | Equipo de agentes y ciclo |
| 4 | 1:50–2:20 | 30 s | Cuatro entregables |
| 5 | 2:20–3:20 | 60 s | Respuesta real, demo en vivo (20 s) y cierre |

## Lámina 1 · 0:00–0:30

### Texto hablado

La pregunta del curso es cómo usar agentes de IA en equipo para acelerar el desarrollo sin sacrificar calidad. Garage Spaceboard es la bitácora privada de un carro. El problema, que el historial está repartido entre recibos, fotos y mensajes, es una hipótesis que aún no validamos con personas. La solución guarda todo en el teléfono, sin cuenta ni servidor propio. Las capturas son de pruebas, con datos ficticios distintos de la copia demo de la lámina 5.

### Mientras tanto

- Dejar que se lean las dos capturas; no leer el texto de la pantalla.

## Lámina 2 · 0:30–1:05

### Texto hablado

Comparamos el diagrama original del 3 de diciembre con el corte actual del 14. Hay tres cambios. Primero, en navegación: Registrar era una pestaña y ahora es un botón flotante; el viaje manual vive en Rutas. Segundo: la IA sigue sin conectar; la llave no puede ir en la app. Tercero: un servidor MCP de solo lectura, con seis herramientas sobre una copia ZIP, sin red y sin cuenta.

### Mientras tanto

- Señalar el diagrama original (izquierda) y el final (derecha); luego los tres cambios de abajo. Los PNG completos están en entregables/universidad/, por si preguntan.

## Lámina 3 · 1:05–1:50

### Texto hablado

Angel decide el producto y aprueba cada bloque. Claude Code es el Tech Lead: especifica, revisa y hace los commits. Codex fue el desarrollador de la primera etapa. Los subagentes Haiku hacen el trabajo acotado, y los críticos de solo lectura califican y prueban mutaciones. El ciclo: construir, pasar una señal determinista, criticar, corregir y hacer commit. Un caso real: el QA dio verde sin probar el cambio, porque con Metro en CI=1 no recargaba el código. Se corrigió reiniciando Metro sin esa variable.

### Mientras tanto

- Recorrer el ciclo de izquierda a derecha. Al decir «caso real», señalar la tarjeta de error.

## Lámina 4 · 1:50–2:20

### Texto hablado

Cuatro entregables. Seis documentos de especificación en docs/specs. Pruebas: 158 pruebas unitarias que pasan hoy con npm test, diez recorridos de Playwright y cuatro mutaciones que un crítico aplicó; el registro no confirma el resultado de cada una, y lo decimos así. El modelo de datos tiene ocho tablas en SQLite, con esquema versión siete. El historial: 70 commits locales, un changelog y 21 issues, 13 cerrados y 8 abiertos.

### Mientras tanto

- Señalar el número grande de cada tarjeta.

## Lámina 5 · 2:20–3:20

### Texto hablado

Esta es la respuesta real del servidor MCP sobre la copia demo, sin editarla: unos 45 mil km estimados, 39 dólares con 60 centavos este mes, 6.8 litros por cada 100 kilómetros y el aceite a unos 414 kilómetros.
[Demo en vivo: ver «Pasar a la demo en vivo» más abajo.]
Tres lecciones del log. Un chequeo que nadie corre no protege. La regresión completa va antes del commit. Y un crítico no es prueba. Lo que sigue: la revisión en iPhone y la fase de suscripción.

### Pasar a la demo en vivo

- **Cuándo:** al terminar de leer la respuesta de la lámina, hacia el minuto 2:35.
- **Qué:** con el servidor `garaje` ya registrado en el cliente de Claude, hacer la misma pregunta: «¿Cuánto gasté este mes y qué le toca a mi carro?». Dura unos 20 segundos.
- **Cómo registrar el servidor:** comando en [entregables/universidad/README.md](../README.md), sección «Demo en vivo». Debe hacerse antes de presentar; esta guía no lo ejecuta.
- **Si no hay conexión o el asistente tarda:** no insistir. Decir que la lámina muestra la respuesta real del servidor y seguir con las lecciones.
- **Respaldo:** `diapositivas.pdf` y `diapositivas.pptx` no dependen de internet ni de la demo.
