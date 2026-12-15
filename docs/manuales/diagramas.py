"""Figuras UML editables y gráficas derivadas de evidencias, sin datos de sprint inventados."""
import json
import math
import subprocess
import os
import tempfile
from pathlib import Path
import cairo
from maquetacion import color, label, layout

def canvas(path,w,h):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h);c=cairo.Context(s)
    c.set_source_rgb(1,1,1);c.paint();c.set_line_width(3);color(c,'brand')
    return s,c

def line(c,x,y,xx,yy,dashed=False,arrow=False):
    c.new_path()
    color(c,'brand');c.set_dash([10,8] if dashed else [])
    c.move_to(x,y);c.line_to(xx,yy);c.stroke();c.set_dash([])
    if arrow:
        angle=math.atan2(yy-y,xx-x)
        for sign in [-1,1]:
            c.move_to(xx,yy);c.line_to(xx-17*math.cos(angle+sign*.45),yy-17*math.sin(angle+sign*.45));c.stroke()

def actor(c,name,x,y):
    c.new_path();color(c,'brand');c.arc(x,y,18,0,2*math.pi);c.stroke()
    line(c,x,y+18,x,y+77);line(c,x-31,y+40,x+31,y+40)
    line(c,x,y+77,x-28,y+110);line(c,x,y+77,x+28,y+110)
    label(c,name,x-100,y+121,200,25,True,center=True)

def usecases(folder,name,title,cases,actors,edges,relations=()):
    height=260+len(cases)*185
    path=folder/(name+'.png');s,c=canvas(path,1500,height)
    label(c,title,50,20,1400,32,True,center=True)
    c.new_path();c.rectangle(470,90,980,height-180);c.stroke()
    label(c,'SG-CICT · implementación local',500,108,900,25,True)
    positions={}
    for i,(ident,text) in enumerate(cases):
        x=905;y=225+185*i
        positions[ident]=(x,y)
        c.new_path();c.save();c.translate(x,y);c.scale(280,70);c.arc(0,0,1,0,2*math.pi);c.restore();c.stroke()
        text=ident+'\n'+text
        _,hh=layout(c,text,510,28)
        label(c,text,x-255,y-hh/2,510,28,center=True)
    for i,name_ in enumerate(actors):
        y=190+i*280;actor(c,name_,155,y)
        for ident in edges[i]:
            x2,y2=positions[ident];line(c,215,y+50,x2-280,y2)
    for i,(source,target,text) in enumerate(relations):
        x,y=positions[source];xx,yy=positions[target]
        route=1260+i*55
        line(c,x+280,y,route,y,True);line(c,route,y,route,yy,True);line(c,route,yy,xx+280,yy,True,True)
        c.save();c.translate(route+12,(y+yy)/2+70);c.rotate(-math.pi/2)
        label(c,text,0,0,180,23,center=True);c.restore()
    label(c,'Administración dispone de acceso operativo por RF-30.\nMoodle y SMTP son servicios objetivo aún sin conexión.',480,height-72,940,23)
    s.write_to_png(str(path))
    (folder/(name+'.json')).write_text(json.dumps({'title':title,'cases':cases,'actors':actors,'edges':edges,'relations':relations},ensure_ascii=False,indent=2)+'\n')

def sequence(folder,name,title,participants,messages):
    path=folder/(name+'.png');height=240+len(messages)*110
    s,c=canvas(path,1500,height)
    label(c,title,45,20,1410,31,True,center=True)
    step=1320/(len(participants)-1);xs=[90+i*step for i in range(len(participants))]
    for x,p in zip(xs,participants):
        c.new_path();c.rectangle(x-85,90,170,75);c.stroke();label(c,p,x-80,101,160,23,True,center=True)
        line(c,x,165,x,height-20,True)
    for i,(source,target,text,reply) in enumerate(messages):
        y=260+i*110;x=xs[source];xx=xs[target]
        if source==target:
            line(c,x,y,x+65,y);line(c,x+65,y,x+65,y+36);line(c,x+65,y+36,x,y+36,reply,True)
            label(c,text,x+76,y-10,440,23)
        else:
            line(c,x,y,xx,y,reply,True)
            text=str(i+1)+'. '+text
            width=abs(x-xx)-24
            _,hh=layout(c,text,width,24)
            label(c,text,min(x,xx)+12,y-hh-12,width,24,center=True)
    s.write_to_png(str(path))
    (folder/(name+'.json')).write_text(json.dumps({'title':title,'participants':participants,'messages':messages},ensure_ascii=False,indent=2)+'\n')

def classes(folder,name,nodes,edges):
    # Compartimentos UML de nombre, atributos y operaciones. Interfaces se marcan explícitamente.
    src=['digraph G { graph [rankdir=TB, bgcolor="white", nodesep=.6, ranksep=.7, dpi=180];',
         'node [shape=record, fontname="DejaVu Sans", fontsize=12, color="#392750", penwidth=1.5, margin=".15,.12"];',
         'edge [fontname="DejaVu Sans", fontsize=10, color="#392750"];']
    for ident,name_,attrs,ops in nodes:
        text=name_+'|'+r'\l'.join(attrs)+r'\l|'+r'\l'.join(ops)+r'\l'
        src.append(ident+' [label="{'+text+'}"];')
    for source,target,attrs in edges:src.append(source+' -> '+target+' ['+attrs+'];')
    src.append('}')
    dot=folder/(name+'.dot');dot.write_text('\n'.join(src)+'\n')
    subprocess.run(['dot','-Tpng',str(dot),'-o',str(folder/(name+'.png'))],check=True,capture_output=True)

def generate(folder,evidence):
    folder.mkdir(parents=True,exist_ok=True)
    usecases(folder,'cu-reservas','UML · Consulta, reserva y prioridad',
       [('CU03','Consultar catálogo / disponibilidad'),('CU04','Reservar instrumento'),('CU05','Asignar técnico'),('CU06','Prioridad UCO'),('CU07','Cancelar reserva'),('CU08','Registrar cargo y suspensión')],
       ['Investigación\nUCO / externa'],[['CU03','CU04','CU07']], [('CU05','CU04','«extend»'),('CU06','CU04','«extend»'),('CU08','CU07','«extend»')])
    usecases(folder,'cu-tecnico','UML · Gestión técnica',
       [('CU09','Registrar incidencia'),('CU15','Registrar reparación'),('CU10','Reservar mantenimiento'),('CU11','Registrar uso real')],
       ['Investigación','Personal técnico'],[['CU09'],['CU09','CU15','CU10','CU11']])
    usecases(folder,'cu-comunes','UML · Acceso, comunicación y contabilidad',
       [('CU01','Iniciar / cerrar sesión'),('CU02','Gestionar cuentas y contratos'),('CU13','Consultar contacto'),('CU14','Avisos en bandeja'),('CU12','Obtener informe mensual'),('CU16','Emitir factura / tarifas'),('CU17','Archivar / recuperar informe')],
       ['Todos los roles','Administración','Contabilidad'],[['CU01','CU13','CU14'],['CU02'],['CU12','CU16','CU17']])
    classes(folder,'clases-dominio',[
       ('U','«interface» User',['+id: number','+role: Role','+contractStart, contractEnd: number','+suspendedUntil: number'],['(datos; sin métodos)']),
       ('I','«interface» Instrument',['+id: number','+room: string','+state: disponible / averiado','+needsTechnician: number'],['(datos; sin métodos)']),
       ('B','«interface» Booking',['+id: number','+startsAt, endsAt: number','+status: BookingStatus','+kind: experimento / mantenimiento','+actualStart, actualEnd: number?'],['(datos; sin métodos)']),
       ('P','«interface» Incident',['+id: number','+description: string','+resolvedAt: number?','+resolution: string?'],['(datos; sin métodos)'])],
       [('B','U','label="titular", taillabel="0..*", headlabel="1", arrowhead=none'),('B','U','label="técnico", taillabel="0..*", headlabel="0..1", arrowhead=none'),('B','I','taillabel="0..*", headlabel="1", arrowhead=none'),('P','I','taillabel="0..*", headlabel="1", arrowhead=none'),('P','U','label="autor", taillabel="0..*", headlabel="1", arrowhead=none')])
    classes(folder,'clases-servicios',[
       ('A','Auth',['+db: DatabaseSync','+now: () → number'],['+login(email, password)','+session(token, options)','+logout(token)']),
       ('S','CictSystem',['+db: DatabaseSync','+now: () → number'],['+createBooking(actor, input)','+cancelBooking(actor, id)','+createIncident(actor, id, text)','+resolveIncident(actor, id, text)','+recordUsage(actor, id, action)','+report(actor, month)','-plan(actor, input)']),
       ('C','Accounting',['+db: DatabaseSync','+system: CictSystem'],['+createInvoice(actor, month, userId)','+archiveReport(actor, month)','+updateRate(actor, id, value)','+document(actor, id)']),
       ('E','DomainError',['+status: number','+code?: string'],['+constructor(message, status, code)'])],
       [('C','S','label="usa", arrowhead=vee'),('A','E','label="crea", style=dashed, arrowhead=vee'),('S','E','label="crea", style=dashed, arrowhead=vee'),('C','E','label="crea", style=dashed, arrowhead=vee')])
    classes(folder,'clases-contabilidad',[
       ('D','«interface» AccountingDocument',['+id, number, month, issuedAt','+kind: factura / informe','+customer: objeto / null','+totalCents: number'],['(instantánea inmutable)']),
       ('C','«interface» ChargeRow',['+hourlyRateCents: number','+usageAmountCents: number','+cancellationAmountCents: number','+totalCents: number'],['(datos; sin métodos)']),
       ('R','«interface» ReportRow',['+userId, instrumentId: number','+usageHours: number','+cancellationHours: number','+totalHours: number'],['(datos; sin métodos)']),
       ('T','«interface» InstrumentRate',['+instrumentId: number','+hourlyRateCents: number'],['(datos; sin métodos)']),
       ('N','«interface» Notification',['+userId: number','+title, message: string','+createdAt, readAt: number?'],['(datos; sin métodos)'])],
       [('D','C','label="lines", arrowtail=diamond, dir=both, arrowhead=none, taillabel="1", headlabel="0..*"'),('C','R','arrowhead=empty'),('C','T','label="copia tarifa al emitir", style=dashed, arrowhead=vee')])
    sequence(folder,'secuencia-acceso','UML · CU01: acceso local y sesión', ['Persona','React','HTTP','Auth','SQLite'],[
       (0,1,'Introducir credenciales',False),(1,2,'POST /api/login',False),(2,3,'login(email, password)',False),(3,4,'Consultar cuenta y acceso',False),(4,3,'Cuenta y hash',True),(3,4,'Guardar resumen token / CSRF',False),(3,2,'Sesión o DomainError',True),(2,1,'Cookie + usuario + CSRF / 401–403',True),(1,0,'Panel o explicación',True)])
    sequence(folder,'secuencia-reserva','UML · CU04/CU06: reserva con prioridad', ['Persona','React / HTTP','CictSystem','SQLite'],[
       (0,1,'Confirmar instrumento / franja',False),(1,2,'createBooking(actor, input)',False),(2,3,'BEGIN IMMEDIATE',False),(2,3,'plan: recursos, contrato y conflictos',False),(3,2,'Plan o error',True),(2,3,'[prioridad] desplazar y guardar avisos',False),(2,3,'Insertar reserva y actividad',False),(2,3,'[éxito] COMMIT / [error] ROLLBACK',False),(2,1,'id o DomainError',True),(1,0,'Confirmación o conflicto',True)])
    sequence(folder,'secuencia-incidencia','UML · CU09: parte de avería', ['Persona','React / HTTP','CictSystem','SQLite'],[
       (0,1,'Enviar instrumento / descripción',False),(1,2,'createIncident(actor, id, text)',False),(2,3,'BEGIN IMMEDIATE; insertar parte',False),(2,3,'Marcar equipo averiado',False),(2,3,'SELECT DISTINCT afectados',False),(3,2,'Titulares con citas / usos activos',True),(2,3,'Insertar avisos y actividad',False),(2,3,'[éxito] COMMIT / [error] ROLLBACK',False),(2,1,'id del parte o error',True),(1,0,'Estado averiado y citas conservadas',True)])
    sequence(folder,'secuencia-factura','UML · CU16: emitir factura e historial', ['Contabilidad','HTTP','Accounting','CictSystem','SQLite'],[
       (0,1,'Generar factura cliente / mes',False),(1,2,'createInvoice(actor, month, id)',False),(2,4,'BEGIN; buscar factura existente',False),(4,2,'[si existe] instantánea original',True),(2,3,'[si falta] report(actor, month)',False),(3,4,'Agrupar uso y cancelaciones',False),(3,2,'Filas mensuales',True),(2,4,'[si falta] guardar copia e importes',False),(2,4,'COMMIT / ROLLBACK',False),(2,1,'Documento guardado o reutilizado',True),(1,0,'201 nueva / 200 existente; PDF',True)])
    os.environ.setdefault('MPLCONFIGDIR',str(Path(tempfile.gettempdir())/'sg-cict-manuales-matplotlib'))
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    data=evidence['git_sprints'];counts=[x['commits'] for x in data]
    fig,ax=plt.subplots(figsize=(8,3.8),layout='constrained')
    ax.bar([str(x['id']) for x in data],counts,color='#594270')
    ax.set(title='Actividad observada en Git por semana de P4',xlabel='Sprint según calendario de P4',ylabel='Commits (fecha de autor)')
    ax.set_yticks(range(max(counts+[1])+1));ax.spines[['top','right']].set_visible(False)
    for i,n in enumerate(counts):ax.text(i,n+.1,str(n),ha='center')
    fig.savefig(folder/'seguimiento-git.png',dpi=180);plt.close(fig)
    fig,ax=plt.subplots(figsize=(8,3.8),layout='constrained')
    ax.bar(['RF con CU enlazado','CU con tipos enlazados'],[30,17],color=['#594270','#ae822e'])
    ax.set(title='Seguimiento documental: relaciones revisadas',ylabel='Elementos relacionados (no aceptación del cliente)')
    ax.set_ylim(0,34);ax.spines[['top','right']].set_visible(False)
    for i,n in enumerate([30,17]):ax.text(i,n+.5,str(n),ha='center')
    fig.savefig(folder/'seguimiento-trazabilidad.png',dpi=180);plt.close(fig)
