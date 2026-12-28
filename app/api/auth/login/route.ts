import {NextRequest} from 'next/server';
import {randomBytes} from 'node:crypto';
import {db} from '@/lib/db';
import {COOKIE,cookieOpts,secureCookie,digest,json,passwordMatches,sameOrigin,usernameValid} from '@/lib/auth';
export const runtime='nodejs';export const dynamic='force-dynamic';
const bogus='00000000000000000000000000000000:'+ '0'.repeat(128);
export async function POST(req:NextRequest){
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 try{
 const raw=await req.text();if(raw.length>2048)return json({error:'Solicitud inválida'},400);const d=JSON.parse(raw),username=typeof d?.username==='string'?d.username.toLowerCase().trim():'';
 if(!usernameValid(username)||typeof d.password!=='string'||d.password.length>128)return json({error:'Credenciales inválidas'},401);
 // Atomic per-account window. Bound anonymous guessing independently with a global window.
 const pool=db();const allowed=await pool.query(`INSERT INTO lm_login_limits(bucket,attempts) VALUES($1,1),('global',1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN lm_login_limits.window_start<now()-interval '5 minutes' THEN 1 ELSE lm_login_limits.attempts+1 END, window_start=CASE WHEN lm_login_limits.window_start<now()-interval '5 minutes' THEN now() ELSE lm_login_limits.window_start END RETURNING bucket,attempts`,['user:'+username]);
 if(allowed.rows.some(r=>Number(r.attempts)>(r.bucket==='global'?200:12)))return json({error:'Demasiados intentos; espera cinco minutos.'},429);
 const {rows}=await pool.query('SELECT id,username,role,active,password_hash FROM lm_users WHERE username=$1',[username]);const user=rows[0];const matches=await passwordMatches(d.password,user?.password_hash??bogus);
 if(!matches||!user?.active)return json({error:'Credenciales inválidas'},401);
 const token=randomBytes(32).toString('base64url');await pool.query("INSERT INTO lm_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[digest(token),user.id]);
 const res=json({role:user.role});res.cookies.set(COOKIE,token,{...cookieOpts,secure:secureCookie(req),maxAge:28800});return res;
 }catch{return json({error:'No se pudo iniciar sesión'},503)}
}
