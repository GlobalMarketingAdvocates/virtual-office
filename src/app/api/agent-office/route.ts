import { NextResponse } from 'next/server'
import { CAPTAINS_CHAIR, DEPARTMENTS, DEPARTMENT_ROOMS, TOWN_ACTIONS } from '@/lib/agent-office/config'
import { byokChat, byokChatWith, byokStatus, townPrompt } from '@/lib/agent-office/byok'
export const dynamic='force-dynamic'
export async function GET(){return NextResponse.json({departments:DEPARTMENTS,departmentRooms:DEPARTMENT_ROOMS,captainsChair:CAPTAINS_CHAIR,townActions:TOWN_ACTIONS.map(({id,label})=>({id,label})),byok:byokStatus()})}
/** POST {prompt|townAction, provider?, model?, apiKey?, baseUrl?} — same-origin only; key used once, never stored/logged. */
export async function POST(req:Request){
  const origin=req.headers.get('origin'),host=req.headers.get('host')
  if(!origin||!host||new URL(origin).host!==host) return NextResponse.json({error:'Same-origin only'},{status:403})
  try{const b=await req.json() as any
    const prompt=b.townAction?townPrompt(b.townAction,b.detail??''):b.prompt
    if(!prompt) return NextResponse.json({error:'prompt required'},{status:400})
    const report=b.apiKey?await byokChatWith(b,prompt):await byokChat(prompt)
    return NextResponse.json({ok:true,report})
  }catch(err){return NextResponse.json({error:(err as Error).message},{status:503})}
}
