# Decisiones y límites de la demostración

Este documento diferencia las reglas de vuestra P2 de las decisiones adoptadas para poder ejecutar un ejemplo. No registra acuerdos nuevos con el cliente.

| Tema | Decisión del prototipo | Implicación |
| --- | --- | --- |
| Estética | Referencias locales de Moodle UCO: morados oscuros, dorado, fondos lavanda y tarjetas claras | Navegación lateral morada y cabecera translúcida; controles con acabado glass más transparente y radio de 18 px, tarjetas de 28 px y diálogos de 32 px. Nombre y rol separados en el perfil. Logotipo UCO servido localmente, acceso con formulario central y panel sin eslogan |
| Tecnología | React y TypeScript para la interfaz; CSS, Node y SQLite | Migración solicitada por el usuario; conserva las reglas del servidor y no ejemplifica Eclipse/CUTE/C++ |
| Datos | SQLite local con semilla relativa al primer arranque | Persiste en local; las fechas no se desplazan automáticamente cada día |
| Demo en Vercel | Función HTTP y recursos compilados durante el build; SQLite en `/tmp` | Datos y sesiones temporales por instancia; requiere una base externa para persistencia duradera |
| Moodle, RF-02 | Cuentas UCO locales de demostración | Integración institucional pendiente |
| Correos de ejemplo | UCO y personal interno usan `@uco.es`; externos usan `@emailex.es` | Se migran los ocho alias antiguos de ejemplo al arrancar. Un destino ocupado conserva ambas cuentas sin impedir el resto; las cuentas adicionales no cambian de dominio |
| Correo, RF-14/RF-23 | Notificaciones persistentes por destinatario | Envío SMTP pendiente; ningún mensaje sale del equipo |
| Exactamente siete días, P-02 | La reserva externa queda protegida | Solo se desplaza cuando faltan estrictamente más de 168 horas |
| Prioridad, P-03 | UCO desplaza únicamente experimentos externos futuros confirmados | Nunca desplaza UCO, mantenimiento ni uso iniciado |
| Intervalos | `[inicio, fin)` | Las franjas consecutivas son compatibles |
| Horas de reserva | De lunes a viernes en Madrid; inicio y fin en horas enteras, dentro de 08:00–20:00 | Formulario y API rechazan sábados y domingos en experimentos y mantenimientos; el día inicial salta al siguiente día entre semana. El uso real mantiene la precisión del reloj |
| Antelación de cancelación | Al menos 24 horas es gratis | A 23 h 59 min se registra duración prevista facturable |
| Contrato | Debe estar vigente al acceder y cubrir el fin de la nueva reserva | Días completos de Madrid, hasta 23:59:59.999 inclusive. La migración de la semilla solo normaliza las identidades y los intervalos originales reconocibles; conserva los contratos editados |
| Sala, P-04 | Se reserva el instrumento | Se permite compartir sala usando equipos distintos |
| Mantenimiento, P-06 | Rechazar la franja incompatible | Conserva citas anteriores; no decide desplazarlas |
| Técnicos | Dos perfiles de ejemplo, disponibles de lunes a viernes 08–20 mientras no tengan otra reserva | No hay calendario de festivos, turnos, bajas ni especialidades por instrumento |
| Asignación técnica | Primer técnico activo libre por identificador | No incluye optimización de cargas |
| Equipos autónomos | El administrador puede registrar su uso real | No se asigna técnico a una reserva que no lo requiere |
| Uso real | Solo se inicia durante la franja prevista; puede finalizar después | El técnico debe cerrar la sesión; mientras tanto impide otro uso real incompatible |
| Avería | Conserva citas, bloquea nuevas reservas y genera un aviso por usuario afectado | Incluye los usos que continúan después del fin previsto; los afectados deben revisar el estado |
| Varias incidencias | Solo la última resolución devuelve el equipo a disponible | Evita liberar un aparato que todavía tiene una avería abierta |
| Informes | Solo usos finalizados; recorte al mes en Madrid; horas separadas | Se suman las sesiones antes de redondear cada concepto a dos decimales; el total suma los conceptos publicados. Las cancelaciones tardías pertenecen al mes de la sesión prevista |
| Actualización de pantalla | Reloj sincronizado con el servidor y avance cada segundo | El estado se consulta cada 30 segundos y al recuperar foco o visibilidad; las acciones horarias aparecen sin recargar |
| Cierre de sesión | Una sesión vigente puede cerrarse aunque la cuenta haya perdido acceso | Mantiene la validación del origen y del token CSRF |
| Tarifas, P-01/P-05 | No se asignan importes ni se cobran pagos | Se exportan horas para el proceso contable |
| Consulta, P-07 | Lectura del catálogo, ocupación, incidencias y contacto | No crea reservas ni modifica recursos |
| Privacidad, HU6/RF-05 y HU8 | Catálogo sin identificar a quien reserva; muestra el técnico asignado | `technicianName` muestra el técnico o `null` para usos autónomos; se omiten los identificadores personales, la entidad y el motivo. `own` y `assignedToMe` conservan las acciones permitidas |
| Registro | Solo administración crea cuentas externas | No hay autorregistro público ni recuperación de contraseña |
| Contacto | Dirección ficticia con dominio `.invalid` | Debe sustituirse por el contacto oficial |
| Idioma | Español para estudiar el ejemplo | Revisar idioma de la entrega final; la P2 menciona documentación en inglés |

## Lo que aún hace falta para una entrega o un despliegue real

La app no se integra en el portal UCO, no autentica contra Moodle, no envía correo, no gestiona turnos ni tarifas y no certifica RGPD/IPS. La documentación no se presenta como evaluación de cumplimiento. El tiempo de carga no se ha certificado bajo condiciones de producción.

Tampoco hay gestión completa del inventario, edición de todas las reservas, recuperación de contraseñas ni migraciones de esquema. Las credenciales de demostración son públicas. En local el servidor escucha solo en loopback; el despliegue de demostración en Vercel utiliza su HTTPS y almacenamiento temporal, sin persistencia compartida entre instancias.

`check.ts` verifica sintaxis, compilación React/TSX y construcción. `npm run typecheck` añade un chequeo estricto de la interfaz y los contratos compartidos; no certifica los tipos de todo el servidor. Ampliar el chequeo al backend requiere configurar también sus tipos de Node.

## Relación con la práctica 4

La P4 propone C++/Eclipse/CUTE. Este prototipo utiliza la tecnología pedida posteriormente por el usuario para aprender y explorar la implementación. La aceptación de otra tecnología en la entrega académica corresponde al profesor; el ejemplo no modifica el enunciado.
