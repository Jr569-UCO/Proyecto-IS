# Arquitectura del SG-CICT

## Objetivo

Mostrar una implementación pequeña pero funcional de los recorridos de la P2. Se utiliza una sola aplicación local para que puedas seguir las reglas sin configurar varios servidores.

```mermaid
flowchart LR
  A[Componentes React y CSS] --> B[app.tsx: estado e interacción]
  B -->|HTTP y JSON| C[server.ts: sesión y rutas]
  C --> D[system.ts: reglas y permisos]
  C --> E[auth.ts: acceso y sesiones]
  D --> F[SQLite]
  E --> F
```

## Mapa de carpetas

```text
proyecto-git/              Raíz del repositorio y de la aplicación
├── public/                Pantallas y recursos del navegador
│   ├── index.html         Documento de entrada
│   ├── styles.css         Sistema visual y adaptación a móvil
│   ├── app.tsx            Montaje React, sesión, navegación y peticiones
│   ├── pages.tsx          Nueve pantallas como componentes React
│   ├── dialogs.tsx        Formularios, validación de interfaz y diálogos
│   ├── components.tsx     Botones, iconos, etiquetas y componentes compartidos
│   ├── context.ts         Estado compartido y permisos de presentación
│   ├── ui.ts              Formatos, desplazamiento de días de calendario y estados
│   ├── images/uco-logo.png Logotipo UCO suministrado, utilizado en la identidad
│   └── favicon.svg        Identidad visual local
├── src/
│   ├── server.ts          Arranque, HTTP, recursos públicos y exportación
│   ├── client-build.ts    Compilación local de React/TSX con esbuild
│   ├── system.ts          Operaciones completas del sistema
│   ├── auth.ts            Contraseñas, acceso y sesiones
│   ├── time.ts            Fechas de Madrid e intervalos
│   ├── database.ts        Conexión y transacciones
│   ├── schema.sql         Tablas, restricciones e índices
│   ├── seed.ts            Datos ficticios iniciales
│   └── model.ts           Tipos compartidos y errores de dominio
├── tests/                 Pruebas del sistema y de HTTP
├── scripts/               Comprobación, reinicio y revisión del navegador
├── docs/                  Documentación
└── data/                  Base local generada, excluida de Git
```

## Por qué estas divisiones

`CictSystem` expone operaciones como `createBooking`, `cancelBooking` y `resolveIncident`. Sus llamadores no necesitan reproducir los pasos internos de validación, asignación, persistencia y avisos. Es el módulo donde se concentran esas reglas.

El constructor recibe la base y una función `now`. Las pruebas pueden usar una base en memoria y un reloj fijo, mientras que el servidor usa la hora real. No hace falta simular clics para comprobar una regla de prioridad.

`server.ts` interpreta HTTP y devuelve JSON o archivos públicos. Reúne los fragmentos del cuerpo antes de decodificar UTF-8 y limita su tamaño en bytes. `createApplication` devuelve tanto el servidor local como su función HTTP; la exportación por defecto inicializa y reutiliza una aplicación cuando Vercel entrega la primera petición. Importar el módulo no abre un puerto ni crea una base. `client-build.ts` genera en memoria un módulo JavaScript con React y los componentes de la interfaz; no expone TSX ni `node_modules`. En Vercel se leen los recursos previamente compilados en `dist/`. `app.tsx` usa `createRoot`, estado y efectos de React para gestionar sesión, navegación y peticiones. `pages.tsx` representa las pantallas y `dialogs.tsx` sus formularios, con componentes compartidos de `components.tsx`. React representa los datos de las personas como texto, sin construir HTML con `innerHTML`. `ui.ts` comparte formatos y desplazamientos por días del calendario de Madrid, sin asumir que todos duran 24 horas.

`context.ts` comparte el estado de la sesión, filtros y acciones. Las respuestas de informes antiguos se ignoran al cambiar de mes o pantalla; editar una reserva invalida el resultado previo de disponibilidad. `tsconfig.json` comprueba los tipos de la interfaz y los contratos compartidos. Los permisos efectivos siguen comprobándose en el servidor.

La interfaz hace avanzar cada segundo un reloj basado en la hora recibida del servidor y el tiempo monotónico del navegador. Consulta el estado cada 30 segundos mientras está visible y al recuperar foco o visibilidad. Las lecturas de estado se coordinan para evitar solapamientos y las respuestas de una sesión anterior se descartan al cambiar de cuenta. Los formularios abiertos conservan su contenido durante esas actualizaciones.

## Un recorrido completo: reservar

1. `OperationDialog` y `BookingFields` muestran el formulario con fecha y horas de Madrid.
2. `bookingInput` transforma sus campos en un `BookingInput`.
3. `api` envía JSON a `POST /api/bookings`, con cookie de sesión y token CSRF.
4. La ruta obtiene la persona autenticada de `Auth.session`; no acepta una identidad elegida por el navegador.
5. `createBooking` abre `BEGIN IMMEDIATE` y ejecuta `plan`.
6. `plan` verifica permisos, contrato, horario, estado del instrumento, citas incompatibles, prioridad y disponibilidad de técnicos.
7. Si procede, marca reservas externas como desplazadas y registra sus avisos.
8. Inserta la nueva reserva, su confirmación y la actividad.
9. Se confirma la transacción. Cualquier excepción revierte todos los cambios.
10. El navegador vuelve a obtener el estado y representa el resultado.

Comprobar disponibilidad es informativo. Confirmar siempre vuelve a validar: otro usuario puede haber reservado entre ambos pasos.

## Modelo de datos

| Tabla | Responsabilidad |
| --- | --- |
| `users` | Persona, perfil, entidad, contrato y resumen de contraseña |
| `instruments` | Equipo, sala, técnica, necesidad de supervisión y averías |
| `bookings` | Intervalo previsto, técnico, tipo, estado, uso real y cancelación |
| `account_suspensions` | Suspensión temporal del titular por cancelación tardía; vencimiento y momento de aplicación |
| `instrument_rates` | Tarifa de demostración por instrumento, en céntimos por hora |
| `accounting_documents` | Facturas e informes emitidos, con instantáneas de clientes, líneas, tarifas e importes |
| `incidents` | Avería, apertura, resolución y fecha de reparación |
| `notifications` | Bandeja que representa las notificaciones por correo |
| `sessions` | Resumen del token, persona, CSRF y caducidad |
| `activity` | Eventos del recorrido para el panel de actividad |

La sala se almacena como texto del instrumento: no se reserva ni se convierte en recurso exclusivo. Contrato y cliente se representan con campos de la cuenta, suficientes para este ejemplo. En un sistema con varios contratos y facturación jurídica se separarían esas entidades.

## Facturación y persistencia compartida

`accounting.ts` aplica las tarifas por instrumento al informe de consumo, separa uso real y cancelación tardía y emite una factura por cliente y mes cerrado. Los importes se calculan y guardan en céntimos. `accounting-pdf.ts` genera el PDF paginado a partir de la instantánea emitida, sin recalcularla desde las tarifas actuales.

El archivo de informes también conserva una instantánea. Emitir el documento y crear los avisos mensuales forma una sola transacción; repetir la petición no duplica documentos ni notificaciones. El primer acceso contable tras el cierre archiva el mes anterior. Este mecanismo simula el correo, sin una tarea programada cuando no hay accesos.

Con `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`, `libsql-database.ts` utiliza la base compartida Turso/libSQL. El cliente HTTP trabaja en `libsql-worker.mjs`; el adaptador mantiene las operaciones síncronas de SQLite usadas por el dominio y conserva una única transacción remota entre `BEGIN IMMEDIATE` y `COMMIT` o `ROLLBACK`. No hay réplica local de los datos. Como el resto del backend síncrono del prototipo, una operación de base bloquea el procesamiento de esa instancia mientras espera; no se presenta como arquitectura validada para altas cargas.

El build empaqueta el cliente HTTP en `dist/server/libsql-worker.mjs`, incluido en la función de Vercel. No se recompila ni se descarga una dependencia al atender peticiones. Si se configura la conexión remota y falla, no se usa una base temporal alternativa. Sin configuración externa se mantiene SQLite local o la demo temporal de Vercel; `/health` identifica el modo activo.

La semilla crea cuentas y equipos solo en una base vacía. En bases existentes migra únicamente los ocho alias antiguos conocidos y normaliza los contratos originales reconocibles a días completos de Madrid. Los destinos de correo ocupados se conservan sin bloquear otras migraciones; no se cambian los dominios de las cuentas adicionales ni los contratos editados.

## Estados

Una reserva pasa de `confirmada` a `cancelada`, `desplazada` o `en_uso`; de `en_uso` pasa a `finalizada`. Cancelación y desplazamiento liberan el intervalo. No hay una ruta para cambiar arbitrariamente de estado.

La cancelación de un experimento con menos de 24 horas guarda el cargo y una suspensión del titular hasta el instante de cancelación más 24 horas. La cancelación, suspensión y notificación se confirman o revierten juntas. `auth.ts` consulta el vencimiento al autenticar cada petición y al iniciar sesión; el plazo se extingue por comparación con el reloj, sin tareas programadas y sin cambiar `users.active`.

El equipo tiene estado persistente `disponible` o `averiado`. El mantenimiento es una reserva temporal. Su presentación «En mantenimiento» se calcula para el momento actual; programar trabajo futuro no bloquea todos los días del calendario.

## Concurrencia y persistencia

Las operaciones de negocio son síncronas dentro de una transacción. SQLite permite un escritor; `BEGIN IMMEDIATE` adquiere esa posición antes de comprobar e insertar. La misma operación no puede aceptar dos reservas incompatibles mediante una carrera entre dos peticiones. La base utiliza claves externas, restricciones, índices, modo WAL y espera limitada de bloqueo.

Es un diseño local y de volumen pequeño. `DatabaseSync` y `scryptSync` bloquean el proceso mientras trabajan. Una aplicación desplegada para muchos usuarios necesitaría revisar la concurrencia, el coste de autenticación y la organización de la persistencia.

Sin las variables de Turso, la demostración en Vercel crea SQLite en `/tmp/sg-cict/prototipo.sqlite` y reutiliza la conexión durante la vida de la instancia. Ese almacenamiento es temporal y no se comparte entre instancias: también las sesiones pueden perderse. Para conservarlas entre instancias se activa la conexión Turso/libSQL descrita arriba. El esquema se empaqueta con la función, mientras que los archivos SQLite locales se excluyen del despliegue.

## Navegador y TypeScript

React representa toda la interfaz mediante componentes TSX. En local, esbuild compila `public/app.tsx` y sus dependencias al arrancar, elimina los tipos y agrupa React y React DOM en un módulo servido desde `/assets/app.js`. En Vercel, `npm run build` realiza esa compilación durante el despliegue y publica `dist/`; el servidor lee el resultado sin cargar esbuild. El navegador no recibe TSX ni código del servidor. El documento HTML se conserva como punto de entrada y el CSS define el sistema visual.

`npm ci` instala las versiones fijadas en `package-lock.json`. `npm run typecheck` comprueba estrictamente los tipos de la interfaz y del modelo compartido; `npm run build` genera una copia de los recursos en `dist/`. El servidor mantiene el arranque con `node src/server.ts` y necesita sus dependencias locales instaladas. Su TypeScript utiliza la eliminación de tipos de Node; el chequeo estático no cubre todo el backend.

## Controles incluidos

Contraseñas con scrypt y sal aleatoria; cookies `HttpOnly` y `SameSite=Strict`; sesiones con caducidad; validación del origen y token CSRF en cambios; consultas preparadas; límites de campos/cuerpo; escape de contenido; política CSP; recursos públicos en lista cerrada; catálogo que preserva la identidad de quien reserva y muestra el nombre del técnico asignado, con marcas de propiedad y asignación técnica calculadas en el servidor.

Estos controles no equivalen a certificar seguridad de producción ni cumplimiento normativo. El prototipo utiliza HTTP en loopback en local y HTTPS gestionado por Vercel al desplegar la demo. Solo en Vercel se confía en `X-Forwarded-Proto` para reconocer HTTPS; la validación del origen sigue activa y las cookies HTTPS añaden `Secure`. Las cuentas son públicas y ficticias.
