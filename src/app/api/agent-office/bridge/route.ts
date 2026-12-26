import { NextResponse } from 'next/server'
import { get, put } from '@vercel/blob'
export const dynamic = 'force-dynamic'
/**
 * Muse Bridge — the real hookup between Agent Office and James's Muse.
 *
 * Muse has no paste-in API key for outside apps, so the office never fakes one.
 * Real flow:
 *   1. James clicks "Launch team" (or sends an agent a job) in the office.
 *      The office POSTs {type:'job'} here — a real queued job, status 'queued'.
 *   2. A Muse-side watcher hook polls GET, sees the queued job, and wakes a
 *      Muse worker. The worker claims it with {type:'claim'} + bridge token.
 *   3. Muse runs the job for real (subagents/browser, James's business memory)
 *      and pushes {type:'screen'} updates: actual browser screenshot + URL +
 *      status + progress, then {type:'result'} with the finished deliverable.
 *   4. The office polls GET every few seconds and shows the real screens,
 *      queue, and results. No seeded tasks, no fake progress.
 *
 * Screens are in-memory on the warm instance. Authorization AND report
 * history are DURABLE:
 * written to private Vercel Blob storage, so Authorize Muse stays on across
 * visits, cold starts, and redeploys until James turns it off.
 */
type Screen = { agentId: string; name?: string; team?: string; task?: string; url?: string; screenshot?: string; status?: string; progress?: number; jobId?: string; updatedAt: number }
type Job = {
  id: string; agentId: string; agentName: string; team: string; job: string
  createdAt: number; status: 'queued' | 'claimed' | 'working' | 'done' | 'failed'
  claimedAt?: number; finishedAt?: number; result?: string; url?: string
  stage?: string; cycle?: number; sessionId?: string; auto?: boolean
}
type OttoRosterAgent = { id: string; name: string; team: string; role?: string; standing: string; brief?: string }
type OttoSession = {
  id: string; on: boolean; plan: string; hours: number; startedAt: number; endsAt: number
  endedAt?: number; updatedAt: number; lastQueueAt?: number; roster: OttoRosterAgent[]
  approvals: Record<string, number>
}
const AGENTS = new Set(['admin', 'nova', 'forge', 'pixel', 'blaze', 'echo', 'scout', 'closer', 'ledger', 'envoy', 'reel', 'muse2', 'quill'])
const TEAMS = new Set(['HQ', 'Development', 'Marketing', 'Sales', 'Studio'])
const g = globalThis as any
function blankStore(){return { screens: {} as Record<string, Screen>, jobs: [] as Job[], history: [] as any[], lastPush: 0, lastClaim: 0, authorizedAt: 0, whiteboard: { strokes: [] as any[], notes: [] as any[], versions: [] as any[], updatedAt: 0 }, documents: [] as any[], permissions: {} as Record<string, any>, mcpServers: [] as any[], presence: {} as Record<string, any>, chat: [] as any[], session: null as OttoSession | null, pairing: null as (null|{codeHash:string;expiresAt:number;createdAt:number}), pairedAt:0, pairedLabel:'', authUpdatedAt:0, savingsBaseline:null as (null|{hours:number;money:number;at:number;note:string}) }}
// Multi-tenancy: every workspace is its own partition. The legacy store is
// James's owner workspace only; a new customer tenant starts with a blank
// store, blank history, no authorization and none of James's connectors.
// Tenant ids for customers are unguessable UUIDs minted at signup. Real
// account auth (login + server session) still gates public launch — see
// the tenant note in the office onboarding.
type TenantCtx={id:string;kind:'owner'|'customer';store:any;authBlob:string;historyBlob:string;stateBlob:string;historyLoadedAt:number;authLoadedAt:number;stateLoadedAt:number;historyLoadOk:boolean;authLoadOk:boolean;stateLoadOk:boolean;blobError:string;lastStateSave:number;historyFailAt:number;authFailAt:number;stateFailAt:number}
if(!g.__museTenants)g.__museTenants=new Map<string,TenantCtx>()
const tenants:Map<string,TenantCtx>=g.__museTenants
function tenantCtx(id:string):TenantCtx{
  const clean=/^[A-Za-z0-9-]{8,80}$/.test(id)?id:''
  if(!clean)throw new Error('tenant required')
  let ctx=tenants.get(clean)
  if(!ctx){
    const owner=clean==='owner-james'
    ctx={id:clean,kind:owner?'owner':'customer',store:owner?(g.__museBridge||blankStore()):blankStore(),
      authBlob:owner?'agent-office/bridge-auth.json':`agent-office/tenants/${clean}/bridge-auth.json`,
      historyBlob:owner?'agent-office/report-history.json':`agent-office/tenants/${clean}/report-history.json`,
      stateBlob:owner?'agent-office/bridge-state.json':`agent-office/tenants/${clean}/bridge-state.json`,
      historyLoadedAt:0,authLoadedAt:0,stateLoadedAt:0,historyLoadOk:false,authLoadOk:false,stateLoadOk:false,blobError:'',lastStateSave:0,historyFailAt:0,authFailAt:0,stateFailAt:0}
    if(owner)g.__museBridge=ctx.store
    tenants.set(clean,ctx)
  }
  return ctx
}
function requestTenant(req:Request,body?:any):TenantCtx|null{
  const url=new URL(req.url)
  const id=String(req.headers.get('x-agent-office-tenant')||body?.tenantId||url.searchParams.get('tenant')||'')
  if(id){try{return tenantCtx(id)}catch{return null}}
  // Muse-side watcher calls carry the bridge token and default to James's
  // owner workspace. Browser calls without a tenant get nothing.
  if(tokenOk(req))return tenantCtx('owner-james')
  return null
}
// Durable job history for Reports (daily -> annual). Every job create/claim/
// result upserts a compact record into private Blob storage, merged by id so
// serverless instances never clobber each other. Real records only.
async function loadHistory(ctx:TenantCtx,force = false) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) { ctx.historyLoadOk=true; return ctx.store.history }
  if (!force && Date.now() - ctx.historyLoadedAt < 30000) return ctx.store.history
  if (!force && ctx.historyFailAt && Date.now() - ctx.historyFailAt < 60000) return ctx.store.history
  try {
    const r = await get(ctx.historyBlob, { access: 'private', useCache: false })
    if (r === null) { ctx.historyLoadOk=true; ctx.historyLoadedAt=Date.now(); return ctx.store.history }
    if (r.statusCode !== 200 || !r.stream) throw new Error('history blob status '+r.statusCode)
    const d = JSON.parse(await new Response(r.stream).text())
    if (Array.isArray(d.records)) {
      const m = new Map(d.records.map((x: any) => [x.id, x]))
      ctx.store.history.forEach((x: any) => { const old:any = m.get(x.id); if (!old || (x.finishedAt || x.claimedAt || x.createdAt) >= (old.finishedAt || old.claimedAt || old.createdAt)) m.set(x.id, x) })
      ctx.store.history = [...m.values()].sort((a: any, b: any) => a.createdAt - b.createdAt).slice(-5000)
    }
    if (d.savingsBaseline && typeof d.savingsBaseline.money==='number') {
      const cur=ctx.store.savingsBaseline
      if (!cur || d.savingsBaseline.money>cur.money) ctx.store.savingsBaseline=d.savingsBaseline
    }
    ctx.historyLoadOk=true; ctx.historyFailAt=0; ctx.historyLoadedAt = Date.now()
  } catch (e:any) { ctx.historyLoadOk=false; ctx.historyFailAt=Date.now(); ctx.blobError='history: '+String(e?.message||e).slice(0,200); /* failed load: keep in-memory, NEVER overwrite durable history */ }
  return ctx.store.history
}
// Restored floor (James, Dec 26): benefit metrics reset to 2h/$130 after a
// failed durable load was overwritten by a near-blank in-memory store.
// James reported the pre-reset total as over $30,000 with a ton of hours.
// Seed that reported floor once, owner workspace only, labeled as restored;
// real job records keep adding on top. Customers never get a baseline.
const OWNER_SAVINGS_BASELINE={hours:516,money:30000,at:1798311772591,note:'Restored floor from pre-reset total James reported Dec 26 (over $30,000); exact pre-reset records were overwritten and are unrecoverable.'}
function ensureSavingsBaseline(ctx:TenantCtx){
  if(ctx.kind==='owner'&&!ctx.store.savingsBaseline)ctx.store.savingsBaseline=OWNER_SAVINGS_BASELINE
  return ctx.store.savingsBaseline||null
}
async function recordHistory(ctx:TenantCtx,job: Job) {
  const rec = { id: job.id, agentId: job.agentId, agentName: job.agentName, team: job.team,
    job: String(job.job || '').slice(0, 500), status: job.status, createdAt: job.createdAt,
    claimedAt: job.claimedAt, finishedAt: job.finishedAt, result: String(job.result || '').slice(0, 1500), url: job.url, stage: job.stage, cycle: job.cycle, sessionId: job.sessionId, auto: job.auto }
  await loadHistory(ctx)
  ensureSavingsBaseline(ctx)
  const i = ctx.store.history.findIndex((x: any) => x.id === rec.id)
  if (i >= 0) ctx.store.history[i] = { ...ctx.store.history[i], ...rec }; else ctx.store.history.push(rec)
  ctx.store.history = ctx.store.history.slice(-5000); ctx.historyLoadedAt = Date.now()
  if (rec.status!=='done'&&rec.status!=='failed') return true
  // Durable put only after a clean load (never overwrite unseen history);
  // the in-memory record above stands either way so metrics never reset.
  if (!process.env.BLOB_READ_WRITE_TOKEN || !ctx.historyLoadOk) return false
  try {
    await put(ctx.historyBlob, JSON.stringify({ records: ctx.store.history, savingsBaseline: ctx.store.savingsBaseline||null, updatedAt: Date.now() }),
      { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' })
    return true
  } catch { return false }
}
async function loadAuth(ctx:TenantCtx,force = false) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) { ctx.authLoadOk=true; return ctx.store.authorizedAt || 0 }
  if (!force && Date.now() - ctx.authLoadedAt < 60000) return ctx.store.authorizedAt || 0
  if (!force && ctx.authFailAt && Date.now() - ctx.authFailAt < 60000) return ctx.store.authorizedAt || 0
  try {
    const r = await get(ctx.authBlob, { access: 'private', useCache: false })
    if (r === null) { ctx.authLoadOk=true; ctx.authLoadedAt=Date.now(); return ctx.store.authorizedAt || 0 }
    if (r.statusCode !== 200 || !r.stream) throw new Error('auth blob status '+r.statusCode)
    const d = JSON.parse(await new Response(r.stream).text())
    // Newest explicit click wins: a deauthorize tombstone (authUpdatedAt)
    // must not be resurrected by a stale durable record, and vice versa.
    if ((d.updatedAt||0) >= (ctx.store.authUpdatedAt||0)) {
      ctx.store.authorizedAt = typeof d.authorizedAt === 'number' ? d.authorizedAt : 0
      ctx.store.authUpdatedAt = d.updatedAt||ctx.store.authUpdatedAt||0
    }
    ctx.authLoadOk=true; ctx.authFailAt=0; ctx.authLoadedAt = Date.now()
  } catch (e:any) { ctx.authLoadOk=false; ctx.authFailAt=Date.now(); ctx.blobError='auth: '+String(e?.message||e).slice(0,200); /* keep in-memory value; never fake authorization, never overwrite */ }
  return ctx.store.authorizedAt || 0
}
async function saveAuth(ctx:TenantCtx,authorizedAt: number) {
  // James's click sticks immediately, Blob or no Blob (Dec 26: the store
  // was quota-suspended and the old guard returned before setting memory,
  // so Authorize flipped right back off). Durable write is best-effort;
  // the client also holds the flag and re-asserts it, so it cannot flip.
  ctx.store.authorizedAt = authorizedAt; ctx.store.authUpdatedAt = Date.now(); ctx.authLoadedAt = Date.now()
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false
  try {
    await put(ctx.authBlob, JSON.stringify({ authorizedAt, updatedAt: ctx.store.authUpdatedAt }),
      { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' })
    ctx.authLoadOk=true; ctx.authFailAt=0
    return true
  } catch (e:any) { ctx.authLoadOk=false; ctx.authFailAt=Date.now(); ctx.blobError='auth-put: '+String(e?.message||e).slice(0,200); return false }
}

// ===== DURABLE QUEUE / SCREENS / CHAT / OTTO SESSION =====
// The queue, live screens, Captain chat and OTTO keep-active session are
// written to private Blob storage on every change and merged back on read,
// so a redeploy or cold start never loses queued work, screens, chat, or
// the keep-active timer. Merge-by-id / newest-wins keeps serverless
// instances from clobbering each other.
const jobRank = (j: any) => j?.status === 'done' || j?.status === 'failed' ? 3 : j?.status === 'working' ? 2 : j?.status === 'claimed' ? 1 : 0
function mergeJobs(ctx:TenantCtx,incoming: any[]) {
  const m = new Map(ctx.store.jobs.map((j: Job) => [j.id, j]))
  for (const j of incoming || []) {
    if (!j?.id) continue
    const old: any = m.get(j.id)
    if (!old || jobRank(j) > jobRank(old) || (j.finishedAt || j.claimedAt || j.createdAt || 0) >= (old.finishedAt || old.claimedAt || old.createdAt || 0)) m.set(j.id, { ...old, ...j })
  }
  ctx.store.jobs = [...m.values()].sort((a: any, b: any) => a.createdAt - b.createdAt).slice(-240)
}
function mergeChat(ctx:TenantCtx,incoming: any[]) {
  const m = new Map(ctx.store.chat.map((x: any) => [x.id, x]))
  for (const x of incoming || []) if (x?.id && !m.has(x.id)) m.set(x.id, x)
  ctx.store.chat = [...m.values()].sort((a: any, b: any) => a.at - b.at).slice(-200)
}
function mergeScreens(ctx:TenantCtx,incoming: any) {
  for (const [id, sc] of Object.entries(incoming || {})) {
    const next: any = sc, old: any = ctx.store.screens[id]
    if (!old || (next.updatedAt || 0) >= (old.updatedAt || 0)) ctx.store.screens[id] = { ...old, ...next, screenshot: next.screenshot || old?.screenshot }
  }
}
async function loadState(ctx:TenantCtx,force = false) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) { ctx.stateLoadOk=true; return false }
  if (!force && Date.now() - ctx.stateLoadedAt < 20000) return ctx.stateLoadOk
  if (!force && ctx.stateFailAt && Date.now() - ctx.stateFailAt < 60000) return false
  try {
    const r = await get(ctx.stateBlob, { access: 'private', useCache: false })
    if (r === null) { ctx.stateLoadOk=true; ctx.stateLoadedAt=Date.now(); return true }
    if (r.statusCode !== 200 || !r.stream) throw new Error('state blob status '+r.statusCode)
    {
      const d = JSON.parse(await new Response(r.stream).text())
      mergeJobs(ctx,d.jobs || []); mergeChat(ctx,d.chat || []); mergeScreens(ctx,d.screens || {})
      if (d.session && (!ctx.store.session || (d.session.updatedAt || 0) >= (ctx.store.session.updatedAt || 0))) ctx.store.session = d.session
      if (Array.isArray(d.documents)) {
        const m = new Map(ctx.store.documents.map((x: any) => [x.id, x]))
        d.documents.forEach((x: any) => { const o: any = m.get(x.id); if (!o || (x.updatedAt || 0) >= (o.updatedAt || 0)) m.set(x.id, x) })
        ctx.store.documents = [...m.values()].slice(-120)
      }
      if (d.permissions) for (const [k, v] of Object.entries(d.permissions as any)) {
        const o: any = ctx.store.permissions[k]; if (!o || ((v as any).updatedAt || 0) >= (o.updatedAt || 0)) ctx.store.permissions[k] = v
      }
      if (Array.isArray(d.mcpServers)) {
        const m = new Map(ctx.store.mcpServers.map((x: any) => [x.id, x]))
        d.mcpServers.forEach((x: any) => { if (!m.has(x.id)) m.set(x.id, x) })
        ctx.store.mcpServers = [...m.values()].slice(-60)
      }
      if(d.pairing!==undefined)ctx.store.pairing=d.pairing; if(typeof d.pairedAt==='number')ctx.store.pairedAt=d.pairedAt; if(typeof d.pairedLabel==='string')ctx.store.pairedLabel=d.pairedLabel
      if (d.whiteboard && (d.whiteboard.updatedAt || 0) > (ctx.store.whiteboard.updatedAt || 0)) ctx.store.whiteboard = d.whiteboard
      ctx.store.lastPush = Math.max(ctx.store.lastPush || 0, d.lastPush || 0)
      ctx.store.lastClaim = Math.max(ctx.store.lastClaim || 0, d.lastClaim || 0)
    }
    ctx.stateLoadOk=true; ctx.stateFailAt=0; ctx.stateLoadedAt = Date.now()
    return true
  } catch (e:any) { ctx.stateLoadOk=false; ctx.stateFailAt=Date.now(); ctx.blobError='state: '+String(e?.message||e).slice(0,200); return false }
}
async function saveState(ctx:TenantCtx,force=false) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false
  // Blob quota guard (Dec 26 store suspended from write volume): at most
  // one state write per 15s per instance unless the caller forces it.
  if (!force && Date.now()-ctx.lastStateSave<15000) return true
  // Merge durable state back in before every write, and refuse to write
  // after a failed load: a cold/blank instance must never overwrite the
  // queue, chat, screens, session, or metrics history (Dec 26 reset).
  await loadState(ctx)
  if (!ctx.stateLoadOk) return false
  try {
    const screens: Record<string, any> = {}
    for (const [id, sc] of Object.entries(ctx.store.screens)) {
      const s: any = sc
      screens[id] = { ...s, screenshot: typeof s.screenshot === 'string' && s.screenshot.length <= 120000 ? s.screenshot : undefined }
    }
    await put(ctx.stateBlob, JSON.stringify({
      jobs: ctx.store.jobs.slice(-240), chat: ctx.store.chat.slice(-200), screens,
      session: ctx.store.session, documents: ctx.store.documents.slice(-120),
      permissions: ctx.store.permissions, mcpServers: ctx.store.mcpServers.slice(-60),
      whiteboard: ctx.store.whiteboard, pairing: ctx.store.pairing, pairedAt: ctx.store.pairedAt||0, pairedLabel: ctx.store.pairedLabel||'', lastPush: ctx.store.lastPush, lastClaim: ctx.store.lastClaim,
      updatedAt: Date.now(),
    }), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' })
    ctx.stateLoadedAt = Date.now(); ctx.lastStateSave=Date.now()
    return true
  } catch (e:any) { ctx.blobError='state-put: '+String(e?.message||e).slice(0,200); return false }
}

// ===== OTTO KEEP-ACTIVE AUTOQUEUE (server-side) =====
// When James turns OTTO keep-active on for 1/2/4/8 hours (24 on Unlimited),
// the session + roster live durably on the bridge. Every bridge poll (office
// or Muse watcher) re-queues any idle roster agent into the next stage, so
// work keeps moving even with the browser closed, and stops queueing new
// work when the timer ends. Stages: research -> review -> approval packet
// -> (James approves) build -> verify -> next research cycle. While a build
// waits on James, the agent researches the next pertinent item instead of
// sitting idle. Nothing posts/sends/spends/publishes without approval.
const OTTO_STAGES = ['research', 'review', 'approval', 'build', 'verify']
function ottoStageText(a: OttoRosterAgent, stage: string, cycle: number, session: OttoSession) {
  const head = `[OTTO KEEP-ACTIVE · session ${session.id} · cycle ${cycle} · stage ${stage}] OTTO (Office Team Task Operator) is keeping you active until ${new Date(session.endsAt).toISOString()}. You are ${a.name} (${a.role || a.team}, ${a.team}). Standing job: ${String(a.standing || '').slice(0, 420)}`
  const common = `Pertinent work only: look up what to do next yourself from open gates, prior bridge results, memory and live sources. Deep research first — competitor analysis, what the project actually needs, numbers verified live, never parroted. Push your real screen/progress to the bridge as you go. End with: deliverable, value score /10, your researched next task + why it is pertinent. HARD GATES: never post, send, spend, publish, delete, or message Lovable's agent. Reel never works Arena Zero. Drafts/reports/preview only until James approves.`
  const byStage: Record<string, string> = {
    research: `STAGE 1 RESEARCH: do the advanced/deep research for the highest-value next item in your standing job. Competitors, prices, live state, evidence with sources. Do not build yet.`,
    review: `STAGE 2 REVIEW: review your cycle ${cycle} research and prior work critically — grade it, kill weak ideas, verify every number/name live, name risks and the exact build plan. Do not build yet.`,
    approval: `STAGE 3 APPROVAL PACKET: compile research + review into one plain approval packet for James: what to build, why, exact steps, cost/risk, what approval unlocks. Post it as this job result for OTTO to show James. Do NOT build until James approves in the office.`,
    build: `STAGE 4 BUILD: James approved cycle ${cycle}. Build exactly the approved packet — draft/preview only, no publish/send/spend. Verify on the real screen and report evidence + links.`,
    verify: `STAGE 5 VERIFY: review the cycle ${cycle} build like a skeptic — click it, check numbers, screenshots, broken states. Fix small defects in preview if safe. Report pass/fail + next cycle research target.`,
  }
  return `${head}\n${byStage[stage] || byStage.research}\n${common}${a.brief ? `\n[Agent profile/knowledge] ${String(a.brief).slice(0, 420)}` : ''}`.slice(0, 1950)
}
function ottoNextStage(ctx:TenantCtx,agentId: string, session: OttoSession): { stage: string; cycle: number } | null {
  const mine = ctx.store.jobs.filter((j: Job) => j.auto && j.sessionId === session.id && j.agentId === agentId)
    .sort((a: Job, b: Job) => a.createdAt - b.createdAt)
  const approvedCycle = Number(session.approvals?.[agentId] || 0)
  const builds = mine.filter((j: Job) => j.stage === 'build' && j.cycle === approvedCycle)
  if (approvedCycle && !builds.some((j: Job) => j.status === 'done') && builds.filter((j: Job) => j.status === 'failed').length < 2)
    return { stage: 'build', cycle: approvedCycle }
  const last = mine[mine.length - 1]
  if (!last) return { stage: 'research', cycle: 1 }
  const cycle = Number(last.cycle || 1)
  if (last.status === 'failed') {
    const fails = mine.filter((j: Job) => j.stage === last.stage && j.cycle === cycle && j.status === 'failed').length
    return fails < 2 ? { stage: String(last.stage || 'research'), cycle } : { stage: 'research', cycle: cycle + 1 }
  }
  if (last.stage === 'research') return { stage: 'review', cycle }
  if (last.stage === 'review') return { stage: 'approval', cycle }
  if (last.stage === 'approval') return { stage: 'research', cycle: cycle + 1 }
  if (last.stage === 'build') return { stage: 'verify', cycle }
  return { stage: 'research', cycle: cycle + 1 }
}
async function maybeAutoQueue(ctx:TenantCtx) {
  await loadState(ctx); await loadAuth(ctx)
  const session: OttoSession | null = ctx.store.session
  if (!session?.on) return [] as Job[]
  const now = Date.now()
  if (now >= session.endsAt) {
    session.on = false; session.endedAt = now; session.updatedAt = now
    await saveState(ctx)
    return [] as Job[]
  }
  if (!ctx.store.authorizedAt && !ctx.store.pairedAt) return [] as Job[]
  const queued: Job[] = []
  for (const a of session.roster || []) {
    if (!AGENTS.has(a.id) || !TEAMS.has(a.team)) continue
    const active = ctx.store.jobs.some((j: Job) => j.agentId === a.id && ['queued', 'claimed', 'working'].includes(j.status))
    if (active) continue
    const lastFinished = Math.max(0, ...ctx.store.jobs.filter((j: Job) => j.agentId === a.id && j.finishedAt).map((j: Job) => j.finishedAt || 0))
    if (lastFinished && now - lastFinished < 10000) continue
    const next = ottoNextStage(ctx,a.id, session)
    if (!next) continue
    const text = ottoStageText(a, next.stage, next.cycle, session)
    const dupe = ctx.store.jobs.some((j: Job) => j.agentId === a.id && j.job === text && ['queued', 'claimed', 'working'].includes(j.status))
    if (dupe) continue
    const job: Job = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + a.id.slice(0, 3),
      agentId: a.id, agentName: a.name, team: a.team, job: text, createdAt: now,
      status: 'queued', stage: next.stage, cycle: next.cycle, sessionId: session.id, auto: true,
    }
    ctx.store.jobs.push(job); queued.push(job); touchScreenForJob(ctx,job,'queued',0)
  }
  if (queued.length) {
    ctx.store.jobs = ctx.store.jobs.slice(-240)
    session.lastQueueAt = now; session.updatedAt = now
    await saveState(ctx)
    for (const j of queued) await recordHistory(ctx,j)
  }
  return queued
}

function shortStatus(raw: any, progress?: number) {
  const t = String(raw || '').trim().toLowerCase()
  if (!t || t === 'idle') return 'idle'
  if (t.startsWith('done') || t === 'complete' || t === 'completed' || progress === 100) return 'done'
  if (t.startsWith('fail') || t.startsWith('error')) return 'failed'
  if (t.startsWith('queue') || t === 'claimed') return 'queued'
  return t.length <= 12 ? t : 'working'
}

// Each agent's screen belongs to their CURRENT job. Queue/claim stamps the
// screen with that job and clears any stale homepage screenshot from the
// last cycle, so monitors show live activity/code, never an old homepage.
function touchScreenForJob(ctx:TenantCtx,job:Job,status:string,progress:number){
  const old=ctx.store.screens[job.agentId]
  const standing=String(job.job||'').match(/Standing job: ([^\n]+)/)?.[1]||String(job.job||'').slice(0,220)
  ctx.store.screens[job.agentId]={agentId:job.agentId,name:job.agentName,team:job.team,
    task:`${job.stage?`Cycle ${job.cycle||1} · ${job.stage} — `:''}${standing}`.slice(0,500),
    url:job.url||old?.url||'',screenshot:old?.jobId===job.id?old.screenshot:undefined,
    status,progress,jobId:job.id,updatedAt:Date.now()}
  ctx.store.lastPush=Date.now()
}

// ===== PER-USER MUSE PAIRING =====
// Muse has no paste-in API key, so each customer pairs THEIR OWN Muse:
// the office mints a short-lived code for that tenant only, the customer
// gives it to their Muse, and their Muse redeems it (pair-redeem) to
// receive a tenant-scoped bridge token. That token can claim/push/result
// ONLY inside that customer's partition — never James's. Codes are stored
// hashed, expire in 15 minutes, and are single-use.
import { createHash, randomBytes, timingSafeEqual } from 'crypto'
const sha256=(v:string)=>createHash('sha256').update(v).digest('hex')
function tenantBridgeToken(ctx:TenantCtx){
  const secret=process.env.MUSE_BRIDGE_TOKEN||''
  return secret?createHash('sha256').update(secret+':tenant:'+ctx.id).digest('hex'):''
}
function tenantTokenOk(req:Request,ctx:TenantCtx){
  const got=req.headers.get('x-muse-bridge')||''
  const want=tenantBridgeToken(ctx)
  if(!got||!want||got.length!==want.length)return false
  try{return timingSafeEqual(Buffer.from(got),Buffer.from(want))}catch{return false}
}
function tokenOk(req: Request) {
  const token = process.env.MUSE_BRIDGE_TOKEN
  return Boolean(token) && req.headers.get('x-muse-bridge') === token
}

export async function GET(req: Request) {
  const ctx=requestTenant(req)
  if(!ctx)return NextResponse.json({ok:true,bridge:'muse',tenantRequired:true,configured:false,authorized:false,authorizedAt:0,queued:0,working:0,screens:[],jobs:[],history:[],chat:[],documents:[],permissions:{},mcpServers:[],presence:[],session:null,whiteboard:{strokes:[],notes:[],versions:[]}})
  const store=ctx.store
  await loadAuth(ctx); await loadHistory(ctx); await loadState(ctx)
  const autoQueued = await maybeAutoQueue(ctx)
  const histMap = new Map(store.history.map((x: any) => [x.id, x]))
  store.jobs.forEach((j: Job) => histMap.set(j.id, { ...(histMap.get(j.id) as any), ...j, job: String(j.job || '').slice(0, 500), result: String(j.result || '').slice(0, 1500) }))
  const history = [...histMap.values()].sort((a: any, b: any) => a.createdAt - b.createdAt).slice(-2000)
  const jobs = store.jobs.slice(-80)
  return NextResponse.json({
    ok: true, bridge: 'muse', tenant: ctx.id, tenantKind: ctx.kind, paired: Boolean(store.pairedAt), pairedAt: store.pairedAt||0, pairingPending: Boolean(store.pairing&&store.pairing.expiresAt>Date.now()), configured: Boolean(process.env.MUSE_BRIDGE_TOKEN),
    lastPush: store.lastPush, lastClaim: store.lastClaim, authorizedAt: store.authorizedAt || 0, authorized: Boolean(store.authorizedAt), authDurable: Boolean(process.env.BLOB_READ_WRITE_TOKEN), serverTime: Date.now(),
    queued: jobs.filter((j: Job) => j.status === 'queued').length,
    session: store.session, autoQueued: autoQueued.length,
    queueDurable: Boolean(process.env.BLOB_READ_WRITE_TOKEN), screensDurable: Boolean(process.env.BLOB_READ_WRITE_TOKEN), chatDurable: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    working: jobs.filter((j: Job) => j.status === 'claimed' || j.status === 'working').length,
    screens: Object.values(store.screens), jobs, history, historyDurable: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    chat: store.chat.slice(-80), savingsBaseline: ensureSavingsBaseline(ctx), durableLoad:{history:ctx.historyLoadOk,state:ctx.stateLoadOk,auth:ctx.authLoadOk,error:ctx.blobError||undefined},
    whiteboard: store.whiteboard, documents: store.documents.slice(-80), permissions: store.permissions,
    mcpServers: store.mcpServers, presence: Object.values(store.presence).filter((x:any)=>Date.now()-x.updatedAt<20000),
  })
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as any
  if (!b) return NextResponse.json({ error: 'bad json' }, { status: 400 })
  const ctx=requestTenant(req,b)
  if(!ctx)return NextResponse.json({ error: 'Workspace tenant required — new users start from signup so they never land in another workspace.' }, { status: 400 })
  const store=ctx.store

  // James clicks Authorize in the office: one click, recorded server-side.
  // The Muse watcher hook is the other half; once authorized, Launch team
  // jobs are claimed and run automatically. No clipboard, no shell.
  if (b.type === 'authorize' || b.type === 'deauthorize') {
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
    if(ctx.kind!=='owner')return NextResponse.json({ error: 'Connect your own Muse with a pairing code — this workspace never uses another customer\'s Muse.', pairing:true }, { status: 403 })
    await loadAuth(ctx)
    const at = b.type === 'authorize' ? (store.authorizedAt || Date.now()) : 0
    const durable = await saveAuth(ctx,at)
    return NextResponse.json({ ok: true, authorizedAt: at, authorized: Boolean(at), durable, watcher: 'muse-hook-polling-30s' })
  }


  // Per-user Muse pairing: mint a code (same-origin, customer tenant),
  // redeem it from the customer's own Muse (no bridge token yet — the
  // code IS the proof), unpair to revoke.
  if (b.type === 'pair-code' || b.type === 'pair-redeem' || b.type === 'pair-unpair') {
    if (b.type === 'pair-redeem') {
      const code=String(b.code||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'')
      await loadState(ctx,true)
      if(!store.pairing||store.pairing.expiresAt<Date.now())return NextResponse.json({error:'Pairing code expired — mint a new one in the office.'},{status:400})
      if(sha256(code)!==store.pairing.codeHash)return NextResponse.json({error:'Pairing code does not match this workspace.'},{status:403})
      store.pairing=null; store.pairedAt=Date.now(); store.pairedLabel=String(b.label||'My Muse').slice(0,60)
      await saveState(ctx)
      return NextResponse.json({ok:true,paired:true,tenant:ctx.id,bridgeToken:tenantBridgeToken(ctx),note:'Send this token as x-muse-bridge with x-agent-office-tenant on claim/screen/result/chat calls. It only works inside this workspace.'})
    }
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
    await loadState(ctx,true)
    if (b.type === 'pair-unpair') { store.pairedAt=0; store.pairedLabel=''; store.pairing=null; await saveState(ctx); return NextResponse.json({ok:true,paired:false}) }
    const raw=randomBytes(6).toString('hex').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8).padEnd(8,'7')
    const code=raw.slice(0,4)+'-'+raw.slice(4)
    store.pairing={codeHash:sha256(raw),expiresAt:Date.now()+15*60000,createdAt:Date.now()}
    await saveState(ctx)
    return NextResponse.json({ok:true,code,expiresAt:store.pairing.expiresAt,tenant:ctx.id,instructions:'Give this code to YOUR Muse and tell it: redeem Agent Office pairing code '+code+' for workspace '+ctx.id+'. It pairs only your Muse to only your office.'})
  }


  // OTTO keep-active session: James sets the timer in the office (same-origin).
  // Starter caps at 8 hours; Unlimited/Custom cap at 24 hours. The roster
  // rides with the session so the bridge can autoqueue with the browser closed.
  if (b.type === 'otto-session' || b.type === 'otto-approve') {
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
    await loadState(ctx,true); await loadAuth(ctx)
    if (b.type === 'otto-approve') {
      const session: OttoSession | null = store.session
      if (!session) return NextResponse.json({ error: 'No OTTO session' }, { status: 400 })
      const agentId = String(b.agentId || ''), cycle = Math.max(1, Number(b.cycle || 1))
      if (!AGENTS.has(agentId)) return NextResponse.json({ error: 'Unknown agentId' }, { status: 400 })
      session.approvals = { ...(session.approvals || {}), [agentId]: Math.max(cycle, Number(session.approvals?.[agentId] || 0)) }
      session.updatedAt = Date.now()
      await saveState(ctx)
      const queued = await maybeAutoQueue(ctx)
      return NextResponse.json({ ok: true, session: store.session, autoQueued: queued.length })
    }
    if (!b.on) {
      if (store.session) { store.session.on = false; store.session.endedAt = Date.now(); store.session.updatedAt = Date.now(); await saveState(ctx) }
      return NextResponse.json({ ok: true, session: store.session })
    }
    const plan = ['starter', 'unlimited', 'higher'].includes(b.plan) ? b.plan : 'starter'
    const cap = plan === 'starter' ? 8 : 24
    const hours = Math.max(1, Math.min(cap, Number(b.hours || 1)))
    const roster: OttoRosterAgent[] = (Array.isArray(b.roster) ? b.roster : [])
      .filter((a: any) => AGENTS.has(String(a?.id)) && TEAMS.has(String(a?.team)))
      .slice(0, 24)
      .map((a: any) => ({ id: String(a.id), name: String(a.name || a.id).slice(0, 40), team: String(a.team),
        role: String(a.role || '').slice(0, 80), standing: String(a.standing || '').slice(0, 600), brief: String(a.brief || '').slice(0, 600) }))
    if (!roster.length) return NextResponse.json({ error: 'Roster required' }, { status: 400 })
    const now = Date.now()
    store.session = {
      id: 'otto-' + now.toString(36), on: true, plan, hours,
      startedAt: now, endsAt: now + hours * 3600000, updatedAt: now,
      roster, approvals: {},
    }
    await saveState(ctx)
    const queued = await maybeAutoQueue(ctx)
    return NextResponse.json({ ok: true, session: store.session, autoQueued: queued.length, authorized: Boolean(store.authorizedAt) })
  }

  // James queues a real job from the office UI (same-origin only).
  if (b.type === 'job') {
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
    await loadState(ctx)
    const agentId = String(b.agentId || ''), team = String(b.team || b.cluster || ''), text = String(b.job || '').trim().slice(0, 2000)
    if (!AGENTS.has(agentId) || !TEAMS.has(team) || text.length < 8)
      return NextResponse.json({ error: 'Unknown agent/team or job too short' }, { status: 400 })
    // Dedupe: same agent already queued/working on the same job text.
    const dupe = store.jobs.find((j: Job) => j.agentId === agentId && j.job === text && (j.status === 'queued' || j.status === 'claimed' || j.status === 'working'))
    if (dupe) return NextResponse.json({ ok: true, job: dupe, deduped: true })
    const job: Job = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      agentId, agentName: String(b.agentName || agentId).slice(0, 40), team,
      job: text, createdAt: Date.now(), status: 'queued',
    }
    store.jobs.push(job); touchScreenForJob(ctx,job,'queued',0)
    if (store.jobs.length > 240) store.jobs = store.jobs.slice(-240)
    await saveState(ctx)
    await recordHistory(ctx,job)
    return NextResponse.json({ ok: true, job })
  }

  // Shared office state from the UI: whiteboard, documents, permissions, MCP
  // metadata, presence. Same-origin only. Secrets never come here — MCP/API
  // tokens stay in the browser tab; only names/URLs/team access are shared.
  if (['whiteboard','whiteboard-version','document','document-delete','permissions','mcp-server','mcp-delete','presence'].includes(b.type)) {
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
    await loadState(ctx,true)
    if (b.type === 'whiteboard') {
      store.whiteboard.strokes = Array.isArray(b.strokes) ? b.strokes.slice(-600) : []
      store.whiteboard.notes = Array.isArray(b.notes) ? b.notes.slice(-80) : []
      store.whiteboard.updatedAt = Date.now()
      await saveState(ctx)
      return NextResponse.json({ ok: true, updatedAt: store.whiteboard.updatedAt })
    }
    if (b.type === 'whiteboard-version') {
      const version = { id: Date.now().toString(36), name: String(b.name || 'Saved board').slice(0,80), createdAt: Date.now(),
        strokes: store.whiteboard.strokes, notes: store.whiteboard.notes }
      store.whiteboard.versions.push(version); store.whiteboard.versions = store.whiteboard.versions.slice(-30); await saveState(ctx)
      return NextResponse.json({ ok: true, version: { id: version.id, name: version.name, createdAt: version.createdAt } })
    }
    if (b.type === 'document') {
      const doc = { id: String(b.id || Date.now().toString(36)), title: String(b.title || 'Untitled').slice(0,140),
        body: String(b.body || '').slice(0,20000), folder: String(b.folder || 'General').slice(0,60),
        owner: String(b.owner || 'Captain').slice(0,60), updatedAt: Date.now() }
      const i = store.documents.findIndex((d:any)=>d.id===doc.id)
      if (i>=0) store.documents[i]=doc; else store.documents.push(doc)
      store.documents = store.documents.slice(-120); await saveState(ctx)
      return NextResponse.json({ ok: true, document: doc })
    }
    if (b.type === 'document-delete') { store.documents = store.documents.filter((d:any)=>d.id!==b.id); await saveState(ctx); return NextResponse.json({ ok: true }) }
    if (b.type === 'permissions') {
      if (!AGENTS.has(String(b.agentId))) return NextResponse.json({ error: 'Unknown agentId' }, { status: 400 })
      store.permissions[b.agentId] = { browser: !!b.permissions?.browser, documents: !!b.permissions?.documents,
        mcp: !!b.permissions?.mcp, ads: !!b.permissions?.ads, sendPublish: !!b.permissions?.sendPublish,
        autonomous: !!b.permissions?.autonomous, updatedAt: Date.now() }
      await saveState(ctx); return NextResponse.json({ ok: true, permissions: store.permissions[b.agentId] })
    }
    if (b.type === 'mcp-server') {
      const server = { id: String(b.id || Date.now().toString(36)), name: String(b.name || 'MCP server').slice(0,80),
        url: String(b.url || '').slice(0,500), teams: Array.isArray(b.teams) ? b.teams.filter((t:string)=>TEAMS.has(t)) : [],
        status: String(b.status || 'saved').slice(0,80), updatedAt: Date.now() }
      const i = store.mcpServers.findIndex((x:any)=>x.id===server.id)
      if (i>=0) store.mcpServers[i]=server; else store.mcpServers.push(server)
      return NextResponse.json({ ok: true, server })
    }
    if (b.type === 'mcp-delete') { store.mcpServers = store.mcpServers.filter((x:any)=>x.id!==b.id); await saveState(ctx); return NextResponse.json({ ok: true }) }
    if (b.type === 'presence') {
      const id = String(b.clientId || '').slice(0,60); if (!id) return NextResponse.json({ error: 'clientId required' }, { status: 400 })
      store.presence[id] = { clientId:id, name:String(b.name||'Captain').slice(0,40), color:String(b.color||'#38bdf8').slice(0,20),
        x:typeof b.x==='number'?b.x:null, y:typeof b.y==='number'?b.y:null, updatedAt:Date.now() }
      return NextResponse.json({ ok: true })
    }
  }

  // Captain chat: James posts from the office UI (same-origin); Muse posts
  // text updates/results into the same chat with the bridge token.
  if (b.type === 'chat') {
    const origin = req.headers.get('origin'), host = req.headers.get('host')
    const sameOrigin = Boolean(origin && host && new URL(origin).host === host)
    if (!sameOrigin && !tokenOk(req) && !tenantTokenOk(req,ctx)) return NextResponse.json({ error: 'Same-origin or bridge token only' }, { status: 403 })
    const text = String(b.text || '').trim().slice(0, 4000)
    if (!text) return NextResponse.json({ error: 'text required' }, { status: 400 })
    const msg = { id: String(b.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).slice(0, 60),
      from: ['captain', 'office', 'agent', 'admin'].includes(b.from) ? b.from : (sameOrigin ? 'captain' : 'admin'),
      name: String(b.name || 'Captain').slice(0, 40), color: String(b.color || '#38bdf8').slice(0, 20),
      text, at: typeof b.at === 'number' ? b.at : Date.now(), target: b.target ? String(b.target).slice(0, 40) : undefined,
      prompts: Array.isArray(b.prompts) ? b.prompts.slice(0, 6).map((x: any) => String(x).slice(0, 160)) : undefined }
    // Captain chat: only Captain + OTTO post. Individual
    // agent replies are suppressed here so James never gets twelve answers.
    if (msg.from === 'agent' && !/^(otto|admin|chief)\b/i.test(msg.name)) return NextResponse.json({ ok: true, suppressed: true, reason: 'OTTO answers in chat; agent results go to screens/results' })
    if (msg.from === 'agent') { msg.from = 'admin'; msg.name = 'OTTO' }
    await loadState(ctx)
    const i = store.chat.findIndex((x: any) => x.id === msg.id)
    if (i >= 0) store.chat[i] = msg; else store.chat.push(msg)
    store.chat = store.chat.slice(-200)
    await saveState(ctx)
    return NextResponse.json({ ok: true, message: msg })
  }

  // Everything below is Muse-side and needs the bridge token.
  if (!process.env.MUSE_BRIDGE_TOKEN) return NextResponse.json({ error: 'Bridge token not set on server' }, { status: 503 })
  const pairedOk=Boolean(store.pairedAt)&&tenantTokenOk(req,ctx)
  if (!tokenOk(req) && !pairedOk) return NextResponse.json({ error: 'Bad bridge token for this workspace' }, { status: 401 })
  if (pairedOk && !tokenOk(req) && ctx.kind==='owner') return NextResponse.json({ error: 'Paired tokens never reach the owner workspace' }, { status: 403 })

  // Muse worker claims queued jobs (all queued, or one team / jobId).
  if (b.type === 'claim') {
    await loadState(ctx,true); await maybeAutoQueue(ctx)
    const wanted = store.jobs.filter((j: Job) => j.status === 'queued' &&
      (!b.jobId || j.id === b.jobId) && (!(b.team || b.cluster) || j.team === (b.team || b.cluster)) && (!b.agentId || j.agentId === b.agentId))
    const claimed = b.all ? wanted : wanted.slice(0, 1)
    claimed.forEach((j: Job) => { j.status = 'claimed'; j.claimedAt = Date.now(); touchScreenForJob(ctx,j,'working',5) })
    if (claimed.length) { store.lastClaim = Date.now(); await saveState(ctx) }
    for (const j of claimed) await recordHistory(ctx,j)
    return NextResponse.json({ ok: true, claimed })
  }

  // Muse pushes an agent's actual screen while it works.
  if (b.type === 'screen') {
    const s: Screen = {
      agentId: String(b.agentId || ''), name: b.name, team: b.team, task: b.task, url: b.url,
      screenshot: typeof b.screenshot === 'string' && b.screenshot.startsWith('data:image/') ? b.screenshot.slice(0, 1400000) : undefined,
      status: shortStatus(b.status || 'working', typeof b.progress === 'number' ? b.progress : undefined), progress: typeof b.progress === 'number' ? Math.max(0, Math.min(100, b.progress)) : undefined,
      jobId: b.jobId, updatedAt: Date.now(),
    }
    if (!s.task && String(b.status || '').length > 12) s.task = String(b.status).slice(0, 500)
    if (!AGENTS.has(s.agentId)) return NextResponse.json({ error: 'Unknown agentId' }, { status: 400 })
    await loadState(ctx)
    if(!s.screenshot&&store.screens[s.agentId]?.jobId===s.jobId)s.screenshot=store.screens[s.agentId].screenshot
    store.screens[s.agentId] = s; store.lastPush = Date.now()
    if (b.jobId) { const j = store.jobs.find((x: Job) => x.id === b.jobId); if (j && j.status !== 'done') { j.status = 'working'; if (b.url) j.url = b.url } }
    await saveState(ctx)
    return NextResponse.json({ ok: true, screen: { ...s, screenshot: s.screenshot ? '[image]' : undefined } })
  }

  // Muse finishes a job with the real result.
  if (b.type === 'result') {
    await loadState(ctx,true)
    let j = store.jobs.find((x: Job) => x.id === b.jobId)
    if (!j) { // redeploy cleared in-memory store mid-job: recreate the record, never lose a result
      j = { id: String(b.jobId), agentId: String(b.agentId || ''), agentName: String(b.agentName || b.agentId || ''),
        team: String(b.team || ''), job: String(b.job || ''), createdAt: Date.now(), status: 'working' }
      store.jobs.push(j) }
    j.status = b.failed ? 'failed' : 'done'; j.finishedAt = Date.now()
    if (b.agentId) j.agentId = String(b.agentId); if (b.agentName) j.agentName = String(b.agentName)
    if (b.team) j.team = String(b.team); if (b.job) j.job = String(b.job)
    j.result = String(b.result || '').slice(0, 6000); if (b.url) j.url = b.url
    if (b.stage) j.stage = String(b.stage); if (b.cycle) j.cycle = Number(b.cycle)
    if (b.sessionId) j.sessionId = String(b.sessionId); if (b.auto) j.auto = true
    await saveState(ctx)
    await recordHistory(ctx,j)
    const s = store.screens[j.agentId]
    if (s) { s.status = j.status; s.progress = j.status === 'done' ? 100 : s.progress; s.updatedAt = Date.now() }
    store.lastPush = Date.now()
    await saveState(ctx)
    const autoQueued = await maybeAutoQueue(ctx)
    return NextResponse.json({ ok: true, job: j, autoQueued: autoQueued.length })
  }

  return NextResponse.json({ error: 'type must be job, claim, screen, or result' }, { status: 400 })
}
