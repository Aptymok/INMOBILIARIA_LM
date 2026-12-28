import {actorName} from "@/lib/auth";
import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const stages=["market","strategy","reply"] as const;
const outcomes=["Pendiente de contacto","Contacto declarado","Interés declarado","Visita por confirmar","Visita realizada (declarada)","Sin interés declarado"];
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v)}
function str(v:unknown,max:number){if(typeof v!=="string"||v.length>max)throw Error("Campo inválido");return v}
function validSnapshot(v:unknown){
 if(!record(v)||v.mode!=="demostracion")throw Error("Solo se aceptan casos de prueba");
 const city=str(v.city,100),zone=str(v.zone,120),category=str(v.category,20),operation=str(v.operation,10),budget=str(v.budget,30),need=str(v.need,1500);
 if(!city.trim()||!["house","apartment","land","commercial","other"].includes(category)||!["sale","rent"].includes(operation)||budget&&(!Number.isFinite(Number(budget))||Number(budget)<=0))throw Error("Necesidad inválida");
 const outcome=str(v.outcome,80);if(!outcomes.includes(outcome))throw Error("Resultado inválido");
 if(!record(v.results))throw Error("Resultados inválidos");
 const results:Record<string,unknown>={};
 for(const stage of stages){const r=v.results[stage];if(r===null||r===undefined){results[stage]=null;continue}
 if(!record(r)||r.stage!==stage||!Array.isArray(r.sources)||r.sources.length>60)throw Error("Resultado de agente inválido");
 const sources=r.sources.map(s=>{if(!record(s))throw Error("Fuente inválida");const url=str(s.url,2048);const u=new URL(url);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error("URL inválida");return {url,title:str(s.title,500)}});
 results[stage]={stage,text:str(r.text,24000),sources,searched:r.searched===true,model:str(r.model,100),at:str(r.at,50)};
 }
 return {mode:"demostracion",city,zone,category,operation,budget,need,external:str(v.external,5000),results,reply:str(v.reply,12000),approved:v.approved===true,outcome,note:str(v.note,1000),responsible:str(v.responsible,100),caseTitle:str(v.caseTitle,120),inventoryState:str(v.inventoryState,150)};
}
export async function GET(req:NextRequest){
 try{const id=req.nextUrl.searchParams.get("id");
 if(id){if(!uuid.test(id))return reply({error:"Caso inválido"},400);
 const q=await db().query("SELECT c.id,c.revision,c.updated_at,r.snapshot FROM commercial_cases c JOIN commercial_case_revisions r ON r.case_id=c.id AND r.revision=c.revision WHERE c.id=$1",[id]);return q.rows[0]?reply(q.rows[0]):reply({error:"Caso no encontrado"},404)}
 const q=await db().query("SELECT c.id,c.revision,c.updated_at,r.snapshot->>'caseTitle' AS title,r.snapshot->>'responsible' AS responsible,r.snapshot->>'outcome' AS outcome,r.snapshot->>'city' AS city FROM commercial_cases c JOIN commercial_case_revisions r ON r.case_id=c.id AND r.revision=c.revision ORDER BY c.updated_at DESC LIMIT 100");
 return reply({cases:q.rows});
 }catch{return reply({error:"Memoria compartida no disponible. Configura la base de LM y aplica las migraciones; no se guardó información."},503)}
}
export async function POST(req:NextRequest){
 try{const o=req.headers.get("origin");if(!o||![req.headers.get("host"),req.nextUrl.host].includes(new URL(o).host))return reply({error:"Origen no autorizado"},403)}catch{return reply({error:"Origen inválido"},403)}
 let snapshot:ReturnType<typeof validSnapshot>,id:string|null,expected:number;
 try{const raw=await req.text();if(raw.length>110000)return reply({error:"Caso demasiado extenso"},413);
 const d=JSON.parse(raw);if(!record(d)||d.confirmedDemo!==true)throw Error();
 id=d.id===null?null:str(d.id,36);if(id&&!uuid.test(id))throw Error();
 expected=typeof d.revision==="number"?d.revision:-1;if(!Number.isSafeInteger(expected)||expected<0||(!id&&expected!==0))throw Error();
 snapshot=validSnapshot(d.snapshot);
 if(!snapshot.caseTitle.trim())throw Error();
 }catch{return reply({error:"Confirma el uso ficticio y revisa los campos del caso."},400)}
 try{const c=await db().connect();try{
 await c.query("BEGIN");
 if(!id){const ins=await c.query("INSERT INTO commercial_cases DEFAULT VALUES RETURNING id");id=ins.rows[0].id}
 const q=await c.query("SELECT revision FROM commercial_cases WHERE id=$1 FOR UPDATE",[id]);
 if(!q.rows.length||q.rows[0].revision!==expected){await c.query("ROLLBACK");return reply({error:"El caso cambió o ya no existe. Recarga antes de guardar."},409)}
 const revision=expected+1;
 await c.query("INSERT INTO commercial_case_revisions(case_id,revision,snapshot,actor) VALUES($1,$2,$3::jsonb,$4)",[id,revision,JSON.stringify(snapshot),await actorName()]);
 const updated=await c.query("UPDATE commercial_cases SET revision=$2,updated_at=now() WHERE id=$1 RETURNING id,revision,updated_at",[id,revision]);
 await c.query("COMMIT");return reply(updated.rows[0],201);
 }catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
 }catch{return reply({error:"No fue posible guardar en PostgreSQL. Conserva el archivo exportado."},503)}
}
