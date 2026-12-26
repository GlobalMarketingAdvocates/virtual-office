import { NextResponse } from 'next/server'
export const dynamic='force-dynamic'
/** Test an MCP HTTP endpoint with a JSON-RPC initialize call.
 * Same-origin UI only, https public hosts only, token used once and never stored. */
export async function POST(req:Request){
  const origin=req.headers.get('origin'),host=req.headers.get('host')
  if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Same-origin only'},{status:403})
  try{
    const b=await req.json() as any
    const url=new URL(String(b.url||''))
    const h=url.hostname.toLowerCase()
    if(url.protocol!=='https:'||h==='localhost'||h.endsWith('.local')||/^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h))
      return NextResponse.json({error:'Use a public https MCP endpoint'},{status:400})
    const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),8000)
    const res=await fetch(url,{method:'POST',signal:ctl.signal,headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...(b.token?{authorization:`Bearer ${String(b.token)}`}:{})},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'Agent Office',version:'1.0'}}})})
    clearTimeout(timer)
    const text=(await res.text()).slice(0,1200)
    return NextResponse.json({ok:res.ok,status:res.status,detail:res.ok?'MCP initialize answered':text||res.statusText})
  }catch(err){return NextResponse.json({ok:false,error:(err as Error).message},{status:502})}
}
