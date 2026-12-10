# SG-CICT · Prototipo para aprender

Aplicación web funcional del Sistema de Gestión del Centro de Instrumentación Científico-Técnico: **React, TypeScript y CSS en la interfaz; Node.js y SQLite en el servidor**. Todo el trabajo está contenido en esta carpeta. Los datos son ficticios.

## Arranque en un minuto

Necesitas **Node.js 24.x** y npm para instalar las dependencias de una copia nueva. También se ha verificado la ejecución directa con Node 26.13.1. React y sus dependencias se sirven desde tu propio servidor; no se utiliza un CDN ni un servidor SQL externo. En esta carpeta las dependencias ya están instaladas.

Desde la raíz del repositorio:

```bash
cd prototipo
npm ci                 # Solo al preparar una copia nueva
node src/server.ts
```

Abre **http://localhost:4173**. El primer arranque crea y rellena `data/prototipo.sqlite`. Detén el proceso con `Ctrl+C`. Debes mantener la terminal abierta mientras utilizas la aplicación. Abre la URL del servidor, no `public/index.html` directamente.

Si tienes npm, `npm start` ejecuta el mismo comando. Para reiniciar automáticamente el servidor al editar el código del servidor: `node --watch src/server.ts`.

El servidor compila automáticamente React/TSX con esbuild al arrancar. Tras editar componentes (`public/*.tsx`) o utilidades de la interfaz, reinicia el servidor y recarga. Los cambios de HTML y CSS se leen al recargar. `npm run build` también permite generar los recursos en `dist/`; la aplicación necesita la API Node para acceder a las reservas y SQLite.

## Desplegar la demo en Vercel

1. Sube estos cambios al repositorio que has conectado a Vercel.
2. En **Settings → Build and Deployment**, configura **Root Directory: `prototipo`** si has importado el repositorio completo. Si el repositorio contiene directamente esta aplicación, usa su raíz.
3. La configuración de [vercel.json](vercel.json) selecciona el preset **Node**, ejecuta **`npm run build`** y publica los recursos de **`dist`**. El servidor sigue siendo necesario: no publiques solo esa carpeta como una web estática.
4. Vuelve a desplegar. Comprueba **`/health`** y entra con una de las cuentas de ejemplo indicadas debajo.

No necesitas variables de entorno para probar la demo. Vercel establece `VERCEL=1` automáticamente y `package.json` fija Node **24.x**. Elimina cualquier valor anterior de `CICT_DB` que apunte al directorio del proyecto; por defecto se utiliza `/tmp/sg-cict/prototipo.sqlite`. No configures un comando de arranque: Vercel importa la función HTTP exportada por `src/server.ts`.

La interfaz se compila durante el build y se sirve desde `dist/`, sin compilar React al arrancar la función. La API reconoce HTTPS a través de la cabecera de Vercel, permite los formularios del mismo origen y añade `Secure` a las cookies HTTPS. El esquema y los manuales se incluyen en la función; la base local y las copias de seguridad quedan excluidas.

**Persistencia de la demo:** Vercel tiene un sistema de archivos de solo lectura y permite escribir en `/tmp`, que es temporal y propio de cada instancia ([documentación de Vercel](https://vercel.com/docs/functions/runtimes)). Las reservas, incidencias y sesiones se conservan mientras siga disponible esa instancia; pueden desaparecer al reiniciar, desplegar o escalar, y no se comparten entre instancias. Si se pierde la sesión, vuelve a entrar con una cuenta de ejemplo. Para conservar datos de varios usuarios de forma duradera hace falta conectar una base externa y adaptar la persistencia. En local, SQLite sigue guardándose en `data/`.

## Perfiles de ejemplo

Todas estas cuentas utilizan la contraseña **`Demo2026!`**. Son credenciales públicas de demostración.

Las cuentas UCO y del personal interno del CICT usan `@uco.es`; las externas usan `@emailex.es`. Al arrancar, se actualizan los ocho alias antiguos de ejemplo con `@demo.local`. Si un destino ya está ocupado, ambas cuentas conservan sus correos y se continúa con los demás. Las cuentas adicionales mantienen su dominio, sus datos y sus sesiones.

Los contratos de ejemplo abarcan días completos de Madrid. En bases anteriores solo se normalizan los intervalos originales de las cuentas de la semilla reconocibles; los contratos editados se conservan.

| Correo | Perfil | Qué probar |
| --- | --- | --- |
| `admin@uco.es` | Administración | Todas las pantallas, altas y contratos |
| `uco@uco.es` | Investigación UCO | Reservas, prioridad y avisos |
| `externa@emailex.es` | Investigación externa | Reservas y protección de citas |
| `tecnico@uco.es` | Personal técnico | Mantenimiento, reparación y uso real |
| `tecnico2@uco.es` | Segundo técnico | Disponibilidad y asignación automática |
| `contable@uco.es` | Contabilidad | Informe mensual y exportación CSV |
| `consulta@uco.es` | Personal de consulta | Catálogo y ocupación, sin modificar recursos |
| `caducado@emailex.es` | Contrato vencido | Rechazo del acceso |

Para acceder, escribe el correo y la contraseña en el formulario de inicio de sesión y pulsa **Acceder**. Las cuentas de ejemplo se documentan aquí para realizar las pruebas locales.

## Vista del resultado

Interfaz React con navegación lateral en morado oscuro, nombre y rol en líneas separadas con más espacio, cabecera translúcida y contenido sobre superficies claras. Usa morados profundos, el logotipo suministrado y un dorado más oscuro en las acciones principales. Botones, filtros, pestañas e iconos comparten un acabado glass más transparente, con reflejos, desenfoque y bordes iluminados. Los recuadros usan radios de 28 px, los diálogos de 32 px y los controles de 18 px; los efectos hover respetan la preferencia de movimiento reducido. El acceso sigue la referencia Moodle y muestra solo el logotipo y el formulario sobre el fondo institucional. El panel comienza directamente con el resumen y las reservas, sin bienvenida ni eslogan. El favicon reutiliza el emblema UCO.

[Panel de escritorio](docs/capturas/02-panel.png) · [Catálogo](docs/capturas/03-catalogo.png) · [Vista móvil](docs/capturas/05-movil.png) · [Reserva por horas](docs/capturas/06-reserva.png) · [Reserva en móvil](docs/capturas/07-reserva-movil.png) · [Catálogo de reservas](docs/capturas/08-catalogo-reservas.png)

## Qué puedes hacer

- Consultar el catálogo, buscar por técnica/nombre/código y ver la ocupación.
- Consultar el **Catálogo de reservas** con el nombre del técnico asignado, sin identificar a quienes han reservado, con filtros de estado y reservas propias.
- Crear reservas de lunes a viernes de 08:00 a 20:00, con asignación automática de técnico.
- Verificar disponibilidad antes de reservar. El servidor vuelve a comprobarla al confirmar.
- Aplicar prioridad UCO sobre reservas externas a más de siete días; el externo recibe un aviso de pérdida de la reserva que pide revisar el email, simulado en la bandeja.
- Cancelar; distinguir cancelaciones gratuitas y tardías facturables.
- Abrir incidencias, bloquear equipos, notificar afectados y registrar reparaciones.
- Programar mantenimientos desde la vista general, las tarjetas de instrumentos o el catálogo de reservas con un perfil técnico o de administración, sin desplazar citas existentes.
- Registrar comienzo y fin del uso real, con permisos técnicos.
- Consultar consumo mensual por cliente/instrumento y descargarlo como CSV.
- Crear cuentas externas, editar contratos, cerrar sesiones y leer notificaciones.
- Consultar desde la propia web la guía y los documentos de implementación.

El navegador muestra el resultado; **las comprobaciones importantes se ejecutan en el servidor**. En local, SQLite conserva los cambios al recargar o reiniciar; en Vercel se aplica la persistencia temporal descrita arriba.

## Cómo estudiar el proyecto

1. [Guía de lectura del código](docs/GUIA-CODIGO.md): sigue un clic hasta su persistencia.
2. [Arquitectura](docs/ARQUITECTURA.md): módulos, modelo y responsabilidades.
3. [Manual de usuario](docs/MANUAL-USUARIO.md): recorridos y ejemplos completos.
4. [API](docs/API.md): operaciones HTTP y permisos.
5. [Requisitos](docs/REQUISITOS.md): correspondencia con la P2.
6. [Decisiones](docs/DECISIONES.md): reglas ambiguas y alcance de la demostración.
7. [Pruebas](docs/PRUEBAS.md): cómo ejecutar y ampliar la verificación.
8. [Plan de trabajo](docs/PLAN-TRABAJO.md): propuesta de reparto y sprints.

## Verificación

```bash
npm run typecheck
node scripts/check.ts
node --test --test-isolation=none tests/*.test.ts
npm run build
```

`typecheck` comprueba estrictamente los tipos de la interfaz React y los contratos compartidos. `check.ts` comprueba sintaxis del servidor y las pruebas, compila React/TSX y construye el esquema; no comprueba estáticamente todo el servidor. Las pruebas usan bases temporales/en memoria y no cambian los datos de tu aplicación. Las pruebas HTTP necesitan abrir puertos locales temporales.

`tests/deployment.test.ts` comprueba la exportación HTTP y ejecuta una copia compilada en un directorio sin permisos de escritura, sin fuentes React ni esbuild. Verifica los recursos, SQLite temporal, el inicio de sesión HTTPS, las cookies, CSRF y las operaciones de la API. Es una simulación local del entorno de la función; el despliegue en la cuenta de Vercel se comprueba después con `/health` y el formulario de acceso.

## Datos y configuración

- `PORT=4300 node src/server.ts`: cambiar el puerto en Linux/macOS.
- `CICT_DB=/tmp/otra-demo.sqlite node src/server.ts`: usar otra base.
- En PowerShell: `$env:PORT = '4300'`, después `node src/server.ts`.
- Con `node src/server.ts` escucha en `127.0.0.1`; en Vercel la plataforma gestiona las peticiones y el puerto.
- Las fechas se interpretan en `Europe/Madrid`, también en verano.
- Las cuentas y equipos de ejemplo se insertan solo si la base está vacía.
- Para reiniciar la demostración, detén el servidor y ejecuta `node scripts/reset.ts --confirmar`. Se genera antes una copia de seguridad.

Los archivos SQLite y sus copias no se incluyen en Git. El código, el esquema y los datos iniciales sí permiten reproducir el entorno.

## Alcance honesto

El acceso institucional se simula con cuentas locales: **no se conecta a Moodle**. Los correos se representan mediante la bandeja de notificaciones: **no se envían mensajes reales**. El despliegue institucional, tarifas, cobros, calendario laboral de técnicos y validación normativa requieren trabajo adicional. Consulta [las decisiones](docs/DECISIONES.md).

La documentación está en español para estudiar el ejemplo. No se presenta como memoria final ni sustituye las plantillas de Moodle, el trabajo semanal del equipo o el formato/idioma que exija el profesor.

## Fuentes

- [P2 del equipo](../docs/entregas/P2_equipo204.pdf): requisitos RF-01 a RF-30 y puntos P-01 a P-09.
- [Enunciado P4](../docs/enunciados/p4-enunciado.pdf) y [diapositivas 2026/27](../docs/enunciados/p4-diapositivas.pdf).
- [Node: ejecución de TypeScript](https://nodejs.org/api/typescript.html), [SQLite](https://nodejs.org/api/sqlite.html), [criptografía](https://nodejs.org/api/crypto.html) y [pruebas](https://nodejs.org/api/test.html).

La interfaz utiliza React y React DOM; esbuild compila TSX y agrupa las dependencias al arrancar. El servidor utiliza los módulos incluidos en Node. Los recursos visuales son locales y no se cargan tipografías, scripts, imágenes ni servicios desde terceros. Consulta también [la integración de React en proyectos existentes](https://react.dev/learn/add-react-to-an-existing-project).
