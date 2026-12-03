import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
function ready(){try{const raw=process.env.LM_MCP_ORIGIN||"",u=new URL(raw);return process.env.LM_MCP_ENABLED==="1"&&u.origin===raw&&u.protocol==="https:"&&Boolean(process.env.DATABASE_URL)&&Boolean(process.env.ADMIN_USER)&&Boolean(process.env.ADMIN_PASSWORD)&&process.env.ADMIN_PASSWORD!=="CHANGE_ME_LONG_RANDOM_SECRET"}catch{return false}}
export async function GET(){return NextResponse.json({configured:false,mode:"mcp",mcpConfigured:ready()},{headers:{"Cache-Control":"no-store"}})}
export async function POST(){return NextResponse.json({error:"LM no ejecuta modelos por API. Conecta GPT o Claude mediante MCP."},{status:410})}
