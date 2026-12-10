import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';

/** Adaptador de las operaciones SQLite utilizadas por el dominio; no hay réplicas ni copias en /tmp. */
export function openLibsqlDatabase(url: string,authToken?: string): DatabaseSync {
  const signal=new SharedArrayBuffer(4),flag=new Int32Array(signal),channel=new MessageChannel();
  const worker=new Worker(new URL(process.env.VERCEL==='1'?'../dist/server/libsql-worker.mjs':'./libsql-worker.mjs',import.meta.url),{
    workerData:{url,authToken,signal,port:channel.port2},transferList:[channel.port2],
  });
  worker.unref();channel.port1.unref();
  let closed=false;
  const call=(operation:string,sql?:string,args?:unknown[])=>{
    if(closed)throw new Error('La base de datos está cerrada.');
    Atomics.store(flag,0,0);channel.port1.postMessage({operation,sql,args});
    if(Atomics.wait(flag,0,0,30_000)==='timed-out'){
      closed=true;channel.port1.close();void worker.terminate();
      throw new Error('La base persistente no ha respondido a tiempo. No se utilizará una base temporal como alternativa.');
    }
    const response=receiveMessageOnPort(channel.port1)?.message;
    if(!response?.ok)throw new Error(response?.error??'No se pudo consultar la base persistente.');
    return response.result;
  };
  const database={
    exec:(sql:string)=>{call('exec',sql);},
    prepare:(sql:string)=>({
      run:(...args:unknown[])=>call('run',sql,args),get:(...args:unknown[])=>call('get',sql,args),all:(...args:unknown[])=>call('all',sql,args),
    }),
    close:()=>{if(closed)return;try{call('close');}finally{closed=true;channel.port1.close();void worker.terminate();}},
  };
  try{database.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));}
  catch(error){database.close();throw error;}
  return database as unknown as DatabaseSync;
}
