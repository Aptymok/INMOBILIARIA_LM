/** Optional local browser integration check. Requires Chromium; no product, external service or production DB. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
const base=process.env.LM_TEST_BASE_URL||'http://127.0.0.1:3000',port=Number(process.env.LM_CDP_PORT||9335);
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname)&&['127.0.0.1','localhost'].includes(new URL(process.env.DATABASE_URL).hostname));
const tmp=await mkdtemp('/tmp/lm-intake-browser-'),pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),email=randomUUID()+'@example.invalid';
const chrome=spawn(process.env.LM_CHROMIUM||'/usr/bin/chromium',['--headless','--disable-gpu','--no-sandbox','--disable-background-networking','--no-first-run','--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,'--user-data-dir='+tmp,'about:blank'],{stdio:'ignore'});
let socket,next=0,contact;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(fn){for(let i=0;i<100;i++){try{const x=await fn();if(x)return x}catch{}await sleep(150)}throw Error('Browser condition did not resolve')}
try{
 const pages=await eventually(async()=>await (await fetch('http://127.0.0.1:'+port+'/json/list')).json());
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
 const pending=new Map();
 socket.onmessage=e=>{const d=JSON.parse(e.data);if(d.id&&pending.has(d.id)){const [ok,fail]=pending.get(d.id);pending.delete(d.id);d.error?fail(Error(d.error.message)):ok(d.result)}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++next;pending.set(id,[resolve,reject]);socket.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await call('Page.enable');
 // First GET represents the previously cached notice; the next calls are live.
 // Second POST is really committed by the server but the browser loses its acknowledgement.
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const native=window.fetch.bind(window);let first=true,posts=0;window.intakeAttempts=[];window.fetch=async(input,opts)=>{const path=typeof input==='string'?input:new URL(input.url).pathname;if(path!=='/api/intake')return native(input,opts);const res=await native(input,opts);if(opts?.method==='POST'){posts++;window.intakeAttempts.push(JSON.parse(opts.body));if(posts===2&&res.ok)throw new Error('Synthetic lost acknowledgement');return res;}if(first){first=false;const d=await res.json();d.version='previous-version';d.noticeFingerprint='0'.repeat(64);return new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}})}return res}})()`});
 await call('Page.navigate',{url:base});
 await eventually(()=>evaluate("document.querySelector('.lm-consent')&&document.querySelector('.lm-mini-notice')?.textContent.includes('previous-version')"));
 await evaluate(`(()=>{const fill=(id,v)=>{const el=document.getElementById(id);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};fill('name','Synthetic browser');fill('email',${JSON.stringify(email)});document.querySelector('.lm-consent input').click()})()`);
 await eventually(()=>evaluate("!document.querySelector('#cita button[type=submit]').disabled"));
 await evaluate("document.querySelector('#cita button[type=submit]').click()");
 await eventually(()=>evaluate("document.querySelector('#cita [role=alert]')?.textContent.includes('aviso de privacidad cambió')"));
 assert.equal(await evaluate("document.querySelector('.lm-consent input').checked"),false);
 assert.ok(!(await evaluate("document.querySelector('.lm-mini-notice').textContent")).includes('previous-version'));
 assert.equal((await pool.query('SELECT id FROM contacts WHERE email=$1',[email])).rowCount,0);
 await evaluate("document.querySelector('.lm-consent input').click()");await eventually(()=>evaluate("!document.querySelector('#cita button[type=submit]').disabled"));await evaluate("document.querySelector('#cita button[type=submit]').click()");
 await eventually(()=>evaluate("document.querySelector('#cita [role=alert]')?.textContent.includes('Synthetic lost acknowledgement')"));
 const before=await pool.query('SELECT id,operation_id FROM lm_lead_requests WHERE email=$1',[email]);assert.equal(before.rowCount,1);
 await evaluate("document.querySelector('#cita button[type=submit]').click()");
 await eventually(()=>evaluate("document.querySelector('#cita [role=status]')?.textContent.includes('Recibimos tu solicitud')"));
 const attempts=await evaluate('window.intakeAttempts');assert.equal(attempts.length,3);assert.notEqual(attempts[0].operationId,attempts[1].operationId);assert.equal(attempts[1].operationId,attempts[2].operationId);assert.equal(attempts[1].noticeFingerprint,attempts[2].noticeFingerprint);
 assert.equal((await pool.query('SELECT id FROM lm_lead_requests WHERE email=$1',[email])).rowCount,1);
 console.log('OK browser: stale notice prompts new consent; real committed response lost; same operation UUID on retry; one lead; no external calls.');
}finally{socket?.close();chrome.kill();await sleep(500);await rm(tmp,{recursive:true,force:true}).catch(()=>{});contact=(await pool.query('SELECT id FROM contacts WHERE email=$1',[email])).rows[0]?.id;if(contact){await pool.query('DELETE FROM lm_lead_requests WHERE contact_id=$1',[contact]);await pool.query('DELETE FROM activity_log WHERE contact_id=$1',[contact]);await pool.query('DELETE FROM contacts WHERE id=$1',[contact])}await pool.end()}
