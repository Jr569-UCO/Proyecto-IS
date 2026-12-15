// Servidor Hrana HTTP de prueba: ejecuta SQL real en SQLite, en otro hilo.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { parentPort, workerData } from 'node:worker_threads';

const streams=new Map();let sequence=0;
const decode=value=>value.type==='null'?null:value.type==='blob'?Buffer.from(value.base64,'base64'):value.type==='integer'?Number(value.value):value.value;
const encode=value=>value===null?{type:'null'}:typeof value==='number'?{type:Number.isInteger(value)?'integer':'float',value:Number.isInteger(value)?String(value):value}:typeof value==='bigint'?{type:'integer',value:String(value)}:typeof value==='string'?{type:'text',value}:{type:'blob',base64:Buffer.from(value).toString('base64')};
function execute(stream,input){
  const statement=stream.db.prepare(input.sql??stream.sql.get(input.sql_id));
  const cols=statement.columns().map(column=>({name:column.name,decltype:column.type??null}));
  const args=(input.args??[]).map(decode);
  if(cols.length){
    statement.setReturnArrays(true);
    const rows=statement.all(...args).map(row=>row.map(encode));
    return {cols,rows,affected_row_count:0,last_insert_rowid:null};
  }
  const result=statement.run(...args);
  return {cols:[],rows:[],affected_row_count:Number(result.changes),last_insert_rowid:String(result.lastInsertRowid)};
}
function condition(input,results,errors,db){
  if(!input)return true;
  if(input.type==='ok')return results[input.step]!==null;
  if(input.type==='error')return errors[input.step]!==null;
  if(input.type==='not')return !condition(input.cond,results,errors,db);
  if(input.type==='and')return input.conds.every(value=>condition(value,results,errors,db));
  if(input.type==='or')return input.conds.some(value=>condition(value,results,errors,db));
  return !db.isTransaction;
}
function request(stream,input){
  switch(input.type){
    case 'execute': return {type:'execute',result:execute(stream,input.stmt)};
    case 'sequence': stream.db.exec(input.sql);return {type:'sequence'};
    case 'store_sql':stream.sql.set(input.sql_id,input.sql);return {type:'store_sql'};
    case 'close_sql':stream.sql.delete(input.sql_id);return {type:'close_sql'};
    case 'batch':{
      const step_results=[],step_errors=[];
      for(const step of input.batch.steps){
        if(!condition(step.condition,step_results,step_errors,stream.db)){step_results.push(null);step_errors.push(null);continue;}
        try{step_results.push(execute(stream,step.stmt));step_errors.push(null);}
        catch(error){step_results.push(null);step_errors.push({message:error.message,code:'SQLITE_ERROR'});}
      }
      return {type:'batch',result:{step_results,step_errors}};
    }
    case 'close':stream.db.close();stream.closed=true;return {type:'close'};
    default:throw new Error('Petición Hrana no soportada en la prueba: '+input.type);
  }
}
const server=createServer(async(req,res)=>{
  if(req.headers.authorization!=='Bearer test-credential'){res.writeHead(401);res.end('Unauthorized');return;}
  if(!req.url.endsWith('/v2/pipeline')){res.writeHead(404);res.end();return;}
  try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const input=JSON.parse(Buffer.concat(chunks).toString());
    const baton=input.baton??String(++sequence);
    let stream=streams.get(baton);
    if(!stream){stream={db:new DatabaseSync(workerData.databasePath),sql:new Map()};stream.db.exec('PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL');streams.set(baton,stream);}
    const results=input.requests.map(item=>{
      try{return {type:'ok',response:request(stream,item)};}
      catch(error){return {type:'error',error:{message:error.message,code:'SQLITE_ERROR'}};}
    });
    if(stream.closed)streams.delete(baton);
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({baton:stream.closed?null:baton,base_url:null,results}));
  }catch(error){res.writeHead(500);res.end(String(error.message));}
});
server.listen(0,'127.0.0.1',()=>parentPort.postMessage(server.address().port));
