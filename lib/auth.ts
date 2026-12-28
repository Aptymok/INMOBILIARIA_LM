import { createHash,randomBytes,scrypt,timingSafeEqual } from 'node:crypto';
import {promisify} from 'node:util';
import {headers} from 'next/headers';
import {NextRequest,NextResponse} from 'next/server';
import {db} from './db';
const derive=promisify(scrypt);
export const COOKIE='lm_session';
export type Actor={id:string|null;username:string;role:'director'|'advisor'};
export const usernameValid=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{2,63}$/.test(v);
export const passwordValid=(v:unknown):v is string=>typeof v==='string'&&v.length>=12&&v.length<=128;
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export async function passwordHash(password:string){const salt=randomBytes(16).toString('hex');return salt+':'+(await derive(password,salt,64) as Buffer).toString('hex')}
export async function passwordMatches(password:string,stored:string){const [salt,key]=stored.split(':');if(!/^[a-f0-9]{32}$/.test(salt||'')||! /^[a-f0-9]{128}$/.test(key||''))return false;const result=await derive(password,salt,64) as Buffer;return timingSafeEqual(Buffer.from(key,'hex'),result)}
export async function actorFromRequest(req:NextRequest):Promise<Actor|null>{
 const auth=req.headers.get('authorization')||'';const user=process.env.ADMIN_USER,pass=process.env.ADMIN_PASSWORD;
 if(auth.startsWith('Basic ')&&user&&pass&&pass!=='CHANGE_ME_LONG_RANDOM_SECRET'){try{const s=Buffer.from(auth.slice(6),'base64').toString('utf8'),i=s.indexOf(':');if(i>=0&&timingSafeEqual(Buffer.from(digest(s.slice(0,i)),'hex'),Buffer.from(digest(user),'hex'))&&timingSafeEqual(Buffer.from(digest(s.slice(i+1)),'hex'),Buffer.from(digest(pass),'hex')))return {id:null,username:user,role:'director'}}catch{}}
 const token=req.cookies.get(COOKIE)?.value;if(!token||!/^[-_A-Za-z0-9]{43}$/.test(token))return null;
 const {rows}=await db().query('SELECT u.id,u.username,u.role FROM lm_sessions s JOIN lm_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=true',[digest(token)]);return rows[0]??null;
}
export async function requestActor():Promise<Actor>{const h=await headers();const username=h.get('x-lm-actor'),role=h.get('x-lm-role');if(!username||!(role==='director'||role==='advisor'))throw Error('Identidad no autorizada');return {id:h.get('x-lm-user-id')||null,username,role}}
export async function actorName(){return (await requestActor()).username}
export function sameOrigin(req:NextRequest){try{const raw=req.headers.get('origin');if(!raw)return false;const u=new URL(raw);return u.origin===req.nextUrl.origin||u.host===req.headers.get('host')&&u.protocol===req.nextUrl.protocol}catch{return false}}
export function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export const cookieOpts={httpOnly:true,sameSite:'strict' as const,path:'/'};
export function secureCookie(req:NextRequest){return req.nextUrl.protocol==='https:'||process.env.VERCEL==='1'}
