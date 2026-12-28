import {NextRequest} from 'next/server';
import {db} from '@/lib/db';
import {COOKIE,cookieOpts,secureCookie,digest,json,sameOrigin} from '@/lib/auth';
export const runtime='nodejs';
export async function POST(req:NextRequest){if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);const token=req.cookies.get(COOKIE)?.value;try{if(token&&/^[-_A-Za-z0-9]{43}$/.test(token))await db().query('DELETE FROM lm_sessions WHERE token_hash=$1',[digest(token)]);}catch{return json({error:'No se pudo revocar sesión'},503)}const res=json({ok:true});res.cookies.set(COOKIE,'',{...cookieOpts,secure:secureCookie(req),maxAge:0});return res}
