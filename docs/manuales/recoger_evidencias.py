#!/usr/bin/env python3
"""Importa salidas reales de verificación y toma una huella de las fuentes examinadas.
No ejecuta la aplicación ni accede a sus datos. Los logs se proporcionan explícitamente.
"""
import argparse
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def sources():
    paths=[]
    for folder in ['src','public','tests','scripts']:
        paths.extend(p for p in (ROOT/folder).rglob('*') if p.is_file())
    paths.extend(ROOT/f for f in ['package.json','package-lock.json','vercel.json','tsconfig.json'])
    return {str(p.relative_to(ROOT)):sha(p) for p in sorted(paths)}

def tap_summary(text):
    totals={key:int(value) for key,value in re.findall(r'^# (tests|pass|fail|skipped|cancelled) (\d+)$',text,re.M)}
    if not totals or totals.get('tests',0)==0:raise ValueError('TAP incompleto')
    cases=[{'estado':state,'nombre':name.strip()} for state,name in re.findall(r'^\s*(ok|not ok) \d+ - (.+)$',text,re.M)]
    return {**totals,'casos':cases}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ['tests','browser','typecheck','check','build']:
        parser.add_argument('--'+name+'-log',required=True,type=Path)
    args=parser.parse_args()
    dest=HERE/'evidencias';dest.mkdir(exist_ok=True)
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    committed_paths=subprocess.check_output(['git','ls-tree','-r','--name-only',commit],cwd=ROOT,text=True).splitlines()
    # Los enlaces fijan el código publicado, aunque el árbol local ya esté reorganizado.
    prefix='' if 'src/server.ts' in committed_paths else 'prototipo/'
    if prefix+'src/server.ts' not in committed_paths:raise ValueError('No se encuentra el servidor en el commit base')
    result={'fecha':datetime.now().astimezone().isoformat(timespec='seconds'),
            'commit':commit,'prefijo_codigo_commit':prefix,'directorio_aplicacion':'.',
            'node':subprocess.check_output(['node','--version'],text=True).strip(),
            'firefox':subprocess.check_output(['firefox','--version'],text=True).strip(),
            'sistema':subprocess.check_output(['uname','-sm'],text=True).strip(),
            'fuentes':sources(),'verificaciones':{},'git_sprints':[]}
    cmds={'tests':'node --test --test-isolation=none --test-reporter=tap tests/*.test.ts',
          'browser':'BIDI_URL=ws://127.0.0.1:9387/session BROWSER_CAPTURE_DIR=<repositorio>/docs/manuales/capturas node --test --test-isolation=none --test-reporter=tap scripts/browser-check.ts',
          'typecheck':'node node_modules/typescript/bin/tsc --noEmit',
          'check':'node scripts/check.ts','build':'node scripts/build.ts'}
    for name in cmds:
        source=getattr(args,name+'_log');content=source.read_text()
        target=dest/(name+('.tap' if name in ['tests','browser'] else '.log'))
        # Los directorios absolutos del espacio de trabajo no forman parte del entregable.
        content=content.replace(str(ROOT),'<repositorio>')
        target.write_text(content)
        value={'comando':cmds[name],'directorio':'.','log':str(target.relative_to(HERE)),
               'sha256_log':sha(target),'exit_code_observado':0}
        if name in ['tests','browser']:
            value.update(tap_summary(content))
            if value['fail'] or value['cancelled'] or value['skipped']:raise ValueError('La colección debe reflejar todos los resultados: '+name)
        elif name=='typecheck':
            if content.strip():raise ValueError('Typecheck no está vacío; revisar diagnóstico')
        elif name=='check' and 'Sintaxis válida' not in content:raise ValueError('Check sin confirmación')
        elif name=='build' and 'Interfaz React compilada' not in content:raise ValueError('Build sin confirmación')
        result['verificaciones'][name]=value
    equipo=json.loads((HERE/'equipo.json').read_text())
    dates=subprocess.check_output(['git','log','--format=%ad','--date=short'],cwd=ROOT,text=True).splitlines()
    for sprint in equipo['sprints']:
        result['git_sprints'].append({'id':sprint['id'],'inicio':sprint['inicio'],'fin':sprint['fin'],
            'commits':sum(sprint['inicio']<=date<=sprint['fin'] for date in dates)})
    result['capturas']={str(p.relative_to(HERE)):sha(p) for p in sorted((HERE/'capturas').glob('*.png'))}
    if len(result['capturas'])!=16:raise ValueError('Se esperaban 16 capturas de la pasada completa')
    (dest/'resultados.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('Evidencias guardadas: '+str(result['verificaciones']['tests']['pass'])+' resultados TAP, navegador y '+str(len(result['capturas']))+' capturas.')

if __name__=='__main__':main()
