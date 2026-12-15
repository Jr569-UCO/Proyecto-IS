import { workerData } from 'node:worker_threads';

// El cliente de red vive en un worker: el dominio conserva su interfaz SQLite
// síncrona y la transacción completa utiliza una única conexión remota.
const { port, signal, url, authToken } = workerData;
const flag = new Int32Array(signal);
const ready = (async () => {
  const { createClient } = await (process.env.CICT_BUNDLE_REMOTE === '1'
    ? import('@libsql/client/http')
    : url.startsWith('file:') ? import('@libsql/client') : import('@libsql/client/http'));
  return createClient({url,authToken,intMode:'number'});
})();
// Registrar el rechazo antes del primer mensaje evita que un fallo de carga
// termine el hilo sin devolver el error al proceso que está esperando.
ready.catch(()=>{});
let transaction;
port.on('message', async ({ operation, sql, args }) => {
  let response;
  try {
    const client = await ready;
    let result;
    if (operation === 'close') {
      transaction?.close(); client.close();
    } else if (operation === 'exec') {
      const command = sql.trim().replace(/;$/, '').toUpperCase();
      if (command === 'BEGIN IMMEDIATE') {
        if (transaction) throw new Error('No se permiten transacciones anidadas.');
        transaction = await client.transaction('write');
      } else if (command === 'COMMIT' || command === 'ROLLBACK') {
        try {
          if (transaction && !transaction.closed) await transaction[command === 'COMMIT' ? 'commit' : 'rollback']();
        } finally { transaction?.close(); transaction = undefined; }
      } else await (transaction ?? client).executeMultiple(sql);
    } else {
      const query = await (transaction ?? client).execute({sql,args});
      if (operation === 'run') result = {changes:query.rowsAffected,lastInsertRowid:query.lastInsertRowid??0n};
      else {
        const rows = query.rows.map(row => Object.fromEntries(query.columns.map((name,index)=>[name,row[index]])));
        result = operation === 'get' ? rows[0] : rows;
      }
    }
    response = {ok:true,result};
  } catch (error) {
    const message = String(error.message??'Error de conexión con la base persistente.');
    response = {ok:false,error:authToken?message.replaceAll(authToken,'<REDACTED>'):message};
  }
  port.postMessage(response);
  Atomics.store(flag,0,1);
  Atomics.notify(flag,0);
});
