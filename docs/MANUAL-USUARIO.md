# Manual de usuario

## Preparación

En una copia nueva, instala primero las dependencias con `npm ci`. Después ejecuta `node src/server.ts` desde la raíz del repositorio y abre http://localhost:4173. Escribe el correo y la contraseña en el formulario de inicio de sesión y pulsa **Acceder**. Para las pruebas locales puedes usar las cuentas de ejemplo del README; todas usan `Demo2026!`.

La aplicación muestra la hora del centro en Madrid. Los datos se guardan en una base local. Cambiar de perfil no borra reservas ni incidencias.

Las cuentas UCO y del personal interno utilizan `@uco.es`, y las externas utilizan `@emailex.es`. Al arrancar se actualizan los ocho alias antiguos de ejemplo sin borrar datos. Si el nuevo correo ya pertenece a otra cuenta, se conservan ambos correos; accede con el anterior. Las cuentas adicionales mantienen su dominio y la contraseña sigue siendo la misma.

Los contratos incluyen el día completo de Madrid. Al abrir una base antigua solo se ajustan las fechas originales reconocibles de la semilla; los contratos editados se conservan.

La pantalla actualiza las acciones horarias sin recargar y consulta los cambios del servidor cada 30 segundos y al volver a la ventana. **Saltar al contenido** mueve el foco al contenido de la sección actual. En móvil, pulsar una sección del menú lo cierra aunque ya estuviera seleccionada.

## Investigación: reservar un equipo

1. Entra con `uco@uco.es` o `externa@emailex.es`.
2. Abre **Instrumentos**. Usa el buscador y los filtros de técnica.
3. Pulsa **Reservar** en un equipo operativo.
4. Selecciona un día futuro **de lunes a viernes** y las horas en los desplegables de 24 horas. Los sábados y domingos se rechazan; el día inicial será el siguiente día entre semana. El inicio va de **08:00 a 19:00** y el fin ofrece únicamente horas posteriores, hasta las **20:00**. Solo se admiten horas enteras, como **09:00–10:00**. Escribe un motivo de al menos cinco caracteres.
5. Pulsa **Comprobar disponibilidad**. Si no hay técnico o la franja está ocupada, aparece el motivo.
6. Pulsa **Confirmar reserva**. La comprobación se repite antes de guardarla.
7. Consulta **Catálogo de reservas → Mis reservas** y tu bandeja de notificaciones.

Elige una franja distinta si aparece un conflicto. Puedes reservar instrumentos diferentes de una misma sala; el sistema comprueba por separado los técnicos cuando son necesarios.

## Catálogo de reservas

Muestra instrumento, fecha, horario, **técnico asignado**, estado y acciones permitidas. Si el equipo es autónomo, indica **No requiere técnico**. Preserva la identidad de quienes han reservado para todos los perfiles: no aparecen sus nombres, empresas ni motivos. **Todas las reservas** permite consultar la ocupación; **Mis reservas** filtra las propias. Las operaciones de cancelación y uso real siguen sujetas a sus permisos.

## Probar la prioridad UCO

Al crear la base se añade una reserva externa del microscopio para diez días después (el siguiente lunes si cae en fin de semana), de 10:00 a 12:00. Localiza su fecha en **Catálogo de reservas**. Entra como UCO y solicita esa misma franja.

Si todavía faltan más de siete días, se confirma la nueva cita y la externa pasa a **Desplazada**. Entra después con `externa@emailex.es` para ver el aviso: indica que has perdido la reserva por prioridad UCO, identifica la franja y pide revisar el email. El envío del correo se simula con esa notificación. A siete días exactos o menos, se conserva la reserva externa. Las fechas iniciales no se actualizan cada vez que arranca el servidor.

## Cancelar una reserva

En **Mis reservas**, pulsa **Cancelar** en una cita futura confirmada. El diálogo informa si es gratuita o si se registrará como facturable. Confirma para liberar la franja. Solo administración puede cancelar citas de otras personas.

No se puede cancelar una sesión ya iniciada ni una reserva que ya ha comenzado. No se realizan cobros: solo se guarda el dato para contabilidad.

## Comunicar y reparar una avería

1. Investigación, técnicos o administración abren **Incidencias → Comunicar incidencia**.
2. Seleccionan el instrumento y escriben una descripción de al menos diez caracteres.
3. Al guardar, el equipo queda averiado y se genera un aviso por persona con sesiones afectadas, incluido un uso que continúe después del fin previsto. Las citas no desaparecen.
4. Un técnico o administrador pulsa **Registrar reparación** y explica el trabajo realizado.
5. Si ya no quedan otras incidencias abiertas del equipo, vuelve a estar disponible.

La centrífuga empieza con una incidencia para que puedas probar una reparación inmediatamente.

## Personal técnico: mantenimiento y uso real

Con `tecnico@uco.es`, pulsa **Programar mantenimiento** en la vista general, en la tarjeta de cualquier instrumento o en el catálogo de reservas. La tarjeta deja seleccionado ese instrumento. Elige fecha de lunes a viernes y horas enteras mediante los mismos desplegables, dentro de 08:00–20:00. Comprueba disponibilidad y confirma. La franja debe estar libre y el mantenimiento ocupa al técnico que lo programa. También se puede programar para un aparato averiado; programarlo no equivale a repararlo ni desplaza citas existentes.

Para una reserva de experimento asignada a tu perfil, aparece **Iniciar uso** cuando llega su franja. **Finalizar uso** guarda el fin real y permite incluirla en el informe. No inventa horas ni permite elegir una fecha de cierre pasada. Si no se cierra una sesión, el instrumento/técnico sigue teniendo un uso real en curso.

Cuando el primer arranque se realiza de lunes a viernes entre 08:00 y 20:00, existe una sesión de ejemplo en curso para el primer técnico; puedes finalizarla sin esperar. En los equipos sin supervisión, el administrador registra el uso real en esta demostración.

## Administración: usuarios y contratos

En **Usuarios y contratos**, pulsa **Alta de cuenta externa**. Introduce nombre, correo, entidad, contraseña de al menos diez caracteres y fechas del contrato. Después puedes cerrar sesión y acceder con la nueva cuenta.

**Editar contrato** permite ampliar o reducir la vigencia y habilitar/deshabilitar la cuenta. Guardar invalida sus sesiones abiertas. Las cuentas con contrato vencido no pueden acceder. Si el contrato vence mientras la página está abierta, **Cerrar sesión** sigue disponible para cambiar de cuenta. La cuenta `caducado@emailex.es` permite comprobar ese caso.

## Contabilidad: informe y CSV

Entra como contabilidad o administración. Abre **Informes de consumo** y selecciona el mes. El informe agrupa persona e instrumento, separando horas reales y duración prevista de cancelaciones tardías.

Cada concepto se suma antes de redondear a dos decimales. El total suma las horas de uso y cancelación mostradas.

**Exportar CSV** descarga las mismas filas para abrirlas con una hoja de cálculo. Se utiliza punto y coma como separador. Las sesiones de ejemplo finalizadas están uno y dos días antes del primer arranque; si quedan en el mes anterior, selecciónalo. Las sesiones en curso no se cuentan hasta finalizarlas.

### HU23: tarifas y facturas por equipo

En la misma pantalla, abre **Tarifas por instrumento · Demostración**, modifica el importe por hora de un equipo y pulsa **Guardar tarifa**. Cada equipo tiene una tarifa independiente; solo contabilidad y administración pueden editarla.

Selecciona un mes ya finalizado. **Facturación por cliente** muestra los importes estimados según las horas de cada equipo. Pulsa **Generar factura** para el cliente y descarga su PDF desde el archivo. Incluye número, fecha, periodo, cliente, entidad, tarifas, horas de uso real, horas de cancelación tardía y total. Las tarifas son ejemplos, sin impuestos ni cobros automáticos.

Se emite una factura por cliente y mes cerrado. Repetir la acción devuelve el mismo documento. Editar las tarifas o los datos de la cuenta después no cambia una factura emitida. En una base nueva se incluye una sesión finalizada del mes anterior para probar este recorrido sin esperar al cierre del mes actual.

### HU24: archivo mensual y aviso a contabilidad

El primer acceso a contabilidad después del cierre archiva el informe del mes anterior y genera un aviso para el personal contable y administración. Ese aviso simula el correo; no hay un envío SMTP ni una tarea programada cuando la aplicación no recibe accesos. También puedes pulsar **Archivar informe de…** para conservar otro mes cerrado.

**Archivo de facturas e informes** muestra los documentos de todos los meses y permite descargar su PDF. Cambiar el periodo del informe actual no elimina el archivo. Los documentos conservan los datos de su emisión, aunque cambien posteriormente tarifas o cuentas.

La consulta meses después requiere conservar la base: SQLite lo hace en local y Turso/libSQL entre instancias de Vercel. Comprueba la configuración de persistencia del README; la demo temporal sin conexión no garantiza esa conservación.

### HU25: cancelaciones y disponibilidad

Una cancelación con **al menos 24 horas** es gratuita. Con **menos de 24 horas**, su duración prevista se incluye en la factura del propietario de esa reserva, aplicando la tarifa del instrumento. En ambos casos se liberan inmediatamente el instrumento y el técnico: otro usuario puede consultar disponibilidad y reservar la misma franja. La nueva reserva no hereda la penalización de la anterior.

La cancelación tardía también **suspende automáticamente la cuenta del titular durante 24 horas desde la cancelación**. Antes de confirmar se advierte de esta consecuencia. Al cancelar, el acceso muestra el motivo y la fecha y hora de finalización en Madrid; no permite volver a entrar hasta entonces. El acceso se recupera automáticamente al finalizar el plazo, siempre que la cuenta y el contrato sigan vigentes. Si administración cancela por otro usuario, la suspensión se aplica a ese titular. Los mantenimientos no generan cargo ni suspensión.

## Notificaciones y ayuda

La campana abre la bandeja del perfil actual. **Marcar todo como leído** elimina sus indicadores de novedad. Los avisos representan correos simulados; ningún mensaje se envía fuera del equipo.

**Documentación** abre la guía de implementación y sus documentos. **Contacto del centro** muestra datos ficticios identificados como tales.

## Errores frecuentes

| Mensaje o síntoma | Acción |
| --- | --- |
| No conecta con el servidor | Mantén abierta la terminal con `node src/server.ts` |
| Puerto ocupado | Cambia `PORT` o detén la instancia anterior |
| Sesión/formulario caducado | Recarga y vuelve a acceder |
| Contrato no vigente | Administración debe actualizarlo |
| No hay técnico disponible | Elige otra franja o revisa las sesiones activas |
| Instrumento averiado | Espera a que se registren todas las reparaciones |
| Franja protegida | Consulta otra hora; las reglas no permiten desplazar esa reserva |
| No aparecen nuevos ejemplos al tocar `seed.ts` | Los datos de ejemplo se insertan solo en una base vacía; reinicia la demo con copia |

## Reiniciar los datos

Detén el servidor. Ejecuta `node scripts/reset.ts --confirmar`. El script guarda una copia de la base en `data/backups/` y genera de nuevo las cuentas y fechas ficticias. Arranca otra vez y entra con un perfil. No uses esta operación sobre datos reales.
