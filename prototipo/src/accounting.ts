import type { DatabaseSync } from 'node:sqlite';
import type { AccountingDocument, AccountingOverview, ChargeRow, DocumentSummary, InstrumentRate, User } from './model.ts';
import { DomainError } from './model.ts';
import { assertAccess } from './auth.ts';
import { transaction } from './database.ts';
import { CictSystem, positiveId } from './system.ts';
import { DAY, localDateTime, monthRange } from './time.ts';

/** Contabilidad conserva instantáneas: cambiar tarifas o clientes no reescribe documentos emitidos. */
export class Accounting {
  db: DatabaseSync;
  system: CictSystem;
  now: () => number;
  constructor(db: DatabaseSync, system: CictSystem, now: () => number = Date.now) {
    this.db=db;this.system=system;this.now=now;
  }
  private allow(actor: User): void {
    assertAccess(actor, this.now());
    if (!['admin','contable'].includes(actor.role)) throw new DomainError('La contabilidad está reservada a administración y personal contable.',403);
  }
  rates(actor: User): InstrumentRate[] {
    this.allow(actor);
    return this.db.prepare(`SELECT r.*,i.name AS instrumentName,i.code FROM instrument_rates r
      JOIN instruments i ON i.id=r.instrumentId ORDER BY i.id`).all() as unknown as InstrumentRate[];
  }
  updateRate(actor: User, id: number, value: unknown): void {
    this.allow(actor); positiveId(id);
    if (typeof value !== 'string' || !/^(0|[1-9]\d{0,6})([.,]\d{1,2})?$/.test(value)) throw new DomainError('Introduce una tarifa entre 0 y 1000000 euros, con un máximo de dos decimales.');
    const [whole,fraction='']=value.replace(',','.').split('.');
    const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
    if (cents>100000000) throw new DomainError('La tarifa máxima es 1000000 euros por hora.');
    if (!this.db.prepare('SELECT instrumentId FROM instrument_rates WHERE instrumentId=?').get(id)) throw new DomainError('El instrumento no existe.',404);
    this.db.prepare('UPDATE instrument_rates SET hourlyRateCents=? WHERE instrumentId=?').run(cents,id);
  }
  private charges(actor: User, month: string): ChargeRow[] {
    const rates=new Map(this.rates(actor).map(rate=>[rate.instrumentId,rate.hourlyRateCents]));
    return this.system.report(actor,month).map(row=>{
      const hourlyRateCents=rates.get(row.instrumentId);
      if (hourlyRateCents===undefined) throw new DomainError('Falta la tarifa de un instrumento.',409);
      const usageAmountCents=Math.round(Math.round(row.usageHours*100)*hourlyRateCents/100);
      const cancellationAmountCents=Math.round(Math.round(row.cancellationHours*100)*hourlyRateCents/100);
      return {...row,hourlyRateCents,usageAmountCents,cancellationAmountCents,totalCents:usageAmountCents+cancellationAmountCents};
    });
  }
  private closed(month: string): void {
    if (monthRange(month)[1]>this.now()) throw new DomainError('Solo se pueden emitir documentos de meses ya finalizados.',409);
  }
  private existing(kind: AccountingDocument['kind'],month: string,userId: number | null): AccountingDocument | null {
    const row=this.db.prepare('SELECT payload FROM accounting_documents WHERE kind=? AND month=? AND userId IS ?').get(kind,month,userId) as {payload:string}|undefined;
    return row?JSON.parse(row.payload):null;
  }
  private store(actor: User,kind: AccountingDocument['kind'],month: string,customer: AccountingDocument['customer'],lines: ChargeRow[]): AccountingDocument {
    const issuedAt=this.now();
    const id=Number(this.db.prepare("INSERT INTO accounting_documents(kind,month,userId,number,issuedAt,issuedBy,payload) VALUES(?,?,?,'pendiente',?,?,'{}')")
      .run(kind,month,customer?.id??null,issuedAt,actor.id).lastInsertRowid);
    const number=(kind==='factura'?'FAC-':'INF-')+month.replace('-','')+'-'+String(id).padStart(6,'0');
    const document: AccountingDocument={id,number,kind,month,issuedAt,customer:customer?{...customer}:null,lines,totalCents:lines.reduce((n,line)=>n+line.totalCents,0)};
    this.db.prepare('UPDATE accounting_documents SET number=?,payload=? WHERE id=?').run(number,JSON.stringify(document),id);
    this.db.prepare('INSERT INTO activity(userId,description,createdAt) VALUES(?,?,?)').run(actor.id,(kind==='factura'?'Factura emitida · ':'Informe archivado · ')+number,issuedAt);
    return document;
  }
  createInvoice(actor: User, month: string, userId: number): {document: AccountingDocument; created: boolean} {
    this.allow(actor);this.closed(month);positiveId(userId);
    return transaction(this.db,()=>{
      const old=this.existing('factura',month,userId);
      if (old) return {document:old,created:false};
      const customer=this.db.prepare('SELECT id,name,email,company FROM users WHERE id=?').get(userId) as AccountingDocument['customer'];
      if (!customer) throw new DomainError('El cliente no existe.',404);
      const lines=this.charges(actor,month).filter(line=>line.userId===userId);
      if (!lines.length) throw new DomainError('El cliente no tiene consumo ni cancelaciones facturables en ese mes.',409);
      return {document:this.store(actor,'factura',month,customer,lines),created:true};
    });
  }
  archiveReport(actor: User, month: string): AccountingDocument {
    this.allow(actor);this.closed(month);
    return transaction(this.db,()=>{
      const old=this.existing('informe',month,null);
      if (old) return old;
      const document=this.store(actor,'informe',month,null,this.charges(actor,month));
      const recipients=this.db.prepare("SELECT id FROM users WHERE role IN ('contable','admin') AND active=1").all() as {id:number}[];
      for (const recipient of recipients) this.db.prepare('INSERT INTO notifications(userId,title,message,createdAt) VALUES(?,?,?,?)')
        .run(recipient.id,'Informe mensual disponible','El informe '+document.number+' del mes '+month+' está archivado en Informes de consumo. Puedes descargarlo también en meses posteriores. El envío por email se simula con este aviso.',this.now());
      return document;
    });
  }
  document(actor: User,id: number): AccountingDocument {
    this.allow(actor);
    const row=this.db.prepare('SELECT payload FROM accounting_documents WHERE id=?').get(positiveId(id)) as {payload:string}|undefined;
    if (!row) throw new DomainError('El documento no existe.',404);
    return JSON.parse(row.payload);
  }
  overview(actor: User,month: string): AccountingOverview {
    this.allow(actor);monthRange(month);
    // Sin servicio de correo: el primer acceso contable tras el cierre archiva el mes anterior y avisa una sola vez.
    const previous=localDateTime(monthRange(localDateTime(this.now()).slice(0,7))[0]-DAY).slice(0,7);
    if (!this.existing('informe',previous,null)) this.archiveReport(actor,previous);
    const rows=this.db.prepare('SELECT payload FROM accounting_documents ORDER BY issuedAt DESC,id DESC').all() as {payload:string}[];
    const documents: DocumentSummary[]=rows.map(row=>{const {lines,...summary}=JSON.parse(row.payload) as AccountingDocument;return summary;});
    return {rates:this.rates(actor),lines:this.charges(actor,month),documents,canIssue:monthRange(month)[1]<=this.now()};
  }
}
