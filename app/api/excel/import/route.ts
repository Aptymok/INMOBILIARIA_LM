import {actorName} from "@/lib/auth";
import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {db} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
function sameOrigin(req:NextRequest){try{const raw=req.headers.get("origin");if(!raw)return false;const u=new URL(raw),host=(req.headers.get("x-forwarded-host")||req.headers.get("host")||"").split(",")[0].trim(),proto=(req.headers.get("x-forwarded-proto")||req.nextUrl.protocol).split(",")[0].trim().replace(/:$/,"");return u.host.toLowerCase()===host.toLowerCase()&&u.protocol===proto+":"}catch{return false}}
function obj(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v)}
function str(v:unknown,max:number){if(typeof v!=="string"||v.length>max)throw Error("Campo inválido");return v}
function cell(v:unknown){if(!obj(v))throw Error("Celda inválida");return {text:str(v.text??"",10000),formula:str(v.formula??"",10000)}}
async function readBody(req:NextRequest){const raw=await req.text();if(raw.length>1800000)throw Error("El bloque supera el límite permitido; reduce el tamaño de bloque.");return JSON.parse(raw)}
export async function GET(req:NextRequest){
 try{
  const id=req.nextUrl.searchParams.get("id");
  if(!id){const q=await db().query("SELECT id,filename,sheet_name,header_row,row_count,status,created_by,created_at,completed_at FROM excel_imports WHERE status='ready' ORDER BY created_at DESC LIMIT 30");return json({imports:q.rows})}
  if(!uuid.test(id))return json({error:"Importación inválida"},400);
  const q=await db().query("SELECT id,filename,sheet_name,file_sha256,header_row,headers,mapping,row_count,status,created_by,created_at,completed_at FROM excel_imports WHERE id=$1",[id]);
  if(!q.rows.length)return json({error:"Importación no encontrada"},404);
  const page=Math.max(0,Math.min(1000,Number(req.nextUrl.searchParams.get("page")||0)||0)),limit= Math.max(1,Math.min(500,Number(req.nextUrl.searchParams.get("limit")||200)||200));
  const rows=await db().query("SELECT row_number,row_data,mapped_owner,mapped_status,mapped_task FROM excel_import_rows WHERE import_id=$1 ORDER BY row_number LIMIT $2 OFFSET $3",[id,limit,page*limit]);
  return json({import:q.rows[0],rows:rows.rows,page,limit});
 }catch{return json({error:"No se pudo consultar la importación"},503)}
}
export async function POST(req:NextRequest){
 if(!sameOrigin(req))return json({error:"Origen no autorizado"},403);
 let d:Record<string,unknown>;
 try{const v=await readBody(req);if(!obj(v))return json({error:"Solicitud inválida"},400);d=v}catch(e){return json({error:e instanceof Error?e.message:"JSON inválido"},400)}
 const action=d.action;
 try{
  if(action==="start"){
   const filename=str(d.filename,180),sheet=str(d.sheetName,100),headerRow=d.headerRow,rowCount=d.rowCount,headers=d.headers,mapping=d.mapping,fileHash=d.fileSha256??null;
   if(!filename.trim()||!sheet.trim()||!Number.isSafeInteger(headerRow)||Number(headerRow)<1||!Number.isSafeInteger(rowCount)||Number(rowCount)<0||Number(rowCount)>15000||!Array.isArray(headers)||headers.length<1||headers.length>150||headers.some(v=>typeof v!=="string"||v.length>1000)||!obj(mapping)||(fileHash!==null&&(typeof fileHash!=="string"||!/^[a-f0-9]{64}$/i.test(fileHash))))return json({error:"Metadatos de hoja inválidos"},400);
   const clean:Record<string,number>={};
   for(const k of ["owner","status","task","propertyCode","propertyTitle","municipality","neighborhood","category","operation","price","propertyStatus"]){const n=mapping[k]??-1;if(!Number.isInteger(n)||Number(n)<-1||Number(n)>=headers.length)return json({error:"Mapa de columnas inválido"},400);clean[k]=Number(n)}
   const q=await db().query("INSERT INTO excel_imports(filename,sheet_name,file_sha256,header_row,headers,mapping,row_count,created_by) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8) RETURNING id,status,row_count,created_at",[filename,sheet,fileHash,headerRow,JSON.stringify(headers),JSON.stringify(clean),rowCount,await actorName()]);
   return json({import:q.rows[0]},201);
  }
  if(action==="chunk"){
   const id=str(d.id,36),chunkIndex=d.chunkIndex,rows=d.rows;
   if(!uuid.test(id)||!Number.isSafeInteger(chunkIndex)||Number(chunkIndex)<0||!Array.isArray(rows)||rows.length<1||rows.length>100)return json({error:"Bloque inválido"},400);
   const clean=rows.map(v=>{if(!obj(v)||!Number.isSafeInteger(v.rowNumber)||Number(v.rowNumber)<1||!Array.isArray(v.cells)||v.cells.length>150)throw Error("Fila inválida");return {rowNumber:Number(v.rowNumber),cells:v.cells.map(cell)}});
   if(new Set(clean.map(r=>r.rowNumber)).size!==clean.length) return json({error:"El bloque repite filas"},400);
   const digest=createHash("sha256").update(JSON.stringify(clean)).digest("hex");
   const c=await db().connect();
   try{
    await c.query("BEGIN");
    const b=await c.query("SELECT id,mapping,row_count,header_row FROM excel_imports WHERE id=$1 AND status='loading' FOR UPDATE",[id]);
    if(!b.rows.length){await c.query("ROLLBACK");return json({error:"Importación inexistente o cerrada"},404)}
    if(clean.some(r=>r.rowNumber<=b.rows[0].header_row||r.rowNumber>15000)) {await c.query("ROLLBACK");return json({error:"Número de fila fuera de rango"},400)}
    const prior=await c.query("SELECT payload_sha256 FROM excel_import_chunks WHERE import_id=$1 AND chunk_index=$2",[id,chunkIndex]);
    if(prior.rows.length){await c.query("ROLLBACK");return prior.rows[0].payload_sha256===digest?json({saved:true,repeated:true,rows:clean.length}):json({error:"El bloque ya existe con contenido diferente"},409)}
    await c.query("INSERT INTO excel_import_chunks(import_id,chunk_index,payload_sha256,row_count) VALUES($1,$2,$3,$4)",[id,chunkIndex,digest,clean.length]);
    const map=b.rows[0].mapping as Record<string,number>;
    for(const r of clean){
     const get=(key:string)=>{const i=map[key];return i>=0?(r.cells[i]?.text||"").trim().slice(0,500):null};
     await c.query("INSERT INTO excel_import_rows(import_id,row_number,row_data,mapped_owner,mapped_status,mapped_task,mapped_property_code,mapped_property_title,mapped_municipality,mapped_neighborhood,mapped_category,mapped_operation,mapped_price,mapped_property_status) VALUES($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",[id,r.rowNumber,JSON.stringify(r.cells),get("owner"),get("status"),get("task"),get("propertyCode"),get("propertyTitle"),get("municipality"),get("neighborhood"),get("category"),get("operation"),get("price"),get("propertyStatus")]);
    }
    await c.query("COMMIT");return json({saved:true,rows:clean.length});
   }catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
  }
  if(action==="complete"){
   const id=str(d.id,36);if(!uuid.test(id))return json({error:"Importación inválida"},400);
   const c=await db().connect();try{
    await c.query("BEGIN");
    const q=await c.query("SELECT row_count,status FROM excel_imports WHERE id=$1 FOR UPDATE",[id]);
    if(!q.rows.length){await c.query("ROLLBACK");return json({error:"Importación no encontrada"},404)}
    if(q.rows[0].status==="ready"){await c.query("COMMIT");return json({ready:true,repeated:true})}
    const count=await c.query("SELECT count(*)::int AS total FROM excel_import_rows WHERE import_id=$1",[id]);
    if(count.rows[0].total!==q.rows[0].row_count){await c.query("ROLLBACK");return json({error:"La cantidad de filas guardadas no coincide; la importación permanece incompleta.",expected:q.rows[0].row_count,stored:count.rows[0].total},409)}
    await c.query("UPDATE excel_imports SET status='ready',completed_at=now() WHERE id=$1",[id]);
    await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,'excel.imported',$2::jsonb)",[await actorName(),JSON.stringify({importId:id,rows:count.rows[0].total})]);
    await c.query("COMMIT");return json({ready:true,rows:count.rows[0].total});
   }catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
  }
  return json({error:"Acción no reconocida"},400);
 }catch(e){console.error(e);return json({error:"No se pudo guardar la hoja en LM"},503)}
}
