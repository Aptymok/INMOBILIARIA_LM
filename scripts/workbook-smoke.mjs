import assert from 'node:assert/strict';import {createHash,randomUUID} from 'node:crypto';import ExcelJS from 'exceljs';import pg from 'pg';
const base='http://127.0.0.1:3000',headers={Authorization:'Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64'),Origin:base,'Content-Type':'application/json'};
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let id;
const sha=b=>createHash('sha256').update(b).digest('hex');const req=(path,method='GET',body)=>fetch(base+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
async function ok(path,method,body,status){const r=await req(path,method,body);assert.equal(r.status,status,await r.clone().text());return r.json()}
try{let ready=false;for(let i=0;i<40;i++){try{if((await req('/api/inteligencia')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert.ok(ready);
 const wb=new ExcelJS.Workbook(),a=wb.addWorksheet('Captaciones'),b=wb.addWorksheet('Proyectos'),c=wb.addWorksheet('Agenda privada',{state:'hidden'});a.addRow(['Propietario','Dirección','Valor','Adeudo','Utilidad']);a.addRow(['Persona ficticia','Calle ficticia',100,30,{formula:'C2-D2',result:70}]);a.getCell('A4').value='Fila con hueco';b.addRows([['Concepto','Cantidad','Precio','Material','Mano de obra'],['Pintura',2,10,20,5]]);c.addRow(['Actividad','Hora']);c.addRow(['CI ficticio',new Date('2026-12-01T12:00:00Z')]);const bytes=Buffer.from(await wb.xlsx.writeBuffer()),hash=sha(bytes),op=randomUUID();
 const start={action:'start',operationId:op,filename:'CI-ficticio.xlsx',sizeBytes:bytes.length,sha256:hash,confirmed:true};
 const s=await ok('/api/workbooks','POST',start,201);id=s.id;assert.equal(s.chunkSize,49152);const twice=await ok('/api/workbooks','POST',start,200);assert.equal(twice.id,id);
 const noComplete=await req('/api/workbooks','POST',{action:'complete',id});assert.equal(noComplete.status,409);
 for(let i=0;i<Math.ceil(bytes.length/s.chunkSize);i++){const data=bytes.subarray(i*s.chunkSize,(i+1)*s.chunkSize).toString('base64');const msg={action:'chunk',id,index:i,data};await ok('/api/workbooks','POST',msg,200);await ok('/api/workbooks','POST',msg,200)}
 const finished=await ok('/api/workbooks','POST',{action:'complete',id},200);assert.equal(finished.status,'ready');assert.equal(finished.sheets.length,3);assert.equal(finished.sheets[2].state,'hidden');
 const sheet=await ok('/api/workbooks?id='+id+'&sheet=1','GET',undefined,200);const f=sheet.rows.find(r=>r.row===2).cells.find(c=>c.column===5);assert.equal(f.formula,'C2-D2');assert.equal(f.result,70);assert.ok(sheet.rows.some(r=>r.row===4));
 const dl=await req('/api/workbooks/'+id+'/download');assert.equal(dl.status,200);assert.equal(sha(Buffer.from(await dl.arrayBuffer())),hash);
 assert.equal((await fetch(base+'/api/workbooks?id='+id)).status,401);console.log('OK: libro completo, 3 hojas (incluida oculta), filas, fórmulas y valores de origen, idempotencia y SHA del original.');
}finally{if(id&& (await pool.query("SELECT to_regclass('public.lm_workbooks') AS t")).rows[0].t){await pool.query('DELETE FROM lm_workbooks WHERE id=$1',[id])}await pool.end()}
