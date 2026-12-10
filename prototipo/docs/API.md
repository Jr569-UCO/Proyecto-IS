# Operaciones HTTP

La aplicación sirve HTML y recursos en el mismo origen que `/api`. Las respuestas del sistema son JSON, salvo las descargas CSV y PDF. Todos los cambios usan `POST` con `Content-Type: application/json`, cookie de sesión y cabecera `X-CSRF-Token`. El acceso es la única operación de escritura que no necesita sesión previa.

El cuerpo JSON admite hasta 16 384 bytes. Sus fragmentos se reúnen antes de decodificar UTF-8 para conservar los caracteres multibyte recibidos en paquetes distintos.

## Rutas

| Método y ruta | Acceso | Entrada / resultado |
| --- | --- | --- |
| `GET /health` | Público | `{ "ok": true, "storage": "persistent" }`; también `local` o `temporary` según configuración |
| `POST /api/login` | Público, con límite de intentos | `email`, `password`; devuelve `user`, `csrf` y cookie |
| `GET /api/session` | Sesión vigente | Persona y token CSRF |
| `POST /api/logout` | Sesión vigente, incluso sin acceso a la cuenta | `{}`; invalida la sesión y elimina la cookie |
| `GET /api/state` | Sesión | Estado adaptado a los permisos del perfil |
| `POST /api/availability` | Investigación/admin o mantenimiento técnico | Instrumento, fecha/hora y tipo; sin mutaciones |
| `POST /api/bookings` | Investigación/admin | Reserva de experimento; devuelve `id` |
| `POST /api/bookings` con `kind=mantenimiento` | Técnico/admin | Mantenimiento; devuelve `id` |
| `POST /api/bookings/:id/cancel` | Propietario o admin | `{}`; devuelve `billable` y `suspendedUntil` (instante o `null`) |
| `POST /api/bookings/:id/start` | Técnico asignado/admin | `{}`; registra inicio real |
| `POST /api/bookings/:id/finish` | Técnico asignado/admin | `{}`; registra fin real |
| `POST /api/incidents` | Investigación/técnico/admin | `instrumentId`, `description`; devuelve `id` |
| `POST /api/incidents/:id/resolve` | Técnico/admin | `resolution` |
| `POST /api/users` | Admin | Alta externa; devuelve `id` |
| `POST /api/users/:id/contract` | Admin | Fechas del contrato y `active` booleano |
| `POST /api/notifications/read` | Sesión | `{}`; marca los avisos propios |
| `GET /api/reports?month=AAAA-MM` | Contabilidad/admin | Filas de consumo mensual |
| `GET /api/reports.csv?month=AAAA-MM` | Contabilidad/admin | Descarga CSV con separador `;` y UTF-8 |

El administrador supera las restricciones de perfil, pero respeta horario, conflictos y estados de las operaciones. No se puede alterar una reserva enviando un `userId` inventado: la identidad procede de la sesión.

Cerrar sesión sigue permitido si el contrato vence o la cuenta se desactiva mientras la sesión continúa vigente. La ruta mantiene las comprobaciones del origen y del token CSRF; no habilita ninguna otra operación sobre la cuenta.

**HU25:** cancelar un experimento con menos de 24 horas registra el cargo, libera la franja y suspende al titular durante 24 horas desde la cancelación, en una sola transacción. Exactamente 24 horas es gratuito y no suspende. El mantenimiento no genera cargo ni suspensión. Si cancela administración por otro usuario, la suspensión corresponde a ese usuario. Mientras esté suspendido, el acceso y las operaciones autenticadas devuelven **403** con `code: "ACCOUNT_SUSPENDED"`, motivo y fecha de finalización en Madrid. El cierre de sesión sigue disponible; al alcanzar `suspendedUntil` el acceso se restablece automáticamente, siempre que la cuenta y el contrato sigan vigentes.

## Reserva de ejemplo

Las fechas siguientes son ilustrativas: selecciona un día futuro y dentro del contrato.

```json
{
  "instrumentId": 4,
  "startsAt": "2026-12-10T10:00",
  "endsAt": "2026-12-10T12:00",
  "purpose": "Preparación y pesaje de muestras",
  "kind": "experimento"
}
```

Son fechas locales de Madrid, no del huso del ordenador del visitante. El servidor guarda instantes numéricos en milisegundos. La disponibilidad acepta la misma estructura; no guarda nada.

Las reservas solo se permiten **de lunes a viernes en Madrid**. El inicio y el fin deben ser **horas enteras**, con minutos `00`, dentro de **08:00–20:00** del mismo día y con el fin posterior al inicio. Por ejemplo, `09:00–10:00` de un día entre semana es válido; un sábado, domingo o `09:12–10:10` se rechaza con HTTP **400**. La regla se aplica tanto a la consulta de disponibilidad como a la creación de experimentos y mantenimientos. El registro del uso real conserva la precisión del reloj.

## Alta externa de ejemplo

```json
{
  "name": "Persona de ejemplo",
  "email": "persona@emailex.es",
  "company": "Laboratorio de ejemplo",
  "password": "ClaveDeEjemplo2026!",
  "contractStart": "2026-11-01",
  "contractEnd": "2027-11-01"
}
```

No se permite elegir otro perfil al crear una cuenta externa. La contraseña se almacena con scrypt y una sal aleatoria. No se devuelve en el estado.

Las fechas de contrato abarcan el día completo de Madrid: inicio a las 00:00 y fin a las 23:59:59.999 inclusive.

Los informes suman las duraciones de cada grupo antes de redondear las horas de uso y cancelación a dos decimales. `totalHours` suma esos dos conceptos publicados; JSON y CSV usan el mismo resultado.

## Facturación y documentos archivados

Todas estas operaciones requieren administración o contabilidad; los investigadores y demás perfiles reciben **403**.

| Ruta | Resultado |
| --- | --- |
| `GET /api/accounting?month=AAAA-MM` | Tarifas por equipo, consumo valorado del mes, archivo de todos los periodos y `canIssue` |
| `POST /api/rates/:id` | Cambia la tarifa del instrumento: `{"hourlyRate":"90.00"}`. Entre 0 y 1000000 euros/hora, con hasta dos decimales |
| `POST /api/invoices` | Emite la factura de `{"month":"2026-11","userId":2}`. **201** al crear; **200** si ya estaba emitida |
| `POST /api/monthly-reports` | Archiva `{"month":"2026-11"}` y genera el aviso de correo simulado una sola vez |
| `GET /api/documents/:id` | Instantánea JSON del documento emitido |
| `GET /api/documents/:id.pdf` | PDF descargable del mismo documento, con `Cache-Control: no-store` |

Facturas e informes solo se emiten para meses finalizados. La factura guarda el cliente, la entidad, las líneas por instrumento, las tarifas y los importes en céntimos; los cambios posteriores no la recalculan. Se redondea a céntimos cada concepto de uso y cancelación por equipo, y se suman los conceptos publicados. Las cancelaciones gratuitas, los mantenimientos y las reservas sin uso finalizado no se facturan.

El primer acceso al resumen contable tras el cierre archiva el mes anterior y notifica a los perfiles contables y de administración. No hay un proceso programado ni correo real. El archivo completo permanece consultable desde contabilidad sin depender del mes seleccionado.

`GET /health` devuelve `ok` y `storage`: `persistent` para Turso/libSQL, `local` para SQLite del equipo y `temporary` para la demo temporal de Vercel. Las variables privadas son `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`; no se devuelven en ninguna respuesta.

## Respuestas y errores

- `200`: operación o consulta correcta.
- `201`: recurso creado.
- `400`: formato, campo o regla de entrada inválidos.
- `401`: credenciales incorrectas, sesión ausente o caducada.
- `403`: perfil, contrato, suspensión, origen o token CSRF no válidos.
- `404`: recurso u operación desconocidos.
- `409`: conflicto con una reserva o con el estado del recurso.
- `413`: cuerpo superior a 16 KiB.
- `415`: tipo de contenido distinto de JSON en una escritura.
- `429`: demasiados intentos de acceso en un minuto.
- `500`: error inesperado; se registra en la terminal y no expone SQL al navegador.

Los errores tienen forma `{ "error": "Mensaje legible" }`. El formulario conserva su contenido y muestra ese mensaje.

## Recursos de identidad

`GET /assets/uco-logo.png` sirve el logotipo local de `public/images/uco-logo.png` como `image/png`, sin autenticación. Las capturas de referencia de `assets/` se usan para orientar el diseño y no se sirven como recursos de la aplicación.

## Privacidad del estado

Las reservas de `GET /api/state` preservan la identidad de quienes han reservado para todos los perfiles, incluida administración. Omiten `userId`, `technicianId`, `userName`, `company` y `purpose`. Incluyen `technicianName` con el nombre del técnico asignado, o `null` si no requieren técnico (HU8). Las marcas booleanas `own` y `assignedToMe` permiten mostrar las acciones autorizadas. El listado de cuentas se entrega solo a administración; los informes contables mantienen su acceso específico. Los avisos son siempre los del destinatario autenticado y nunca se incluyen resúmenes de contraseñas. Al desplazar una reserva externa por prioridad UCO, el aviso identifica la reserva y su franja, indica que se ha perdido y pide revisar el email; el correo se simula en la bandeja (HU13).
