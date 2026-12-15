# Manuales de entrega — equipo 204

- [Manual técnico PDF](../entregas/ManualTecnicoEquipo204.pdf).
- [Manual de usuario PDF](../entregas/ManualUsuarioEquipo204.pdf).
- [Informe de cumplimiento y pendientes](CUMPLIMIENTO.md).

Los documentos consolidan la P2 y la implementación actual. El manual de construcción de `manual/` es un material de estudio histórico diferente; no sustituye estos entregables. La aplicación y sus comandos se ejecutan desde la raíz del repositorio.

No se declara cumplimiento total: faltan el enlace YouTrack que el usuario ha pospuesto, las evidencias reales de Scrum, las plantillas oficiales de Moodle y la auditoría humana del equipo. P4 local prescribe C++/Eclipse/CUTE y un vídeo; la diferencia con TypeScript/Node requiere resolverla con el docente. Ningún enlace, rol histórico ni firma se ha inventado.

## Editar y regenerar

`equipo.json` conserva identidad, enlaces y datos de sprints. Un valor `null` significa pendiente, no aprobación. Completarlo exige evidencia real y revisar también el texto del manual, las tablas y las gráficas; el estado automático no certifica el contenido de documentos externos.

`catalogo.py` contiene RF, RI, RNF, inferidos, HU, CU, clases y diseños de prueba. `contenido.py` contiene la redacción. `maquetacion.py` pagina tablas, repite cabeceras, añade índice, enlaces activos, marcadores y números de página. `diagramas.py` genera UML con fuentes DOT/JSON y gráficas con datos de Git. Las capturas son de Firefox con base en memoria y reloj simulado.

Dependencias editoriales de sistema: Python 3 con Pycairo, PyGObject/Pango y Matplotlib, Graphviz y Poppler (`pdfinfo`, `pdftotext`). No son dependencias de ejecución de la aplicación.

Desde la raíz del repositorio:

```bash
python3 docs/manuales/generar.py
python3 docs/manuales/validar.py
python3 docs/manuales/validar.py --estricto
```

La validación normal comprueba documentos y evidencia y enumera pendientes. El modo estricto termina con código 1 mientras queden condiciones de cierre sin resolver. El generador se niega a reutilizar resultados si cambia el código, un log o una captura. No abre la base de uso ni inicia el servidor del proyecto.

## Renovar evidencias después de cambios en código

Desde la raíz del repositorio, con las dependencias instaladas, ejecuta cada comando y comprueba su código de salida. Guarda sus salidas completas:

```bash
node --test --test-isolation=none --test-reporter=tap tests/*.test.ts > /tmp/sg-cict-entrega-tests.tap 2>&1
node node_modules/typescript/bin/tsc --noEmit > /tmp/sg-cict-entrega-typecheck.log 2>&1
node scripts/check.ts > /tmp/sg-cict-entrega-check.log 2>&1
node scripts/build.ts > /tmp/sg-cict-entrega-build.log 2>&1
```

Para el navegador, inicia Firefox en otra terminal. El directorio del perfil es exclusivo de esta comprobación:

```bash
mkdir -p /tmp/sg-cict-manuales-firefox
firefox --headless --no-remote --profile /tmp/sg-cict-manuales-firefox --remote-debugging-port 9387
```

Desde la raíz del repositorio, usa la carpeta de capturas relativa a esa ubicación:

```bash
BIDI_URL=ws://127.0.0.1:9387/session BROWSER_CAPTURE_DIR=docs/manuales/capturas node --test --test-isolation=none --test-reporter=tap scripts/browser-check.ts > /tmp/sg-cict-entrega-browser.tap 2>&1
```

Detén después ese Firefox con Ctrl+C. Solo tras confirmar que todos los comandos finalizaron con código 0, importa desde la raíz:

```bash
python3 docs/manuales/recoger_evidencias.py \
  --tests-log /tmp/sg-cict-entrega-tests.tap \
  --browser-log /tmp/sg-cict-entrega-browser.tap \
  --typecheck-log /tmp/sg-cict-entrega-typecheck.log \
  --check-log /tmp/sg-cict-entrega-check.log \
  --build-log /tmp/sg-cict-entrega-build.log
python3 docs/manuales/generar.py
python3 docs/manuales/validar.py
```

La importación registra el código 0 observado por el operador: no puede reconstruir el código de salida de un proceso pasado solo a partir de un fichero vacío de TypeScript. Las suites TAP y las confirmaciones de check/build sí se contrastan con sus salidas. `evidencias/resultados.json` conserva comandos, fecha, entorno, hashes y la lista completa de resultados. La suite contiene subpruebas y contenedores: su total TAP no es un número de escenarios independientes.

## Publicación

Los enlaces del manual fijan el commit base del código y de las pruebas. Esta revisión añade documentación y capturas en el árbol local, sin commit ni push. El equipo debe revisar la autoría, comprobar acceso del docente al repositorio privado, publicar la versión que entregue y aportar sus evidencias externas.
