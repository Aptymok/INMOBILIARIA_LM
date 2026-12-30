"use client";
import {useEffect,useState} from "react";
import ListingPromotionCalendar from "./ListingPromotionCalendar";
type Campaign={id:string;title:string;channel:string;objective:string;content:string;status:string;scheduled_at:string|null;assigned_to:string|null;sources:string[];created_at:string;updated_at:string};
const channels:Record<string,string>={instagram:"Instagram",facebook:"Facebook",tiktok:"TikTok",whatsapp:"WhatsApp",linkedin:"LinkedIn",other:"Otro"};
const statuses:Record<string,string>={draft:"Borrador · requiere revisión",approved:"Aprobada por LM",scheduled:"Programación declarada",paused:"Pausada",published:"Publicada (declaración externa)"};
export default function Campaigns(){
 const [items,setItems]=useState<Campaign[]>([]),[dates,setDates]=useState<Record<string,string>>({}),[busy,setBusy]=useState(""),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function refresh(){const r=await fetch("/api/campanas",{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);setItems(d)}
 useEffect(()=>{void refresh().catch(e=>setError(String(e)))},[]);
 async function change(item:Campaign,status:string){
  if(busy)return;
  const scheduledAt=status==="scheduled"?dates[item.id]:"";
  if(status==="scheduled"&&!scheduledAt){setError("Selecciona fecha y hora para programar.");return}
  const verb=status==="approved"?"aprobar el borrador":status==="scheduled"?"registrar la intención de programación":status==="paused"?"pausar la campaña":"devolver a borrador";
  if(!confirm("¿Confirmas "+verb+"? Esto no publica ni envía contenido."))return;
  setBusy(item.id);setError("");setMessage("");
  try{const r=await fetch("/api/campanas/"+item.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status,scheduledAt:scheduledAt?new Date(scheduledAt).toISOString():undefined,confirmed:true})});const d=await r.json();if(!r.ok)throw Error(d.error);await refresh();setMessage("Estado actualizado: "+(statuses[d.status]||d.status)+". No se publicó nada.");}
  catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy("")}
 }
 return <><header><p>LM / MARKETING</p><h1>Campañas y redes sociales</h1><p>Propuestas de GPT y Claude · revisión humana · calendario de trabajo</p></header><main>
 <nav className="row"><a className="secondary" href="/hub">Dirección y Excel</a><a className="secondary" href="/comercial">Inteligencia comercial</a><a className="secondary" href="/reportes">Bandeja de reportes</a></nav>
 <ListingPromotionCalendar/>
 <section><h2>Campañas generales registradas ({items.length})</h2><p className="notice">Una campaña guardada por MCP empieza como borrador. Aprobar o programar aquí solo registra una decisión interna: no publica ni envía contenido a ninguna red social.</p>{error&&<p className="error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <div className="items">{items.map(item=><article className="item" key={item.id}><div className="row between"><strong>{item.title}</strong><span className="pill">{statuses[item.status]||item.status}</span></div><p className="muted">{channels[item.channel]||item.channel} · {item.assigned_to||"Sin responsable"} · Creada {new Date(item.created_at).toLocaleString("es-MX")}</p><p><strong>Objetivo:</strong> {item.objective}</p><details><summary>Ver contenido propuesto y fuentes</summary><p style={{whiteSpace:"pre-wrap"}}>{item.content}</p>{item.sources?.length>0&&<><h3>Fuentes</h3>{item.sources.map((u,i)=><p key={i}><a href={u} target="_blank" rel="noopener noreferrer">{u}</a></p>)}</>}</details>{item.scheduled_at&&<p className="muted">Fecha sugerida/registrada: {new Date(item.scheduled_at).toLocaleString("es-MX")}</p>}
 <div className="row">{item.status==="draft"&&<button disabled={Boolean(busy)} onClick={()=>void change(item,"approved")}>Aprobar borrador</button>}{(item.status==="draft"||item.status==="approved")&&<><label>Fecha de programación <input type="datetime-local" value={dates[item.id]||""} disabled={Boolean(busy)} onChange={e=>setDates({...dates,[item.id]:e.target.value})}/></label><button className="secondary" disabled={Boolean(busy)} onClick={()=>void change(item,"scheduled")}>Registrar programación</button></>}{item.status!=="paused"&&item.status!=="published"&&<button className="secondary" disabled={Boolean(busy)} onClick={()=>void change(item,"paused")}>Pausar</button>}{item.status==="paused"&&<button className="secondary" disabled={Boolean(busy)} onClick={()=>void change(item,"draft")}>Devolver a borrador</button>}</div></article>)}{!items.length&&<p className="muted">Todavía no hay campañas. Pide a GPT o Claude que prepare una y la guarde en LM mediante el conector MCP.</p>}</div></section>
 </main></>
}
