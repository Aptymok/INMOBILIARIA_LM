import assert from 'node:assert/strict';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {PDFDocument} from 'pdf-lib';
import pg from 'pg';
const base=process.env.LM_TEST_BASE_URL||'http://127.0.0.1:3000';
const dburl=new URL(process.env.DATABASE_URL||'');
assert.ok(['127.0.0.1','localhost'].includes(dburl.hostname),'This smoke test must run on a disposable local database');
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'Local app only');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const admin={Authorization:'Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64')};
const sha=b=>createHash('sha256').update(b).digest('hex');const one=1024*1024;
const req=(path,method='GET',data,auth=admin,headers={})=>fetch(base+path,{method,headers:{Origin:base,...auth,...headers,...(data!==undefined&&!Buffer.isBuffer(data)&&!(data instanceof FormData)?{'Content-Type':'application/json'}:{})},...(data===undefined?{}:{body:Buffer.isBuffer(data)||data instanceof FormData?data:JSON.stringify(data)})});
async function expect(r,status){if(r.status!==status)assert.equal(r.status,status,(await r.text()).slice(0,500));return r}
async function account(role){
 const username=role+'-'+randomUUID().slice(0,12),password='Test-only-'+randomUUID();
 const r=await expect(await req('/api/admin/users','POST',{username,displayName:'Synthetic '+role,role,password}),201),user=await r.json();
 const l=await expect(await req('/api/auth/login','POST',{username,password},{}),200);
 return {auth:{Cookie:l.headers.get('set-cookie').split(';')[0]},user};
}
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await req('/api/contacts')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert.ok(ready);
 const a=await account('director'),b=await account('director'),advisor=await account('advisor');
 async function contact(){return (await (await expect(await req('/api/contacts','POST',{name:'Synthetic '+randomUUID().replace(/[0-9]/g,'a').slice(0,6),kind:'client',email:randomUUID()+'@example.invalid'},a.auth),201)).json()).id;}
 const c1=await contact(),c2=await contact();
 // Valid synthetic PDF contains an arbitrary generated attachment to exceed Vercel's default 4.5 MB.
 const pdf=await PDFDocument.create();pdf.addPage();await pdf.attach(randomBytes(5*one),'synthetic.bin',{mimeType:'application/octet-stream'});const bytes=Buffer.from(await pdf.save());
 assert.ok(bytes.length>4.5e6&&bytes.length<8*one);const digest=sha(bytes);
 const init={contactId:c1,filename:'escritura-ficticia.pdf',mimeType:'application/pdf',sizeBytes:bytes.length,sha256:digest,ocrText:'',reviewed:false};
 await expect(await req('/api/documents/uploads','POST',init,{}),401);
 await expect(await req('/api/documents/uploads','POST',init,{}, {'x-lm-actor':'forged','x-lm-role':'director','x-lm-user-id':randomUUID()}),401);
 await expect(await req('/api/documents/uploads','POST',init,admin,{Origin:'https://not-authorized.invalid'}),403);
 await expect(await req('/api/documents/uploads','POST',init,advisor.auth),403);
 await expect(await req('/api/documents/uploads','POST',init,a.auth,{Origin:'https://not-authorized.invalid'}),403);
 const fd=new FormData();fd.set('contactId',c1);fd.set('file',new Blob([bytes],{type:'application/pdf'}),'legacy.pdf');
 await expect(await req('/api/documents','POST',fd,a.auth),413);
 const start=await (await expect(await req('/api/documents/uploads','POST',init,a.auth),201)).json();assert.equal(start.chunkBytes,one);
 const prefix='/api/documents/uploads/'+start.uploadId;
 const chunk=(i,body=bytes.subarray(i*one,Math.min(bytes.length,(i+1)*one)),auth=a.auth,hash=sha(body))=>req(prefix+'?index='+i,'PUT',body,auth,{'Content-Type':'application/octet-stream','X-LM-Chunk-SHA256':hash});
 await expect(await chunk(0,undefined,b.auth),404);
 await expect(await chunk(0,undefined,{'x-lm-role':'director','x-lm-actor':'forged'}),401);
 await expect(await chunk(0,undefined,a.auth,'0'.repeat(64)),400);
 await expect(await chunk(0),200);
 const retry=await (await expect(await chunk(0),200)).json();assert.equal(retry.reused,true);
 const changed=Buffer.from(bytes.subarray(0,one));changed[40]^=1;await expect(await chunk(0,changed),409);
 await expect(await req(prefix,'POST',undefined,a.auth),409);
 const resumed=await (await expect(await req('/api/documents/uploads','POST',init,a.auth),200)).json();assert.equal(resumed.uploadId,start.uploadId);assert.deepEqual(resumed.received,[0]);
 const conflict=await (await expect(await req('/api/documents/uploads','POST',{...init,filename:'otra.pdf'},a.auth),409)).json();assert.equal(conflict.uploadId,start.uploadId);
 for(let i=1;i<Math.ceil(bytes.length/one);i++)await expect(await chunk(i),200);
 const result=await (await expect(await req(prefix,'POST',undefined,a.auth),201)).json();assert.equal(result.document.sha256,digest);
 const docId=result.document.id;
 const again=await (await expect(await req(prefix,'POST',undefined,a.auth),200)).json();assert.equal(again.document.id,docId);
 const already=await (await expect(await req('/api/documents/uploads','POST',init,a.auth),200)).json();assert.equal(already.document.id,docId);
 const rows=await pool.query('SELECT count(*)::int n FROM documents WHERE contact_id=$1 AND sha256=$2',[c1,digest]);assert.equal(rows.rows[0].n,1);
 assert.equal((await pool.query('SELECT count(*)::int n FROM lm_document_upload_chunks WHERE upload_id=$1',[start.uploadId])).rows[0].n,0);
 await expect(await req('/api/documents/'+docId,'GET',undefined,{}),401);
 await expect(await req('/api/documents/'+docId,'GET',undefined,advisor.auth),403);
 const downloaded=await expect(await req('/api/documents/'+docId,'GET',undefined,a.auth),200);assert.equal(downloaded.headers.get('x-lm-sha256'),digest);assert.match(downloaded.headers.get('cache-control'),/no-store/);assert.equal(sha(Buffer.from(await downloaded.arrayBuffer())),digest);
 const bundle=await expect(await req('/api/contacts/'+c1+'/bundle','GET',undefined,a.auth),200);assert.ok((await PDFDocument.load(await bundle.arrayBuffer())).getPageCount()>=3);
 await expect(await req(prefix,'DELETE',undefined,a.auth),409);
 // Final whole hash mismatch cannot generate an original even with individually valid chunks.
 const wrongInit={...init,contactId:c2,sha256:'a'.repeat(64)};
 const wrong=await (await expect(await req('/api/documents/uploads','POST',wrongInit,a.auth),201)).json();
 for(let i=0;i<Math.ceil(bytes.length/one);i++){const part=bytes.subarray(i*one,Math.min(bytes.length,(i+1)*one));await expect(await req('/api/documents/uploads/'+wrong.uploadId+'?index='+i,'PUT',part,a.auth,{'Content-Type':'application/octet-stream','X-LM-Chunk-SHA256':sha(part)}),200);}
 await expect(await req('/api/documents/uploads/'+wrong.uploadId,'POST',undefined,a.auth),422);
 await expect(await req('/api/documents/uploads/'+wrong.uploadId,'DELETE',undefined,a.auth),200);
 assert.equal((await pool.query('SELECT count(*)::int n FROM documents WHERE contact_id=$1',[c2])).rows[0].n,0);
 const initD={contactId:c1,title:'Compra ficticia',operationKind:'purchase',financingRoute:'infonavit'};
 await expect(await req('/api/dossiers','POST',initD,advisor.auth),403);
 const d=await (await expect(await req('/api/dossiers','POST',initD,a.auth),201)).json();
 assert.ok(d.items.some(x=>x.item_key==='infonavit_docs'&&x.source_url?.includes('infonavit.org.mx')));
 assert.ok(d.items.every(x=>x.status==='pending'));assert.equal(d.revision,1);
 const dp='/api/dossiers/'+d.id;
 await expect(await req(dp,'GET',undefined,{}),401);await expect(await req(dp,'GET',undefined,advisor.auth),403);
 await expect(await req(dp,'PATCH',{action:'close',revision:1,confirmed:true,reason:'Synthetic'},a.auth),409);
 const first=d.items[0];
 await expect(await req(dp,'PATCH',{action:'update_item',revision:1,itemId:first.id,status:'confirmed',confirmed:true,reviewNote:'Synthetic'},a.auth),400);
 const other=await (await expect(await req('/api/dossiers','POST',{...initD,contactId:c2,title:'Venta ficticia',operationKind:'sale',financingRoute:'cash'},a.auth),201)).json();
 await expect(await req('/api/dossiers/'+other.id,'PATCH',{action:'update_item',revision:1,itemId:other.items[0].id,status:'confirmed',documentId:docId,reviewNote:'Wrong contact',confirmed:true},a.auth),404);
 let state=await (await expect(await req(dp,'PATCH',{action:'update_item',revision:1,itemId:first.id,status:'confirmed',documentId:docId,reviewNote:'Synthetic reviewed',confirmed:true},a.auth),200)).json();
 await expect(await req(dp,'PATCH',{action:'add_item',revision:1,label:'Stale',guidance:'Synthetic',sourceRef:'Synthetic'},a.auth),409);
 state=await (await expect(await req(dp,'PATCH',{action:'add_item',revision:state.revision,label:'Pendiente adicional ficticio',guidance:'Confirmar requisito particular',sourceRef:'Fuente ficticia interna'},a.auth),200)).json();
 for(const item of state.items.filter(x=>x.status==='pending'))state=await (await expect(await req(dp,'PATCH',{action:'update_item',revision:state.revision,itemId:item.id,status:'not_applicable',reviewNote:'Synthetic non-applicability',confirmed:true},a.auth),200)).json();
 state=await (await expect(await req(dp,'PATCH',{action:'close',revision:state.revision,reason:'Synthetic completed internally',confirmed:true},a.auth),200)).json();assert.equal(state.status,'closed');
 await expect(await req(dp,'PATCH',{action:'add_item',revision:state.revision,label:'Forbidden',guidance:'Synthetic',sourceRef:'Synthetic'},a.auth),409);
 state=await (await expect(await req(dp,'PATCH',{action:'reopen',revision:state.revision,reason:'Synthetic reopen',confirmed:true},a.auth),200)).json();assert.equal(state.status,'open');
 const read=await (await expect(await req(dp,'GET',undefined,a.auth),200)).json();assert.equal(read.revisions.length,state.revision);assert.equal(read.items.find(x=>x.id===first.id).evidence_sha256,digest);
 // Assign deadlines separately, preserving already reviewed evidence and never sending notices.
 const pendingItem=other.items[0];const otherPath='/api/dossiers/'+other.id;
 const schedule={action:'schedule_item',revision:1,itemId:pendingItem.id,responsibleParty:'client',dueAt:'2020-01-01T12:00:00.000Z'};
 await expect(await req(otherPath,'PATCH',{...schedule,responsibleParty:'stranger'},a.auth),400);
 await expect(await req(otherPath,'PATCH',{...schedule,dueAt:'2020-02-31T12:00:00.000Z'},a.auth),400);
 let scheduled=await (await expect(await req(otherPath,'PATCH',schedule,a.auth),200)).json();
 assert.equal(scheduled.items[0].responsible_party,'client');assert.equal(scheduled.items[0].due_at,schedule.dueAt);assert.equal(scheduled.items[0].status,'pending');
 const otherList=await (await expect(await req('/api/dossiers?contactId='+c2,'GET',undefined,a.auth),200)).json();assert.equal(otherList.find(x=>x.id===other.id).overdue_count,1);
 await expect(await req(otherPath,'PATCH',schedule,a.auth),409);
 scheduled=await (await expect(await req(otherPath,'PATCH',{...schedule,revision:scheduled.revision,responsibleParty:'agency',dueAt:null},a.auth),200)).json();
 assert.equal(scheduled.items[0].responsible_party,'agency');assert.equal(scheduled.items[0].due_at,null);
 const revised=await pool.query('SELECT snapshot FROM lm_dossier_revisions WHERE dossier_id=$1 AND revision=2',[other.id]);assert.equal(revised.rows[0].snapshot.dossier.items[0].responsible_party,'client');
 assert.ok((await expect(await req('/expedientes?contactId='+c1,'GET',undefined,a.auth),200)).headers.get('x-robots-tag')?.includes('noindex'));
 console.log(JSON.stringify({passed:true,documentBytes:bytes.length,sha256:digest,chunkCount:Math.ceil(bytes.length/one),revisionCount:state.revision,checks:'real auth, origin, actor ownership, resume, digest rejection, exact streamed download, bundle, duplicate prevention, dossier evidence/ownership, stale revision, explicit closure and reopen'}));
}finally{await pool.end();}
