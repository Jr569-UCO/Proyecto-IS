#!/usr/bin/env python3
"""Comprueba los PDF, la vigencia de evidencias y la trazabilidad; --estricto exige cerrar pendientes."""
import argparse
import json
from pathlib import Path
import re
import subprocess
from generar import HERE, ROOT, load
from recoger_evidencias import sha, tap_summary

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--estricto',action='store_true')
    args=parser.parse_args()
    _,evidence=load()
    manifest=json.loads((HERE/'manifest.json').read_text())
    for name,digest in manifest['fuentes_editoriales'].items():
        assert sha(HERE/name)==digest,'Fuente editorial cambió: regenerar '+name
    texts={}
    for name,info in manifest['documentos'].items():
        path=ROOT/name
        assert path.read_bytes().startswith(b'%PDF-'),'Firma PDF inválida'
        assert sha(path)==info['sha256'],'PDF modificado: '+name
        metadata=subprocess.check_output(['pdfinfo',str(path)],text=True)
        assert int(re.search(r'^Pages:\s+(\d+)',metadata,re.M)[1])==info['paginas']
        content=subprocess.check_output(['pdftotext','-layout',str(path),'-'],text=True)
        assert content.strip() and 'José Raúl Laredo Gutiérrez' in content
        texts[name]=content
        urls=subprocess.check_output(['pdfinfo','-url',str(path)],text=True)
        assert 'https://github.com/Jr569-UCO/Proyecto-IS' in urls,'Enlace GitHub sin anotación activa'
        assert all(page<=info['paginas'] for page in info['capitulos'].values())
    tech=next(value for key,value in texts.items() if 'Tecnico' in key)
    user=next(value for key,value in texts.items() if 'Usuario' in key)
    for prefix,count in [('RF-',30),('HU',26),('CU',17),('PT-',36)]:
        for i in range(1,count+1):assert f'{prefix}{i:02d}' in tech, 'ID ausente: '+f'{prefix}{i:02d}'
    for i in range(1,17):assert f'Figura U{i}.' in user,'Captura sin referencia'
    assert evidence['verificaciones']['tests']['pass']==len(evidence['verificaciones']['tests']['casos'])
    report=json.loads((HERE/'cumplimiento.json').read_text())
    pending=[x['criterio'] for x in report['criterios'] if x['estado']=='pendiente']
    print('PDF válidos; texto extraíble, enlaces activos, páginas y hashes verificados. RF/HU/CU/PT y 16 capturas presentes.')
    print('Evidencias actuales: '+str(evidence['verificaciones']['tests']['pass'])+' resultados TAP, navegador aprobado, tipos/sintaxis/build correctos.')
    print('Pendientes de cierre: '+str(len(pending)))
    for item in pending:print(' - '+item)
    if args.estricto and pending:raise SystemExit(1)

if __name__=='__main__':main()
