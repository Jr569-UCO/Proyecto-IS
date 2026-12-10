import type { AccountingDocument } from './model.ts';
import { localDateTime } from './time.ts';

const money=(cents:number)=>(cents/100).toFixed(2).replace('.',',')+' EUR';
const quantity=(hours:number)=>hours.toFixed(2).replace('.',',')+' h';

/** PDF autocontenido, paginado y con texto seleccionable; no necesita servicios ni navegadores externos. */
export function accountingPdf(document: AccountingDocument): Buffer {
  const lines=[
    'SG-CICT - Centro de Instrumentación Científico-Técnico',
    document.kind==='factura'?'FACTURA DE DEMOSTRACIÓN':'INFORME MENSUAL ARCHIVADO',
    'Documento: '+document.number,
    'Periodo: '+document.month+' | Emisión: '+localDateTime(document.issuedAt).replace('T',' ')+' (Madrid)',
    '',
  ];
  if(document.customer) lines.push('Cliente: '+document.customer.name,'Entidad: '+document.customer.company,'Email: '+document.customer.email,'');
  lines.push('DESGLOSE POR EQUIPO','');
  for(const line of document.lines){
    if(document.kind==='informe') lines.push('Cliente: '+line.userName+' | '+line.company);
    lines.push(line.instrumentName+' | Tarifa: '+money(line.hourlyRateCents)+'/h',
      '  Uso real: '+quantity(line.usageHours)+' = '+money(line.usageAmountCents),
      '  Cancelación con menos de 24 h: '+quantity(line.cancellationHours)+' = '+money(line.cancellationAmountCents),
      '  Subtotal del equipo: '+money(line.totalCents),'');
  }
  if(!document.lines.length) lines.push('Sin consumo ni cancelaciones facturables en este periodo.','');
  lines.push('TOTAL: '+money(document.totalCents),'',
    'Tarifas de demostración. Importes sin impuestos; no se realiza ningún cobro automático.',
    'Las cancelaciones con al menos 24 horas de antelación no se facturan.',
    'Este documento conserva los datos y tarifas de su emisión.');
  const wrapped=lines.flatMap(line=>{
    const parts:string[]=[];
    while(line.length){
      let width=0,limit=0;
      for(;limit<line.length;limit++){
        width+=/[MWmw@%&#]/.test(line[limit])?10:/[ilI.,':;!| ]/.test(line[limit])?3:8;
        if(width>500)break;
      }
      if(limit===line.length)break;
      let cut=line.lastIndexOf(' ',limit);if(cut<1)cut=Math.max(1,limit);
      parts.push(line.slice(0,cut));line=line.slice(cut).trimStart();
    }
    parts.push(line);return parts;
  });
  const pages=Array.from({length:Math.max(1,Math.ceil(wrapped.length/47))},(_,i)=>wrapped.slice(i*47,(i+1)*47));
  const objects:string[]=[];
  const add=(value:string)=>{objects.push(value);return objects.length;};
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('');
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const kids:number[]=[];
  const hex=(value:string)=>Buffer.from([...value].map(c=>{const code=c.codePointAt(0)!;return code>=32&&code<=255?c:'?';}).join(''),'latin1').toString('hex');
  for(const [index,page] of pages.entries()){
    const content='BT /F1 10 Tf 14 TL 44 795 Td '+page.map((line,i)=>(i?'T* ':'')+'<'+hex(line)+'> Tj').join('\n')
      +' ET\nBT /F1 9 Tf 44 32 Td <'+hex(document.number+' | Página '+(index+1)+' de '+pages.length)+'> Tj ET';
    const stream=add('<< /Length '+Buffer.byteLength(content,'ascii')+' >>\nstream\n'+content+'\nendstream');
    kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 '+font+' 0 R >> >> /Contents '+stream+' 0 R >>'));
  }
  objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.map(id=>id+' 0 R').join(' ')+'] >>';
  let output='%PDF-1.4\n',offsets=[0];
  for(const [i,object] of objects.entries()){offsets.push(Buffer.byteLength(output,'ascii'));output+=(i+1)+' 0 obj\n'+object+'\nendobj\n';}
  const xref=Buffer.byteLength(output,'ascii');
  output+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('');
  output+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(output,'ascii');
}
