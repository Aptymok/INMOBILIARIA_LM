import {db} from "@/lib/db";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Report={id:string;kind:string;title:string;body:string;sources:string[];created_at:Date};
const names:Record<string,string>={casas:"Casas y oportunidades",campanas:"Campañas y redes sociales",pendientes:"Pendientes",estrategia:"Estrategia",respuestas:"Respuestas para clientes"};
export default async function Reports(){
 let rows:Report[]=[];let error="";
 try{rows=(await db().query("SELECT id,kind,title,body,sources,created_at FROM lm_reports ORDER BY created_at DESC LIMIT 100")).rows}catch{error="La memoria de reportes aún no está disponible. Configura PostgreSQL de LM y aplica las migraciones."}
 const ready=process.env.LM_MCP_ENABLED==="1"&&Boolean(process.env.LM_MCP_ORIGIN);
 const url=ready?process.env.LM_MCP_ORIGIN+"/api/mcp":"";
 return <><header><p>LM / CENTRO DE INTELIGENCIA</p><h1>Reportes y coordinación</h1><p>Resultados de GPT y Claude, conservados en LM.</p></header><main>
 <nav className="row"><a className="secondary" href="/">Dirección y Excel</a><a className="secondary" href="/comercial">Inteligencia comercial</a><a className="secondary" href="/campanas">Campañas</a><a className="secondary" href="/operaciones">Inventario y agenda</a></nav>
 <section><h2>Conecta tu asistente</h2><p>En ChatGPT o Claude, agrega un conector MCP personalizado con OAuth. Autoriza desde LM. El conector utiliza las capacidades del asistente; el sitio no llama API de modelos.</p>{ready?<><p><strong>URL del servidor:</strong></p><code style={{overflowWrap:"anywhere"}}>{url}</code></>:<p className="notice">Conector aún no habilitado en el servidor.</p>}<p>Ejemplo: “Consulta el estado de LM, investiga casas en Aguascalientes, propón una campaña de Instagram y guarda ambos borradores como reportes”.</p><p className="muted">Solo pruebas sin datos personales. Los reportes requieren revisión humana. No equivalen a publicaciones ni comunicaciones enviadas.</p></section>
 <section><h2>Bandeja de reportes</h2>{error&&<p className="error">{error}</p>}<div className="grid">{Object.entries(names).map(([k,v])=><a key={k} href={"#"+k} className="secondary"><strong>{rows.filter(r=>r.kind===k).length}</strong> · {v}</a>)}</div></section>
 {Object.entries(names).map(([k,v])=><section key={k} id={k}><h2>{v}</h2>{rows.filter(r=>r.kind===k).length===0?<p className="muted">Sin reportes registrados en la vista.</p>:rows.filter(r=>r.kind===k).map(r=><article key={r.id} className="item"><div className="row between"><strong>{r.title}</strong><span className="pill">Borrador no verificado</span></div><p className="muted">{new Date(r.created_at).toLocaleString("es-MX",{timeZone:"America/Mexico_City"})} · {r.id}</p><details><summary>Leer reporte</summary><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{r.body}</p><h3>Fuentes declaradas por el asistente</h3>{r.sources.length?r.sources.filter(s=>/^https?:\/\//i.test(s)).map((s,i)=><p key={i}><a href={s} target="_blank" rel="noopener noreferrer" style={{overflowWrap:"anywhere"}}>{s}</a></p>):<p>Sin fuentes adjuntas.</p>}</details></article>)}</section>)}
 </main></>;
}
