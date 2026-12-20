# SG-CICT — Sistema de Gestión del Centro de Instrumentación Científico-Técnico

Aplicación web para gestionar el catálogo de instrumentos científicos, reservas por franja horaria, asignación automática de técnicos, incidencias por avería, mantenimientos, registro de uso real e informes/facturación mensual del **Centro de Instrumentación Científico-Técnico (CICT)** de la **Universidad de Córdoba (UCO)**.

Proyecto desarrollado en la asignatura **Ingeniería del Software** (2.º Grado en Ingeniería Informática, Universidad de Córdoba, curso 2026/27 — Equipo 204: José Raúl Laredo Gutiérrez, Manuel Del Caño González y Hugo Arranz Carrasco).

---

## Usuarios de demostración y contraseñas

Al arrancar por primera vez sobre una base de datos vacía, `src/seed.ts` crea automáticamente **8 cuentas de ejemplo** para probar todos los roles y reglas de negocio.

> **Contraseña común para todas las cuentas de demostración:** `Demo2026!`

| Rol (`role`) | Nombre | Correo electrónico | Contraseña | Entidad | Qué puedes probar con esta cuenta |
| --- | --- | --- | --- | --- | --- |
| `admin` (Administración) | Administración CICT | `admin@uco.es` | `Demo2026!` | CICT | Acceso completo: gestionar cuentas externas y contratos, consultar/crear reservas, programar mantenimientos, abrir/resolver incidencias, registrar uso real, editar tarifas, emitir facturas PDF y archivar informes. |
| `uco` (Investigador UCO) | Elena Martín | `uco@uco.es` | `Demo2026!` | Universidad de Córdoba | Consultar catálogo y reservas, comprobar disponibilidad, reservar y cancelar, comunicar incidencias. **Tiene prioridad UCO**: desplaza reservas externas con **más de 7 días** de antelación. |
| `externo` (Investigador externo) | Daniel Ruiz | `externa@emailex.es` | `Demo2026!` | BioNova Investigación | Consultar catálogo y reservas, reservar y cancelar, comunicar incidencias. Sus reservas a >7 días pueden ser desplazadas por UCO (recibe aviso en *Notificaciones*); a ≤7 días quedan protegidas. |
| `tecnico` (Personal técnico) | Lucía Torres | `tecnico@uco.es` | `Demo2026!` | CICT · Unidad de microscopía | Asignación automática en equipos supervisados, registrar inicio/fin de uso real (reservas asignadas y equipos autónomos), programar mantenimientos, abrir y resolver incidencias. |
| `tecnico` (Personal técnico) | Pablo Vega | `tecnico2@uco.es` | `Demo2026!` | CICT · Análisis instrumental | Mismos permisos técnicos; permite demostrar dos reservas supervisadas simultáneas y el bloqueo cuando ambos técnicos están ocupados. |
| `contable` (Contabilidad) | Carmen Gil | `contable@uco.es` | `Demo2026!` | CICT · Administración | Consultar informes mensuales de consumo, exportar CSV, editar tarifas por instrumento, generar facturas PDF inmutables y consultar/archivar informes mensuales. |
| `consulta` (Personal de consulta) | Personal de consulta | `consulta@uco.es` | `Demo2026!` | CICT | Acceso de consulta a la vista general, catálogo de instrumentos, catálogo anónimo de reservas, incidencias y contacto (puede enviar consultas al CICT y ajustar sus preferencias de avisos; no puede reservar ni modificar recursos). |
| `externo` (Contrato vencido) | Cuenta con contrato vencido | `caducado@emailex.es` | `Demo2026!` | Contrato de ejemplo | Cuenta de prueba con contrato expirado: sirve para comprobar que el sistema rechaza el acceso cuando el contrato no está vigente. |

> Si creas una cuenta externa nueva desde **Usuarios y contratos** (como `admin@uco.es`), la contraseña inicial debe tener al menos **10 caracteres** y el correo no puede estar repetido.

---

## Catálogo inicial de instrumentos

La semilla inicial (`src/seed.ts`) incluye 6 instrumentos con sus fotografías locales (`assets/instrumentos/`) y tarifas de demostración:

| ID | Código | Instrumento | Categoría | Sala | Supervisión técnica | Tarifa inicial | Estado inicial |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `MIC-001` | Microscopio electrónico | Microscopía | Sala 01 | Sí | 90,00 €/h | Disponible |
| 2 | `ESP-002` | Espectrómetro de masas | Espectrometría | Sala 02 | Sí | 120,00 €/h | Disponible |
| 3 | `CRO-003` | Cromatógrafo HPLC | Cromatografía | Sala 02 | Sí | 75,00 €/h | Disponible |
| 4 | `BAL-004` | Balanza analítica | Análisis | Sala 03 | No (autónomo) | 15,00 €/h | Disponible |
| 5 | `DIF-005` | Difractómetro de rayos X | Difracción | Sala 04 | Sí | 100,00 €/h | Disponible |
| 6 | `CEN-006` | Centrífuga refrigerada | Preparación | Sala 03 | No (autónomo) | 25,00 €/h | **Averiado** (1 incidencia abierta) |

También se precargan varias reservas de ejemplo (incluyendo una reserva externa a 10 días para probar la prioridad UCO, sesiones finalizadas del mes actual y del mes anterior para probar facturación/archivo, y una sesión `en_uso` en horario laboral para probar *Finalizar uso* de inmediato).

---

## Reglas de negocio implementadas

- **Acceso y contratos**:
  - Solo acceden cuentas activas. Para investigadores (`uco` y `externo`) se comprueba además la vigencia del contrato (`contractStart`–`contractEnd`) tanto al iniciar sesión como en cada petición autenticada.
  - Al actualizar un contrato desde administración se cierran las sesiones abiertas de esa cuenta.
- **Horarios y disponibilidad**:
  - Zona horaria fija del centro: `Europe/Madrid` (resiste cambios de horario de verano/invierno).
  - Solo se permiten reservas de **lunes a viernes**, entre **08:00 y 20:00**, en **horas enteras** y dentro del mismo día.
  - Sin límite máximo de reservas por usuario. Se reserva el instrumento concreto (dos usuarios pueden compartir sala usando equipos distintos).
  - Si el equipo requiere técnico (`needsTechnician = 1`), el sistema asigna automáticamente un técnico libre; si no hay ninguno disponible, rechaza la reserva.
- **Prioridad UCO (HU11–HU14)**:
  - Entre investigadores UCO prevalece quien reservó primero.
  - Un investigador UCO puede desplazar una reserva externa confirmada si faltan **más de 7 días** (`> 7 × 24 h`) y el equipo está disponible. Si faltan **exactamente 7 días o menos**, la reserva externa queda protegida.
  - En el catálogo de reservas, los investigadores UCO ven una etiqueta anónima (*Desplazable por prioridad UCO (>7 días)*) en las franjas externas desplazables sin revelar quién reservó.
  - La reserva desplazada pasa a estado `desplazada` y genera una notificación automática al usuario externo dentro de la misma transacción.
- **Cancelaciones y suspensión de 24 h (HU15 / HU25)**:
  - Cancelar con **24 horas o más** de antelación es gratuito y libera instrumento y técnico.
  - Cancelar un experimento con **menos de 24 horas** libera la franja, marca la cancelación como **facturable** (`billableCancellation = 1`) y **suspende la cuenta del titular durante 24 horas** (`account_suspensions`). Las reservas de mantenimiento están exentas.
  - El acceso se recupera automáticamente al vencer las 24 horas y el panel de administración muestra el estado *Suspendido 24 h* junto con la fecha de reactivación (distinguiéndolo de *Contrato pendiente*, *Contrato vencido* y *Desactivado*).
- **Incidencias, preferencias de avisos y mantenimiento (HU17–HU21)**:
  - Investigadores, técnicos y administración pueden registrar averías. El instrumento pasa a `averiado` (bloqueando nuevas reservas), se conservan las citas ya existentes, se notifica al **personal técnico y administración del CICT** (HU17) y se envía un único aviso por usuario con reserva afectada.
  - Cada usuario puede **activar o desactivar** desde *Notificaciones* los avisos sobre cambios de estado (avería/reparación) de los instrumentos que tenga reservados (HU19).
  - Un equipo solo vuelve a `disponible` cuando el personal técnico o administración resuelve **todas** sus incidencias abiertas.
  - El personal técnico puede programar mantenimientos incluso en instrumentos averiados, ocupando al técnico sin modificar ni desplazar reservas existentes.
- **Uso real, informes y facturación (HU16, HU23, HU24)**:
  - Durante la franja de una reserva confirmada de experimento, el técnico asignado (o cualquier técnico si el equipo es autónomo, y siempre administración) puede registrar el **inicio** (`en_uso`) y el **fin** (`finalizada`) del uso real.
  - Los informes mensuales prorratean automáticamente sesiones que cruzan de mes y separan horas de uso real de horas por cancelación tardía; se pueden exportar en **CSV**.
  - En **Informes de consumo** (contabilidad/administración) se pueden editar tarifas por equipo, emitir **facturas por cliente** y **archivar informes mensuales** sobre meses ya cerrados. Los documentos emitidos son **inmutables** (cambios posteriores de tarifa no alteran documentos previos) y generan **PDF descargables** sin dependencias externas.
- **Privacidad en el catálogo y detalle propio (RF-05 / HU6 / HU22)**:
  - El catálogo de reservas nunca devuelve a terceros la identidad de quien reservó ni el motivo (`userId`, `userName`, `company`, `purpose`, `technicianId` y `ownerRole` se omiten en `BookingView`).
  - Cada usuario sí consulta de forma privada el **motivo** (`ownPurposes`) y las **horas de uso real** de sus propias reservas, junto con la sala y el técnico asignado.
- **Contacto directo con el CICT (RF-29 / HU26)**:
  - La sección *Contacto del centro* incluye los datos del CICT y un formulario interactivo que registra la consulta (`contact_messages`) y la remite como aviso a las cuentas de administración con el compromiso de respuesta en un máximo de **24 horas laborables**.

---

## Arquitectura del proyecto

Aplicación full-stack en **TypeScript** con servidor HTTP nativo de Node.js (sin Express ni ORM), frontend SPA en **React 19** empaquetado con **esbuild** y persistencia en **SQLite** (`node:sqlite` en local) o **Turso / libSQL** (`@libsql/client` para despliegues persistentes en Vercel).

```text
.
├── package.json                 # Scripts npm y dependencias (react, esbuild, @libsql/client)
├── tsconfig.json                # Chequeo estático TypeScript para la interfaz React y contratos
├── vercel.json                  # Configuración de despliegue serverless y cabeceras de seguridad
├── .env.example                 # Variables de entorno opcionales para Turso/libSQL
├── assets/instrumentos/         # Fotografías locales de los 6 instrumentos
├── data/                        # Base SQLite local (prototipo.sqlite) y copias en data/backups/ (gitignored)
├── dist/                        # Salida compilada del cliente y worker libSQL (gitignored)
├── src/
│   ├── server.ts                # Servidor node:http, rutas /api/*, estáticos, seguridad y handler Vercel
│   ├── model.ts                 # Tipos compartidos (User, Instrument, BookingView, Snapshot, DomainError…)
│   ├── system.ts                # CictSystem: reglas de negocio desacopladas de HTTP/UI
│   ├── accounting.ts            # Accounting: tarifas, facturas, archivo mensual e instantáneas inmutables
│   ├── accounting-pdf.ts        # Generador PDF 1.4 autocontenido sin librerías externas
│   ├── auth.ts                  # Autenticación scrypt, tokens SHA-256, CSRF, sesiones y control de acceso
│   ├── time.ts                  # Utilidades de fecha/hora seguras para Europe/Madrid y DST
│   ├── schema.sql               # Esquema relacional SQLite (12 tablas, claves foráneas, CHECK e índices)
│   ├── database.ts              # Apertura SQLite local (WAL), orden canónico SCHEMA_TABLES y BEGIN IMMEDIATE
│   ├── libsql-database.ts       # Adaptador síncrono sobre Worker + Atomics.wait para Turso/libSQL
│   ├── libsql-worker.mjs        # Hilo worker que mantiene transacciones remotas en @libsql/client
│   ├── seed.ts                  # Datos de demostración idempotentes y migraciones suaves
│   ├── client-build.ts          # Compilación de public/app.tsx con esbuild en desarrollo y build
│   └── instrument-images.ts     # Mapa código de instrumento → ruta de imagen
├── public/
│   ├── index.html               # HTML base de la SPA
│   ├── app.tsx                  # Punto de entrada React, login, sesión, reloj sincronizado y sondeo
│   ├── context.ts               # AppContext, navegación por hash (#overview, #catalog…) y permisos UI
│   ├── pages.tsx                # Vistas: Vista general, Instrumentos, Reservas, Incidencias, Informes, Usuarios, Notificaciones y Contacto
│   ├── accounting.tsx           # Panel de facturación por cliente, tarifas editables y archivo PDF
│   ├── dialogs.tsx              # Diálogos modales nativos (<dialog>) para todas las operaciones
│   ├── components.tsx           # Iconos SVG, cabecera, insignias, botones y estados vacíos
│   ├── ui.ts                    # Formateadores de fecha/hora/moneda/roles y cálculo de días laborables
│   └── styles.css               # Hoja de estilos responsive (móvil y escritorio)
├── scripts/
│   ├── build.ts                 # Compila cliente React + worker libSQL y copia estáticos en dist/
│   ├── check.ts                 # Comprueba sintaxis TS (stripTypeScriptTypes), build cliente y esquema BD
│   ├── reset.ts                 # Reinicio seguro de datos ficticios con backup previo automático
│   ├── migrate-to-turso.ts      # Migración de SQLite local a una base Turso/libSQL vacía
│   └── browser-check.ts         # Verificación E2E real en Firefox mediante WebDriver BiDi
└── tests/
    ├── prueba-unitaria-01-vigencia-contrato.test.ts     # P4 · Prueba unitaria 1: rechazo de acceso con contrato vencido (Auth.login)
    ├── prueba-unitaria-02-prioridad-uco.test.ts         # P4 · Prueba unitaria 2: desplazamiento de reserva externa >7 días (createBooking)
    ├── prueba-unitaria-03-bloqueo-averia.test.ts        # P4 · Prueba unitaria 3: bloqueo de equipo averiado (createIncident)
    ├── prueba-unitaria-04-prorrateo-informe.test.ts     # P4 · Prueba unitaria 4: prorrateo mensual entre meses (report)
    ├── prueba-unitaria-05-facturacion-inmutable.test.ts # P4 · Prueba unitaria 5: inmutabilidad de factura ante cambio de tarifa (createInvoice)
    ├── prueba-unitaria-06-cancelacion-tardia.test.ts    # P4 · Prueba unitaria 6: facturación y suspensión 24 h por cancelación <24 h (cancelBooking)
    ├── system.test.ts           # Regresión de dominio completa
    ├── accounting.test.ts       # Regresión HTTP y dominio de contabilidad
    ├── suspension.test.ts       # Regresión HTTP de suspensión de 24 h
    ├── http.test.ts             # Endpoints HTTP, cookies, CSRF, Origin, límites JSON, UTF-8 y CSV
    ├── persistence.test.ts      # Persistencia SQLite, contratos, correos y reinicio de base de datos
    ├── remote-persistence.test.ts # Persistencia libSQL/Turso, transacciones y migración
    ├── deployment.test.ts       # Simulación del entorno de producción de Vercel (solo dist/ y ESM)
    └── ui.test.ts               # Días laborables y calendario ante cambios de hora y años bisiestos
```

### Seguridad aplicada

- Contraseñas almacenadas con `scrypt` + *salt* aleatorio de 16 bytes y comparación en tiempo constante (`timingSafeEqual`).
- Sesiones de 8 horas mediante cookie `HttpOnly; SameSite=Strict` (y `Secure` en HTTPS), guardando solo el hash SHA-256 del token en base de datos.
- Protección CSRF en todas las mutaciones (`X-CSRF-Token` + comprobación de cabecera `Origin`).
- Cabeceras `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: same-origin`.
- Límite de intentos en `/api/login` (máx. 8 intentos por minuto) y saneado de fórmulas al exportar CSV.

---

## Instalación y ejecución local

### Requisitos previos

- **Node.js 24 o superior** (utiliza `node:sqlite`, `node:test` y soporte nativo de TypeScript).

### Pasos para arrancar

```bash
# 1. Instalar dependencias (React, esbuild, @libsql/client, TypeScript)
npm install

# 2. Arrancar el servidor (por defecto en http://localhost:4173)
npm start
# Alternativa directa sin npm:
node src/server.ts
```

Abre `http://localhost:4173` en el navegador e inicia sesión con cualquiera de las cuentas de la tabla superior.

### Comandos útiles

| Comando | Alternativa con `node` | Descripción |
| --- | --- | --- |
| `npm start` | `node src/server.ts` | Inicia el servidor en `http://127.0.0.1:4173` (configurable con `PORT` y `CICT_DB`). |
| `npm run dev` | `node --watch src/server.ts` | Arranca el servidor con reinicio automático al editar código. |
| `npm run build` | `node scripts/build.ts` | Compila la interfaz React y el worker libSQL en `dist/`. |
| `npm test` | `node --test --test-isolation=none tests/*.test.ts` | Ejecuta toda la suite de pruebas unitarias y de integración (`90` pruebas). |
| — | `node --test --test-isolation=none tests/prueba-unitaria-*.test.ts` | Ejecuta únicamente las 6 pruebas unitarias individuales de la Práctica 4. |
| `npm run typecheck` | `./node_modules/.bin/tsc --noEmit` | Verifica los tipos TypeScript de la interfaz React y contratos compartidos. |
| `npm run check` | `node scripts/check.ts` | Comprueba sintaxis TS en los módulos, build cliente y carga del esquema. |
| `npm run test:browser` | `node --test --test-isolation=none scripts/browser-check.ts` | Ejecuta la verificación E2E en Firefox (requiere sesión WebDriver BiDi en `BIDI_URL`, por defecto `ws://127.0.0.1:9223/session`). |
| — | `node scripts/reset.ts --confirmar` | Detén primero el servidor; crea copia en `data/backups/` y restaura los datos de demostración. |

---

## Ejecución de las pruebas unitarias (Práctica 4)

Las **6 pruebas unitarias individuales** siguen el criterio de la Práctica 4 (*Arrange → Act → Assert*, una única funcionalidad no trivial, un único supuesto y un único aserto por archivo) y utilizan bases SQLite en memoria, por lo que no modifican los datos locales de `data/`.

### Ejecutar las 6 pruebas unitarias a la vez

Desde la raíz del proyecto (requiere **Node.js 24+**):

```bash
node --test --test-isolation=none tests/prueba-unitaria-*.test.ts
```

### Ejecutar cada prueba unitaria de forma individual

```bash
# PU-01 · Auth.login(): rechazo de acceso con contrato externo vencido
node --test tests/prueba-unitaria-01-vigencia-contrato.test.ts

# PU-02 · CictSystem.createBooking(): desplazamiento de reserva externa >7 días por prioridad UCO
node --test tests/prueba-unitaria-02-prioridad-uco.test.ts

# PU-03 · CictSystem.createIncident(): bloqueo de instrumento averiado frente a nuevas reservas
node --test tests/prueba-unitaria-03-bloqueo-averia.test.ts

# PU-04 · CictSystem.report(): prorrateo exacto de horas reales al cruzar cambio de mes
node --test tests/prueba-unitaria-04-prorrateo-informe.test.ts

# PU-05 · Accounting.createInvoice(): inmutabilidad de factura emitida tras cambiar tarifas
node --test tests/prueba-unitaria-05-facturacion-inmutable.test.ts

# PU-06 · CictSystem.cancelBooking(): facturación y suspensión de 24 h por cancelación <24 h
node --test tests/prueba-unitaria-06-cancelacion-tardia.test.ts
```

### Ejecutar la suite completa y exportar resultados en formato TAP

```bash
# Suite completa (6 pruebas unitarias P4 + regresión de dominio, HTTP, persistencia, UI y Vercel)
npm test
# Alternativa directa sin npm:
node --test --test-isolation=none tests/*.test.ts

# Exportar resultados detallados en formato TAP
node --test --test-isolation=none --test-reporter=tap tests/*.test.ts
```

---

## Despliegue en Vercel y persistencia remota (Turso)

El proyecto está preparado para desplegarse en Vercel mediante `vercel.json`:

- **Sin variables de Turso**: en Vercel usa una base SQLite temporal en el directorio temporal de la instancia (los datos se reinician al reciclar la instancia).
- **Con persistencia real (Turso / libSQL)**:
  1. Configura `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` (consulta `.env.example`).
  2. Opcionalmente, migra tu base local a una base Turso vacía conservando IDs, sesiones y documentos:
     ```bash
     node --env-file=.env.local scripts/migrate-to-turso.ts
     ```
  3. Para probar en local contra Turso:
     ```bash
     node --env-file=.env.local src/server.ts
     ```

---

## Endpoints principales de la API

Todas las mutaciones (`POST`) autenticadas requieren cookie de sesión (`cict_session`), cabecera `Content-Type: application/json` y `X-CSRF-Token`.

- **Estado y sesión**: `GET /health`, `POST /api/login`, `POST /api/logout`, `GET /api/session`, `GET /api/state`.
- **Reservas y uso real**: `POST /api/availability`, `POST /api/bookings`, `POST /api/bookings/:id/cancel`, `POST /api/bookings/:id/start`, `POST /api/bookings/:id/finish`.
- **Incidencias**: `POST /api/incidents`, `POST /api/incidents/:id/resolve`.
- **Usuarios, avisos y contacto**: `POST /api/users`, `POST /api/users/:id/contract`, `POST /api/notifications/read`, `POST /api/notifications/preferences`, `POST /api/contact`.
- **Informes y contabilidad**: `GET /api/reports?month=AAAA-MM`, `GET /api/reports.csv?month=AAAA-MM`, `GET /api/accounting?month=AAAA-MM`, `POST /api/rates/:id`, `POST /api/invoices`, `POST /api/monthly-reports`, `GET /api/documents/:id`, `GET /api/documents/:id.pdf`.

---

## Alcance de la demostración

- El envío de correos electrónicos (desplazamientos por prioridad UCO, averías a afectados y al personal del CICT, reparaciones, cancelaciones, consultas de contacto a administración e informes archivados) se simula almacenando los avisos en la **bandeja de Notificaciones** dentro de la aplicación.
- La autenticación institucional de Moodle UCO se representa mediante las cuentas `@uco.es` precargadas en la base de datos local.
- Los datos de contacto mostrados en la sección *Contacto del centro* y las tarifas por instrumento son valores de demostración.
