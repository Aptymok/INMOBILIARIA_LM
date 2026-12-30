import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import sharp from 'sharp';import pg from 'pg';
const base=process.env.LM_TEST_BASE||'http://127.0.0.1:3000';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'Only run against disposable local server');
assert.ok(['127.0.0.1','localhost'].includes(new URL(process.env.DATABASE_URL).hostname),'Only run against disposable local database');
const basic='Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64'),headers={Authorization:basic,Origin:base,'Content-Type':'application/json'},pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let property,listing,promotionId,secondId,tiktokId,oldCampaignId;
const root='/api/campanas/inmuebles',call=(path,m='GET',d,h=headers)=>fetch(base+path,{method:m,headers:h,...(d===undefined?{}:{body:JSON.stringify(d)})});
async function response(path,m,d,status,h=headers){const r=await call(path,m,d,h);assert.equal(r.status,status,await r.clone().text());if(r.headers.get('content-type')?.includes('application/json'))return r.json();return r.text()}
const createdDate=new Date(Date.now()+86_400_000).toISOString(),laterDate=new Date(Date.now()+2*86_400_000).toISOString();
try{
 let ready=false;for(let i=0;i<60;i++){try{if((await call(root)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}assert.ok(ready,'app and migration ready');
 assert.equal((await call(root,'GET',undefined,{})).status,401);
 const html=await response('/campanas','GET',undefined,200);assert.ok(html.includes('Campañas y redes sociales')&&html.includes('Calendario de difusión de inmuebles'));
 property=(await response('/api/properties','POST',{code:'PROMO-'+randomUUID().slice(0,7),title:'Inmueble ficticio privado',municipality:'Aguascalientes',neighborhood:'Zona ficticia',category:'house',operation:'sale',price_mxn:1234000,notes:'PRIVADO-NO-EXPORTAR'},201)).id;
 listing=(await response('/api/listings','POST',{propertyId:property,title:'Casa pública ficticia',description:'Descripción ficticia',areaM2:'100',bedrooms:2,bathrooms:1},201)).id;
 let src=(await response(root,'GET',undefined,200)).listings.find(x=>x.id===listing);assert.equal(src.eligible,false);assert.ok(src.reason);
 const publication=async()=>{const l=(await response('/api/listings','GET',undefined,200)).find(x=>x.id===listing);return {publish:true,confirmed:true,expectedRevision:l.revision,expectedInventoryVersion:l.inventoryVersion}};
 const op=randomUUID();const request={listingId:listing,channel:'instagram',promotionKind:'paid_candidate',expectedSourceVersion:'a'.repeat(64),scheduledAt:createdDate,operationId:op,confirmed:true,rightsConfirmed:true};
 await response(root,'POST',request,409);await response(root,'POST',{...request,channel:'whatsapp'},400);await response(root,'POST',request,401,{'Content-Type':'application/json',Origin:base});
 const png=await sharp({create:{width:32,height:32,channels:3,background:'#345678'}}).png().toBuffer();const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'fixture.png');form.append('caption','Imagen ficticia editada');form.append('edited','true');form.append('confirmed','true');const uploaded=await fetch(base+'/api/listings/'+listing+'/photos',{method:'POST',headers:{Authorization:basic,Origin:base},body:form});assert.equal(uploaded.status,201,await uploaded.clone().text());const photo=await uploaded.json();
 await response('/api/listings/'+listing,'PATCH',await publication(),200);
 src=(await response(root,'GET',undefined,200)).listings.find(x=>x.id===listing);assert.equal(src.eligible,true);assert.equal(src.photoCount,1);assert.match(src.version,/^[a-f0-9]{64}$/);
 request.expectedSourceVersion=src.version;
 await response(root,'POST',{...request,rightsConfirmed:false},400);
 await response(root,'POST',{...request,scheduledAt:new Date(Date.now()-1_000).toISOString()},400);
 await response(root,'POST',request,403,{...headers,Origin:'https://example.invalid'});
 const stored=await response(root,'POST',request,201);promotionId=stored.id;assert.equal(stored.status,'draft');assert.equal(stored.source_version,src.version);assert.equal((await response(root,'POST',request,200)).repeated,true);
 let item=(await response(root,'GET',undefined,200)).promotions.find(x=>x.id===promotionId);assert.equal(item.fresh,true);assert.equal(item.promotionKind,'paid_candidate');assert.ok(item.content.includes('2 recámara(s)')&&item.content.includes('100 m²')&&item.content.includes('editadas')&&item.content.includes('https://example.invalid/propiedad/'+listing));assert.ok(!item.content.includes('PRIVADO-NO-EXPORTAR')&&!item.content.includes('Inmueble ficticio privado'));
 const change=(action,extra={})=>({action,confirmed:true,expectedSourceVersion:src.version,...extra});
 await response(root+'/'+promotionId,'PATCH',change('export'),409);
 await response(root+'/'+promotionId,'PATCH',change('schedule',{scheduledAt:createdDate}),409);
 await response(root+'/'+promotionId,'PATCH',change('reschedule_draft',{scheduledAt:laterDate}),200);
 await response(root+'/'+promotionId,'PATCH',change('approve'),200);
 await response(root+'/'+promotionId,'PATCH',change('approve',{confirmed:false}),400);
 await response(root+'/'+promotionId,'PATCH',change('schedule',{scheduledAt:laterDate}),200);
 const plan=await response(root+'/'+promotionId,'PATCH',change('export'),200);assert.equal(plan.channel,'instagram');assert.equal(plan.media.length,1);assert.equal(plan.media[0].sha256,photo.sha256);assert.equal(plan.media[0].url,'https://example.invalid/api/public/listings/'+listing+'/photos/'+photo.id);assert.equal(plan.media[0].edited,true);assert.equal(plan.media[0].jpegUrl,plan.media[0].url+'?format=jpeg');assert.ok(plan.note.includes('No se transfirió'));assert.equal(plan.scheduledAt,laterDate);
 await response(root+'/'+promotionId,'PATCH',change('publish'),400);
 await response(root+'/'+promotionId,'PATCH',change('send'),400);
 const tt=await response(root,'POST',{...request,operationId:randomUUID(),channel:'tiktok',promotionKind:'organic'},201);tiktokId=tt.id;
 const ttItem=(await response(root,'GET',undefined,200)).promotions.find(x=>x.id===tiktokId);assert.match(ttItem.videoBrief,/9:16/);assert.match(ttItem.videoBrief,/sin video generado/);assert.match(ttItem.videoBrief,/100 m²/);assert.match(ttItem.content,/editadas/);assert.ok(!ttItem.videoBrief.includes('PRIVADO-NO-EXPORTAR'));
 await response(root+'/'+tiktokId,'PATCH',change('export'),409);
 await response(root+'/'+tiktokId,'PATCH',change('approve'),200);
 await response(root+'/'+tiktokId,'PATCH',change('schedule',{scheduledAt:laterDate}),200);
 const ttPlan=await response(root+'/'+tiktokId,'PATCH',change('export'),200);assert.equal(ttPlan.channel,'tiktok');assert.equal(ttPlan.mediaFormat,'video_concept_only');assert.equal(ttPlan.videoBrief,ttItem.videoBrief);assert.equal(ttPlan.content,ttItem.content);assert.equal(ttPlan.media[0].sha256,photo.sha256);assert.ok(!ttPlan.videoUrl&&!ttPlan.videoAsset);
 await response(root+'/'+tiktokId,'PATCH',change('publish'),400);

 // Generic campaigns remain independently readable and mutable; no source spoof.
 const generic=await pool.query("INSERT INTO marketing_campaigns(operation_key,title,channel,objective,content,created_by) VALUES($1,'Generic CI','facebook','CI','Generic draft','ci-lm') RETURNING id",[randomUUID()]);oldCampaignId=generic.rows[0].id;
 assert.ok((await response('/api/campanas','GET',undefined,200)).some(x=>x.id===oldCampaignId));await response('/api/campanas/'+oldCampaignId,'PATCH',{status:'approved',confirmed:true},200);
 // A reserved property invalidates export/scheduling and new proposals.
 await response('/api/properties/'+property,'PATCH',{status:'reserved'},200);item=(await response(root,'GET',undefined,200)).promotions.find(x=>x.id===promotionId);assert.equal(item.fresh,false);assert.equal(item.content,null);const staleTikTok=(await response(root,'GET',undefined,200)).promotions.find(x=>x.id===tiktokId);assert.equal(staleTikTok.videoBrief,null);await response(root+'/'+tiktokId,'PATCH',change('export'),409);await response(root+'/'+promotionId,'PATCH',change('export'),409);await response(root+'/'+promotionId,'PATCH',change('schedule',{scheduledAt:laterDate}),409);await response(root,'POST',{...request,operationId:randomUUID()},409);
 await response(root+'/'+promotionId,'PATCH',change('pause'),200);
 // A relisted property produces a new source version; do not revive stale copy.
 await response('/api/properties/'+property,'PATCH',{status:'available'},200);await response('/api/listings/'+listing,'PATCH',await publication(),200);
 const fresh=(await response(root,'GET',undefined,200)).listings.find(x=>x.id===listing);assert.equal(fresh.eligible,true);assert.notEqual(fresh.version,src.version);
 const second=await response(root,'POST',{...request,operationId:randomUUID(),expectedSourceVersion:fresh.version,channel:'facebook',promotionKind:'organic'},201);secondId=second.id;
 // Change inventory price even if listing still marked published: no stale approval.
 await pool.query('UPDATE properties SET price_mxn=price_mxn+1,updated_at=now() WHERE id=$1',[property]);await response(root+'/'+secondId,'PATCH',{action:'approve',confirmed:true,expectedSourceVersion:fresh.version},409);
 const changes=await pool.query('SELECT status FROM lm_listing_promotions WHERE id=$1 OR id=$2 ORDER BY status',[promotionId,secondId]);assert.deepEqual(changes.rows.map(x=>x.status),['draft','paused']);
 console.log('PASS: authenticated calendar UI, source version/hash and approved media, draft→approval→schedule/export, date changes, rights/idempotency, stale reservation/price blocking, legacy campaigns intact, TikTok manual video concept and stale blocking, no network sends.');
}finally{if(promotionId)await pool.query('DELETE FROM lm_listing_promotions WHERE id=$1',[promotionId]);if(secondId)await pool.query('DELETE FROM lm_listing_promotions WHERE id=$1',[secondId]);if(tiktokId)await pool.query('DELETE FROM lm_listing_promotions WHERE id=$1',[tiktokId]);if(oldCampaignId)await pool.query('DELETE FROM marketing_campaigns WHERE id=$1',[oldCampaignId]);if(listing)await pool.query('DELETE FROM lm_public_listings WHERE id=$1',[listing]);if(property)await pool.query('DELETE FROM properties WHERE id=$1',[property]);await pool.end()}
