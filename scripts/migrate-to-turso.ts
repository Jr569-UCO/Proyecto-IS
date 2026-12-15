/** Copia una base local a una base Turso/libSQL vacía; conserva IDs, sesiones y documentos. */
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { transaction } from '../src/database.ts';
import { openLibsqlDatabase } from '../src/libsql-database.ts';
import { seedDatabase } from '../src/seed.ts';

const TABLES=['users','account_suspensions','instruments','instrument_rates','bookings','incidents','notifications','sessions','activity','accounting_documents'];
export function copyDatabase(source: DatabaseSync,target: DatabaseSync): number {
  return transaction(target,()=>{
    for(const table of TABLES){
      if(Number(target.prepare('SELECT COUNT(*) AS n FROM '+table).get()!.n)>0) throw new Error('La base de destino ya contiene datos. La migración no sobrescribe ni mezcla bases.');
    }
    let copied=0;
    source.exec('BEGIN');
    try{
      for(const table of TABLES){
        if(!source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table))continue;
        const rows=source.prepare('SELECT * FROM '+table).all();
        if(!rows.length)continue;
        const columns=Object.keys(rows[0]);
        const insert=target.prepare('INSERT INTO '+table+' ('+columns.map(name=>'"'+name.replaceAll('"','""')+'"').join(',')+') VALUES('+columns.map(()=>'?').join(',')+')');
        for(const row of rows){insert.run(...columns.map(column=>row[column]));copied++;}
      }
    }finally{source.exec('ROLLBACK');}
    return copied;
  });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const url=process.env.TURSO_DATABASE_URL,token=process.env.TURSO_AUTH_TOKEN;
  if(!url||!token)throw new Error('Configura TURSO_DATABASE_URL y TURSO_AUTH_TOKEN antes de ejecutar la migración.');
  const source=new DatabaseSync(resolve(process.argv[2]??'data/prototipo.sqlite'),{readOnly:true});
  const target=openLibsqlDatabase(url,token);
  try{
    const copied=copyDatabase(source,target);seedDatabase(target);
    console.log('Migración completada: '+copied+' registros copiados. La base local se conserva.');
  }finally{source.close();target.close();}
}
