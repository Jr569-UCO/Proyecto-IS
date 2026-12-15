# Pruebas y verificación

## Entorno y resultado

Última verificación realizada el **15 de diciembre de 2026**, con **Node 26.14.0**, SQLite incluido en Node y **Firefox 161.0.1**. Las salidas completas, comandos y huellas de las fuentes están en [las evidencias de entrega](manuales/evidencias/resultados.json).

- **77 resultados TAP aprobados**, sin fallos ni casos omitidos. El total incluye subpruebas y sus contenedores; no equivale a 77 escenarios independientes. Cubre dominio, contabilidad, suspensión, persistencia, migraciones, HTTP, despliegue y calendario.
- **Un recorrido adicional de navegador superado**, con operaciones reales desde los formularios, 45 combinaciones de pantalla/anchura, 16 capturas actuales y regresiones de reloj, sincronización, navegación y cierre de sesión.
- Comprobación de sintaxis, compilación React/TSX, construcción y tipos estrictos de la interfaz: correcta.

Los resultados no equivalen a cobertura completa, certificación de seguridad o pruebas de carga.

## Cómo ejecutar

Desde la raíz del repositorio:

```bash
npm ci
npm run typecheck
node scripts/check.ts
node --test --test-isolation=none tests/*.test.ts
npm run build
```

React, React DOM, esbuild y las herramientas de tipos se instalan con `npm ci`. No se utiliza un CDN. Las pruebas HTTP abren un puerto temporal en `127.0.0.1`; el entorno debe permitir conexiones locales. El resto usa SQLite en memoria o un directorio temporal que se elimina al terminar. No se cambia `data/prototipo.sqlite`.

Para un caso concreto:

```bash
node --test --test-isolation=none --test-name-pattern="Prioridad" tests/system.test.ts
```

Se usa `--test-isolation=none` para que los resultados individuales sean visibles también en este entorno. Cada prueba mantiene su propia base y su propio reloj.

## Casos importantes

| Área | Entrada o escenario | Resultado esperado |
| --- | --- | --- |
| Acceso | Contraseña incorrecta | Rechazo con mensaje de credenciales |
| Contrato | Cuenta vencida | Acceso denegado |
| Contrato de ejemplo | Reservar a las 19:00 del último día o acceder a las 23:59:59.999 | Permitido; el siguiente día se rechaza, también tras migrar una base antigua |
| Contrato editado | Abrir de nuevo una base antigua | Se conservan las fechas personalizadas y las sesiones; solo se normalizan los ejemplos originales reconocibles |
| Sesión | Ocho horas transcurridas o logout | Token ya no válido |
| Cierre de sesión | Contrato vencido o cuenta desactivada durante una sesión vigente | Logout permitido, conservando el rechazo de CSRF u origen incorrectos y el bloqueo de las demás operaciones |
| Fecha | Verano/invierno de Madrid, 30 de febrero | Desfase correcto / fecha imposible rechazada |
| Calendario | Gráfico de cinco días y fecha inicial del formulario durante cambios de hora | Fechas consecutivas de Madrid, sin omisiones ni duplicados |
| Horario | 08–20; 07:59; fin antes de inicio | Aceptar / rechazar / rechazar |
| Horas enteras | Inicio o fin con minutos distintos de `00` | Rechazo en disponibilidad y creación, también para mantenimiento y peticiones directas a la API |
| Fin de semana | Sábado o domingo de Madrid | Formulario y API rechazan experimentos y mantenimientos; fecha inicial en el siguiente día entre semana |
| Intervalos | Una termina cuando otra empieza | Compatibles |
| UCO | Repetir una reserva UCO existente | Conflicto; se conserva la primera |
| Prioridad | Externa a más de siete días | Desplazada, nueva reserva UCO y aviso solo al externo de que ha perdido su reserva y debe revisar el email; consultar disponibilidad no genera avisos |
| Límite de prioridad | Exactamente siete días o menos | Reserva externa protegida |
| Técnicos | Ambos ocupados en otros equipos | Nueva sesión rechazada |
| Sala | Dos instrumentos autónomos distintos | Reservas simultáneas permitidas |
| Transacción | Fallo SQL al insertar un aviso | Se revierten reserva y desplazamiento |
| Cancelación | 24 horas exactas / menos de 24 | Gratuita / facturable |
| HU25 y disponibilidad | Cancelar con 24 horas exactas o con un milisegundo menos | El instrumento y su técnico vuelven a estar libres; otro cliente reserva sin heredar la cancelación facturable |
| HU25 y suspensión | Cancelación tardía, sesión existente, nuevo acceso y límite exacto de 24 h | El titular recibe 403 con motivo y fecha; otro usuario conserva acceso; recuperación automática a las 24 h y cierre de sesión disponible |
| HU25 y atomicidad | Fallo al guardar el aviso o cancelación de mantenimiento | El fallo revierte cancelación y suspensión juntas; mantenimiento sin penalización |
| Propiedad | Cancelar una reserva ajena | Denegado |
| Avería | Parte sobre equipo con futuras citas | Bloqueo, citas conservadas y avisos |
| Avería | Uso que continúa tras el fin previsto, con varias citas de la misma persona | Un aviso por usuario afectado, aunque solo quede el uso prolongado |
| Reparación | Resolver solo una de dos averías | El equipo permanece bloqueado |
| Mantenimiento | Coincidir con una cita existente | Rechazo sin mover la cita |
| Mantenimiento técnico | Programar desde la vista general o una tarjeta de instrumento | Formulario de mantenimiento con el instrumento preseleccionado; reserva el instrumento y al propio técnico |
| Uso real | Técnico ajeno, inicio anticipado o fin sin inicio | Denegado |
| Informe | Sesión que cruza un cambio de mes | Solo cuenta la parte del mes seleccionado |
| Cancelación e informe | Sesión cancelada tarde | Horas previstas separadas del uso real |
| Redondeo del informe | Varias sesiones pequeñas y medias centésimas como 522 s y 3618 s | Sumar duraciones antes de redondear; 0,15 h y 1,01 h respectivamente; total igual a la suma de los conceptos publicados |
| HU23 | Facturar equipos con tarifas distintas y una cancelación tardía | Desglose por equipo, conceptos separados y total en céntimos; la cancelación gratuita queda excluida |
| HU23 y duplicados | Emitir dos veces para cliente/mes y después editar tarifas | Una factura; la consulta y el PDF conservan los importes originales |
| HU24 | Fallo al crear el aviso mensual | Se revierte también el archivo; no queda un documento parcial |
| HU24 e histórico | Reabrir seis meses después y cambiar tarifas | La factura y el informe archivado siguen conservando los datos emitidos |
| Documentos y permisos | Investigación solicita JSON/PDF de una factura o modifica una tarifa | 403; solo administración y contabilidad acceden |
| Vercel persistente | Dos conexiones mediante el cliente HTTP compilado | Comparten sesión y factura; unas credenciales rechazadas producen error sin usar una base temporal |
| Migración opcional | Copiar SQLite a una base vacía y repetir sobre el destino ocupado | Conserva reservas, sesiones y documentos; el segundo intento se rechaza sin sobrescribir |
| Privacidad | Consultar el catálogo desde cualquier perfil | Sin identidad, entidad ni motivo de quien reservó; incluye nombre del técnico o `null` para uso autónomo y conserva las marcas de permisos |
| Persistencia | Cerrar y reabrir la base | Reserva y sesión siguen presentes |
| Correos | Abrir una base con los ocho alias antiguos de ejemplo | Nuevos dominios, conservando cuentas, contraseñas, reservas y sesiones; actualización repetible |
| Correos | El correo de destino ya pertenece a otra cuenta | Se conservan ambas cuentas y sus correos; los demás alias migran y el arranque continúa |
| Correos | Crear cuentas adicionales con `@demo.local` y `@emailex.es`, cerrar y reabrir | Sus dominios, datos y sesiones no cambian |
| HTTP | CSRF incorrecto u origen diferente | 403 |
| HTTP | JSON sin campos obligatorios | 400, sin excepción interna expuesta |
| HTTP | Caracteres UTF-8 divididos entre fragmentos | Texto conservado, incluidos acentos y emoji; límite de 16 384 bytes reales |
| Archivos | Solicitar `src/`, SQLite o las capturas de referencia | 404 |
| Identidad | Solicitar el logotipo UCO | PNG válido, disponible en acceso y navegación |
| CSV | Exportar mes con consumo | Descarga con cabecera y filas esperadas |

## Revisión del navegador

El script `scripts/browser-check.ts` utiliza WebDriver BiDi y el `WebSocket` incluido en Node. Necesitas Firefox instalado; es una herramienta de verificación opcional, no una dependencia para utilizar la app.

Primera terminal (crea antes el directorio del perfil si no existe):

```bash
mkdir -p /tmp/sg-cict-firefox
firefox --headless --no-remote --profile /tmp/sg-cict-firefox --remote-debugging-port 9223
```

Segunda terminal, desde la raíz del repositorio:

```bash
node --test --test-isolation=none scripts/browser-check.ts
```

`BIDI_URL` permite indicar otra sesión BiDi. Para guardar las 16 capturas fuera del repositorio, añade por ejemplo `BROWSER_CAPTURE_DIR=/tmp/sg-cict-capturas` al comando. Las capturas usadas en los PDF de entrega se guardan en [docs/manuales/capturas](manuales/capturas).

Se crea otro servidor en un puerto aleatorio y una base en memoria. No hace falta arrancar el servidor principal. Se verifican acceso, filtros, disponibilidad, reserva, cancelación, incidencia, reparación, alta externa, informes, documentos, navegación móvil, ocultación de opciones según perfil y rechazo de cuenta vencida. El script comprueba que el navegador no haya registrado errores de JavaScript.

También comprueba búsqueda sin perder el foco, invalidación de disponibilidad al editar y representación de datos con etiquetas HTML como texto, sin ejecutarlas. Verifica el acceso centrado en móvil, la carga del favicon UCO, el rol dentro de la barra lateral y los efectos hover y glass. Recorre las nueve pantallas a 320, 390, 760, 1024 y 1440 px (45 combinaciones), comprobando ausencia de desbordamiento de página y tamaño suficiente de los controles móviles. Las tablas pueden desplazarse dentro de su propio contenedor. La sesión BiDi se cierra al finalizar; detén después Firefox con `Ctrl+C`.

Las regresiones comprueban que **Saltar al contenido** con Enter conserva la sección y enfoca el contenido, y que seleccionar la sección activa cierra el menú a 390 px. El botón **Iniciar uso** aparece al avanzar el reloj sin interacción ni petición de estado. El sondeo real de 30 segundos y el regreso desde otra pestaña reciben cambios externos sin perder el diálogo, su borrador o el foco; foco y visibilidad simultáneos producen una sola lectura. Los ticks no vuelven a descargar informes. También se verifica cerrar sesión tras vencer el contrato y acceder con otra cuenta.

### Capturas reales

- [Acceso](capturas/01-acceso.png).
- [Panel principal](capturas/02-panel.png).
- [Catálogo](capturas/03-catalogo.png).
- [Informe mensual](capturas/04-informes.png).
- [Panel móvil](capturas/05-movil.png).
- [Reserva con desplegables de horas](capturas/06-reserva.png).
- [Reserva en móvil](capturas/07-reserva-movil.png).
- [Catálogo de reservas](capturas/08-catalogo-reservas.png).

Las capturas proceden de la base de prueba y sus operaciones; no son diseños simulados ni pantallas con datos de producción.

La pasada del 5 de diciembre guardó sus ocho capturas en `/tmp/sg-cict-fixed-regression-captures`, mediante `BROWSER_CAPTURE_DIR`, conservando las capturas del repositorio.

La pasada del 15 de diciembre guardó 16 capturas en `docs/manuales/capturas`, incluyendo mantenimiento, archivo contable, suspensión, incidencias, alta externa, documentación, contacto y bandeja. La captura contable muestra la factura emitida y sus documentos archivados. Se empleó una base en memoria y un reloj simulado; los datos de uso de la aplicación no se modificaron.

## Hallazgos y correcciones durante la construcción

| Hallazgo | Causa y corrección |
| --- | --- |
| El catálogo permitía identificar a quien reservaba con perfiles internos | La respuesta exceptuaba a administración, técnicos y contabilidad. Ahora se omite la identidad de quien reserva para todos los perfiles y las acciones usan marcas booleanas. HU8 permite consultar el nombre del técnico asignado. Verificado en dominio, HTTP y navegador. |
| Una prueba de uso real no podía empezar una nueva sesión | La semilla mantenía una sesión anterior del mismo técnico en uso. La prueba cierra esa sesión antes de avanzar su reloj; se conserva la protección real del sistema. |
| El documento desbordaba a 390 px | Un texto accesible posicionado dentro de la tabla tomaba una referencia fuera del contenedor desplazable. Se posicionó el contenedor para que el contenido permanezca dentro de su área. La prueba del ancho del documento verifica la corrección. |
| Captura móvil tomada durante la transición del menú | El script espera a que el panel lateral quede fuera de pantalla antes de capturar. |

## Qué añadir antes de una entrega final

El [manual técnico de entrega](entregas/ManualTecnicoEquipo204.pdf) incorpora 36 fichas de diseño con entrada/esperado/obtenido, enlaces a su código y el catálogo completo ejecutado. Sus tablas usan un formato editorial provisional. Falta atribuir la autoría real, contrastar las plantillas de Moodle, verificar rendimiento en el entorno final y resolver las condiciones del [informe de cumplimiento](manuales/CUMPLIMIENTO.md). La colección no sustituye el trabajo individual solicitado por la asignatura.

## Verificación contable y de Turso/libSQL

`tests/accounting.test.ts` verifica tarifas, facturas, PDF, permisos, redondeo en céntimos, cancelaciones y atomicidad del archivo. `tests/remote-persistence.test.ts` ejercita el adaptador libSQL con conexiones independientes y un reloj avanzado seis meses, además de la migración opcional.

`tests/suspension.test.ts` verifica por HTTP los límites de 24 horas, el bloqueo de la sesión y de un nuevo acceso, la franja reutilizable por otro cliente, el cierre de sesión, la recuperación automática y el titular correcto cuando cancela administración. También comprueba atomicidad y mantenimiento exento. La persistencia y migración incluyen las suspensiones. El recorrido Firefox comprueba el aviso previo, la explicación permanente en el acceso y la recuperación al vencer el plazo.

La prueba del transporte HTTP usa el cliente oficial compilado y `tests/fixtures/libsql-http-server.mjs`, un servidor local de prueba que ejecuta SQL real en SQLite. Comprueba el empaquetado y las transacciones por HTTP sin credenciales de producción. No sustituye una comprobación contra una base Turso real conectada al proyecto de Vercel; esa activación se verifica con `/health` y una prueba de sesión y documento tras redesplegar.

El recorrido Firefox incluye editar una tarifa, generar una factura del mes anterior, descargar su PDF y encontrarla después de cambiar de sección. Se siguen comprobando escritorio, móvil y las 45 combinaciones de pantalla y anchura.
