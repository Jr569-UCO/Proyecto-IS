#!/usr/bin/env python3
"""Genera los dos PDF obligatorios y el estado de cumplimiento sin ocultar pendientes."""
import hashlib
import json
from tempfile import TemporaryDirectory
from pathlib import Path
from urllib.parse import urlparse
from catalogo import RF, HU, CU, CLASES
from contenido import documents
from diagramas import generate
from maquetacion import write_pdf
from recoger_evidencias import sources, sha

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]

def load():
    e=json.loads((HERE/'equipo.json').read_text())
    evidence=json.loads((HERE/'evidencias/resultados.json').read_text())
    if not e['grupo'].isdigit():raise ValueError('Número de grupo inválido')
    for key in ['repositorio','tablero_url','video_url']:
        value=e.get(key)
        if value and (urlparse(value).scheme!='https' or not urlparse(value).netloc):raise ValueError('Enlace HTTPS inválido: '+key)
    if sources()!=evidence['fuentes']:raise ValueError('El código cambió respecto a las pruebas: actualizar evidencias antes de generar.')
    for name,value in evidence['verificaciones'].items():
        if value['exit_code_observado']!=0 or sha(HERE/value['log'])!=value['sha256_log']:raise ValueError('Log alterado: '+name)
    for path,digest in evidence['capturas'].items():
        if sha(HERE/path)!=digest:raise ValueError('Captura alterada: '+path)
    assert [r[0] for r in RF]==list(range(1,31))
    assert len(HU)==26 and [c[0] for c in CU]==[f'{i:02d}' for i in range(1,18)]
    ids={c[0] for c in CU};names={c[0] for c in CLASES}
    assert all(cus and set(cus.split())<=ids for _,_,cus,_,_ in RF)
    assert all(classes and set(classes.split())<=names for *_,classes in CU)
    return e,evidence

def compliance(e):
    scrum=bool(e['tablero_url']) and all(s['product_owner'] and s['scrum_master'] and s['desarrolladores'] and s['historias'] and s['estimacion'] is not None and s['completado'] is not None and s['evidencia_url'] for s in e['sprints'])
    items=[
      ('PDF técnico con nombre obligatorio',True,'docs/entregas/ManualTecnicoEquipo'+e['grupo']+'.pdf'),
      ('PDF de usuario con nombre obligatorio',True,'docs/entregas/ManualUsuarioEquipo'+e['grupo']+'.pdf'),
      ('Portada corporativa, versión, grupo e integrantes',True,'Portadas; entidad desarrolladora académica. Confirmar identidad si Moodle exige empresa concreta.'),
      ('Introducción: objetivo, contexto, propósito, alcance y alternativas',True,'Manual técnico §1.'),
      ('Scrum: enlace activo, roles reales y gráficas del equipo',scrum,'Manual técnico §2. YouTrack aplazado por el usuario; roles, HU y esfuerzo reales pendientes. Gráficas actuales de Git/trazabilidad no sustituyen burndown.'),
      ('ERS con estructura IEEE 830; solicitados e inferidos',True,'Manual técnico §3: 30 RF, 8 RI, 3 RNF y 8 inferidos; integraciones pendientes explícitas.'),
      ('Análisis: HU, aceptación, CU y diagrama UML',True,'Manual técnico §4: 26 HU, 17 CU y tres vistas del diagrama.'),
      ('Diseño: clases UML, fichas y secuencias',True,'Manual técnico §5: tres vistas de clases, 14 fichas y cuatro secuencias. Fichas en formato editorial provisional.'),
      ('Matrices RF ↔ CU y CU ↔ clases',True,'Manual técnico §6: sin filas huérfanas. La relación no acredita aceptación.'),
      ('Implementación, entorno y enlace GitHub',True,'Manual técnico §7. Enlaces activos en PDF; acceso docente al repositorio privado por comprobar.'),
      ('Pruebas: diseño tabular, resultados y enlace al código',True,'Manual técnico §8: 36 fichas y catálogo TAP completo; autoría real y plantilla oficial pendientes.'),
      ('Declaración IA por fase y auditoría crítica del equipo',bool(e['auditoria_ia_equipo']),'Manual técnico §9. Declaración P2 y trabajo de esta revisión descritos; faltan auditoría y firma de los integrantes de esta edición.'),
      ('Referencias y bibliografía',True,'Manual técnico §10; fuentes internas y referencias oficiales enlazadas.'),
      ('Manual usuario: presentación, navegación, subsistemas y capturas',True,'Manual usuario §§1–8: 16 capturas actuales y guía por perfil.'),
      ('Manual usuario: FAQ, glosario y anexos',True,'Manual usuario §§9–10 y anexos.'),
      ('Formato y plantillas publicadas en Moodle',bool(e['plantillas_moodle']),'No están disponibles; requiere contraste real de ambos PDF y de las tablas. Aportar ruta y registrar revisión, no solo rellenar el campo.'),
      ('Compatibilidad con C++ / Eclipse / CUTE de P4 local',bool(e['autorizacion_stack_alternativo']),'El código es TypeScript/Node. Requiere autorización docente verificable o resolver la diferencia de implementación.'),
      ('Vídeo demostrativo adicional en P4 local',bool(e['video_url']),'Manual usuario anexo B incluye guion; no se ha encontrado vídeo ni enlace. No está en la lista mínima del mensaje, sí en las diapositivas locales.'),
    ]
    return {'apto_para_entrega':all(ok for _,ok,_ in items),
            'criterios':[{'criterio':name,'estado':'documentado' if ok else 'pendiente','evidencia':why} for name,ok,why in items]}

def main():
    e,evidence=load()
    generate(HERE/'figuras',evidence)
    tech,user=documents(e,evidence,HERE)
    out=ROOT/'docs/entregas';out.mkdir(exist_ok=True)
    manifest={'fecha_evidencia':evidence['fecha'],'commit_base':evidence['commit'],'documentos':{},'trazabilidad':{'RF':len(RF),'HU':len(HU),'CU':len(CU),'clases_tipos':len(CLASES)}}
    with TemporaryDirectory(prefix='.manuales-',dir=out) as temporary:
        ready=[]
        for stem,title,blocks in [('ManualTecnicoEquipo','Manual técnico',tech),('ManualUsuarioEquipo','Manual de usuario',user)]:
            path=out/(stem+e['grupo']+'.pdf')
            draft=Path(temporary)/path.name
            info=write_pdf(draft,title,e,blocks,evidence['fecha'][:10])
            info['sha256']=sha(draft);info['bytes']=draft.stat().st_size
            manifest['documentos'][str(path.relative_to(ROOT))]=info
            ready.append((draft,path))
            print(path.name+': '+str(info['paginas'])+' páginas; '+str(info['bloques_verificados'])+' bloques dentro de márgenes.')
        # Conservar los entregables anteriores si falla cualquiera de las dos maquetaciones.
        for draft,path in ready:draft.replace(path)
    manifest['fuentes_editoriales']={p.name:sha(p) for p in sorted(HERE.glob('*.py'))}
    manifest['fuentes_editoriales']['equipo.json']=sha(HERE/'equipo.json')
    report=compliance(e)
    (HERE/'cumplimiento.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    text=['# Revisión de entregables — equipo '+e['grupo'],'',
          '**Estado: '+('documentado, sujeto a revisión académica' if report['apto_para_entrega'] else 'pendiente de cierre; no afirmar cumplimiento total')+'.**','',
          'Fecha de evidencia: '+evidence['fecha']+'. Código base: `'+evidence['commit']+'`.','',
          'Los PDF integran el contenido disponible. «Documentado» confirma el contenido generado, no aceptación del cliente, autorización docente ni conformidad con plantillas no disponibles.','',
          '| Condición | Estado | Evidencia / acción |','| --- | --- | --- |']
    for item in report['criterios']:text.append('| '+item['criterio']+' | '+item['estado']+' | '+item['evidencia']+' |')
    text+=['','El usuario ha pospuesto compartir YouTrack; se mantiene pendiente sin inventar una URL ni roles. Las métricas Git son actividad observada, no esfuerzo o velocidad Scrum.','',
           'Código, pruebas y documentos nuevos están preparados en el árbol local. No se ha realizado commit ni push. Comprobar el acceso docente a GitHub y publicar la versión final cuando corresponda.','']
    (HERE/'CUMPLIMIENTO.md').write_text('\n'.join(text))
    (HERE/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':main()
