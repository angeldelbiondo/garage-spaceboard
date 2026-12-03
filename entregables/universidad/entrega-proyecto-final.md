# Proyecto final — Garage Spaceboard

**Entrega para:** problema / resultado e integraciones / herramientas
**Preparado:** 3 de diciembre de 2026
**Estado:** propuesta basada en el prototipo y la documentación actual de Garage Spaceboard. Las hipótesis de producto están identificadas como tales.

## 1. ¿Qué resultado queremos conseguir para el usuario?

### Problema

**Hipótesis del problema:** quienes cuidan o modifican su carro pueden tener la información de mantenimiento, reparaciones, combustible, gastos y próximos servicios repartida entre recibos, fotos, mensajes y recuerdos. Cuando necesitan revisar qué se hizo, cuánto costó o qué toca después, reconstruir el historial toma tiempo y puede dejar datos importantes fuera.

Esta necesidad todavía debe validarse con entrevistas y pruebas con conductores. No se presenta como un hallazgo confirmado.

### Persona a quien queremos ayudar

Personas en Panamá que usan su carro a diario y le han hecho recientemente un mantenimiento, una reparación o una modificación. También queremos comprobar si la bitácora resulta útil para aficionados con un carro de proyecto y para dueños que llevan sus gastos con cuidado. Este segmento es una hipótesis de trabajo.

### Resultado esperado

Que la persona pueda conservar en un solo historial privado la información de cada carro y, cuando la necesite, entender con facilidad:

- qué mantenimiento, reparación, carga de combustible o viaje registró;
- cuándo ocurrió y cuánto costó;
- qué fotos y piezas pertenecen al evento;
- qué servicio tiene pendiente y qué datos sustentan el aviso;
- qué cifras son mediciones y cuáles son estimaciones.

La primera experiencia de valor sería guardar un evento real del carro y volver a encontrarlo después, con su fecha y costo. Con el tiempo, ese historial puede ayudar a decidir el próximo mantenimiento y entender el gasto del carro. El resultado es una meta del producto, no un resultado ya demostrado con usuarios.

### Cómo sabremos si lo logramos

En una prueba con conductores, observar si pueden registrar un evento real, cerrar y volver a abrir la app, encontrarlo y corregirlo sin crear un duplicado. También comprobar si distinguen un dato medido de uno estimado y si pueden exportar e importar su historial. La cantidad de personas que lo logre y el tiempo que tarde se medirán en la prueba; todavía no hay resultados de usuarios que reportar.

## 2. ¿Qué elementos conocidos necesitamos para resolverlo?

### Aplicación y herramientas actuales

- **Aplicación móvil:** React Native y Expo con TypeScript; Expo Router organiza las pantallas para iOS y Android.
- **Datos del carro:** SQLite guarda carros, eventos, recordatorios y viajes en el dispositivo. La lógica de dominio calcula indicadores y conserva el origen de las lecturas.
- **Fotos:** se adjuntan desde el teléfono y se guardan localmente.
- **Rutas:** Expo Location permite medir un viaje iniciado explícitamente mientras la app está en primer plano. No equivale al odómetro y no representa seguimiento GPS en segundo plano.
- **Consumo:** referencias por modelo y versión se distribuyen con la app; se presentan como estimaciones con su fuente. Las cargas reales del dueño permiten medir el consumo de su carro.
- **Respaldo portátil:** la app prepara una copia ZIP y permite compartirla o elegirla para restaurar. Usa Expo FileSystem, Expo Sharing, Expo Document Picker y `fflate`.
- **Plataformas de prueba:** Expo Go y navegador durante el desarrollo; los permisos y el comportamiento nativo se deben comprobar en dispositivos iOS y Android.

### Límites de la arquitectura actual

La versión actual no necesita una cuenta, un servidor propio ni una base de datos en la nube para guardar el historial. Los registros y las fotos permanecen en el dispositivo, y la persona puede exportar e importar una copia. La disponibilidad de una copia depende de que la persona la guarde en un lugar seguro.

### Integración futura, aún no conectada

La asistencia de IA está prevista para una etapa posterior. La propuesta es enviar solo la consulta necesaria desde la app a una función en la nube que proteja la llave del proveedor y controle el costo; esa función llamaría a DeepSeek. Esta integración no forma parte del corte actual y requiere diseño y validación antes de implementarse. La suscripción y la sincronización en la nube también quedan fuera de esta entrega.

## Diagrama de arquitectura de alto nivel

El diagrama diferencia los componentes presentes en el corte actual de una posible integración futura.

![Diagrama de arquitectura de Garage Spaceboard](arquitectura-garage-spaceboard.svg)

[Descargar el diagrama editable en SVG](arquitectura-garage-spaceboard.svg)

## Fuentes del proyecto

- [README del proyecto](../../README.md)
- [Investigación de producto y público](../../investigacion-app-carros.md)
- [Plan de inicio y alcance](../../PLAN-INICIO.md)
- [Stack móvil y herramientas](../../herramientas-moviles.md)
- [Dependencias de la app](../../movil/package.json)
- [Persistencia local SQLite](../../movil/src/datos/garaje.ts)
- [Ubicación para rutas](../../movil/src/rutas/ubicacion.ts)
- [Copia e importación/exportación](../../movil/src/datos/copia.ts)
