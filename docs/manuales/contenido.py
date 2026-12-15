"""Memorias consolidadas. Datos técnicos obtenidos del código y de P2_equipo204.pdf."""
from pathlib import Path
from catalogo import RF, RI, RNF, INFERIDOS, HU, CU, CLASES, PRUEBAS

def documents(e,evidence,here):
    tech=[];user=[];active=tech
    def chapter(ident,title):active.append({'kind':'chapter','id':ident,'title':title})
    def p(text):active.append({'kind':'p','text':text})
    def h(text):active.append({'kind':'h','text':text})
    def table(headers,rows,widths=None,size=8.7):active.append({'kind':'table','headers':headers,'rows':rows,'widths':widths,'size':size})
    def url(label,link):active.append({'kind':'url','label':label,'url':link})
    def fig(name,caption,height=440):active.append({'kind':'figure','path':here/'figuras'/(name+'.png'),'caption':caption,'maxheight':height})
    def capture(name,caption,height=400):active.append({'kind':'figure','path':here/'capturas'/(name+'.png'),'caption':caption,'maxheight':height})
    def pending(value):return str(value) if value is not None else 'Pendiente de evidencia del equipo'
    repo=e['repositorio'];commit=evidence['commit'];commit_prefix=evidence['prefijo_codigo_commit'];pinned=repo+'/tree/'+commit+'/'+commit_prefix
    passed=evidence['verificaciones']['tests']['pass'];day=evidence['fecha'][:10]

    chapter('t-control','Control documental y condiciones de cierre')
    p('Este manual integra la memoria técnica del SG-CICT del equipo '+e['grupo']+'. Consolida la P2, los enunciados locales de P4 y la versión de código identificada abajo. Se distingue entre el sistema solicitado, su implementación de demostración y las evidencias que aún debe aportar el equipo.')
    table(['Campo','Valor'],[
       ['Versión / fecha',e['version']+' / '+day],['Entidad destinataria',e['entidad_destinataria']],
       ['Entidad desarrolladora',e['entidad_desarrolladora']+' (equipo académico; no empresa mercantil declarada)'],
       ['Integrantes','; '.join(e['integrantes'])],['Código base examinado',commit],
       ['Revisión','Edición documental generada con asistencia de Codex; aprobación académica del equipo pendiente.'],
       ['Formato aplicado','A4, márgenes de 49 puntos, tipografía DejaVu Sans, cuerpo 10,4 puntos, tablas 8,7 puntos, índice enlazado y paginación. Formato editorial propio provisional.'],
       ['Plantillas Moodle',pending(e['plantillas_moodle'])],
       ['Declaración de cierre','No se afirma conformidad total mientras falten plantilla oficial, tablero, roles/resultados reales de sprints y auditoría crítica firmada.']])
    p('Los nombres de integrantes proceden de la portada de P2_equipo204.pdf; el número 204 procede del nombre de esa entrega. La entidad académica usada en portada debe sustituirse si Moodle exige una identidad corporativa concreta. La edición no atribuye nuevas contribuciones individuales ni aprobaciones que no estén registradas.')
    h('Restricción académica detectada')
    p('El enunciado y las diapositivas P4 locales prescriben C++, Eclipse y CUTE. El repositorio ejecutable contiene React/TypeScript, Node y SQLite. Documentar este stack no acredita la aceptación de la alternativa. Falta autorización docente documentada o una implementación en las herramientas prescritas. Este manual no presenta archivos C/C++ ni pruebas CUTE inexistentes como evidencia.')
    p('Además de los dos PDF solicitados, las diapositivas P4 locales piden un vídeo demostrativo en GitHub. No se ha encontrado ese vídeo; se incluye un guion operativo en el anexo del manual de usuario, sin afirmar que se haya grabado.')

    chapter('t-intro','1. Introducción')
    h('1.1 Objetivo, contexto y propósito')
    p('El Centro de Instrumentación Científico-Técnico necesita coordinar investigadores, empresas externas, instrumentos y técnicos. La P2 describe una gestión dispersa entre correo, llamadas, papel y hojas de cálculo que provoca solapamientos, desconocimiento de averías y retrasos al preparar facturación. SG-CICT centraliza la ocupación y aplica las reglas del centro antes de confirmar una operación.')
    h('1.2 Alcance')
    p('El alcance solicitado comprende acceso por contrato y perfil, catálogo, reservas, prioridad UCO, mantenimiento, incidencias, registro de uso real e informes mensuales. El prototipo añade tarifas y facturas de demostración, archivo de documentos y suspensión por cancelación tardía. El instrumento es la unidad reservable; compartir sala no constituye por sí mismo un conflicto.')
    p('La versión implementada permite demostrar esos recorridos en web local. Moodle y el correo real están sustituidos por cuentas locales y bandeja. Los datos de contacto y tarifas son ficticios. El despliegue institucional, fiscalidad, cobros, festivos, especialidades técnicas y validación normativa quedan fuera de la demostración actual; cuando responden a un requisito solicitado se registran como pendientes, sin eliminarlos del catálogo.')
    h('1.3 Alternativas y elección técnica')
    table(['Alternativa','Ventaja','Límite / decisión'],[
       ['Gestión manual actual','Sin desarrollo inicial','Mantiene dispersión, conflictos y dependencia de comprobaciones humanas.'],
       ['Calendario compartido genérico','Adopción rápida','No incorpora por sí solo prioridad UCO, técnico, averías y facturación por instrumento.'],
       ['Sistema académico C++/Eclipse/CUTE','Responde al stack indicado en P4','No es el prototipo ejecutable actual; pendiente resolver con el docente.'],
       ['Prototipo web React/Node/SQLite','Recorridos de extremo a extremo y pruebas reproducibles','Elegido para esta implementación. No se da por autorizada su sustitución del stack académico.']],[.22,.29,.49])

    chapter('t-scrum','2. Planificación y metodología Scrum')
    p('La adaptación de la asignatura pide sprints semanales y Product Owner rotatorio, tareas con responsable, estimación y prioridad y registro continuo en YouTrack o Trello y GitHub. La P2 relata dos sprints de elaboración de requisitos; ese texto no acredita los cinco sprints de implementación de P4. PLAN-TRABAJO.md es una propuesta de reparto, no un registro histórico.')
    if e['tablero_url']:url('Tablero del equipo',e['tablero_url'])
    else:p('Enlace activo a YouTrack/Trello: pendiente. El usuario ha pospuesto facilitar YouTrack. No se inventa una dirección ni se sustituye por la página genérica del servicio.')
    url('Repositorio colaborativo',repo)
    table(['Sprint / fechas P4','Product Owner / Scrum Master','Desarrollo / alcance real'],[
        [str(s['id'])+' · '+s['inicio']+' — '+s['fin'],pending(s['product_owner'])+' / '+pending(s['scrum_master']),
         (', '.join(s['desarrolladores']) or 'Equipo: asignación pendiente')+'\nHU seleccionadas: '+(', '.join(s['historias']) or 'pendiente')+'\nEstimación / completado: '+pending(s['estimacion'])+' / '+pending(s['completado'])] for s in e['sprints']],[.25,.36,.39])
    p('Antes del cierre deben incorporarse objetivo, roles reales, HU comprometidas y terminadas, tareas/responsables, estimaciones, fechas, revisión y retrospectiva de cada sprint, con enlaces a evidencias. No basta asignar retrospectivamente Product Owners. Cada integrante debe haber ejercido el rol al menos una vez, según la adaptación de P4.')
    h('2.1 Criterios de planificación para el trabajo restante')
    p('Se propone priorizar acceso y permisos, catálogo y reserva como recorrido básico; después incidencias y uso real; después contabilidad y archivo; finalmente documentación y cierre. Es una propuesta a ratificar por el equipo, sin atribuirla a sprints ya realizados. Una tarea estará terminada cuando su criterio de aceptación sea comprobable, el código esté revisado y las pruebas y la documentación correspondan a esa versión.')
    p('El Product Owner ordena el trabajo y acuerda el objetivo; la función de facilitación Scrum debe quedar identificada; desarrollo implementa, prueba e integra. Planificación, seguimiento breve, revisión del incremento y retrospectiva requieren registros reales. Las estimaciones se expresarán en una unidad consistente y no se equipararán días de la P2 a puntos ni a tiempo efectivamente empleado.')
    h('2.2 Gráficas de seguimiento verificables')
    fig('seguimiento-git','Figura 1. Commits por fecha de autor y semanas P4, a partir de git log del código base. El sprint en curso puede estar incompleto. El número de commits no acredita esfuerzo, colaboración, velocidad ni historias completadas.')
    table(['Sprint','Inicio','Fin','Commits observados'],[[str(s['id']),s['inicio'],s['fin'],str(s['commits'])] for s in evidence['git_sprints']],[.12,.29,.29,.30])
    fig('seguimiento-trazabilidad','Figura 2. Cobertura de relaciones documentales: 30 RF y 17 CU enlazados. La existencia de una relación no acredita cumplimiento funcional ni aceptación.')
    p('Burndown y velocidad del equipo: pendientes de las estimaciones iniciales y de las mediciones diarias del tablero. Los gráficos anteriores son evidencias disponibles y no sustituyen esos datos. Para cerrar, exportar fecha, esfuerzo restante y trabajo aceptado por sprint; conservar el origen y la unidad del gráfico.')

    chapter('t-requisitos','3. Especificación de requisitos — estructura IEEE 830')
    h('3.1 Introducción de la ERS')
    p('Propósito: especificar el comportamiento solicitado y separar las decisiones añadidas por la implementación. Destinatarios: equipo, docente, cliente CICT y revisores. Alcance: el definido en 1.2. Fuentes: entrevista recogida en la P2 y aclaraciones HU de esa entrega. Esta ERS sigue la organización de IEEE 830: introducción, descripción general y requisitos específicos. IEEE 830 ha sido sustituida por ISO/IEC/IEEE 29148; se mantiene aquí la estructura pedida, sin declarar certificación formal.')
    p('Convenciones: RF = requisito funcional solicitado; RI = información solicitada; RNF = requisito no funcional solicitado; RFI = requisito inferido/decisión del prototipo; HU = historia de usuario; CU = caso de uso. RF-01…RF-30 conservan la numeración de P2. CU15…CU17 amplían su catálogo, sin renumerar CU01…CU14. «Local» significa comportamiento comprobable en la demostración, no aceptación institucional.')
    h('3.2 Descripción general')
    table(['Aspecto','Descripción'],[
       ['Perspectiva','Aplicación cliente/servidor: navegador, API HTTP, dominio y almacenamiento. El destino institucional es el portal UCO; la integración aún no está realizada.'],
       ['Funciones del producto','Acceso, consulta, reserva, asignación, prioridad, cancelación, averías, mantenimiento, uso real, informes y archivo contable.'],
       ['Usuarios','Investigación UCO, externos, técnico, contabilidad, administración y consulta. Experiencia web/ofimática; manual operativo sin necesidad de programación.'],
       ['Restricciones','Contrato vigente para clientes; horario del centro; reglas de prioridad; privacidad de titulares. Stack académico P4 pendiente de reconciliar.'],
       ['Supuestos y dependencias','Reloj del servidor y zona Europe/Madrid; base conservada para históricos; credenciales de demostración; servicio remoto solo si se configura.'],
       ['Limitaciones de recursos','Servidor síncrono de volumen pequeño; sin validación de carga. No se presupone disponibilidad continua, recuperación ante desastre ni SLA.']])
    h('3.3 Interfaces externas y entradas/salidas')
    table(['Interfaz','Contrato'],[
       ['Usuario','Navegador con JavaScript, formularios y navegación lateral o menú móvil. Selector de fecha y horas; errores en lenguaje natural.'],
       ['Software','HTTP/JSON con sesión en cookie; protección CSRF y mismo origen en cambios. Entrada BookingInput; salida de reserva {id}; errores {error, code?}. CSV UTF-8 y PDF en contabilidad.'],
       ['Datos','SQLite local; adaptador libSQL opcional. Catálogo, cuentas y datos iniciales ficticios. Identificadores positivos y referencias de integridad.'],
       ['Comunicaciones','Moodle y servidor de correo son dependencias del sistema objetivo; no hay conexión real en este prototipo. Turso requiere configuración privada de servidor.'],
       ['Hardware','Equipo capaz de ejecutar Node y navegador; sin periféricos de laboratorio conectados. No se han establecido mínimos medidos de RAM/CPU.']])
    h('3.4 Requisitos funcionales solicitados')
    p('Origen de todos los RF: catálogo de P2, apartado 2.1.1, refinado con sus HU. Prioridad documental de esta entrega: obligatoria para todos; no equivale a una prioridad real del backlog. Dependencias funcionales: CU y clases de las matrices del capítulo 6. Verificación: criterios siguientes y casos tabulares del capítulo 8; los estados simulados o parciales conservan abierta la aceptación.')
    for n,text,cus,accept,state in RF:
        h('RF-'+str(n).zfill(2))
        table(['Atributo','Especificación'],[['Descripción',text],['Origen / tipo','Solicitado · P2 RF-'+str(n).zfill(2)],['Criterio de aceptación',accept],['Casos relacionados',', '.join('CU'+c for c in cus.split())],['Estado observable',state]])
    h('3.5 Requisitos de información')
    table(['ID','Información requerida','Representación y límites'],RI,[.12,.30,.58])
    h('3.6 Requisitos no funcionales')
    table(['ID','Requisito solicitado','Validación / situación'],RNF,[.13,.33,.54])
    p('Para RNF-02 se debe acordar el inicio y fin de medida, volumen, entorno de red, sesiones simultáneas y número de repeticiones. La evidencia funcional actual no demuestra un tiempo máximo de dos segundos. Para RNF-03 se necesita una revisión competente del tratamiento real de datos antes de uso institucional.')
    h('3.7 Requisitos inferidos y decisiones pendientes de ratificar')
    table(['ID / origen','Decisión','Trazabilidad / motivo'],[[ident+'\n'+source,text,cus+'\n'+why] for ident,text,source,cus,why in INFERIDOS],[.19,.39,.42])
    h('3.8 Conflictos y puntos abiertos heredados de la P2')
    table(['Origen','Tratamiento explícito'],[
       ['P-01 y P-05','Tarifas y cargos de ejemplo, sin precio oficial, impuestos ni cobros. Acordar política económica real.'],
       ['P-02 y P-03','Siete días exactos protege al externo; prioridad solo para actor UCO y experimentos elegibles. Ratificar con cliente.'],
       ['P-04 y P-06','Se reserva instrumento, no sala. Mantenimiento coincidente se rechaza; no desplaza citas.'],
       ['P-07','Alta externa administrativa y consulta de ocupación implementadas. Registro público y funciones adicionales de consulta sin definir.'],
       ['P-08 y P-09','Roturas por mal uso fuera de web. Seguridad y rendimiento requieren criterios medibles adicionales.'],
       ['HU11, HU12 y HU14','La P2 mezcla ocultar una reserva con impedir que se vuelva a reservar. Se mantiene la ocupación visible y anónima según RF-05; no se ocultan citas protegidas del calendario. Refinamiento pendiente de aceptación.'],
       ['HU19','Desactivar notificaciones no está implementado. Los avisos son obligatorios en la bandeja del prototipo; correo real pendiente.'],
       ['HU24','El archivo del mes anterior se crea al primer acceso contable posterior al cierre. No existe cron ni envío mensual mientras el sistema no recibe peticiones.'],
       ['HU25','La P2 plantea una posible suspensión; el prototipo la aplica automáticamente durante 24 h. Ratificar la obligatoriedad.'],
       ['HU26','Contacto estático ficticio. No existe mensajería al centro ni garantía de respuesta en 24 horas laborales.']])

    chapter('t-analisis','4. Análisis de requisitos')
    h('4.1 Historias de usuario y criterios de aceptación')
    p('Se conservan las 26 HU de P2. La redacción siguiente elimina duplicados y vuelve comprobables los criterios vagos, manteniendo las discrepancias abiertas del apartado 3.8. No supone una nueva aceptación del cliente. Los organizadores y duraciones de P2 son planificación histórica de aquella entrega, no prueba de ejecución en P4.')
    for i,(actor,want,why,rfs,cus,accept) in enumerate(HU,1):
        h('HU'+str(i).zfill(2))
        table(['Campo','Definición'],[['Historia','Como '+actor.lower()+' quiero '+want+' para '+why+'.'],['Requisitos / CU',rfs+' · '+cus],['Criterios de aceptación',accept]])
    h('4.2 Actores y permisos efectivos')
    table(['Actor','Alcance'],[
       ['Usuario UCO / externo','Catálogo, reservas propias, incidencias, bandeja y contacto. Diferencia de prioridad por perfil.'],
       ['Técnico','Mantenimiento, parte/reparación, uso asignado y consultas generales.'],
       ['Contabilidad','Informes, CSV, tarifas y documentos contables; consultas generales.'],
       ['Administración','Todas las operaciones con reglas de negocio vigentes; edición de cuentas/contratos.'],
       ['Consulta','Consulta general y bandeja propia; sin reservas, altas ni contabilidad.'],
       ['Moodle / SMTP','Actores externos del objetivo; no intervienen realmente en la demostración local.']])
    h('4.3 Diagramas UML de casos de uso')
    p('El límite rectangular representa el prototipo local. Las elipses son CU, las líneas continuas asociaciones y las dependencias «extend» apuntan del comportamiento condicional al CU extendido: asignación si requiere técnico, prioridad si la externa es elegible y cargo/suspensión si la cancelación es tardía. Inicio de sesión es precondición de las operaciones; no se dibuja como inclusión repetida en cada una.')
    for name,caption in [('cu-reservas','Figura 3. Consulta, reservas y extensiones condicionales.'),('cu-tecnico','Figura 4. Gestión técnica y reparación.'),('cu-comunes','Figura 5. Operaciones comunes, administración y contabilidad.')]:fig(name,caption,590)
    h('4.4 Especificación tabular de casos de uso')
    p('Plantilla editorial provisional: identificador, objetivo, actores, precondiciones, flujo, alternativas, postcondición y realización. Debe contrastarse con la plantilla de Moodle cuando esté disponible. La autenticación vigente y los permisos se verifican en servidor, incluso si un control no aparece en pantalla.')
    for ident,title,actors,pre,flow,alt,post,classes in CU:
        h('CU'+ident+' · '+title)
        table(['Campo','Especificación'],[['Objetivo',title],['Actores',actors],['Precondiciones',pre],['Flujo principal',flow],['Alternativas / errores',alt],['Postcondición',post],['Clases / tipos de realización',classes]])
    h('4.5 Métodos débiles de análisis')
    p('Se han utilizado revisión de la entrevista y del documento P2, análisis de escenarios, límites temporales y una matriz de conflictos: instrumento ocupado, técnico ocupado, avería y prioridad. No se ha realizado una encuesta nueva ni una entrevista adicional con el cliente. No se incorpora un método débil adicional porque no hay evidencia de su aplicación; las decisiones inferidas quedan visibles en la ERS.')

    chapter('t-diseno','5. Diseño del sistema')
    h('5.1 Arquitectura y correspondencia con el diseño previo')
    p('La interfaz React envía HTTP/JSON al servidor Node. server.ts traduce protocolo, obtiene la sesión y delega en Auth, CictSystem y Accounting. Estos servicios usan la base y el reloj inyectados. SQLite conserva relaciones y transacciones; libSQL es una opción de persistencia compartida. Los PDF y CSV se generan desde resultados autorizados, sin exponer la base.')
    p('La P2 propone Cliente, Contrato, Sala y Notificador como clases conceptuales. En el código actual cliente/contrato se representan mediante User; la sala es Instrument.room; el notificador corresponde a Notification y métodos internos. No se afirma que esas clases conceptuales existan como clases ejecutables. La siguiente especificación distingue clases reales de interfaces TypeScript sin métodos.')
    h('5.2 Diagramas de clases UML')
    fig('clases-dominio','Figura 6. Modelo de datos principal: asociaciones y multiplicidades. Un técnico es una cuenta User con rol tecnico. Los tipos son interfaces, no clases con comportamiento.',500)
    fig('clases-servicios','Figura 7. Clases ejecutables y dependencias. + indica público; − indica privado. DomainError especializa Error, omitido del dibujo para legibilidad.',520)
    fig('clases-contabilidad','Figura 8. Documentos y líneas: composición de una instantánea; ChargeRow hereda ReportRow. Notification es el aviso local.',500)
    h('5.3 Especificación tabular de clases y tipos')
    p('Plantilla provisional de ficha: nombre/tipo, responsabilidad, atributos, operaciones, relaciones/restricciones y archivo fuente. Las interfaces son estructuras de datos; asignarles métodos inventados produciría una memoria que no corresponde a la implementación.')
    for name,kind,file,role,attrs,ops,rules in CLASES:
        h(name)
        table(['Campo','Especificación'],[['Nombre / tipo',name+' · '+kind],['Responsabilidad',role],['Atributos',attrs],['Operaciones',ops],['Restricciones / relaciones',rules],['Archivo',file]])
    h('5.4 Persistencia e invariantes')
    table(['Elemento','Decisión'],[
       ['Modelo relacional','users, account_suspensions, instruments, bookings, incidents, notifications, sessions, activity, instrument_rates y accounting_documents. Esquema en src/schema.sql.'],
       ['Integridad','Claves externas y CHECK sobre perfiles, estados, intervalos y precios. Correo y código únicos; índices por equipo/técnico y fechas.'],
       ['Atomicidad','BEGIN IMMEDIATE antes de planificar cambios; COMMIT al completar reserva/cargo/aviso; ROLLBACK ante excepción.'],
       ['Estado de reserva','confirmada → cancelada / desplazada / en_uso; en_uso → finalizada. No hay cambio arbitrario de estado por API.'],
       ['Mantenimiento','Reserva temporal que ocupa equipo y técnico; no estado permanente que bloquee todos los días.'],
       ['Archivo','Payload JSON como instantánea de identidad, líneas y tarifas; índices únicos evitan duplicados de factura cliente/mes e informe/mes.'],
       ['Privacidad','Booking conserva titular internamente; BookingView elimina identidad, empresa y motivo de quien reserva, manteniendo nombre del técnico.']])
    h('5.5 Diagramas de secuencia UML')
    p('Cada rectángulo identifica participante y cada línea discontinua vertical su línea de vida. Flechas continuas son llamadas; discontinuas, respuestas. Los mensajes con [condición] corresponden a rutas condicionadas de la implementación. Las figuras muestran el recorrido principal y anotan rollback; no sustituyen los contratos de error de los CU.')
    for name,caption in [('secuencia-acceso','Figura 9. Acceso local; Moodle no participa.'),('secuencia-reserva','Figura 10. Reserva y posible prioridad, dentro de una transacción.'),('secuencia-incidencia','Figura 11. Parte, bloqueo y avisos atómicos.'),('secuencia-factura','Figura 12. Factura nueva o reutilizada; la descarga PDF usa la instantánea guardada.')]:fig(name,caption,590)

    chapter('t-matrices','6. Matrices de validación y trazabilidad')
    p('La marca X relaciona los elementos de ambos ejes y permite consultar la correspondencia en ambos sentidos. No significa prueba superada ni cumplimiento total. Se corrigen huecos de la P2: RF-05 enlaza con consulta y RF-30 cubre permisos sobre todas las operaciones. CU15–CU17 reflejan reparación y archivo/facturación que hoy tienen flujo propio.')
    h('6.1 Requisitos funcionales ↔ casos de uso')
    for ids in [list(range(1,10)),list(range(10,18))]:
        table(['RF / CU']+['CU'+str(i).zfill(2) for i in ids],[[f'RF-{n:02d}']+['X' if f'{i:02d}' in cus.split() else '·' for i in ids] for n,_,cus,_,_ in RF],[.13]+[.87/len(ids)]*len(ids),8)
    h('6.2 Casos de uso ↔ clases y tipos implementados')
    p('Se incluyen interfaces en la matriz porque son las realizaciones reales de entidades de diseño. CU13 se implementa en la página estática de contacto y usa User para el acceso; no se inventa una clase Contacto. El controlador y las funciones auxiliares se documentan aparte de las clases para mantener esa distinción.')
    names=[c[0] for c in CLASES]
    for chunk in [names[:7],names[7:]]:
        # Etiquetas abreviadas para mantener legibilidad; leyenda explícita en la página.
        keys=['C'+str(names.index(name)+1) for name in chunk]
        table(['Código','Clase / tipo'],list(zip(keys,chunk)),[.15,.85])
        table(['CU / clase']+keys,[[f'CU{ident}']+['X' if name in classes.split() else '·' for name in chunk] for ident,_,_,_,_,_,_,classes in CU],[.13]+[.87/len(chunk)]*len(chunk),8.5)
    h('6.3 Validación requisito ↔ HU ↔ prueba')
    p('Las HU del capítulo 4 enlazan RF y CU; cada ficha de prueba del capítulo 8 enlaza CU y código. Los RF simulados mantienen la relación pero carecen de aceptación de la integración real. El catálogo de contacto y la carga de dos segundos requieren evidencia adicional. La revisión de trazabilidad cubre los 30 RF y los 17 CU sin filas vacías.')

    chapter('t-implementacion','7. Implementación del sistema')
    url('Repositorio GitHub — enlace activo',repo)
    url('Código de referencia del servidor',pinned+'src')
    p('El enlace se obtiene del remoto origin. La navegación pública del repositorio no ha podido verificarse desde la herramienta web; el equipo debe comprobar que el docente tiene acceso al repositorio privado y al commit indicado. La instantánea local se identifica mediante SHA-256 en evidencias/resultados.json. Esta revisión documental no se ha publicado mediante push.')
    h('7.1 Entorno de desarrollo reproducible')
    packages=__import__('json').loads((here.parents[1]/'package.json').read_text())
    table(['Herramienta','Versión / uso'],[
       ['Node',evidence['node']+' en verificación; package.json prescribe 24.x para despliegue. No se ha repetido esta pasada con Node 24.'],
       ['Sistema',evidence['sistema']],['Navegador',evidence['firefox']],
       ['React / React DOM',packages['dependencies']['react']+' / '+packages['dependencies']['react-dom']],
       ['TypeScript / esbuild',packages['devDependencies']['typescript']+' / '+packages['dependencies']['esbuild']],
       ['Persistencia','SQLite incluido en Node; @libsql/client '+packages['dependencies']['@libsql/client']],
       ['IDE','No se ha encontrado configuración que acredite el IDE realmente usado por cada integrante. Eclipse es el prescrito por P4.'],
       ['Herramientas editoriales','Python 3, Pycairo, Pango/PyGObject, Graphviz y Matplotlib. Solo para construir estos documentos.']])
    p('Preparar una copia: instalar Node 24.x y npm; desde la raíz del repositorio ejecutar npm ci. Después npm run typecheck, npm run check, npm test y npm run build. Iniciar con npm start o node src/server.ts y abrir http://localhost:4173. Las dependencias se fijan en package-lock.json; no se cargan scripts ni tipografías desde CDN. En Vercel, Root Directory debe quedar vacío; eliminar el antiguo valor prototipo si estaba configurado en el proyecto.')
    p('La aplicación se ha trasladado de la subcarpeta prototipo a la raíz del repositorio. Los archivos actuales usan rutas src/, public/, tests/, scripts/ y docs/. Los enlaces GitHub de esta edición siguen apuntando al commit base, que conserva su distribución histórica; la ubicación local se acredita con los hashes de evidencias/resultados.json hasta publicar la reorganización.')
    h('7.2 Estrategias y decisiones técnicas')
    table(['Tema','Implementación y motivo'],[
       ['Separación','React/TSX presenta estado; HTTP traduce solicitudes; CictSystem y Accounting expresan operaciones completas y verifican permisos.'],
       ['Reloj','now inyectable permite comprobar límites sin esperar días. Europe/Madrid se conserva al calcular fechas, horario y meses.'],
       ['Concurrencia','Validación y escritura dentro de BEGIN IMMEDIATE; una disponibilidad previa solo informa, confirmar repite la regla.'],
       ['Acceso','scrypt con sal, token aleatorio resumido, cookie HttpOnly/SameSite, CSRF, origen, consultas preparadas y lista cerrada de recursos públicos. Secure al reconocer HTTPS de Vercel.'],
       ['React','Los datos se muestran como texto y se escapan; respuestas antiguas se descartan al cambiar sesión o mes. Sondeo visible cada 30 segundos y al recuperar foco.'],
       ['Importes','Céntimos enteros y tarifas por instrumento; documentos almacenan copia de emisión para conservar históricos.'],
       ['Persistencia remota','libSQL comparte sesiones y documentos entre instancias; un error con configuración remota no cae silenciosamente a una base temporal.'],
       ['Límites','Backend síncrono bloquea la instancia mientras consulta; sin pruebas de carga ni integración Moodle/SMTP. Tipado estricto actual cubre interfaz y modelos, no todo el backend.']])
    h('7.3 Despliegue y conservación de datos')
    p('En local la base se guarda en data/prototipo.sqlite, excluida de Git. En Vercel sin Turso la base se aloja en /tmp y es temporal, propia de cada instancia; por ello no acredita HU24 a largo plazo. Con TURSO_DATABASE_URL y TURSO_AUTH_TOKEN se usa la base remota compartida; /health informa local, temporary o persistent. Los secretos se configuran solo en servidor y no forman parte del manual.')
    p('La migración opcional scripts/migrate-to-turso.ts requiere un destino vacío y preserva identificadores y documentos. El reinicio de la demostración genera copia local; no es una política de backup institucional. Ninguna prueba de esta revisión modifica la base de uso del proyecto: se emplean bases en memoria o directorios temporales.')

    chapter('t-pruebas','8. Pruebas del sistema')
    h('8.1 Estrategia, entorno y resultado observado')
    p('Se verifican reglas mediante servicios con base en memoria y reloj fijo, persistencia mediante reapertura y conexiones independientes, protocolo mediante servidores temporales y flujos mediante Firefox real. Se distinguen pruebas unitarias de funciones puras, pruebas de servicio con SQLite, integración HTTP/persistencia y aceptación de navegador; no se presenta toda la colección como pruebas unitarias puras.')
    table(['Comprobación','Resultado / evidencia'],[
       ['Fecha',evidence['fecha']],['Entorno',evidence['node']+' · '+evidence['firefox']+' · '+evidence['sistema']],
       ['Suite Node',str(passed)+' resultados TAP aprobados, 0 fallos, 0 omitidos. Incluye subpruebas y sus contenedores; no equivale a '+str(passed)+' escenarios independientes.'],
       ['Navegador','1 recorrido aprobado; nueve pantallas × cinco anchuras = 45 combinaciones, formularios, permisos y regresiones. 16 capturas guardadas.'],
       ['Sintaxis / tipos / build','Correctos. Tipos estrictos de interfaz/modelos; no todo el backend.'],
       ['Archivos de evidencia','docs/manuales/evidencias/tests.tap, browser.tap, typecheck.log, check.log, build.log y resultados.json.'],
       ['Incidencia del entorno','El primer intento restringido falló al abrir puertos/subprocesos (EPERM). La pasada válida se ejecutó con esos permisos y terminó sin fallos. No fue un fallo de regla del producto.']])
    url('Código de pruebas alojado en el repositorio',pinned+'tests')
    url('Recorrido Firefox (la revisión añade capturas locales)',repo+'/blob/'+commit+'/'+commit_prefix+'scripts/browser-check.ts')
    p('Los enlaces fijan el código base ya versionado; las nuevas capturas y este manual corresponden al árbol de trabajo local. Su publicación requiere que el equipo incorpore estos archivos a su entrega. El inventario de hashes permite detectar cambios posteriores a la ejecución.')
    h('8.2 Diseño tabular de pruebas')
    p('Plantilla editorial provisional: ID, nivel, CU, precondiciones, entrada/pasos, salida esperada, obtenido, estado y código. La autoría individual y firma de revisión deben completarlas los autores reales según Moodle. «Aprobado» significa que las aserciones del caso terminado en esta ejecución coinciden con lo esperado; el log TAP no es un volcado de cada valor interno.')
    tests=evidence['verificaciones']['tests']['casos']
    for i,(prefix,cus,pre,steps,expected) in enumerate(PRUEBAS,1):
        matches=[t for t in tests if t['nombre'].startswith(prefix)]
        if len(matches)!=1:raise ValueError('Test no único: '+prefix)
        case=matches[0]
        # Resolver el archivo real por su título; no atribuir todo a system.test.ts.
        candidates=[]
        for path in (here.parents[1]/'tests').glob('*.test.ts'):
            if case['nombre'] in path.read_text():candidates.append(path)
        if len(candidates)!=1:raise ValueError('Archivo de test no resuelto: '+prefix)
        path=candidates[0];source=path.read_text();line=source[:source.index(case['nombre'])].count('\n')+1
        file=str(path.relative_to(here.parents[1]))
        level='Servicio con SQLite y reloj controlado'
        if prefix.startswith(('Fechas','Intervalos')):level='Unitaria: función pura'
        elif prefix.startswith(('HTTP','HU25: suspensión de','Vercel')):level='Integración HTTP / runtime'
        elif prefix.startswith('Persistencia'):level='Integración de persistencia'
        h(f'PT-{i:02d} · '+case['nombre'])
        table(['Campo','Diseño / resultado'],[
           ['Nivel / CU',level+' · '+', '.join('CU'+c for c in cus.split())],['Precondiciones',pre],
           ['Entrada / pasos',steps],['Esperado',expected],['Obtenido','Aserciones del test superadas; registro TAP: «ok».'],
           ['Estado / fecha','APROBADO · '+day],['Código',file+':'+str(line)],
           ['Autoría / revisión','Pendiente de atribución y validación por los integrantes reales.']])
        url('Código PT-'+str(i).zfill(2),repo+'/blob/'+commit+'/'+commit_prefix+file+'#L'+str(line))
    h('8.3 Catálogo completo ejecutado')
    p('Las fichas anteriores seleccionan reglas y límites representativos. Este inventario conserva todos los resultados del runner, incluidos contenedores y subpruebas; consultar tests.tap para jerarquía, duraciones y numeración original.')
    table(['N.º','Resultado del runner','Estado'],[[str(i),t['nombre'],'APROBADO' if t['estado']=='ok' else 'FALLO'] for i,t in enumerate(tests,1)],[.08,.78,.14],8.3)
    h('8.4 Defectos corregidos y límites de la validación')
    table(['Hallazgo documentado','Corrección / evidencia actual'],[
       ['Catálogo identificaba titulares con perfiles internos','La proyección elimina identidad para todos. Prueba Privacidad y recorrido de catálogo.'],
       ['Desbordamiento móvil en tablas','Contenedor desplazable posicionado; comprobaciones a 320/390/760/1024/1440 px.'],
       ['Fechas de calendario en cambio de hora','Operaciones por días de Madrid; pruebas de verano/invierno y año bisiesto.'],
       ['HU8/HU13/HU21 y fines de semana','Técnico visible, aviso explícito al externo, mantenimiento desde instrumentos y rechazo de sábado/domingo. Pruebas de servicio/API y navegador.'],
       ['HU23/HU24/HU25','Tarifas, instantáneas de archivo, liberación de recursos y suspensión atómica con límites temporales. Pruebas contables, de suspensión y persistencia.']])
    p('No hay porcentaje de cobertura medido, prueba de carga, auditoría de seguridad completa ni despliegue institucional validado. La prueba libSQL HTTP utiliza un servidor de prueba local, no una base Turso productiva. Los resultados no acreditan Moodle, entrega de email, datos oficiales ni formato Moodle. La reproducción de tipos y Node 24 requiere el entorno indicado antes de cerrar.')

    chapter('t-ia','9. Declaración de uso de Inteligencia Artificial')
    p('La P2 declara Google Gemini y herramientas de IA en Google Docs para sintetizar entrevista, organizar redacción y limpiar formato. Aquella entrega atribuye su revisión a los tres integrantes. Esa declaración se conserva como antecedente y no se extiende automáticamente al código o a esta edición.')
    table(['Fase','Herramienta / apoyo acreditado','Auditoría y estado'],[
       ['Educción y requisitos P2','Google Gemini; síntesis de entrevista y redacción según declaración de P2.','La P2 declara revisión de José Raúl, Manuel y Hugo. El detalle de prompts y decisiones no está en el repositorio.'],
       ['Maquetación P2','IA en Google Docs según declaración original.','Antecedente; no acredita cumplimiento de la plantilla final.'],
       ['Implementación previa','No hay inventario completo por fase acreditado en las fuentes.','El equipo debe completar herramientas, usos, salidas aceptadas/rechazadas y revisiones reales.'],
       ['Esta revisión: análisis/diseño/documentación','OpenAI Codex: lectura de fuentes, contraste con código, matrices, tablas, diagramas, redacción y generadores PDF.','Revisión automatizada de consistencia, ejecución de pruebas e inspección visual. Pendiente auditoría humana del equipo.'],
       ['Esta revisión: pruebas','Codex ejecuta tests existentes y amplía puntos de captura del recorrido Firefox.','77 resultados TAP + 1 recorrido. Esto no sustituye comprender ni atribuir la autoría real de pruebas.']],[.19,.41,.40])
    h('9.1 Auditoría crítica efectuada en esta revisión asistida')
    p('Se contrastaron RF/HU con la P2 y con la conducta implementada; se separaron cuentas locales/Moodle y bandeja/SMTP; se registraron los conflictos de HU19, HU24, HU25 y HU26; se evitó copiar la matriz incompleta de P2; se verificaron títulos de pruebas contra el TAP y su archivo real; y se revisó que los diagramas no atribuyeran clases ni integraciones inexistentes. Las métricas se obtienen del runner y de Git; no se inventan sprints, tiempos de trabajo ni firmas.')
    h('9.2 Auditoría crítica que debe realizar el equipo')
    p('Los tres integrantes deben leer y comprender cada regla y modelo, ejecutar las pruebas, justificar las decisiones inferidas ante cliente/docente, corregir cualquier desajuste y registrar responsable, fecha, sección, hallazgo, decisión y evidencia. Deben declarar qué salidas de IA aceptaron, modificaron o rechazaron. No se firma por ellos ni se transforma la revisión asistida en una validación humana ficticia.')
    table(['Responsable','Fecha / evidencia','Dictamen'],[[name,'Pendiente','Pendiente revisión de esta edición'] for name in e['integrantes']],[.37,.28,.35])

    chapter('t-refs','10. Referencias y bibliografía')
    p('Fuentes internas principales: [R1] docs/entregas/P2_equipo204.pdf, autores del equipo 204, curso 2026/27. [R2] docs/enunciados/p4-enunciado.pdf. [R3] docs/enunciados/p4-diapositivas.pdf, curso 2026/27. [R4] código del commit '+commit+' y documentación actual de docs/. [R5] evidencias reproducidas de esta revisión, fecha '+day+'.')
    refs=[('IEEE 830-1998 — ficha oficial y estado de sustitución','https://standards.ieee.org/ieee/830/1222/'),
          ('ISO/IEC/IEEE 29148:2011 — ficha oficial que sustituye IEEE 830','https://standards.ieee.org/ieee/29148/5289/'),
          ('Ken Schwaber y Jeff Sutherland — Scrum Guide, noviembre de 2020','https://scrumguides.org/download'),
          ('OMG — UML 2.5.1, especificación oficial','https://www.omg.org/spec/UML/2.5.1/'),
          ('Node.js — ejecución de TypeScript','https://nodejs.org/api/typescript.html'),
          ('Node.js — test runner','https://nodejs.org/api/test.html'),
          ('Node.js — SQLite','https://nodejs.org/api/sqlite.html'),
          ('React — integración en un proyecto existente','https://react.dev/learn/add-react-to-an-existing-project')]
    for title,link in refs:url(title,link)
    p('Las fichas IEEE, Scrum y UML se consultaron en la revisión. Los enlaces Node/React son referencias complementarias del proyecto, no evidencia de carga ni certificación de la implementación. Se ha parafraseado el propósito de las normas; no se reproduce su texto completo.')
    p('Bibliografía heredada de P2: Ian Sommerville, Software Engineering, Pearson, 2016; Gerald Kotonya e Ian Sommerville, Requirements Engineering: Processes and Techniques, Wiley, 1998; Jim Arlow e Ila Neustadt, UML 2, Anaya, 2006. Se conserva como bibliografía declarada; no se atribuye una nueva consulta a ejemplares que no se han proporcionado.')

    chapter('t-anexo','Anexo A. Evidencias y comprobación previa a la entrega')
    table(['Condición','Evidencia / acción restante'],[
       ['PDF técnico y de usuario','ManualTecnicoEquipo204.pdf y ManualUsuarioEquipo204.pdf en docs/entregas.'],
       ['Plantillas oficiales','Aportar y contrastar portada, tipografía, tablas de clases/pruebas y estructura del manual de usuario.'],
       ['YouTrack/Trello','Añadir enlace activo al proyecto real, con permisos docentes. Aplazado por el usuario.'],
       ['Scrum','Completar roles, objetivos, estimaciones, HU, tareas, revisión/retrospectiva y gráficas reales de esfuerzo.'],
       ['Stack académico','Aportar autorización de TypeScript/Node o resolver C++/Eclipse/CUTE.'],
       ['Autoría y auditoría IA','Atribuir pruebas y cambios a autores reales; fechar y firmar auditoría crítica de esta edición.'],
       ['Repositorio','Comprobar acceso docente, código/pruebas de la versión y publicación de los entregables nuevos.'],
       ['Vídeo P4 local','Grabar y enlazar demostración según guion del manual de usuario. No figura en la lista mínima del mensaje, sí en las diapositivas locales.']])
    p('Fuentes editables: docs/manuales/equipo.json, catalogo.py y contenido.py. El generador produce los PDF y un informe de cumplimiento que conserva pendientes. evidencias/resultados.json registra código base, hashes de fuentes, capturas, comandos y resultados. El manifiesto de generación registra páginas, capítulos, enlaces y huellas de los PDF. Si cambia el código, deben repetirse las pruebas antes de presentar la evidencia como actual.')

    active=user
    chapter('u-presentacion','1. Presentación')
    p('SG-CICT ayuda a consultar equipos del centro, reservarlos, comunicar averías y preparar informes de uso. Esta guía explica qué hacer en cada pantalla. Está dirigida a investigadores UCO, clientes externos, personal técnico, administración, contabilidad y personal de consulta.')
    p('La aplicación mostrada es una demostración académica. Sus cuentas, equipos de ejemplo, tarifas y contacto permiten practicar. El acceso UCO utiliza una cuenta local y los correos aparecen como avisos en la campana. No introduzcas tu contraseña real de Moodle en esta demostración. Las facturas de ejemplo no cobran servicios ni incluyen impuestos.')
    table(['Dato','Información'],[['Versión / equipo',e['version']+' · Equipo '+e['grupo']],['Fecha de las capturas',day+'; recorrido de prueba con reloj simulado del 10 de diciembre de 2026. Las fechas que aparecen en las imágenes no son la hora real de la captura.'],['Acceso local','http://localhost:4173 cuando el servidor esté iniciado por la persona responsable.'],['Material de apoyo','16 capturas reales de una base de prueba. Los datos de tu sesión pueden ser diferentes.']])
    p('Para usar el servicio solo necesitas un navegador con JavaScript y una cuenta habilitada. La persona responsable debe indicarte la dirección disponible. En una instalación local debe mantener el servidor en funcionamiento. El anexo A recoge esa preparación para quien administra la demostración.')

    chapter('u-mapa','2. Mapa y navegación del sistema')
    p('Tras acceder aparece Vista general. El menú lateral lleva a las secciones. En un teléfono abre el botón de menú; al elegir una sección se cierra. La campana muestra tus avisos y Cerrar sesión permite abandonar la cuenta. Las opciones de modificación dependen de tu perfil.')
    table(['Sección','Para qué sirve','Quién puede actuar'],[
       ['Vista general','Resumen, ocupación y accesos rápidos','Todos consultan; acciones según perfil.'],
       ['Instrumentos','Buscar equipo, ver estado y solicitar reserva','Todos consultan; investigación reserva; técnico mantiene.'],
       ['Catálogo de reservas','Consultar ocupación, técnico, Mis reservas y acciones','Consulta para todos; cancelación y uso según permiso.'],
       ['Incidencias','Comunicar averías y registrar reparaciones','Investigación/técnico/admin crean; técnico/admin reparan.'],
       ['Informes de consumo','Horas mensuales, CSV, tarifas, facturas y archivo','Contabilidad y administración.'],
       ['Usuarios y contratos','Alta externa y vigencia de cuentas','Administración.'],
       ['Documentación','Ayuda y documentos del prototipo','Todos.'],
       ['Contacto del centro','Datos de contacto de demostración','Todos.'],
       ['Campana / Notificaciones','Avisos y lectura','Cada usuario ve su bandeja.']],[.25,.42,.33])
    capture('02-panel','Figura U1. Vista general: menú, acciones, reservas y campana.')
    capture('05-movil','Figura U2. Vista general en teléfono. Abre el menú para cambiar de sección.',390)
    p('Las horas corresponden siempre a Madrid, incluso en verano. La pantalla actualiza las acciones al avanzar la hora y recibe cambios cada 30 segundos o al volver a la ventana. Si estabas rellenando un formulario, tu borrador se conserva. El enlace Saltar al contenido permite ir al contenido principal con el teclado.')

    chapter('u-acceso','3. Acceder y cerrar sesión')
    p('1. Abre la dirección de la aplicación. 2. Escribe el correo y la contraseña de tu cuenta. 3. Pulsa Acceder. Si los datos y el contrato son válidos, se abre Vista general. 4. Al terminar, pulsa Cerrar sesión, sobre todo en un equipo compartido.')
    capture('01-acceso','Figura U3. Pantalla de acceso.')
    p('Si el contrato ha vencido o la cuenta está desactivada, pide a administración que lo revise. Una cancelación tardía puede impedir el acceso durante 24 horas; el mensaje indica cuándo termina. Cerrar sesión sigue disponible si pierdes el acceso mientras tienes la aplicación abierta. Una sesión caduca a las ocho horas y tendrás que entrar otra vez.')
    h('Cuentas para practicar')
    p('Solo en esta demostración, las siguientes cuentas públicas usan Demo2026! como contraseña. Una cuenta real debe tener credenciales individuales facilitadas por la persona responsable.')
    table(['Correo de ejemplo','Perfil'],[['admin@uco.es','Administración'],['uco@uco.es','Investigación UCO'],['externa@emailex.es','Investigación externa'],['tecnico@uco.es','Personal técnico'],['tecnico2@uco.es','Segundo técnico'],['contable@uco.es','Contabilidad'],['consulta@uco.es','Consulta'],['caducado@emailex.es','Ejemplo de contrato vencido']],[.57,.43])

    chapter('u-reservas','4. Instrumentos y reservas')
    h('4.1 Buscar un instrumento')
    p('Abre Instrumentos. Escribe parte del nombre, código o técnica en el buscador y usa los filtros si lo necesitas. Revisa la descripción, la sala, el estado y si requiere técnico. Un equipo averiado no admite nuevas reservas de experimento.')
    capture('03-catalogo','Figura U4. Catálogo: buscador, filtros y estado de cada instrumento.')
    h('4.2 Crear una reserva')
    p('1. Pulsa Reservar en el instrumento elegido. 2. Selecciona una fecha futura de lunes a viernes. 3. Elige inicio y fin en horas enteras: el inicio puede ir de 08:00 a 19:00 y el fin debe ser posterior, como máximo a las 20:00. 4. Escribe un motivo de al menos cinco caracteres. 5. Pulsa Comprobar disponibilidad y lee el resultado. 6. Pulsa Confirmar reserva. 7. Revisa el catálogo de reservas y la campana para comprobar la confirmación.')
    capture('06-reserva','Figura U5. Formulario de reserva y comprobación de disponibilidad.')
    capture('07-reserva-movil','Figura U6. El mismo formulario en teléfono.',400)
    p('Si el instrumento necesita supervisión, la aplicación asigna un técnico libre. No tienes que elegirlo. Si no queda ninguno, elige otra franja. Puedes utilizar dos equipos diferentes de una misma sala si cada uno y sus técnicos están disponibles. No hay un máximo artificial de reservas por persona.')
    p('La disponibilidad se vuelve a comprobar al confirmar. Si alguien ha ocupado la franja entre ambas acciones, se explica el conflicto y tendrás que elegir otra. No repitas una operación sin revisar antes si la reserva ya aparece en tu catálogo.')
    h('4.3 Consultar ocupación y Mis reservas')
    p('En Catálogo de reservas, Todas las reservas muestra la ocupación; Mis reservas filtra tus citas. Cada fila indica instrumento, fecha, horario, técnico, estado y acciones disponibles. No muestra la identidad, entidad ni motivo de otras personas. Un instrumento autónomo indica No requiere técnico.')
    capture('08-catalogo-reservas','Figura U7. Catálogo de reservas, técnico asignado y filtros.')
    table(['Estado','Qué significa'],[['Confirmada','La franja está reservada.'],['En uso','Se ha registrado el inicio real.'],['Finalizada','Se ha registrado también el fin real.'],['Cancelada','La reserva se anuló y liberó sus recursos.'],['Desplazada','Se sustituyó por una solicitud UCO elegible.']],[.25,.75])
    h('4.4 Prioridad UCO')
    p('Una solicitud UCO puede desplazar una reserva externa confirmada de experimento si faltan más de siete días para su inicio y se cumplen las demás condiciones. El externo recibe un aviso con el equipo y la franja y puede buscar otra. A siete días exactos o menos la externa queda protegida. Una reserva UCO previa no se desplaza por otra UCO. El correo indicado en el aviso se simula en la bandeja.')
    h('4.5 Cancelar y conocer las consecuencias')
    p('1. Busca tu cita futura confirmada en Mis reservas. 2. Pulsa Cancelar. 3. Lee el aviso antes de confirmar. 4. Confirma la cancelación. Con al menos 24 horas es gratuita. Con menos de 24 horas, la duración prevista se registra como facturable y tu cuenta queda suspendida durante 24 horas desde la cancelación. El aviso de acceso indica la fecha y hora de recuperación.')
    p('En ambos casos se liberan inmediatamente el instrumento y el técnico para otras personas. Solo administración puede cancelar una cita ajena; si lo hace tarde, la suspensión corresponde al titular de la reserva. No puedes cancelar una sesión ya iniciada ni una cita cuyo inicio ya haya llegado. El mantenimiento no produce ese cargo ni suspensión.')
    capture('11-suspension-cancelacion','Figura U8. Explicación del bloqueo temporal por cancelación tardía. La recuperación depende del plazo y de que cuenta y contrato sigan vigentes.')

    chapter('u-tecnico','5. Incidencias, reparación y trabajo técnico')
    h('5.1 Comunicar una avería')
    p('1. Abre Incidencias y pulsa Comunicar incidencia. 2. Selecciona el instrumento. 3. Describe lo ocurrido con al menos diez caracteres; evita datos personales innecesarios. 4. Guarda el parte. El equipo aparecerá como averiado y los titulares de citas afectadas recibirán un aviso en su bandeja. Las reservas existentes se conservan; revisa el estado antes de acudir.')
    capture('12-incidencias','Figura U9. Incidencias: parte abierto, estado del instrumento y acción de reparación.')
    h('5.2 Registrar una reparación')
    p('Un técnico o administrador abre el parte y pulsa Registrar reparación. Escribe una explicación de al menos diez caracteres y guarda. El equipo vuelve a estar disponible cuando se resuelve su última incidencia abierta. Programar mantenimiento no equivale a cerrar un parte ni a declarar reparado el equipo.')
    h('5.3 Programar mantenimiento')
    p('Accede como técnico. Pulsa Programar mantenimiento en Vista general, en la tarjeta de un instrumento o en Catálogo de reservas. La tarjeta deja el equipo seleccionado. Elige una fecha futura de lunes a viernes, horas enteras entre 08:00 y 20:00 y un motivo; comprueba y confirma. El mantenimiento ocupa al técnico que lo programa y al instrumento. Se puede programar sobre un equipo averiado si la franja está libre. Si coincide con una cita existente, se rechaza y debes elegir otra.')
    capture('09-mantenimiento-tecnico','Figura U10. Catálogo desde el perfil técnico con mantenimiento programado.')
    h('5.4 Registrar uso real')
    p('En una reserva de experimento asignada a ti, aparece Iniciar uso cuando llega su franja. Pulsa ese botón al comenzar y Finalizar uso al acabar. El sistema guarda la hora real del servidor. No permite iniciar antes de la cita, registrar un final sin comienzo o actuar sobre una sesión de otro técnico. En equipos autónomos, administración realiza ese registro en esta demostración.')
    p('Cierra el uso cuando termine: una sesión que sigue en curso puede impedir otro inicio del mismo equipo o técnico. Solo los usos finalizados se incluyen como consumo real en el informe. Si hay una avería, comunícala mediante un parte.')

    chapter('u-admin','6. Administración de usuarios y contratos')
    p('Esta sección requiere perfil de administración. Para dar acceso a una persona externa: 1. Abre Usuarios y contratos. 2. Pulsa Alta de cuenta externa. 3. Introduce nombre, correo, entidad, contraseña de al menos diez caracteres y fechas de contrato. 4. Guarda. 5. Facilita las credenciales por el canal acordado con el centro. La aplicación no las envía por correo.')
    capture('13-alta-externa','Figura U11. Formulario de alta de una cuenta externa.')
    p('Editar contrato permite cambiar su vigencia y habilitar o deshabilitar la cuenta. Guardar invalida sus sesiones abiertas y tendrá que acceder otra vez. Las fechas de contrato incluyen el día completo de Madrid. Un contrato debe cubrir la franja que se quiera reservar. Si el correo ya existe o las fechas no son válidas, corrige el formulario antes de guardar.')

    chapter('u-contabilidad','7. Informes, facturas y archivo')
    h('7.1 Consultar horas y exportar CSV')
    p('Accede como contabilidad o administración. 1. Abre Informes de consumo. 2. Selecciona el mes. 3. Revisa cada cliente e instrumento. Las horas reales y las horas previstas de cancelaciones tardías aparecen separadas; cada grupo se redondea a dos decimales. 4. Pulsa Exportar CSV para descargar las mismas filas. Si tu hoja de cálculo lo pregunta, elige UTF-8 y punto y coma como separador.')
    capture('04-informes','Figura U12. Informe mensual de consumo.')
    p('Una sesión que cruza de mes aporta a cada periodo solo su parte. Un uso todavía abierto no se suma hasta finalizarlo. Si no aparecen datos, revisa el mes elegido: los ejemplos finalizados pueden estar en el mes anterior. La actualización de la pantalla no inventa horas de uso.')
    h('7.2 Ajustar tarifas y generar una factura')
    p('1. Despliega Tarifas por instrumento · Demostración. 2. Cambia el precio por hora y pulsa Guardar tarifa. Cada instrumento tiene su propio importe. 3. Selecciona un mes ya terminado. 4. En Facturación por cliente, revisa el desglose y pulsa Generar factura para ese cliente. 5. Descarga el PDF desde el archivo.')
    capture('10-facturacion-archivo','Figura U13. Tarifas, facturación por cliente y archivo de documentos. Desplázate dentro de la pantalla para consultar todas las filas.')
    p('Se emite una factura por cliente y mes cerrado. Si repites, se recupera la misma. Incluye cliente, entidad, número, periodo, horas, tarifas e importes de uso y cancelación tardía. Cambiar después una tarifa o el nombre del cliente no modifica la factura emitida. Los importes son de ejemplo, sin impuestos ni cobros automáticos. Una cancelación gratuita no se factura.')
    h('7.3 Archivar y recuperar meses anteriores')
    p('El primer acceso contable después del cierre archiva el informe del mes anterior y deja un aviso para contabilidad y administración. También puedes pulsar Archivar informe de… para otro mes cerrado. Este aviso simula el correo; no se ejecuta una tarea programada cuando la aplicación no recibe accesos.')
    p('Archivo de facturas e informes conserva los documentos emitidos y permite descargar su PDF. Cambiar el mes que estás consultando no los borra. Para recuperarlos meses después, la persona responsable debe conservar la base de datos. Una demostración de Vercel con almacenamiento temporal puede perderlos; consulta la instalación con persistencia antes de usarla para conservar históricos.')

    chapter('u-ayuda','8. Notificaciones, documentación y contacto')
    p('La campana abre las Notificaciones de tu cuenta. Revisa las confirmaciones, desplazamientos, cancelaciones y averías. Marcar todo como leído elimina el indicador de novedad; no elimina tus reservas ni repara equipos. En esta versión los correos se representan aquí y no se envían mensajes reales. No existe una opción para desactivar estos avisos.')
    capture('16-notificaciones','Figura U14. Aviso al externo que ha perdido su reserva por prioridad UCO.')
    p('Documentación abre la guía del prototipo y sus documentos de ayuda. Algunos contienen información para la persona que instala o desarrolla la aplicación. Para las operaciones diarias puedes seguir este manual.')
    capture('14-documentacion','Figura U15. Acceso a los documentos de ayuda.')
    p('Contacto del centro muestra información ficticia identificada como demostración. Para una consulta real usa los datos oficiales que te facilite el centro. Esta pantalla no envía mensajes ni garantiza respuesta en 24 horas laborales.')
    capture('15-contacto','Figura U16. Contacto de demostración; los datos no son un canal institucional verificado.')

    chapter('u-faq','9. Preguntas frecuentes y solución de problemas')
    table(['Pregunta o síntoma','Qué hacer'],[
       ['No puedo abrir la dirección','Comprueba con la persona responsable que el servidor esté iniciado y que usas la dirección correcta. No abras el archivo HTML directamente.'],
       ['No puedo entrar','Comprueba correo y contraseña. Si indica contrato vencido o cuenta desactivada, pide revisión a administración.'],
       ['Mi cuenta está suspendida','Lee la hora de recuperación indicada. La cancelación tardía suspende 24 horas; después podrás entrar si el contrato y la cuenta siguen vigentes.'],
       ['Sesión o formulario caducado','Vuelve a acceder o recarga. Comprueba en Mis reservas si la operación llegó a guardarse antes de repetirla.'],
       ['No veo una acción','Depende de tu perfil y del estado de la reserva. Por ejemplo, consulta no reserva y solo el técnico asignado registra uso.'],
       ['No hay técnico disponible','Prueba otra franja. El centro puede revisar si existe algún uso anterior todavía abierto.'],
       ['Franja ocupada o protegida','Elige otro horario. Una cita UCO previa y una externa a siete días o menos no se desplazan por prioridad.'],
       ['No admite mi fecha u hora','Usa un día futuro de lunes a viernes, horas enteras y un intervalo dentro de 08:00–20:00 cubierto por tu contrato.'],
       ['El instrumento aparece averiado','Comunica el problema si no hay parte; espera a que se resuelvan todas sus incidencias antes de reservar un experimento.'],
       ['He programado mantenimiento y sigue averiado','El mantenimiento reserva tiempo. La reparación se registra por separado en la incidencia.'],
       ['No puedo cancelar','La reserva debe ser futura y confirmada; solo puedes cancelar la tuya salvo perfil de administración.'],
       ['No encuentro horas en el informe','Revisa el mes y si se ha registrado el fin real. Las sesiones abiertas no computan todavía.'],
       ['No puedo emitir una factura','Selecciona un mes ya finalizado y un cliente con consumo o cancelación facturable. Se requiere perfil contable o administración.'],
       ['No he recibido email','Esta demostración solo crea avisos en la campana. No está conectada a un servidor de correo.'],
       ['Han desaparecido datos después de un despliegue','Consulta a quien administra la instalación: el modo temporal de Vercel no conserva datos entre todas las instancias o despliegues.'],
       ['Los datos tardan en cambiar','La página recibe cambios cada 30 segundos y al volver a la ventana. Si persiste, comprueba la conexión y consulta al responsable.']],[.34,.66])

    chapter('u-glosario','10. Glosario')
    table(['Término','Significado'],[
       ['CICT','Centro de Instrumentación Científico-Técnico.'],['Instrumento','Equipo concreto que se reserva; una sala puede contener varios.'],
       ['Franja','Intervalo entre la hora de inicio y la de fin de la cita.'],['Técnico asignado','Persona del centro que supervisa una reserva que lo requiere.'],
       ['Prioridad UCO','Regla que permite a un usuario UCO desplazar ciertas reservas externas a más de siete días.'],
       ['Desplazada','Reserva externa que pierde su franja por esa prioridad.'],['Cancelación tardía','Cancelación realizada con menos de 24 horas de antelación; puede generar cargo registrado y suspensión.'],
       ['Suspensión','Bloqueo temporal de acceso por 24 horas en la política de esta demostración.'],['Incidencia','Parte que describe una avería y bloquea nuevos experimentos.'],
       ['Mantenimiento','Reserva de tiempo para tareas técnicas; no cierra por sí sola una avería.'],['Uso real','Tiempo registrado entre Iniciar uso y Finalizar uso.'],
       ['CSV','Archivo que permite abrir las filas de un informe en una hoja de cálculo.'],['Factura de demostración','Documento de ejemplo que calcula cargos por equipo; no ejecuta cobros.'],
       ['Archivo mensual','Histórico de informes y facturas emitidos.'],['Mes cerrado','Mes que ya ha terminado según la hora de Madrid.']],[.28,.72])

    chapter('u-anexos','Anexos')
    h('Anexo A. Preparación local para la persona responsable')
    p('La instalación requiere Node.js 24.x y npm. Desde la raíz del repositorio, instala las dependencias con npm ci e inicia con node src/server.ts. Abre http://localhost:4173 y mantén la terminal abierta. Para detenerlo usa Ctrl+C. La base local conserva los datos entre arranques; no la elimines para resolver un error de acceso.')
    p('Para reiniciar únicamente una demostración, la persona responsable debe detenerla y ejecutar node scripts/reset.ts --confirmar. Se guarda una copia local antes de regenerar datos ficticios. No se debe realizar esta operación sobre información de uso real. Las instrucciones de despliegue y persistencia están en README.md, en la raíz del repositorio.')
    h('Anexo B. Guion del vídeo demostrativo pendiente')
    p('Mostrar acceso con distintos perfiles; buscar instrumento; crear reserva válida y provocar un conflicto; consultar técnico y prioridad UCO; cancelar explicando las 24 horas; comunicar avería y registrar reparación; programar mantenimiento; registrar uso real; obtener CSV; emitir factura de mes cerrado y recuperar su PDF. Terminar indicando qué integraciones están simuladas. El vídeo debe grabarlo el equipo y aportar su enlace; este guion no acredita su existencia.')
    h('Anexo C. Fuentes, capturas y versión')
    p('Guía basada en docs/MANUAL-USUARIO.md, en el código examinado y en el recorrido Firefox documentado en el manual técnico. Las 16 imágenes proceden de la ejecución de scripts/browser-check.ts con una base en memoria; no son maquetas ni contienen datos productivos. Se han añadido puntos de captura para incidencia, alta externa, documentación, contacto y bandeja.')
    url('Repositorio del proyecto',repo)
    p('Las fechas y nombres de ejemplo pueden diferir de tu instalación, porque la semilla se crea solo en una base vacía y el recorrido usa un reloj simulado. Antes de entregar, el equipo debe adaptar este documento a la plantilla oficial de Moodle y revisar que las instrucciones correspondan a la versión que se vaya a demostrar.')
    return tech,user
