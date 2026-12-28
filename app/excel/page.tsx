"use client";
import {useState,useMemo,useEffect} from "react";
type Cell={text:string;formula:string};
type Sheet={name:string;rows:Cell[][];width:number;hidden:boolean};
type Book={file:File|null;name:string;sheets:Sheet[];importedId?:string};
const empty:Cell={text:"",formula:""};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const col=(n:number)=>{let out="";for(n++;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out};
const roles={
 owner:["responsable","asesor","agente","ejecutivo","encargado","colaborador","empleado","vendedor","asignado"],
 status:["estado","estatus","status","situacion","avance"],
 task:["actividad","tarea","gestion","seguimiento","pendiente","operacion","accion"],
 propertyCode:["clave inmueble","codigo inmueble","clave","codigo","referencia","id inmueble"],
 propertyTitle:["nombre inmueble","nombre propiedad","inmueble","propiedad","titulo","descripcion"],
 municipality:["municipio","ciudad","localidad","municipalidad"],
 neighborhood:["colonia","fraccionamiento","zona","sector","barrio"],
 category:["tipo de inmueble","tipo inmueble","tipo propiedad","categoria","tipo"],
 operation:["tipo operacion","operacion","venta","renta"],
 price:["precio de venta","renta mensual","precio","valor","monto","importe"],
 propertyStatus:["disponibilidad","estado inmueble","estatus inmueble","situacion inmueble","disponible"]
};
type Mapping={owner:number;status:number;task:number;propertyCode:number;propertyTitle:number;municipality:number;neighborhood:number;category:number;operation:number;price:number;propertyStatus:number};
const defaultMap:Mapping={owner:-1,status:-1,task:-1,propertyCode:-1,propertyTitle:-1,municipality:-1,neighborhood:-1,category:-1,operation:-1,price:-1,propertyStatus:-1};
const mappingLabels:Record<keyof Mapping,string>={owner:"Responsable",status:"Estado de actividad",task:"Actividad / tarea",propertyCode:"Clave de inmueble",propertyTitle:"Nombre del inmueble",municipality:"Municipio / ciudad",neighborhood:"Colonia / zona",category:"Tipo de inmueble",operation:"Venta / renta",price:"Precio",propertyStatus:"Disponibilidad del inmueble"};
function suggest(row:Cell[]):Mapping{
 const result={...defaultMap};
 for(const key of Object.keys(roles) as (keyof Mapping)[]){
 const matches=row.map((v,i)=>({i,s:norm(v.text)})).filter(v=>roles[key].some(word=>v.s===word||v.s.startsWith(word+" ")));
 if(matches.length===1)result[key]=matches[0].i;
 }return result;
}
function download(file:Blob,name:string){const url=URL.createObjectURL(file);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export default function Hub(){
 const [book,setBook]=useState<Book|null>(null),[sheetIndex,setSheetIndex]=useState(0),[header,setHeader]=useState(1),[map,setMap]=useState<Mapping>(defaultMap),[confirmed,setConfirmed]=useState(false),[query,setQuery]=useState(""),[person,setPerson]=useState(""),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [persistConsent,setPersistConsent]=useState(false),[persistBusy,setPersistBusy]=useState(false),[persistMessage,setPersistMessage]=useState(""),[savedImports,setSavedImports]=useState<{id:string;filename:string;sheet_name:string;row_count:number;created_at:string}[]>([]);
 useEffect(()=>{void fetch("/api/excel/import",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(Array.isArray(d.imports))setSavedImports(d.imports)}).catch(()=>{});},[]);
 const sheet=book?.sheets[sheetIndex];
 const rows=useMemo(()=>sheet?.rows.map((cells,i)=>({cells,row:i+1})).filter(r=>r.row>header&&r.cells.some(c=>c.text!==""||c.formula!==""))??[],[sheet,header]);
 const get=(cells:Cell[],index:number)=>index>=0?(cells[index]?.text??"").trim():"";
 const owners=useMemo(()=>{const out=new Map<string,number>();if(confirmed&&map.owner>=0)for(const r of rows){const name=get(r.cells,map.owner)||"(Sin responsable)";out.set(name,(out.get(name)??0)+1)}return [...out.entries()].sort((a,b)=>b[1]-a[1])},[rows,map,confirmed]);
 const statuses=useMemo(()=>{const out=new Map<string,number>();if(confirmed&&map.status>=0)for(const r of rows){const s=get(r.cells,map.status)||"(Sin estado)";out.set(s,(out.get(s)??0)+1)}return [...out.entries()].sort((a,b)=>b[1]-a[1])},[rows,map,confirmed]);
 const excelProperties=useMemo(()=>confirmed&&(map.propertyTitle>=0||map.propertyCode>=0)?rows.filter(r=>get(r.cells,map.propertyTitle)||get(r.cells,map.propertyCode)).map(r=>({row:r.row,code:get(r.cells,map.propertyCode),title:get(r.cells,map.propertyTitle),municipality:get(r.cells,map.municipality),neighborhood:get(r.cells,map.neighborhood),category:get(r.cells,map.category),operation:get(r.cells,map.operation),price:get(r.cells,map.price),status:get(r.cells,map.propertyStatus)})):[],[rows,map,confirmed]);
 const gaps=useMemo(()=>confirmed?rows.filter(r=>(map.owner>=0&&!get(r.cells,map.owner))||(map.status>=0&&!get(r.cells,map.status))||(map.task>=0&&!get(r.cells,map.task))):[],[rows,map,confirmed]);
 const filtered=useMemo(()=>rows.filter(r=>(!person||(get(r.cells,map.owner)||"(Sin responsable)")===person)&&(!query||r.cells.some(c=>norm(c.text+" "+c.formula).includes(norm(query))))),[rows,person,map,query]);
 function reset(s:Sheet){setHeader(1);setMap(suggest(s.rows[0]??[]));setConfirmed(false);setPersistConsent(false);setPersistMessage("");setQuery("");setPerson("");setPage(0)}
 async function persistSheet(){
  if(!book||!book.file||!sheet||!confirmed||!persistConsent||persistBusy)return;
  setPersistBusy(true);setPersistMessage("Preparando una copia de trabajo para LM...");
  try{
   const digest=await crypto.subtle.digest("SHA-256",await book.file.arrayBuffer());const fileSha256=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,"0")).join("");
   const meta=await fetch("/api/excel/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"start",filename:book.name,sheetName:sheet.name,headerRow:header,rowCount:rows.length,headers:(sheet.rows[header-1]??[]).map(c=>c.text),mapping:map,fileSha256})});const md=await meta.json();if(!meta.ok)throw Error(md.error||"No se pudo iniciar la importación.");const id=md.import.id;
   const chunks:Array<typeof rows>=[];let current:typeof rows=[];
   for(const row of rows){const next=[...current,row];const size=new TextEncoder().encode(JSON.stringify({action:"chunk",id,chunkIndex:0,rows:next.map(r=>({rowNumber:r.row,cells:r.cells}))})).length;if(size>1000000&&current.length){chunks.push(current);current=[row]}else{if(size>1600000)throw Error("Una fila supera el tamaño permitido.");current=next}}
   if(current.length)chunks.push(current);
   for(let i=0;i<chunks.length;i++){setPersistMessage("Guardando hoja en LM: bloque "+(i+1)+" de "+chunks.length+"...");const r=await fetch("/api/excel/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"chunk",id,chunkIndex:i,rows:chunks[i].map(row=>({rowNumber:row.row,cells:row.cells}))})});const d=await r.json();if(!r.ok)throw Error(d.error||"No se pudo guardar un bloque.");}
   const done=await fetch("/api/excel/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"complete",id})});const result=await done.json();if(!done.ok)throw Error(result.error||"La importación no pudo completarse.");
   setPersistMessage("Hoja guardada en LM. "+result.rows+" filas; solo las columnas confirmadas de equipo e inventario estarán disponibles para GPT/Claude.");const list=await fetch("/api/excel/import",{cache:"no-store"});const data=await list.json();if(Array.isArray(data.imports))setSavedImports(data.imports);
  }catch(e){setPersistMessage(e instanceof Error?e.message:"No se pudo guardar la hoja. El archivo original sigue intacto.")}finally{setPersistBusy(false)}
 }
 async function openSavedImport(id:string){
  setBusy(true);setError("");setPersistMessage("");
  try{
   const first=await fetch("/api/excel/import?id="+encodeURIComponent(id)+"&page=0&limit=500",{cache:"no-store"});const initial=await first.json();if(!first.ok)throw Error(initial.error||"No se pudo abrir la copia guardada.");
   const imp=initial.import;const all=[...initial.rows];
   for(let page=1;all.length<imp.row_count;page++){const r=await fetch("/api/excel/import?id="+encodeURIComponent(id)+"&page="+page+"&limit=500",{cache:"no-store"});const d=await r.json();if(!r.ok||!d.rows?.length)throw Error("La copia guardada está incompleta.");all.push(...d.rows)}
   const width=imp.headers.length,maxRow=Math.max(imp.header_row,...all.map((v:any)=>v.row_number));if(width<1||width>150||maxRow*width>250000)throw Error("La hoja guardada supera el límite de visualización.");
   const blank=()=>Array.from({length:width},()=>({text:"",formula:""} as Cell));const grid:Cell[][]=[];
   for(let y=0;y<imp.header_row;y++)grid.push(blank());
   grid[imp.header_row-1]=imp.headers.map((v:string)=>({text:v,formula:""}));
   for(const row of all){const cells=(row.row_data as Cell[]).slice(0,width);while(cells.length<width)cells.push({text:"",formula:""});while(grid.length<row.row_number)grid.push(blank());grid[row.row_number-1]=cells}
   const loaded:Sheet={name:imp.sheet_name,rows:grid,width,hidden:false};setBook({file:null,name:imp.filename,sheets:[loaded],importedId:id});setSheetIndex(0);setHeader(imp.header_row);setMap({...defaultMap,...imp.mapping} as Mapping);setConfirmed(true);setPersistConsent(false);setPersistMessage("Copia recuperada desde la base de LM. Los valores se muestran tal como se importaron.");setQuery("");setPerson("");setPage(0);
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 async function read(file:File){
  setBusy(true);setError("");setBook(null);
  try{
   if(!/\.xlsx$/i.test(file.name))throw Error("Selecciona un archivo .xlsx. Los .xls y .xlsm requieren conversión previa.");
   if(file.size>10*1024*1024)throw Error("El archivo supera el límite de 10 MB.");
   const Excel=await import("exceljs");const wb=new Excel.Workbook();await wb.xlsx.load(await file.arrayBuffer());
   let total=0;const sheets:Sheet[]=[];
   for(const ws of wb.worksheets){
    const height=ws.rowCount,width=ws.columnCount;total+=height*width;
    if(total>250000||width>150||height>15000)throw Error("El libro supera el límite de 250 mil celdas, 150 columnas o 15 mil filas por hoja. Divide una copia del archivo.");
    const rows:Cell[][]=[];
    for(let y=1;y<=height;y++){const row:Cell[]=[];for(let x=1;x<=width;x++){
      const c=ws.getCell(y,x);const formula=c.formula||"";const value=c.value;
      let text=c.text;
      if(formula){const result=c.result;text=result===undefined||result===null?"":result instanceof Date?result.toISOString():typeof result==="object"?JSON.stringify(result):String(result)}
      else if(value instanceof Date)text=value.toISOString();
      row.push({text,formula});
    }rows.push(row)}
    sheets.push({name:ws.name,rows,width,hidden:ws.state!=="visible"});
   }
   if(!sheets.length)throw Error("No se encontraron hojas.");
   setBook({file,name:file.name,sheets});setSheetIndex(0);reset(sheets[0]);
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 async function sample(){setBusy(true);setError("");try{
 const Excel=await import("exceljs");const wb=new Excel.Workbook();const ws=wb.addWorksheet("Operaciones ficticias");
 ws.addRows([["Responsable","Actividad","Estado","Inmueble"],["Ejemplo A","Visita","Pendiente","Casa de prueba 01"],["Ejemplo B","Integrar expediente","En proceso","Casa de prueba 02"],["Ejemplo A","Llamada","Concluido","Casa de prueba 03"],["","Revisar documentos","Pendiente","Casa de prueba 04"]]);
 wb.addWorksheet("Inventario ficticio").addRows([["Clave inmueble","Nombre inmueble","Municipio","Colonia","Tipo de inmueble","Operación","Precio","Disponibilidad"],["LM-DEMO-01","Casa de prueba 01","Aguascalientes","Zona Centro","Casa","Venta","$1,000,000 MXN","Disponible"],["LM-DEMO-02","Departamento de prueba 02","Aguascalientes","Norte","Departamento","Renta","$12,000 MXN","Disponible"]]);
 const bytes=await wb.xlsx.writeBuffer();const file=new File([new Uint8Array(bytes)],"LM-DEMO-FICTICIO.xlsx");await read(file);
 }catch(e){setError(String(e))}finally{setBusy(false)}}
 const headers=sheet?.rows[header-1]??[];
 return <><header><div className="row between"><div><p>LM / DIRECCIÓN DE OPERACIONES</p><h1 style={{fontSize:30}}>HUB INMOBILIARIO</h1><p>Información de origen · actividad del equipo · decisiones</p></div><span className="pill">Entorno de demostración</span></div></header>
 <main><section style={{background:"#12213a",color:"white",padding:30}}><p style={{color:"#b5c8e0",marginTop:0,letterSpacing:2,fontSize:12}}>CENTRO DE NEGOCIO · LM</p><h2 style={{fontSize:28}}>¿Qué necesita resolver hoy tu inmobiliaria?</h2><p>Investiga oportunidades, atiende solicitudes y prepara decisiones comerciales sin perder el control del negocio.</p><div className="grid"><a className="secondary" href="/comercial" style={{padding:20}}><strong>Investigar y atender clientes →</strong><br/>Propiedades, estrategias y respuestas</a><a className="secondary" href="#excel" style={{padding:20}}><strong>Observar mi empresa →</strong><br/>Excel, responsables y actividades</a><a className="secondary" href="/operaciones" style={{padding:20}}><strong>Gestionar mi inventario →</strong><br/>Inmuebles, visitas y seguimiento</a></div></section><nav className="row"><a className="secondary" href="/import-review">Revisar entradas Excel/MCP</a><a className="secondary" href="/listings">Catálogo público</a><a className="secondary" href="/leads">Nuevos interesados</a><a className="secondary" href="/">Sitio público</a><a className="secondary" href="/libros">Libros completos</a><a className="secondary" href="/captaciones">Captaciones y utilidad</a><a className="secondary" href="/admin">Equipo y accesos</a><a className="secondary" href="/login">Acceso individual</a><a className="secondary" href="/campanas">Campañas y redes</a><a className="secondary" href="/reportes">Reportes de GPT y Claude</a><a className="secondary" href="/comercial">Inteligencia comercial</a><a className="secondary" href="/clientes">Clientes y expedientes</a><a className="secondary" href="/operaciones">Propiedades y agenda</a></nav>
 <section id="excel"><h2>01 / Carga tu Excel</h2><p>Consulta un libro sin modificar el original. Se procesa primero en este navegador; solo se guarda en la base de LM si confirmas expresamente la importación. La copia conserva los valores y fórmulas de la hoja seleccionada. GPT y Claude solo reciben las columnas mapeadas y confirmadas de equipo e inventario.</p><div className="row"><input type="file" accept=".xlsx" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value=""}}/><button className="secondary" disabled={busy} onClick={()=>void sample()}>Abrir ejemplo ficticio</button>{book&&<>{book.file&&<button className="secondary" onClick={()=>download(book.file!,book.name)}>Descargar original</button>}<button className="secondary" onClick={()=>{setBook(null);setConfirmed(false)}}>Cerrar libro</button></>}</div>
 {savedImports.length>0&&<div className="items"><h3>Copias guardadas en LM</h3>{savedImports.slice(0,10).map(v=><div className="item" key={v.id}><div className="row between"><span>{v.filename} · {v.sheet_name} · {v.row_count} filas</span><button className="secondary" disabled={busy} onClick={()=>void openSavedImport(v.id)}>Abrir copia</button></div></div>)}</div>}
 {busy&&<p role="status">Leyendo el libro...</p>}{error&&<p className="error" role="alert">{error}</p>}<p className="muted">Vista de datos, no réplica visual de Excel: no reproduce todos los formatos, gráficos o celdas combinadas. Las fórmulas se muestran como referencia y no se recalculan.</p></section>
 {book&&sheet&&<><section><h2>02 / Información original</h2><p><strong>{book.name}</strong> · {book.sheets.length} hojas{book.importedId?" · copia persistida en LM":""}</p><div className="row">{book.sheets.map((s,i)=><button key={i} className={i===sheetIndex?"":"secondary"} onClick={()=>{setSheetIndex(i);reset(s)}}>{s.name}{s.hidden?" (oculta)":""}</button>)}</div><p className="muted">{sheet.rows.length} filas de origen · {sheet.width} columnas. La vista inferior incluye las filas posteriores al encabezado; la vista original no elimina filas vacías.</p>
 <details><summary>Ver cuadrícula de origen (primeras 30 filas; el original íntegro se puede descargar)</summary><div style={{overflow:"auto",maxHeight:400}}><table style={{borderCollapse:"collapse",whiteSpace:"pre"}}><thead><tr><th>Fila</th>{Array.from({length:sheet.width},(_,i)=><th key={i}>{col(i)}</th>)}</tr></thead><tbody>{sheet.rows.slice(0,30).map((row,i)=><tr key={i}><th>{i+1}</th>{row.map((c,j)=><td key={j} style={{border:"1px solid #dbe2ed",padding:6}} title={c.formula?"="+c.formula:undefined}>{c.text|| (c.formula?"[sin valor calculado]":"")}</td>)}</tr>)}</tbody></table></div></details>
 <div className="grid" style={{marginTop:16}}><div><label>Fila de encabezados</label><input type="number" min={1} max={Math.max(1,sheet.rows.length)} value={header} onChange={e=>{const n=Math.max(1,Math.min(Math.max(1,sheet.rows.length),Number(e.target.value)||1));setHeader(n);setMap(suggest(sheet.rows[n-1]??[]));setConfirmed(false);setPerson("");setPage(0)}}/></div>
 <div><h3>Equipo y actividades</h3><div className="grid">{(["owner","status","task"] as const).map(key=><div key={key}><label>{mappingLabels[key]}</label><select value={map[key]} onChange={e=>{setMap({...map,[key]:Number(e.target.value)});setConfirmed(false);setPerson("");setPage(0)}}><option value={-1}>No disponible / sin asignar</option>{Array.from({length:sheet.width},(_,i)=><option key={i} value={i}>{col(i)} · {headers[i]?.text||"(sin título)"}</option>)}</select></div>)}</div></div>
 <div><h3>Inventario de inmuebles</h3><div className="grid">{(["propertyCode","propertyTitle","municipality","neighborhood","category","operation","price","propertyStatus"] as const).map(key=><div key={key}><label>{mappingLabels[key]}</label><select value={map[key]} onChange={e=>{setMap({...map,[key]:Number(e.target.value)});setConfirmed(false);setPerson("");setPage(0)}}><option value={-1}>No disponible / sin asignar</option>{Array.from({length:sheet.width},(_,i)=><option key={i} value={i}>{col(i)} · {headers[i]?.text||"(sin título)"}</option>)}</select></div>)}</div></div></div><p><button disabled={Object.values(map).every(v=>v<0)} onClick={()=>{setConfirmed(true);setPerson("");setPage(0)}}>Confirmar columnas y analizar</button></p><p className="muted">Las sugerencias requieren confirmación humana; no se crean clientes, tareas ni responsables automáticamente.</p></section>
 <section><h2>03 / Panel de dirección</h2><div className="grid"><div><strong className="metric">{rows.length}</strong><p>Filas con información</p></div><div><strong className="metric">{confirmed&&map.owner>=0?owners.filter(([name])=>name!=="(Sin responsable)").length:"—"}</strong><p>Responsables declarados</p></div><div><strong className="metric">{confirmed&&map.status>=0?statuses.length:"—"}</strong><p>Estados registrados</p></div><div><strong className="metric">{confirmed?gaps.length:"—"}</strong><p>Filas con campos mapeados vacíos</p></div><div><strong className="metric">{confirmed?excelProperties.length:"—"}</strong><p>Propiedades identificadas en Excel</p></div></div>
 {confirmed&&excelProperties.length>0&&<div className="item"><h3>Propiedades identificadas en la hoja</h3><p className="muted">Datos declarados en Excel; no se han verificado disponibilidad, precio ni titularidad.</p><div className="items">{excelProperties.slice(0,20).map(p=><div className="item" key={p.row}><strong>{p.code||"Sin clave"} · {p.title||"Sin nombre"}</strong><p className="muted">{[p.category,p.operation,p.municipality,p.neighborhood,p.price,p.status].filter(Boolean).join(" · ")||"Sin más campos mapeados"} · Fila {p.row}</p></div>)}</div></div>}
 {confirmed?<div className="grid"><div><h3>Trabajo por responsable</h3>{map.owner<0?<p>Sin columna confirmada.</p>:owners.map(([name,n])=><p key={name}><button className="secondary" onClick={()=>{setPerson(name);setPage(0)}}>{name} · {n} filas</button></p>)}</div><div><h3>Estados de la operación</h3>{map.status<0?<p>Sin columna confirmada.</p>:statuses.map(([s,n])=><p key={s}>{s} · {n}</p>)}</div><div><h3>Revisión de calidad</h3>{gaps.length?<p>Revisar filas {gaps.slice(0,30).map(r=>r.row).join(", ")}{gaps.length>30?" y más":""}.</p>:<p>No se detectan vacíos en los campos seleccionados.</p>}<p className="muted">No mide desempeño, horas trabajadas ni ventas; solo refleja lo escrito en el archivo.</p></div></div>:<p>Confirma las columnas para activar los resúmenes.</p>}{confirmed&&(book.importedId?<div className="item" style={{marginTop:16}}><h3>Copia de trabajo guardada en LM</h3><p>Esta hoja ya está disponible para el conector MCP. Las celdas no mapeadas no se entregan a GPT ni a Claude.</p>{persistMessage&&<p role="status">{persistMessage}</p>}</div>:<div className="item" style={{marginTop:16}}><h3>Guardar una copia de trabajo en LM</h3><p>Conserva esta hoja en la base de la inmobiliaria para consultarla después. El conector GPT/Claude solo recibirá los campos que confirmaste de equipo e inventario inmobiliario; las demás celdas no se expondrán a los asistentes.</p><label><input type="checkbox" style={{width:"auto"}} checked={persistConsent} disabled={persistBusy} onChange={e=>setPersistConsent(e.target.checked)}/> Confirmo que tengo autorización para almacenar esta hoja en LM y que he revisado si contiene datos personales.</label><p><button disabled={!persistConsent||persistBusy||!confirmed} onClick={()=>void persistSheet()}>{persistBusy?"Guardando...":"Guardar hoja en LM"}</button></p>{persistMessage&&<p role="status">{persistMessage}</p>}</div>)}</section>
 <section><h2>04 / Registros de trabajo</h2><div className="row"><input placeholder="Buscar datos en esta hoja" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>{person&&<button className="secondary" onClick={()=>{setPerson("");setPage(0)}}>Quitar filtro: {person}</button>}</div><p className="muted">{filtered.length} coincidencias · filas originales de {sheet.name}</p>
 <div style={{overflow:"auto",maxHeight:540}}><table style={{borderCollapse:"collapse",minWidth:"100%"}}><thead><tr><th>Fila Excel</th>{Array.from({length:sheet.width},(_,i)=><th key={i} style={{textAlign:"left",padding:8,border:"1px solid #dbe2ed"}}>{col(i)} · {headers[i]?.text||"Sin título"}</th>)}</tr></thead><tbody>{filtered.slice(page*50,page*50+50).map(r=><tr key={r.row}><th>{r.row}</th>{r.cells.map((c,j)=><td key={j} style={{border:"1px solid #dbe2ed",padding:8,whiteSpace:"pre-wrap",minWidth:100}}>{c.text}{c.formula&&<div className="muted">={c.formula}{!c.text?" (sin valor calculado)":""}</div>}</td>)}</tr>)}</tbody></table></div>
 <p className="row"><button disabled={page===0} onClick={()=>setPage(page-1)}>Anterior</button><span>Página {page+1} de {Math.max(1,Math.ceil(filtered.length/50))}</span><button disabled={(page+1)*50>=filtered.length} onClick={()=>setPage(page+1)}>Siguiente</button></p></section>
 <section><h2>05 / Módulos de análisis</h2><div className="grid">{[["Lectura de Excel","Inventario de hojas y filas"],["Coordinación de equipo","Agrupación por responsable confirmado"],["Seguimiento operativo","Conteo por estado confirmado"],["Calidad de información","Detección de campos vacíos"]].map(([name,desc])=><div className="item" key={name}><strong>{name}</strong><p>{desc}</p><span className="pill">Reglas locales</span></div>)}</div><p className="notice">Estos módulos son análisis deterministas, no agentes autónomos. La persistencia de una hoja requiere consentimiento explícito. GPT y Claude consultan únicamente las columnas mapeadas mediante MCP. Todavía no existen cuentas individuales ni permisos distintos por empleado.</p></section></>}
 <section><h2>Privacidad y alcance</h2><p className="notice">Antes de importar, elimina del archivo teléfonos, correos, nombres de clientes y otros datos personales: LM conserva todas las celdas de la hoja seleccionada. GPT y Claude solo reciben las columnas mapeadas y confirmadas, pero la copia completa queda en PostgreSQL de LM. No importes expedientes de clientes hasta que existan cuentas y permisos individuales. El HUB no altera el archivo original ni depende de SFI.</p></section>
 </main></>;
}
