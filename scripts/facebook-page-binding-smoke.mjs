// Run issue and verify using separate local processes configured for different
// synthetic Pages but the same disposable database and MCP resource origin.
import assert from 'node:assert/strict';import {randomBytes,createHash} from 'node:crypto';import {writeFileSync,readFileSync,unlinkSync} from 'node:fs';import pg from 'pg';
const base=process.env.LM_TEST_BASE||'http://127.0.0.1:3000',endpoint=base+'/api/mcp',resource=(process.env.LM_MCP_ORIGIN||base)+'/api/mcp',page=process.env.LM_FACEBOOK_PAGE_ID,basic='Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64'),file=process.env.LM_TEST_FACEBOOK_BINDING_FILE;
if(!file||!process.env.LM_FACEBOOK_PAGE_TOKEN?.startsWith('ci-fake'))throw Error('Synthetic test configuration required');
const post=(path,body,headers={})=>fetch(endpoint+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),redirect:'manual'});
const call=(token,name)=>post('',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:{}}},{Authorization:'Bearer '+token}).then(r=>r.json());
const token=fields=>fetch(endpoint+'/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,resource})});
const refresh=(id,t)=>token({grant_type:'refresh_token',client_id:id,refresh_token:t});
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
if(process.argv[2]==='issue'){
 const redirect='https://chatgpt.com/connector_platform_oauth_redirect',reg=await post('/register',{redirect_uris:[redirect]});assert.equal(reg.status,201);const clientId=(await reg.json()).client_id;
 async function grant(sc,picked){
  const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
  const p=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',scope:sc,resource});
  const consent=await fetch(endpoint+'/authorize?'+p,{headers:{Authorization:basic}});assert.equal(consent.status,200);if(picked){const html=await consent.text();assert.ok(html.includes(page)&&html.includes('facebook_page_id'))}
  p.set('decision','allow');if(picked){p.set('messenger_consent','yes');p.set('facebook_page_id',page)}
  const result=await fetch(endpoint+'/authorize',{method:'POST',headers:{Authorization:basic,Origin:base,'Content-Type':'application/x-www-form-urlencoded'},body:p,redirect:'manual'});assert.equal(result.status,303);
  const code=new URL(result.headers.get('location')).searchParams.get('code');const req=await token({grant_type:'authorization_code',client_id:clientId,code,redirect_uri:redirect,code_verifier:verifier});assert.equal(req.status,200,await req.clone().text());return req.json()
 }
 const elevated=await grant('lm:operations offline_access lm:messenger',true),regular=await grant('lm:operations offline_access',false);
 assert.ok(Array.isArray((await call(elevated.access_token,'lm_messenger_bandeja')).result.structuredContent));
 const re=await refresh(clientId,elevated.refresh_token);assert.equal(re.status,200,await re.clone().text());const rotated=await re.json();assert.equal(rotated.scope,elevated.scope);
 writeFileSync(file,JSON.stringify({page,clientId,elevated:rotated,regular}),{mode:0o600});
 console.log('OK exact Page-bound OAuth grant and normal refresh');
}else if(process.argv[2]==='verify'){
 const saved=JSON.parse(readFileSync(file,'utf8'));assert.notEqual(saved.page,page);
 try{
  assert.equal((await call(saved.elevated.access_token,'lm_messenger_bandeja')).result.isError,true);
  const denied=await refresh(saved.clientId,saved.elevated.refresh_token);assert.equal(denied.status,400);assert.equal((await denied.json()).error,'invalid_grant');
  assert.ok((await call(saved.regular.access_token,'lm_resumen')).result.structuredContent);
  const regular=await refresh(saved.clientId,saved.regular.refresh_token);assert.equal(regular.status,200);assert.equal((await regular.json()).scope,saved.regular.scope);
  console.log('OK Page reconfiguration: old elevated access AND refresh denied; ordinary LM grant unchanged');
 }finally{await pool.query('DELETE FROM lm_mcp_tokens WHERE client_id=$1',[saved.clientId]);await pool.query('DELETE FROM lm_mcp_codes WHERE client_id=$1',[saved.clientId]);await pool.query('DELETE FROM lm_mcp_clients WHERE id=$1',[saved.clientId]);unlinkSync(file)}
}else throw Error('Use issue or verify');
await pool.end()
