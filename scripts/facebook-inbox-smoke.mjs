import assert from 'node:assert/strict';import {randomUUID,createHmac,createHash,randomBytes} from 'node:crypto';import pg from 'pg';
const base=process.env.LM_TEST_BASE||'http://127.0.0.1:3000',page=process.env.LM_FACEBOOK_PAGE_ID,secret=process.env.LM_FACEBOOK_APP_SECRET,headers={Authorization:'Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64'),Origin:base,'Content-Type':'application/json'};
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),pid='m_'+randomUUID(),cid=page+'_'+randomUUID(),postid=page+'_123456789',timestamp=Date.now(),caller='123456789123456';
const get=path=>fetch(base+path,{headers});const post=(path,body,h=headers)=>fetch(base+path,{method:'POST',headers:h,body:typeof body==='string'?body:JSON.stringify(body),redirect:'manual'});
const event=(id=page,rec=page,echo=false)=>({object:'page',entry:[{id,messaging:[{sender:{id:caller},recipient:{id:rec},timestamp,message:{mid:pid,text:'CI busco comprar casa',is_echo:echo}}]}]});
const comment=(verb='add',msg='CI comentario',time=Math.floor(Date.now()/1000),commentId=cid)=>({object:'page',entry:[{id:page,time,changes:[{field:'feed',value:{item:'comment',verb,post_id:postid,comment_id:commentId,message:msg,created_time:time,from:{id:caller}}}]}]});
const webhook=(d,good=true)=>{const raw=JSON.stringify(d);return post('/api/facebook/webhook',raw,{'Content-Type':'application/json','X-Hub-Signature-256':'sha256='+(good?createHmac('sha256',secret).update(raw).digest('hex'):'0'.repeat(64))})};
const rpc=(token,name,args={})=>post('/api/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},{Authorization:'Bearer '+token,'Content-Type':'application/json'}).then(r=>r.json());
let clientId;const extraComments=[];
async function grant(sc,consent={}){
 const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url'),redirect='https://chatgpt.com/connector_platform_oauth_redirect',res=base+'/api/mcp';
 let p=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state:'ci',scope:sc,resource:res,decision:'allow',...(sc.includes('lm:messenger')||sc.includes('lm:page-comments')?{facebook_page_id:page}:{}),...consent});
 const approved=await fetch(res+'/authorize',{method:'POST',headers:{...headers,'Content-Type':'application/x-www-form-urlencoded'},body:p,redirect:'manual'});
 if(approved.status!==303)return {status:approved.status};
 const code=new URL(approved.headers.get('location')).searchParams.get('code');assert.ok(code);
 const exchanged=await fetch(res+'/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,client_id:clientId,redirect_uri:redirect,code_verifier:verifier,resource:res})});assert.equal(exchanged.status,200,await exchanged.clone().text());return exchanged.json();
}
try{
 const challenge=await fetch(base+'/api/facebook/webhook?hub.mode=subscribe&hub.verify_token='+encodeURIComponent(process.env.LM_FACEBOOK_VERIFY_TOKEN)+'&hub.challenge=123');assert.equal(challenge.status,200);assert.equal(await challenge.text(),'123');
 assert.equal((await fetch(base+'/api/facebook/inbox')).status,401);
 assert.equal((await webhook(event(),false)).status,403);
 for(const wrong of [event('999999'),event(page,'999999'),event(page,page,true)])assert.equal((await webhook(wrong)).status,200);
 assert.equal((await pool.query('SELECT count(*)::int n FROM lm_facebook_inbox WHERE provider_id=$1',[pid])).rows[0].n,0);
 assert.equal((await webhook(event())).status,200);assert.equal((await webhook(event())).status,200);
 assert.equal((await webhook(comment())).status,200);assert.equal((await webhook(comment())).status,200);
 const row=(await(await get('/api/facebook/inbox?kind=message')).json()).find(x=>x.body==='CI busco comprar casa'),commentRow=(await(await get('/api/facebook/inbox?kind=comment')).json()).find(x=>x.body==='CI comentario');assert.ok(row&&commentRow);
 assert.ok(!JSON.stringify(row).includes(caller));assert.equal((await pool.query('SELECT count(*)::int n FROM lm_facebook_inbox WHERE provider_id IN ($1,$2)',[pid,cid])).rows[0].n,2);
 const req={kind:'message',action:'draft',inboundId:row.id,expectedRevision:1,operationId:randomUUID(),confirmed:true};
 assert.equal((await post('/api/facebook/inbox',{...req,confirmed:false})).status,400);
 assert.equal((await post('/api/facebook/inbox',{...req,action:'send'})).status,400);
 const drafted=await post('/api/facebook/inbox',req);assert.equal(drafted.status,201,await drafted.clone().text());const draft=await drafted.json();assert.equal(draft.sent,false);
 assert.equal((await(await post('/api/facebook/inbox',req)).json()).id,draft.id);
 const review=await post('/api/facebook/inbox',{kind:'message',action:'review',id:draft.id,confirmed:true});assert.equal(review.status,200,await review.clone().text());assert.equal((await review.json()).sent,false);
 const commentDraft=await post('/api/facebook/inbox',{...req,kind:'comment',inboundId:commentRow.id,operationId:randomUUID()});assert.equal(commentDraft.status,201,await commentDraft.clone().text());const cd=await commentDraft.json();
 assert.equal((await webhook(comment('edited','CI comentario actualizado',Math.floor(Date.now()/1000)+1))).status,200);assert.equal((await post('/api/facebook/inbox',{kind:'comment',action:'review',id:cd.id,confirmed:true})).status,400);assert.equal((await webhook(comment('remove',''))).status,200);assert.equal((await webhook(comment())).status,200);
 assert.equal((await post('/api/facebook/inbox',{kind:'comment',action:'review',id:cd.id,confirmed:true})).status,400);assert.ok(!(await(await get('/api/facebook/inbox?kind=comment')).json()).some(x=>x.id===commentRow.id));
 // Any ambiguous edit hides prior source and invalidates even existing reviewed drafts.
 const sameSecond=Math.floor(Date.now()/1000);
 for(const [label,mutate] of [['same-second',v=>{v.message='CI changed'}],['blank',v=>{v.message='   '}],['missing',v=>{delete v.message}],['oversize',v=>{v.message='x'.repeat(4097)}],['missing-post',v=>{delete v.post_id}],['bad-time',(v,e)=>{delete v.created_time;delete e.time}]]){
  const id=page+'_'+randomUUID();extraComments.push(id);
  const initial=comment('add','CI old '+label,sameSecond,id);assert.equal((await webhook(initial)).status,200);
  const initialRow=(await(await get('/api/facebook/inbox?kind=comment')).json()).find(x=>x.body==='CI old '+label);assert.ok(initialRow);
  const dd=await post('/api/facebook/inbox',{...req,kind:'comment',inboundId:initialRow.id,operationId:randomUUID()});assert.equal(dd.status,201,await dd.clone().text());const dr=(await dd.json()).id;
  const edited=comment('edited','CI changed',sameSecond,id);mutate(edited.entry[0].changes[0].value,edited.entry[0]);
  assert.equal((await webhook(edited)).status,200);assert.equal((await webhook(edited)).status,200);assert.equal((await webhook(initial)).status,200);
  const hidden=(await pool.query('SELECT revision,revalidation_required,body FROM lm_facebook_inbox WHERE provider_id=$1',[id])).rows[0];assert.equal(hidden.revision,2);assert.equal(hidden.revalidation_required,true);assert.equal(hidden.body,null);
  assert.equal((await post('/api/facebook/inbox',{kind:'comment',action:'review',id:dr,confirmed:true})).status,400);
  assert.ok(!(await(await get('/api/facebook/inbox?kind=comment')).json()).some(x=>x.id===initialRow.id));
 }
 const c=await post('/api/mcp/register',{redirect_uris:['https://chatgpt.com/connector_platform_oauth_redirect']},{});assert.equal(c.status,201);clientId=(await c.json()).client_id;
 assert.equal((await grant('lm:operations lm:messenger')).status,403);assert.equal((await grant('lm:operations lm:messenger',{messenger_consent:'yes',facebook_page_id:'99999999999'})).status,403);const basic=await grant('lm:operations');assert.equal((await rpc(basic.access_token,'lm_messenger_bandeja')).result.isError,true);
 const scoped=await grant('lm:operations lm:messenger',{messenger_consent:'yes'});const result=await rpc(scoped.access_token,'lm_messenger_bandeja');assert.ok(result.result.structuredContent.some(x=>x.id===row.id));assert.equal((await rpc(scoped.access_token,'lm_page_comentarios')).result.isError,true);
 assert.equal((await grant('lm:operations lm:page-comments')).status,403);const commentOnly=await grant('lm:operations lm:page-comments',{comments_consent:'yes'});assert.ok(Array.isArray((await rpc(commentOnly.access_token,'lm_page_comentarios')).result.structuredContent));assert.equal((await rpc(commentOnly.access_token,'lm_messenger_bandeja')).result.isError,true);
 const scopedDraft=await rpc(scoped.access_token,'lm_messenger_borrador',{...req,operationId:randomUUID()});assert.equal(scopedDraft.result.structuredContent.sent,false);
 console.log('OK Facebook: signed Page/recipient scoped inbox, dedup, comment withdrawal, review-only drafts, separate OAuth consent and no provider sends');
}finally{await pool.query('DELETE FROM lm_facebook_reply_drafts WHERE inbound_id IN (SELECT id FROM lm_facebook_inbox WHERE provider_id=ANY($1::text[]))',[[pid,cid,...extraComments]]);await pool.query('DELETE FROM lm_facebook_inbox WHERE provider_id=ANY($1::text[])',[[pid,cid,...extraComments]]);if(clientId){await pool.query('DELETE FROM lm_mcp_tokens WHERE client_id=$1',[clientId]);await pool.query('DELETE FROM lm_mcp_codes WHERE client_id=$1',[clientId]);await pool.query('DELETE FROM lm_mcp_clients WHERE id=$1',[clientId])}await pool.end()}
