import { NextResponse } from 'next/server'
import { CAPTAINS_CHAIR, DEPARTMENTS, DEPARTMENT_ROOMS, TOWN_ACTIONS } from '@/lib/agent-office/config'
import { byokChat, byokStatus, townPrompt } from '@/lib/agent-office/byok'
import { assertLocalWriteRequest } from '@/lib/local-guard'

export const dynamic = 'force-dynamic'

/** GET /api/agent-office — departments, captain's chair, town actions, BYOK status (no keys). */
export async function GET() {
  return NextResponse.json({
    departments: DEPARTMENTS,
    departmentRooms: DEPARTMENT_ROOMS,
    captainsChair: CAPTAINS_CHAIR,
    townActions: TOWN_ACTIONS.map(({ id, label }) => ({ id, label })),
    byok: byokStatus(),
  })
}

/** POST { townAction, detail? } or { prompt } — run one BYOK job, return the report. */
export async function POST(req: Request) {
  const denied = assertLocalWriteRequest(req)
  if (denied) return denied
  try {
    const body = (await req.json()) as { townAction?: string; detail?: string; prompt?: string }
    const prompt = body.townAction ? townPrompt(body.townAction, body.detail ?? '') : body.prompt
    if (!prompt) return NextResponse.json({ error: 'townAction or prompt required' }, { status: 400 })
    const report = await byokChat(prompt)
    return NextResponse.json({ ok: true, report })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 503 })
  }
}
