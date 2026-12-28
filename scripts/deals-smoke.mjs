import assert from 'node:assert/strict';import {randomUUID,createHash} from 'node:crypto';import {PDFDocument} from 'pdf-lib';import pg from 'pg';
const base='http://127.0.0.1:3000',auth='Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64'),headers={Authorization:auth,Origin:base,'Content-Type':'application/json'};
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let contact,other,property,deal,doc;
async function req(path,method='GET',body){return fetch(base+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})})}
async function ok(path,method,body,status){const r=await req(path,method,body);assert.equal(r.status,status,await r.clone().text());return r.json()}
try{
 let ready=false;for(let i=0;i<40;i++){try{if((await req('/api/inteligencia')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert.ok(ready);
 contact=(await ok('/api/contacts','POST',{kind:'prospect',name:'CI prospecto cierre',email:`${randomUUID()}@example.invalid`},201)).id;
 other=(await ok('/api/contacts','POST',{kind:'prospect',name:'CI segundo prospecto',email:`${randomUUID()}@example.invalid`},201)).id;
 property=(await ok('/api/properties','POST',{code:'CI-'+randomUUID().slice(0,10),title:'Casa de prueba',municipality:'Aguascalientes',category:'house',operation:'sale',price_mxn:1000000},201)).id;
 await ok('/api/matches','POST',{contactId:contact,propertyId:property},201);
 deal=(await ok('/api/deals','POST',{contactId:contact,propertyId:property},201)).id;
 const change=(stage,extra={})=>req('/api/deals/'+deal,'PATCH',{stage,...extra});
 assert.equal((await change('closed',{agreedPrice:'1000000',commission:'25000'})).status,409);
 await ok('/api/deals/'+deal,'PATCH',{stage:'visit'},200);await ok('/api/deals/'+deal,'PATCH',{stage:'negotiating'},200);
 assert.equal((await change('formalized')).status,409);await ok('/api/contacts/'+contact+'/convert','POST',{},200);
 await ok('/api/deals/'+deal,'PATCH',{stage:'formalized'},200);
 assert.equal((await change('contract',{confirmed:true})).status,400);
 const pdf=await PDFDocument.create();pdf.addPage().drawText('CONTRATO FICTICIO DE PRUEBA');const bytes=Buffer.from(await pdf.save());
 const form=new FormData();form.append('contactId',contact);form.append('file',new Blob([bytes],{type:'application/pdf'}),'contrato-ci.pdf');
 const up=await fetch(base+'/api/documents',{method:'POST',headers:{Authorization:auth,Origin:base},body:form});assert.equal(up.status,201,await up.clone().text());doc=(await up.json()).id;
 assert.equal((await change('contract',{confirmed:false,documentId:doc})).status,400);
 const contracted=await ok('/api/deals/'+deal,'PATCH',{stage:'contract',confirmed:true,documentId:doc},200);assert.equal(contracted.contract_sha256,createHash('sha256').update(bytes).digest('hex'));
 const prop=await pool.query('SELECT status FROM properties WHERE id=$1',[property]);assert.equal(prop.rows[0].status,'reserved');
 assert.equal((await req('/api/properties/'+property,'PATCH',{status:'available'})).status,409);
 const closed=await ok('/api/deals/'+deal,'PATCH',{stage:'closed',confirmed:true,agreedPrice:'1000000.00',commission:'25000.00'},200);assert.equal(closed.stage,'closed');assert.equal(closed.agreed_commission_mxn,'25000.00');
 assert.equal((await req('/api/deals/'+deal,'PATCH',{stage:'negotiating'})).status,409);
 const before=await ok('/api/deals/metrics','GET',undefined,200);assert.equal(Number(before.commission_agreed_mxn),25000);assert.equal(Number(before.received_declared_mxn),0);
 const expenseKey=randomUUID();const finance={kind:'cost',amount:'1500.00',description:'Costos CI ficticios',operationId:expenseKey,documentId:doc,confirmed:true};await ok('/api/deals/'+deal+'/finance','POST',finance,201);await ok('/api/deals/'+deal+'/finance','POST',finance,200);
 assert.equal((await req('/api/deals/'+deal+'/finance','POST',{...finance,amount:'1600.00'})).status,409);
 await ok('/api/deals/'+deal+'/finance','POST',{kind:'received',amount:'10000.00',description:'Ingreso CI ficticio',operationId:randomUUID(),documentId:doc,confirmed:true},201);
 const after=await ok('/api/deals/metrics','GET',undefined,200);assert.equal(Number(after.received_declared_mxn),10000);assert.equal(Number(after.cost_declared_mxn),1500);assert.equal(Number(after.net_declared_mxn),8500);
 assert.equal((await pool.query('SELECT status FROM properties WHERE id=$1',[property])).rows[0].status,'closed');
 console.log('OK: recorrido comercial, puertas de contrato, reserva y cierre coherente; comisiones pactadas separadas de cobros/costos, idempotencia.');
}finally{ // All state exists only in an independently provisioned test database.
 if(deal){await pool.query('DELETE FROM lm_financial_events WHERE deal_id=$1',[deal]);await pool.query('DELETE FROM lm_deals WHERE id=$1',[deal])}if(contact||other){const ids=[contact,other].filter(Boolean);await pool.query('DELETE FROM activity_log WHERE contact_id=ANY($1::uuid[])',[ids]);await pool.query('DELETE FROM documents WHERE contact_id=ANY($1::uuid[])',[ids]);await pool.query('DELETE FROM contact_property_matches WHERE contact_id=ANY($1::uuid[])',[ids]);await pool.query('DELETE FROM contacts WHERE id=ANY($1::uuid[])',[ids])}if(property)await pool.query('DELETE FROM properties WHERE id=$1',[property]);await pool.end();}
