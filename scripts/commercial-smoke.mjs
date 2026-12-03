import assert from "node:assert/strict";
import pg from "pg";
const base="http://127.0.0.1:3000";
const auth="Basic "+Buffer.from(process.env.ADMIN_USER+":"+process.env.ADMIN_PASSWORD).toString("base64");
const headers={Authorization:auth,Origin:base,"Content-Type":"application/json"};
const snapshot={mode:"demostracion",city:"Municipio ficticio",zone:"",category:"house",operation:"sale",budget:"2500000",need:"Caso ficticio CI",external:"",results:{market:null,strategy:null,reply:null},reply:"",approved:false,outcome:"Pendiente de contacto",note:"",responsible:"Asesor ficticio",caseTitle:"CI caso ficticio",inventoryState:"Sin consultar"};
let id;
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
async function save(data){return fetch(base+"/api/casos-comerciales",{method:"POST",headers,body:JSON.stringify(data)})}
try{
 let ready=false;for(let i=0;i<40;i++){try{const r=await fetch(base+"/api/inteligencia",{headers});if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready,"Next.js no respondió");
 assert.equal((await fetch(base+"/api/casos-comerciales")).status,401);
 const bad=await save({id:null,revision:0,snapshot,confirmedDemo:false});assert.equal(bad.status,400);
 const first=await save({id:null,revision:0,snapshot,confirmedDemo:true});assert.equal(first.status,201,await first.clone().text());const a=await first.json();id=a.id;assert.equal(a.revision,1);
 const second=await save({id,revision:1,snapshot:{...snapshot,note:"Siguiente acción ficticia"},confirmedDemo:true});assert.equal(second.status,201,await second.clone().text());assert.equal((await second.json()).revision,2);
 const stale=await save({id,revision:1,snapshot,confirmedDemo:true});assert.equal(stale.status,409);
 const read=await fetch(base+"/api/casos-comerciales?id="+id,{headers});assert.equal(read.status,200);const saved=await read.json();assert.equal(saved.revision,2);assert.equal(saved.snapshot.note,"Siguiente acción ficticia");
 const list=await fetch(base+"/api/casos-comerciales",{headers});assert.equal(list.status,200);assert.ok((await list.json()).cases.some(c=>c.id===id&&c.revision===2));
 const history=await pool.query("SELECT revision,snapshot FROM commercial_case_revisions WHERE case_id=$1 ORDER BY revision",[id]);assert.equal(history.rowCount,2);assert.equal(history.rows[0].snapshot.note,"");
 const ai=await fetch(base+"/api/inteligencia",{headers});assert.equal(ai.status,200);assert.equal((await ai.json()).configured,false);
 console.log("OK: API autenticada, consentimiento de prueba, guardar, revisar, recuperar, listar, historial y rechazo de edición obsoleta; sin proveedor IA.");
}finally{if(id){await pool.query("DELETE FROM commercial_case_revisions WHERE case_id=$1",[id]);await pool.query("DELETE FROM commercial_cases WHERE id=$1",[id])}await pool.end()}
