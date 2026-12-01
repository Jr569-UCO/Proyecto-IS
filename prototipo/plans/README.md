# Mejoras visuales con Unslop

Informe histórico de la revisión anterior a la migración a React. Las evidencias describen aquella versión; la interfaz posterior y su compilación se documentan en [Arquitectura](../docs/ARQUITECTURA.md).

Orden de ejecución: [001 — Botones, tipografía, recuadros y sombras](001-botones-tipografia-superficies.md).

| Plan | Estado | Bloqueos | Fuente compartida | Base / commit de ejecución |
| --- | --- | --- | --- | --- |
| 001 | Ejecutado y verificado | Ninguno | `TOUCHES-DS`: `public/styles.css` | Base `85b831d`; sin commit solicitado |

El índice remoto de Unslop está disponible. Su helper de validación no tiene dependencias instaladas; no se ha descargado ningún paquete. Los hallazgos son del detector local y de una revisión manual acotada; no se declara un aprobado completo del canon.

## Resultado

Los tres grupos de hallazgos de severidad media del plan 001 quedan corregidos: jerarquía de botones, legibilidad y superficies/sombras. No quedan decisiones `REQUIRES-APPROVAL`. La ejecución se realizó en `/tmp/sg-cict-unslop-ui` y se trasladó a la carpeta original tras revisar el diff.

- **Fidelidad a lo pedido:** las modificaciones funcionales se limitan al CSS compartido; se actualizan también la descripción visual del README y sus ocho capturas. No se modifican TypeScript, servidor, vistas, datos, operaciones ni permisos. Se conservan el logotipo, las ilustraciones y el malva/dorado institucional.
- **Consumo del sistema visual:** Firefox confirma los estilos calculados de los controles y contenedores que realmente generan las vistas. Tipografía común de 12/13/14 px, títulos diferenciados, bordes de botones de 1 px, radios compartidos y elevación de diálogo mediante tokens. La leyenda del logotipo mantiene 9 px por su función de marca. El hover no desplaza los controles, la presión usa escala 0.96, el deshabilitado no tiene sombra y el foco de teclado resulta visible con contorno de 3 px.
- **Comprobaciones de aplicación:** `node scripts/check.ts` pasa, con su alcance habitual de sintaxis/transformación y construcción del esquema; no ejecuta `tsc`. Las 43 pruebas existentes pasan, al igual que el recorrido completo de `scripts/browser-check.ts` en Firefox. Las bases utilizadas son temporales o en memoria.
- **Comparación visual:** se inspeccionan las capturas de acceso, panel, catálogo, reservas y móvil frente a las anteriores. Se revisan adicionalmente nueve pantallas a 320, 390, 760, 1024 y 1440 px: 45 combinaciones sin desbordamiento de página ni controles comprobados menores de 44 × 44 px en móvil. Las tablas conservan su propio desplazamiento horizontal. La comprobación de contraste de texto no encuentra incidencias en esas pantallas; usa los estilos calculados y aproxima los degradados por su primera parada, por lo que no equivale a una certificación de accesibilidad.
- **Detector local, solo tipografía y superficies (C/E):** pasa de 21 avisos a 0. Es un resultado acotado del detector 1.0.3, no un aprobado completo del canon. Los avisos iniciales incluyen seis C-6, dos E-3 y trece E-8; no se contabilizan como 21 defectos independientes confirmados.

## Evidencia y límites

[Procedencia del canon](unslop-canon.json) · [Detector antes](unslop-detector-before.json) · [Detector después](unslop-detector-after.json) · [Estilos y comprobaciones en Firefox](unslop-ui-verification.json).

El helper de validación del canon sigue sin dependencias; no se ha ejecutado ni instalado. El movimiento reducido se revisa en las reglas CSS cargadas por el navegador, incluida la anulación de la escala al pulsar; esta versión de Firefox no admite su emulación mediante el comando BiDi utilizado, de modo que no se declara comprobado su comportamiento con esa preferencia activa. No se certifican otros motores ni todas las combinaciones posibles de contenido o perfil. La aceptación visual final pertenece al usuario.
