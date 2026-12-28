import {validCategories,validOrigin,categoryLabels} from "@/lib/categories";
import {actorName} from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { limited } from "@/lib/validation";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 try{const category=req.nextUrl.searchParams.get("category"),kind=req.nextUrl.searchParams.get("kind"),status=req.nextUrl.searchParams.get("status");if(category!==null&&!Object.hasOwn(categoryLabels,category)||kind!==null&&!["prospect","client"].includes(kind))return NextResponse.json({error:"Filtro inválido"},{status:400});const {rows}=await db().query("SELECT id,kind,name,email,phone,interest,notes,status,created_at,converted_at,owner_user_id,categories,origin_channel FROM contacts WHERE ($1::text IS NULL OR $1=ANY(categories)) AND ($2::text IS NULL OR kind=$2) AND ($3::text IS NULL OR status=$3) ORDER BY created_at DESC LIMIT 250",[category,kind,status]);return NextResponse.json(rows,{headers:{"Cache-Control":"no-store"}});}
 catch(e){console.error(e);return NextResponse.json({error:"No fue posible consultar los contactos"},{status:500});}
}
export async function POST(req:NextRequest){
 try{
 const data=await req.json();if(!data||typeof data!=="object"||Array.isArray(data))return NextResponse.json({error:"Datos inválidos"},{status:400});const categories=data.categories??[];if(!validCategories(categories)||!validOrigin(data.originChannel))return NextResponse.json({error:"Categoría u origen inválido"},{status:400});const name=limited(data.name,180);
 if(!name)return NextResponse.json({error:"Nombre requerido"},{status:400});
 const kind=data.kind==="client"?"client":"prospect";
 const email=limited(data.email,200).toLowerCase(),phone=limited(data.phone,50);
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return NextResponse.json({error:"Correo electrónico inválido"},{status:400});
 if(!email&&!phone)return NextResponse.json({error:"Agrega un medio de contacto: teléfono o correo"},{status:400});
 const pool=db();const client=await pool.connect();
 try{
 await client.query("BEGIN");
 // Serialize contact identity checks, including concurrent creates and edits.
 await client.query("SELECT pg_advisory_xact_lock(73421, 1)");
 // Use one transaction so no contact is created without its initial audit event.
 const duplicate=await client.query("SELECT id,name,kind FROM contacts WHERE (NULLIF($1::text,'') IS NOT NULL AND lower(email)=lower($1)) OR (NULLIF($2::text,'') IS NOT NULL AND phone=$2) LIMIT 1",[email,phone]);
 if(duplicate.rows.length){await client.query("ROLLBACK");return NextResponse.json({error:"Ya existe un contacto con ese correo o teléfono.",existing:duplicate.rows[0]},{status:409});}
 const {rows}=await client.query("INSERT INTO contacts(kind,name,email,phone,interest,notes,status,categories,origin_channel) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *",[kind,name,email,phone,limited(data.interest,300),limited(data.notes,2000),kind==="client"?"integration":"new",categories,data.originChannel||null]);
 await client.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,'contact.created',$3::jsonb)",[rows[0].id,await actorName(),JSON.stringify({kind,categories,originChannel:data.originChannel||null})]);
 await client.query("COMMIT");return NextResponse.json(rows[0],{status:201});
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 }catch(e){console.error(e);return NextResponse.json({error:"No fue posible registrar el contacto"},{status:500});}
}
