import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AccountingDocument, AccountingOverview, InstrumentRate } from "../src/model.ts";
import { useApp } from "./context.ts";
import { Button, Icon, SectionHeading } from "./components.tsx";
import { date } from "./ui.ts";

const money=(cents:number)=>new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(cents/100);
const messageOf=(error:unknown)=>error instanceof Error?error.message:"No se pudo completar la operación.";

function RateEditor({rate,busy,onSave}:{rate:InstrumentRate;busy:boolean;onSave:(id:number,value:string)=>Promise<void>}){
  const [value,setValue]=useState((rate.hourlyRateCents/100).toFixed(2));
  useEffect(()=>setValue((rate.hourlyRateCents/100).toFixed(2)),[rate.hourlyRateCents]);
  const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void onSave(rate.instrumentId,value);};
  return <form className="rate-editor" onSubmit={submit}>
    <label className="sr-only" htmlFor={"rate-"+rate.instrumentId}>Tarifa por hora de {rate.instrumentName}, en euros</label>
    <input id={"rate-"+rate.instrumentId} type="number" min="0" max="1000000" step="0.01" required value={value} onChange={event=>setValue(event.target.value)} disabled={busy}/>
    <span>€/h</span>
    <Button type="submit" kind="secondary" disabled={busy}>Guardar tarifa</Button>
  </form>;
}

export function AccountingPanel({month}:{month:string}){
  const {api,dispatch}=useApp();
  const [overview,setOverview]=useState<AccountingOverview|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const busyRef=useRef(false),requestVersion=useRef(0);
  useEffect(()=>{
    const request=++requestVersion.current;setOverview(null);setError("");
    void api<AccountingOverview>("accounting?month="+encodeURIComponent(month)).then(result=>{if(request===requestVersion.current)setOverview(result);}).catch(error=>{if(request===requestVersion.current)setError(messageOf(error));});
    return ()=>{requestVersion.current++;};
  },[api,month]);
  useEffect(()=>setMessage(""),[month]);
  const perform=async(action:()=>Promise<string>)=>{
    if(busyRef.current)return;busyRef.current=true;setBusy(true);setError("");setMessage("");
    const request=++requestVersion.current;
    try {
      const message=await action();
      const updated=await api<AccountingOverview>("accounting?month="+encodeURIComponent(month));
      if(request===requestVersion.current){setOverview(updated);setMessage(message);dispatch("reload-report");}
    }
    catch(error){if(request===requestVersion.current)setError(messageOf(error));}
    finally{busyRef.current=false;setBusy(false);}
  };
  const saveRate=async(id:number,value:string)=>perform(async()=>{await api("rates/"+id,{hourlyRate:value});return "Tarifa guardada. Los documentos emitidos conservan sus importes.";});
  const invoice=async(userId:number)=>perform(async()=>{
    const document=await api<AccountingDocument>("invoices",{month,userId});
    return "Factura "+document.number+" disponible en el archivo de documentos.";
  });
  const archive=()=>perform(async()=>{
    const document=await api<AccountingDocument>("monthly-reports",{month});
    return "Informe "+document.number+" guardado y aviso disponible para contabilidad.";
  });
  const clients=new Map<number,{name:string;company:string;total:number}>();
  for(const line of overview?.lines??[]){
    const client=clients.get(line.userId)??{name:line.userName,company:line.company,total:0};client.total+=line.totalCents;clients.set(line.userId,client);
  }
  return <div className="accounting-panel" aria-busy={busy}>
    <p className="form-error" role="alert">{error}</p>
    {message&&<p className="availability success" role="status">{message}</p>}
    {!overview&&!error&&<p role="status">Cargando facturación…</p>}
    {overview&&<>
      <section className="panel">
        <SectionHeading title="Facturación por cliente" detail="Importes según las horas y la tarifa de cada equipo. Las cancelaciones con menos de 24 horas se incluyen."/>
        <p className="accounting-note">Tarifas de demostración, sin impuestos ni cobros automáticos. Las facturas se emiten al finalizar el mes.</p>
        {!overview.canIssue&&<p className="accounting-note">El periodo {month} sigue abierto. Puedes revisar el consumo y las tarifas antes de emitir.</p>}
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Facturación por cliente">
          <table><thead><tr><th>Cliente</th><th>Importe estimado</th><th>Factura</th></tr></thead><tbody>
            {[...clients].map(([id,client])=>{
              const issued=overview.documents.find(document=>document.kind==="factura"&&document.month===month&&document.customer?.id===id);
              return <tr key={id}><td><strong>{client.name}</strong><small>{client.company}</small></td><td>{money(client.total)}</td><td>
                {issued?<a className="button secondary" href={"/api/documents/"+issued.id+".pdf"}>Descargar {issued.number}</a>
                  :<Button kind="secondary" data-action="generate-invoice" data-client-id={id} disabled={busy||!overview.canIssue} onClick={()=>void invoice(id)}>Generar factura</Button>}
              </td></tr>;
            })}
            {!clients.size&&<tr><td colSpan={3}>No hay consumo ni cancelaciones facturables en este mes.</td></tr>}
          </tbody></table>
        </div>
      </section>
      <details className="panel accounting-rates"><summary>Tarifas por instrumento · Demostración</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Tarifas por instrumento"><table>
          <thead><tr><th>Instrumento</th><th>Tarifa editable</th></tr></thead><tbody>{overview.rates.map(rate=><tr key={rate.instrumentId}><td><strong>{rate.instrumentName}</strong><small>{rate.code}</small></td><td><RateEditor rate={rate} busy={busy} onSave={saveRate}/></td></tr>)}</tbody>
        </table></div>
      </details>
      <section className="panel">
        <SectionHeading title="Archivo de facturas e informes" detail="Documentos emitidos de todos los meses. Conservan los datos y tarifas de su emisión.">
          <Button kind="secondary" data-action="archive-report" disabled={busy||!overview.canIssue} onClick={()=>void archive()}>Archivar informe de {month}</Button>
        </SectionHeading>
        <p className="accounting-note">El informe del mes anterior se archiva y genera un aviso al acceder a contabilidad tras el cierre. El correo se simula en Notificaciones.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Archivo de documentos"><table>
          <thead><tr><th>Documento</th><th>Periodo</th><th>Cliente</th><th>Emisión</th><th>Importe emitido</th><th>Descarga</th></tr></thead><tbody>
            {overview.documents.map(document=><tr key={document.id} data-document-id={document.id}>
              <td><strong>{document.number}</strong><small>{document.kind==="factura"?"Factura":"Informe mensual"}</small></td><td>{document.month}</td><td>{document.customer?.name??"Todos los clientes"}</td>
              <td>{date(document.issuedAt,{year:"numeric"})}</td><td>{money(document.totalCents)}</td><td><a className="button secondary" href={"/api/documents/"+document.id+".pdf"}><Icon name="download"/>PDF</a></td>
            </tr>)}
            {!overview.documents.length&&<tr><td colSpan={6}>Todavía no hay documentos emitidos.</td></tr>}
          </tbody></table></div>
      </section>
    </>}
  </div>;
}
