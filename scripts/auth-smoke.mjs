import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
const base='http://127.0.0.1:3000',basic='Basic '+Buffer.from(process.env.ADMIN_USER+':'+process.env.ADMIN_PASSWORD).toString('base64');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const password='LM-test-only-'+randomUUID(), username='advisor-'+randomUUID().slice(0,10), second='advisor-'+randomUUID().slice(0,10);
let a,b,contact,other,followup;
const req=(path,method='GET',data,headers={})=>fetch(base+path,{method,headers:{Origin:base,'Content-Type':'application/json',...headers},...(data===undefined?{}:{body:JSON.stringify(data)})});
const admin={Authorization:basic};
try{
 let ready=false;for(let i=0;i<30;i++){try{if((await req("/api/inteligencia","GET",undefined,admin)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert.ok(ready,"Next.js no respondió");
 assert.equal((await req('/api/admin/users')).status,401);
 const create=await req('/api/admin/users','POST',{username,displayName:'Asesor ficticio A',role:'advisor',password},admin);assert.equal(create.status,201,await create.clone().text());a=(await create.json()).id;
 const createB=await req('/api/admin/users','POST',{username:second,displayName:'Asesor ficticio B',role:'advisor',password},admin);assert.equal(createB.status,201);b=(await createB.json()).id;
 const listed=await req('/api/admin/users','GET',undefined,admin);assert.equal(listed.status,200);const listText=await listed.text();assert.ok(!listText.includes('password_hash')&&!listText.includes(password));
 const wrong=await req('/api/auth/login','POST',{username,password:'wrong-password'});assert.equal(wrong.status,401);
 const login=await req('/api/auth/login','POST',{username,password});assert.equal(login.status,200,await login.clone().text());const cookie=login.headers.get('set-cookie');assert.ok(/httponly/i.test(cookie)&&/samesite=strict/i.test(cookie));const auth={Cookie:cookie.split(';')[0]};
 assert.equal((await req('/api/admin/users','GET',undefined,auth)).status,403);
 assert.equal((await req('/api/contacts','GET',undefined,{...auth,'x-lm-role':'director','x-lm-actor':'forged'})).status,403);
 const cc=await req('/api/contacts','POST',{name:'CI assigned',kind:'prospect',email:`${randomUUID()}@example.invalid`},admin);assert.equal(cc.status,201);contact=(await cc.json()).id;
 const oc=await req('/api/contacts','POST',{name:'CI unrelated',kind:'prospect',email:`${randomUUID()}@example.invalid`},admin);assert.equal(oc.status,201);other=(await oc.json()).id;
 for(const [contactId,userId] of [[contact,a],[other,b]]){const r=await req('/api/admin/assignments','POST',{contactId,userId},admin);assert.equal(r.status,200,await r.clone().text())}
 const mine=await req('/api/mi-trabajo','GET',undefined,auth);assert.equal(mine.status,200);const m=await mine.json();assert.ok(m.contacts.some(x=>x.id===contact));assert.ok(!m.contacts.some(x=>x.id===other));
 const denied=await req('/api/mi-trabajo','POST',{contactId:other,subject:'No autorizado',dueAt:new Date(Date.now()+60000).toISOString()},auth);assert.equal(denied.status,404);
 const created=await req('/api/mi-trabajo','POST',{contactId:contact,subject:'CI cita ficticia',dueAt:new Date(Date.now()+60000).toISOString()},auth);assert.equal(created.status,201,await created.clone().text());followup=(await created.json()).id;
 const complete=await req('/api/mi-trabajo','PATCH',{id:followup},auth);assert.equal(complete.status,200,await complete.clone().text());
 const audit=await pool.query("SELECT actor FROM activity_log WHERE contact_id=$1 AND action='followup.status_changed'",[contact]);assert.equal(audit.rows[0].actor,username);
 const disabled=await req('/api/admin/users','PATCH',{id:a,active:false},admin);assert.equal(disabled.status,200);assert.equal((await req('/api/mi-trabajo','GET',undefined,auth)).status,401);
 console.log('OK: cuentas individuales, sesión, bloqueo de acceso directo y falsificación de rol, asignación, auditoría y revocación.');
}finally{
 if(contact||other){await pool.query('DELETE FROM activity_log WHERE contact_id=ANY($1::uuid[])',[[contact,other].filter(Boolean)]);await pool.query('DELETE FROM followups WHERE contact_id=ANY($1::uuid[])',[[contact,other].filter(Boolean)]);await pool.query('DELETE FROM contacts WHERE id=ANY($1::uuid[])',[[contact,other].filter(Boolean)])}
 if(a||b){await pool.query('DELETE FROM lm_sessions WHERE user_id=ANY($1::uuid[])',[[a,b].filter(Boolean)]);await pool.query('DELETE FROM lm_users WHERE id=ANY($1::uuid[])',[[a,b].filter(Boolean)])}
 await pool.end();
}
