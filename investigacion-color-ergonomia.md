# Color y uso con una mano

Investigación del 13 de noviembre de 2026 para Garage Spaceboard. Alcance: cambiar la paleta morada/azul y probar Registrar compacto a la derecha, encima de la navegación. Es una decisión explícita de Angel; la comodidad real en su iPhone sigue pendiente. Esta nota complementa [DISENO.md](DISENO.md).

## Evidencia y aplicación

| Fuente primaria | Lo que respalda | Aplicación y límite |
|---|---|---|
| [Apple, Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios) | Las personas alternan una o ambas manos. Apple considera generalmente más cómodo alcanzar controles situados en la zona media o inferior. | Mantener Registrar y navegación abajo. La guía no declara que la esquina derecha sea óptima para todas las personas. |
| [Buschek, Hackenschmied y Alt, 2017](https://www.mmi.ifi.lmu.de/pubdb/publications/pub/buschek2017interact/buschek2017interact.pdf) | Estudio de laboratorio con 35 participantes, principalmente estudiantes, y teléfonos de 4.95 y 5.9 pulgadas. Adaptar la posición mejoró alcance y redujo algunos movimientos en el dispositivo mayor. | Estudiar agarre y tamaño del teléfono. Los autores incluso proponen centrar horizontalmente botones para atender ambas manos. Este trabajo no prueba la superioridad de nuestro botón derecho ni representa todos los iPhone actuales. |
| [Apple, Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) | La tabla consultada distingue 44 × 44 pt como tamaño predeterminado y 28 × 28 pt como mínimo para iOS/iPadOS. También pide separación entre controles y señales adicionales al color. | Conservar el objetivo propio de al menos 44 × 44 CSS px en el navegador. Compacto significa menos ancho innecesario; no reducir el área táctil. Un punto nativo y un píxel CSS pertenecen a entornos distintos. |
| [Apple, Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | Las áreas seguras evitan que controles e información queden tapados por elementos del sistema. El diseño debe adaptarse a orientación y tamaño de texto. | Registrar puede alinearse a la derecha con margen visible y separado de las pestañas. El margen exacto del boceto es una elección de diseño, no una distancia ergonómica universal. Probar teclado y texto ampliado. |
| [Duolingo, Shape language](https://blog.duolingo.com/shape-language-duolingos-art-style/) | Su equipo describe colores vivos, botones redondeados sobre blanco e ilustraciones vectoriales con pocos detalles y siluetas reconocibles. Usa exageración y espacio libre para mejorar claridad y personalidad. | Traducir esa gramática a carros, llantas, combustible y herramientas: formas simples, objetos identificables en pequeño y expresividad vinculada a la tarea. El artículo no exige copiar la paleta verde ni prescribe nuestra paleta naranja. |

Los antiguos enlaces `design.duolingo.com/illustration` y `design.duolingo.com/identity/color` redirigieron al blog durante esta consulta. No se les atribuyen reglas ni códigos hex que no pudieron verificarse.

## Dirección de color propuesta

**Decisión de producto:** retirar morado y azul como identidad dominante. **Propuesta de diseño:** naranja de taller para la acción principal, blanco para superficies, grafito para texto y verde para confirmaciones. El significado automotriz del naranja es una asociación creativa que deberá validar Angel, no un efecto psicológico demostrado.

| Función | Criterio |
|---|---|
| Acción | Naranja consistente en Registrar y guardar. Revisar contraste de la etiqueta; un naranja brillante puede necesitar texto oscuro. |
| Lectura | Blanco y grafito, con jerarquía tipográfica clara y pocos tonos secundarios. |
| Confirmación | Verde acompañado por texto o marca de verificación. El color solo no debe comunicar éxito. |
| Error | Mensaje explícito, conservación del contenido y salida útil. Diferenciarlo del naranja principal mediante texto e icono además del tono. |

Esta investigación no establece que «la IA prefiere morado» sea un hecho general. La preferencia de Angel basta para cambiar la dirección. Evitar aspecto genérico exige además composición, contenido automotriz, ilustración coherente y estados de interacción cuidados.

## Prueba pendiente con el teléfono

1. Comparar el mismo registro ficticio de US$25 con Registrar ancho y con Registrar compacto a la derecha. Alternar el orden para reducir el efecto de la primera variante.
2. Usar el iPhone de Angel, con su funda y agarre habitual, en vertical y con la mano derecha. Registrar modelo, tamaño de texto y posición de partida; no pedirle que fuerce un agarre.
3. Abrir Registrar, elegir cada tipo, cancelar, guardar y volver a editar. Observar reajustes del agarre, necesidad de la otra mano, toques erróneos, ocultación por el pulgar y dudas. Cronometrar solo como complemento.
4. Repetir con teclado abierto, texto ampliado, pantalla corta y contenido desplazado. Comprobar que el botón no tapa el último registro ni compite con el gesto inferior del sistema.
5. Preguntar comodidad y esfuerzo percibido. Una captura o un test de Playwright comprueba geometría y conducta, no comodidad física. Revisar después también la mano izquierda antes de prometer accesibilidad general.

No se proponen menús radiales, detección automática de mano ni nuevas dependencias. La siguiente decisión requiere observar este flujo, no añadir herramientas.

## Resultado aplicado y recurso visual

Registrar mide 148 × 56 CSS px a tamaño base, con 16–26 px de margen derecho adaptable. Las pruebas en Chromium y WebKit verificaron su posición, contraste 6.66:1 y navegación sin desborde a 320 px con fuente al 200%. También pasaron los recorridos existentes de guardado, edición, recarga y fallo recuperable. Las capturas anteriores y nuevas usan los mismos datos ficticios; no constituyen una prueba física de comodidad.

La ilustración [carro-naranja.png](prototipo/carro-naranja.png) se creó con la herramienta integrada `imagegen` editando `prototipo/bienvenida.webp`, que se conserva. PNG transparente, 827,053 bytes; no se añadió una dependencia. Prompt utilizado:

> Edit the provided original car illustration for a friendly car journal mobile app. Preserve the recognizable compact sporty coupe, front three-quarter view pointing left, whole car visible, similar composition and the small floating wrench above. Change ALL blue/purple paint and purple shadows to saturated tangerine orange body (#FF9600), darker burnt-orange flat shadow regions, charcoal gray windows and tires, off-white highlights. Wrench charcoal gray with small amber accents. No blue or purple anywhere. Simplify into Duolingo-like playful vector illustration language: bold rounded geometric shapes, very few details, two-tone flat shading, chunky tire shapes, no photographic texture, no gradients, no thin intricate reflections. Original automotive illustration, no mascots or logos, no words, no brand marks, no human faces. Genuine transparent background, compact 4:3 composition, clean silhouette, soft neutral contact shadow only. This is a replacement asset for a polished automotive mobile interface.
