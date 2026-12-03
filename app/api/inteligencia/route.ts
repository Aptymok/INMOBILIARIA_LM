import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json({configured:false,mode:"mcp",mcpConfigured:process.env.LM_MCP_ENABLED==="1"&&Boolean(process.env.LM_MCP_ORIGIN)},{headers:{"Cache-Control":"no-store"}})}
export async function POST(){return NextResponse.json({error:"LM no ejecuta modelos por API. Conecta GPT o Claude mediante MCP."},{status:410})}
