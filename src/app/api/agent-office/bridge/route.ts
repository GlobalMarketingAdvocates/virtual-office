import { NextResponse } from 'next/server'
export const dynamic='force-dynamic'
/**
 * Muse Bridge — honest hookup for James's Muse.
 * Muse has no paste-in API key for outside apps, so the office does not fake one.
 * Flow: office queues a job here -> James pastes the copied command into his Muse
 * chat -> Muse (with James's memory/knowledge) runs the cluster agents for real
 * and pushes each agent's actual screen (url + screenshot + status) back here
 * with the bridge token -> office polls GET and shows the real screens.
 * Store is in-memory (demo): survives while the server instance is warm.
 */
type Screen={agentId:string;name?:string;cluster?:string;task?:string;url?:string;screenshot?:string;status?:string;progress?:number;updatedAt:number}
type Job={id:string;agentId:string;agentName:string;cluster:string;job:string;createdAt:number;status:string}
const g=globalThis as any
if(!g.__museBridge) g.__museBridge={screens:{} as Record<string,Screen>,jobs:[] as Job[],lastPush:0}
const store=g.__museBridge
export async function GET(){
  return NextResponse.json({ok:true,bridge:'muse',configured:Boolean(process.env.MUSE_BRIDGE_TOKEN),lastPush:store.lastPush,screens:Object.values(store.screens),jobs:store.jobs.slice(-20)})
}
export async function POST(req:Request){
  const b=await req.json().catch(()=>null) as any
  if(!b) return NextResponse.json({error:'bad json'},{status:400})
  if(b.type==='job'){
    const origin=req.headers.get('origin'),host=req.headers.get('host')
    if(!origin||!host||new URL(origin).host!==host) return NextResponse.json({error:'Same-origin only'},{status:403})
    const job:Job={id:Date.now().toString(36),agentId:String(b.agentId||''),agentName:String(b.agentName||''),cluster:String(b.cluster||''),job:String(b.job||'').slice(0,2000),createdAt:Date.now(),status:'queued-for-muse'}
    store.jobs.push(job); return NextResponse.json({ok:true,job})
  }
  if(b.type==='screen'){
    const token=process.env.MUSE_BRIDGE_TOKEN
    if(!token) return NextResponse.json({error:'Bridge token not set on server'},{status:503})
    if(req.headers.get('x-muse-bridge')!==token) return NextResponse.json({error:'Bad bridge token'},{status:401})
    const s:Screen={agentId:String(b.agentId||''),name:b.name,cluster:b.cluster,task:b.task,url:b.url,
      screenshot:typeof b.screenshot==='string'&&b.screenshot.startsWith('data:image/')?b.screenshot.slice(0,900000):undefined,
      status:b.status,progress:typeof b.progress==='number'?b.progress:undefined,updatedAt:Date.now()}
    if(!s.agentId) return NextResponse.json({error:'agentId required'},{status:400})
    store.screens[s.agentId]=s; store.lastPush=Date.now()
    if(b.jobId){const j=store.jobs.find((x:Job)=>x.id===b.jobId); if(j)j.status=s.status||'working'}
    return NextResponse.json({ok:true,screen:{...s,screenshot:s.screenshot?'[image]':undefined}})
  }
  return NextResponse.json({error:'type must be job or screen'},{status:400})
}
