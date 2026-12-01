# Botones, tipografía, recuadros y sombras

Estado: ejecutado y verificado. Cambios trasladados desde la copia de trabajo aislada a la carpeta del usuario; sin commit solicitado.

## Alcance y autorización

`TOUCHES-DS`: `public/styles.css`, fuente compartida de estilos de todas las vistas.
Sin `REQUIRES-APPROVAL`: no hay una decisión de producto pendiente. El usuario ha pedido aplicar mejoras a botones, tipografía, recuadros y sombras.

| Requisito | Origen | Estado | API real | Verificación |
| --- | --- | --- | --- | --- |
| Mejorar botones, tipografía, recuadros y sombras | Mensaje del usuario del 1 de diciembre de 2026 | Aceptado | Tokens `:root` y selectores compartidos de `public/styles.css` | Estilos calculados y capturas de escritorio y móvil |
| Conservar identidad UCO, malva y dorado | README, apartado «Vista del resultado»; implementación existente | Heredado | `--purple`, `--gold`, `brand()`, ilustraciones | Comparación con capturas previas |
| Conservar navegación, datos, privacidad y operaciones | Implementación y pruebas existentes | Heredado | `public/views.ts`, `public/app.ts`, servidor | Suite existente y comprobación en Firefox |
| No cargar fuentes ni paquetes externos | README y CSP del servidor | Heredado | Pila tipográfica local | Inspección de fuentes y solicitudes |

## Evidencia y procedencia

Base: commit `85b831d`. Fuente UNSLOP by Oleg.Design, licencia CC-BY-4.0.
Índice consultado por MCP: `public-2026.11.06-1`, checksum `2ff9cedd3abd8868acb8ea7c4fffa3b32cd6ed6971788ad3aca4a1a8d19ab78f`.
Temas leídos: `process` y `interface`. Este es un análisis manual acotado y una ejecución del detector local 1.0.3. No se ejecutó `canon-route.mjs`: faltan sus dependencias y no se han instalado. No constituye un dictamen completo ni un aprobado del canon. No hay bindings verificados entre el detector y el canon.

Hallazgos comprobados en el código y en `docs/capturas/02-panel.png`:

1. **Media, botones y sombras.** `public/styles.css:38`: `border: 2px solid var(--button-border)` y `box-shadow: var(--button-shadow)` afectan por igual a acciones, botones de texto y filtros. En `:10`: `--button-shadow: 0 3px 0 #75521b24, 0 5px 12px #68511d1f`. El relieve y el salto de 2 px al pasar el puntero dificultan distinguir la jerarquía. Detector E-8 y criterio manual DEC-4/KR-5; versión y checksum del índice indicados arriba.
2. **Media, legibilidad.** `public/styles.css:187`: `font-size: 7px` para cabeceras de tabla; `:153`, `:213`, `:224` y reglas móviles reducen otras etiquetas a 6–10 px. Hay correcciones posteriores de contraste, pero no una escala común. Criterio manual DEC-6; detector C-6 señala tracking negativo, cuya eliminación se justifica en los títulos y cifras, no en la marca suministrada.
3. **Media, superficies.** `public/styles.css:232`: `.instrument-card:hover { transform: translateY(-3px); box-shadow: 0 10px 28px #38223c0a; }`. La tarjeta es un `article` con una acción interna, no un enlace completo; no debe aparentar serlo. Radios y sombras varían entre paneles, tarjetas, acceso y diálogo. Detector E-3/E-8; criterios manuales DEC-2, DEC-4, KR-1 y KR-21.

Se han descartado como defectos el malva institucional, la presencia de tablas y los colores de las ilustraciones: pertenecen al diseño existente y no impiden la mejora solicitada. Un literal CSS no demuestra por sí solo un fallo: este archivo es también la fuente real del sistema visual.

## Objetivo concreto

- Mantener `--purple: #684d70`, `--gold: #f2a11d` y la pila de fuentes locales. Utilizar pesos 400/600/700 disponibles sin fuentes externas.
- Texto común de 14 px, texto secundario de 13 px y metadatos de 12 px, mediante roles en rem. El texto secundario usa `--muted: #706875`; las descripciones principales usan `--text`. Títulos de sección 18 px y título de página 32 px, 28 px en tamaños reducidos. Suprimir el tracking negativo de títulos y cifras, conservando el de la marca.
- Botones principales dorados sólidos, bordes de 1 px, radio 8 px y altura mínima 44 px. Secundarios neutros, acciones de tabla discretas y cancelación reconocible en rojo. Filtros sin sombra y selección malva. Sin desplazamiento al pasar el puntero; presión `scale(.96)`, anulada con movimiento reducido.
- Contenedores con radio 12 px, acceso y diálogo de 16 px. Una superficie blanca cálida y un borde común; eliminar sombras repetidas de contenedores estáticos. Reservar elevación para acceso, diálogo, aviso flotante y menú móvil abierto, con tokens compartidos. Eliminar el relieve decorativo de la ilustración del instrumento.
- En pantallas táctiles y móvil, controles con área mínima de 44 × 44 px. Inputs de móvil de 16 px. Permitir que los grupos de acciones se ajusten al ancho disponible.

## Convenciones a seguir

El proyecto utiliza CSS sin bibliotecas: los tokens viven en `:root` y los componentes consumen clases. Ejemplo: `button()` en `public/ui.ts` genera `.button` y variantes `.secondary` o `.small`; `instrumentCard()` y `bookings()` en `public/views.ts` consumen esas mismas clases. Ampliar estos roles existentes. No añadir una hoja de overrides ni estilos inline ni copiar componentes.

## Ejecución

1. Trabajar en una copia de trabajo aislada, conservando la base y el diff revisable. No crear commits sin solicitud.
2. Ampliar en `:root` los roles de tipografía, bordes, superficies, feedback y elevación especificados. Editar las reglas de origen de cada componente y las reglas móviles que las sobrescriben.
3. Ajustar todas las variantes reales: `.button`, `.secondary`, `.small`, `.icon-button`, `.text-button`, `.danger-text`, `.filter-chip`, `.segmented button`, `.banner-button`, controles de la barra superior y acciones de diálogo.
4. Sustituir tamaños diminutos de etiquetas, tablas, estados, ayudas y metadatos por los roles de 12/13/14 px. Verificar que la marca cabe en la barra lateral y que los textos en fondos malva conservan contraste.
5. Homogeneizar las superficies existentes: `.stat-card`, `.panel`, `.instrument-card`, `.incident-card`, `.report-stat`, `.guide-card`, `.help-card`, `.login-panel` y `dialog`. No cambiar su estructura ni sus datos. Solo las tarjetas que son enlaces completos reciben feedback de hover.
6. Revisar foco, selección, hover, presión, deshabilitado y movimiento reducido. Evitar saltos de tamaño y desbordamientos a 320/390/760/1024/1440 px.
7. Actualizar únicamente la descripción visual del README y sus ocho capturas mediante el verificador de navegador existente.
8. Revisar el diff y trasladar los cambios terminados a la carpeta del usuario. Mantener el plan y la evidencia en `plans/`.

## Límites

No modificar servidor, persistencia, permisos, textos del producto, datos, HTML de vistas, rutas, filtros ni operaciones. No añadir dependencias, fuentes externas, componentes, bloques nuevos ni un rediseño de navegación. No cambiar el logotipo ni el malva/dorado institucional.

## Verificación y aceptación

- Requisitos: conservar clases, estados, acciones y contenido; comparar el diff de fuentes. La aceptación visual final pertenece al usuario.
- Consumo real: inspeccionar estilos calculados de botones, filtros, cabeceras de tabla, metadatos, tarjetas y diálogo en Firefox, incluyendo estados y tamaños móviles. No basta con contar tokens.
- Regresión: `node scripts/check.ts`, suite existente `node --test --test-isolation=none tests/*.test.ts` y `scripts/browser-check.ts` con base en memoria. Comprobar navegación, búsqueda, reserva, disponibilidad, cancelación, incidencias, informes, permisos y privacidad.
- Visual: comparar escritorio, catálogo, acceso y reserva móvil con las capturas previas; inspeccionar además los anchos intermedios y la ausencia de desbordamiento de la página. Las tablas anchas conservan su propio desplazamiento horizontal.
- Cobertura limitada: Firefox local; no equivale a certificar todos los navegadores o todas las combinaciones de contenido y perfiles. Registrar fallos y resultados reales en `plans/README.md`.
