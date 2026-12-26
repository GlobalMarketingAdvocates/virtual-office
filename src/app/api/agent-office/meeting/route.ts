import { NextResponse } from 'next/server'
import { get, put } from '@vercel/blob'
import { createHash, randomBytes } from 'crypto'

export const dynamic = 'force-dynamic'

/**
 * Agent Office meetings.
 *
 * A meeting is a real room, not a copied note:
 * - the starter is the meeting admin;
 * - invitees get a private join link by email (Resend, when a server key or
 *   the host's bring-your-own Resend key is hooked up);
 * - the link drops them straight into the office at the meeting table;
 * - presence (walk / sit / mute / sharing) and WebRTC signaling (mic +
 *   shared screen) sync through this route, so people can actually talk;
 * - only the admin can make someone presenter or hand over screen control,
 *   unless the admin switches on "anyone can take control".
 *
 * Tokens are stored hashed in private Blob storage. Raw invite/session
 * tokens are returned once to the person they belong to, never in state.
 */

type Invite = {
  id: string; name: string; email: string; tokenHash: string
  invitedAt: number; emailStatus: 'sent' | 'failed' | 'not-configured' | 'link-only'
  emailError?: string; joinedAt?: number
}
type Participant = {
  id: string; name: string; role: 'admin' | 'guest'; inviteId?: string
  sessionHash: string; joinedAt: number; lastSeen: number
  muted: boolean; sharing: boolean; seated: boolean
  x: number; z: number; rotation: number; color: string
  canPresent: boolean; canControl: boolean; controlRequestedAt?: number
}
type Shared = {
  type: 'none' | 'screen' | 'report' | 'url' | 'document' | 'agent'
  title: string; url?: string; body?: string; period?: string; agentId?: string
  presenterId?: string; controllerId?: string; updatedAt: number
}
type Signal = { id: string; from: string; to: string; kind: string; data: any; at: number }
type Meeting = {
  id: string; title: string; floorName: string; createdAt: number; expiresAt: number
  adminId: string; adminName: string; adminTokenHash: string
  allowAnyoneControl: boolean; allowAnyonePresent: boolean; endedAt?: number
  invites: Invite[]; participants: Participant[]; shared: Shared; signals: Signal[]
}

const BLOB = 'agent-office/meetings.json'
const g = globalThis as any
if (!Array.isArray(g.__agentOfficeMeetings)) g.__agentOfficeMeetings = []
let meetings: Meeting[] = g.__agentOfficeMeetings

const now = () => Date.now()
const id = (prefix: string) => prefix + '_' + randomBytes(9).toString('base64url')
const token = () => randomBytes(32).toString('base64url')
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const clean = (value: any, max: number) => String(value || '').trim().slice(0, max)
const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
const COLORS = ['#0ea5e9', '#ec4899', '#84cc16', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316']

function mergeMeetings(incoming: Meeting[]) {
  const byId = new Map<string, Meeting>()
  for (const m of [...meetings, ...incoming]) {
    const old = byId.get(m.id)
    if (!old) { byId.set(m.id, m); continue }
    const participants = new Map<string, Participant>()
    for (const p of [...old.participants, ...m.participants]) {
      const prev = participants.get(p.id)
      if (!prev || p.lastSeen >= prev.lastSeen) participants.set(p.id, p)
    }
    const invites = new Map<string, Invite>()
    for (const inv of [...old.invites, ...m.invites]) invites.set(inv.id, { ...invites.get(inv.id), ...inv })
    const signals = new Map<string, Signal>()
    for (const s of [...old.signals, ...m.signals]) signals.set(s.id, s)
    byId.set(m.id, {
      ...old, ...m,
      participants: [...participants.values()],
      invites: [...invites.values()],
      signals: [...signals.values()].filter(s => now() - s.at < 120_000).slice(-400),
      shared: (m.shared?.updatedAt || 0) >= (old.shared?.updatedAt || 0) ? m.shared : old.shared,
    })
  }
  meetings = [...byId.values()].filter(m => m.expiresAt > now() - 86_400_000).slice(-60)
  g.__agentOfficeMeetings = meetings
  return meetings
}

async function load(force = true) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return meetings
  try {
    const r = await get(BLOB, { access: 'private', useCache: false })
    if (r && r.statusCode === 200 && r.stream) {
      const data = JSON.parse(await new Response(r.stream).text())
      if (Array.isArray(data.meetings)) mergeMeetings(data.meetings)
    }
  } catch { /* keep warm-instance copy; never invent a meeting */ }
  return meetings
}

async function save() {
  mergeMeetings([])
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false
  try {
    await put(BLOB, JSON.stringify({ meetings, updatedAt: now() }), {
      access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json',
    })
    return true
  } catch { return false }
}

function sameOrigin(req: Request) {
  const origin = req.headers.get('origin'), host = req.headers.get('host')
  try { return Boolean(origin && host && new URL(origin).host === host) } catch { return false }
}

function publicState(meeting: Meeting, me: Participant) {
  const admin = me.role === 'admin'
  return {
    id: meeting.id, title: meeting.title, floorName: meeting.floorName,
    createdAt: meeting.createdAt, expiresAt: meeting.expiresAt, endedAt: meeting.endedAt || null,
    adminId: meeting.adminId, adminName: meeting.adminName,
    allowAnyoneControl: meeting.allowAnyoneControl, allowAnyonePresent: meeting.allowAnyonePresent,
    shared: meeting.shared,
    me: { id: me.id, name: me.name, role: me.role, canPresent: me.canPresent, canControl: me.canControl },
    participants: meeting.participants
      .filter(p => now() - p.lastSeen < 45_000 || p.id === me.id)
      .map(p => ({
        id: p.id, name: p.name, role: p.role, joinedAt: p.joinedAt, lastSeen: p.lastSeen,
        muted: p.muted, sharing: p.sharing, seated: p.seated, x: p.x, z: p.z,
        rotation: p.rotation, color: p.color, canPresent: p.canPresent, canControl: p.canControl,
        controlRequestedAt: p.controlRequestedAt || null,
        online: now() - p.lastSeen < 15_000,
      })),
    invites: admin ? meeting.invites.map(i => ({
      id: i.id, name: i.name, email: i.email, invitedAt: i.invitedAt,
      emailStatus: i.emailStatus, emailError: i.emailError || null, joinedAt: i.joinedAt || null,
    })) : [],
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
    durable: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  }
}

function findMeeting(meetingId: string) {
  return meetings.find(m => m.id === meetingId)
}
function authParticipant(meeting: Meeting, sessionToken: string) {
  if (!sessionToken) return null
  const h = hash(sessionToken)
  return meeting.participants.find(p => p.sessionHash === h) || null
}
function seatFor(index: number) {
  const angle = (index % 8) / 8 * Math.PI * 2 + 0.4
  return { x: Math.cos(angle) * 3.35, z: 3 + Math.sin(angle) * 3.35, rotation: Math.atan2(-Math.cos(angle), -Math.sin(angle)) + Math.PI }
}

async function sendInviteEmail(args: {
  meeting: Meeting; invite: Invite; joinUrl: string; resendKey?: string
}): Promise<{ status: Invite['emailStatus']; error?: string }> {
  const key = clean(args.resendKey, 300) || process.env.RESEND_API_KEY || ''
  if (!key) return { status: 'not-configured', error: 'Email is not hooked up yet. Add a Resend key in Keys & software, or send the join link from your own email.' }
  const from = process.env.MEETING_EMAIL_FROM || 'Agent Office <support@barcrawling.app>'
  const subject = `${args.meeting.adminName} invited you to a meeting in Agent Office`
  const text = [
    `Hi ${args.invite.name},`,
    '',
    `${args.meeting.adminName} invited you to "${args.meeting.title}" in Agent Office (${args.meeting.floorName}).`,
    '',
    'Jump straight into the meeting:',
    args.joinUrl,
    '',
    'You will land at the meeting table. Allow your microphone when the browser asks so you can talk, walk around the office, sit down, and watch the shared screen.',
    '',
    'This private link is just for you. It expires in 7 days.',
  ].join('\n')
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.55;color:#17222e;max-width:560px">
    <h2 style="margin:0 0 12px">You're invited to a meeting</h2>
    <p>Hi ${escapeHtml(args.invite.name)},</p>
    <p><b>${escapeHtml(args.meeting.adminName)}</b> invited you to <b>${escapeHtml(args.meeting.title)}</b> in Agent Office (${escapeHtml(args.meeting.floorName)}).</p>
    <p style="margin:24px 0"><a href="${escapeHtml(args.joinUrl)}" style="background:#0284c7;color:#fff;text-decoration:none;font-weight:bold;padding:13px 20px;border-radius:10px">Jump straight into the meeting</a></p>
    <p>You will land at the meeting table. Allow your microphone when the browser asks so you can talk, walk around the office, sit down, and watch the shared screen.</p>
    <p style="color:#64748b;font-size:13px">This private link is just for you. It expires in 7 days.</p>
  </div>`
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [args.invite.email], subject, text, html }),
    })
    const data: any = await r.json().catch(() => ({}))
    if (!r.ok) return { status: 'failed', error: clean(data?.message || data?.error || `Resend returned ${r.status}`, 300) }
    return { status: 'sent' }
  } catch (error) {
    return { status: 'failed', error: clean((error as Error).message, 300) }
  }
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
}

async function addInvite(meeting: Meeting, req: Request, nameRaw: any, emailRaw: any, resendKey?: string) {
  const name = clean(nameRaw, 80)
  const email = clean(emailRaw, 180).toLowerCase()
  if (!name || !emailOk(email)) throw new Error('Add the guest name and a valid email.')
  if (meeting.invites.length >= 40) throw new Error('This meeting already has 40 invites.')
  const rawToken = token()
  const invite: Invite = {
    id: id('inv'), name, email, tokenHash: hash(rawToken), invitedAt: now(), emailStatus: 'link-only',
  }
  meeting.invites.push(invite)
  const origin = new URL(req.url).origin
  const joinUrl = `${origin}/?meeting=${encodeURIComponent(meeting.id)}&invite=${encodeURIComponent(rawToken)}`
  const sent = await sendInviteEmail({ meeting, invite, joinUrl, resendKey })
  invite.emailStatus = sent.status
  invite.emailError = sent.error
  return { invite, joinUrl }
}

export async function GET(req: Request) {
  await load()
  const url = new URL(req.url)
  const meeting = findMeeting(clean(url.searchParams.get('meetingId'), 100))
  if (!meeting) return NextResponse.json({ error: 'Meeting not found or expired.' }, { status: 404 })
  const me = authParticipant(meeting, clean(url.searchParams.get('sessionToken'), 300))
  if (!me) return NextResponse.json({ error: 'Join the meeting first.' }, { status: 401 })
  me.lastSeen = now()
  const since = Number(url.searchParams.get('since') || 0)
  const signals = meeting.signals.filter(s => s.to === me.id && s.at > since).slice(-120)
  return NextResponse.json({ ok: true, meeting: publicState(meeting, me), signals, serverTime: now() })
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Same-origin only' }, { status: 403 })
  const b = await req.json().catch(() => null) as any
  if (!b) return NextResponse.json({ error: 'bad json' }, { status: 400 })
  await load()

  try {
    if (b.type === 'create') {
      const adminName = clean(b.adminName, 80) || 'James'
      const adminToken = token()
      const sessionToken = token()
      const adminId = id('person')
      const seat = seatFor(0)
      const meeting: Meeting = {
        id: id('meet'), title: clean(b.title, 140) || 'Agent Office meeting',
        floorName: clean(b.floorName, 120) || 'Agent Office', createdAt: now(),
        expiresAt: now() + 7 * 86_400_000, adminId, adminName, adminTokenHash: hash(adminToken),
        allowAnyoneControl: Boolean(b.allowAnyoneControl), allowAnyonePresent: Boolean(b.allowAnyonePresent),
        invites: [], signals: [],
        shared: { type: 'none', title: 'Shared screen', updatedAt: now() },
        participants: [{
          id: adminId, name: adminName, role: 'admin', sessionHash: hash(sessionToken),
          joinedAt: now(), lastSeen: now(), muted: true, sharing: false, seated: true,
          ...seat, color: '#fbbf24', canPresent: true, canControl: true,
        }],
      }
      meetings.push(meeting)
      const sent: any[] = []
      const invitees = Array.isArray(b.invitees) ? b.invitees.slice(0, 20) : []
      for (const person of invitees) {
        const result = await addInvite(meeting, req, person?.name, person?.email, clean(b.resendKey, 300))
        sent.push({
          id: result.invite.id, name: result.invite.name, email: result.invite.email,
          emailStatus: result.invite.emailStatus, emailError: result.invite.emailError || null,
          joinUrl: result.joinUrl,
        })
      }
      await save()
      const me = meeting.participants[0]
      return NextResponse.json({
        ok: true, meeting: publicState(meeting, me), invites: sent,
        session: { meetingId: meeting.id, participantId: me.id, sessionToken, adminToken, role: 'admin', name: adminName },
      })
    }

    const meeting = findMeeting(clean(b.meetingId, 100))
    if (!meeting) return NextResponse.json({ error: 'Meeting not found or expired.' }, { status: 404 })
    if (meeting.expiresAt < now()) return NextResponse.json({ error: 'This meeting link has expired.' }, { status: 410 })

    if (b.type === 'join') {
      if (meeting.endedAt) return NextResponse.json({ error: 'This meeting has ended.' }, { status: 410 })
      const raw = clean(b.inviteToken, 300)
      if (!raw) return NextResponse.json({ error: 'This meeting needs its private invite link.' }, { status: 401 })
      const h = hash(raw)
      const sessionToken = token()
      let participant: Participant
      if (h === meeting.adminTokenHash) {
        participant = meeting.participants.find(p => p.id === meeting.adminId)!
        participant.sessionHash = hash(sessionToken)
        participant.lastSeen = now()
      } else {
        const invite = meeting.invites.find(i => i.tokenHash === h)
        if (!invite) return NextResponse.json({ error: 'That invite link is not valid for this meeting.' }, { status: 401 })
        invite.joinedAt = now()
        const existing = meeting.participants.find(p => p.inviteId === invite.id)
        if (existing) {
          participant = existing
          participant.sessionHash = hash(sessionToken)
          participant.lastSeen = now()
        } else {
          const seat = seatFor(meeting.participants.length)
          participant = {
            id: id('person'), name: clean(b.name, 80) || invite.name, role: 'guest', inviteId: invite.id,
            sessionHash: hash(sessionToken), joinedAt: now(), lastSeen: now(), muted: true,
            sharing: false, seated: true, ...seat,
            color: COLORS[meeting.participants.length % COLORS.length],
            canPresent: meeting.allowAnyonePresent, canControl: meeting.allowAnyoneControl,
          }
          meeting.participants.push(participant)
        }
      }
      await save()
      return NextResponse.json({
        ok: true, meeting: publicState(meeting, participant),
        session: {
          meetingId: meeting.id, participantId: participant.id, sessionToken,
          role: participant.role, name: participant.name,
        },
      })
    }

    const me = authParticipant(meeting, clean(b.sessionToken, 300))
    if (!me) return NextResponse.json({ error: 'Join the meeting first.' }, { status: 401 })
    me.lastSeen = now()
    const isAdmin = me.role === 'admin' && me.id === meeting.adminId

    if (b.type === 'invite') {
      if (!isAdmin) return NextResponse.json({ error: 'Only the meeting admin can invite people.' }, { status: 403 })
      const result = await addInvite(meeting, req, b.name, b.email, clean(b.resendKey, 300))
      await save()
      return NextResponse.json({
        ok: true, meeting: publicState(meeting, me),
        invite: {
          id: result.invite.id, name: result.invite.name, email: result.invite.email,
          emailStatus: result.invite.emailStatus, emailError: result.invite.emailError || null,
          joinUrl: result.joinUrl,
        },
      })
    }

    if (b.type === 'presence') {
      if (typeof b.muted === 'boolean') me.muted = b.muted
      if (typeof b.sharing === 'boolean') me.sharing = b.sharing
      if (typeof b.seated === 'boolean') me.seated = b.seated
      if (Number.isFinite(b.x)) me.x = Math.max(-29, Math.min(29, Number(b.x)))
      if (Number.isFinite(b.z)) me.z = Math.max(-16, Math.min(29.4, Number(b.z)))
      if (Number.isFinite(b.rotation)) me.rotation = Number(b.rotation)
      if (b.name) me.name = clean(b.name, 80)
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    if (b.type === 'signal') {
      const to = clean(b.to, 100)
      const kind = clean(b.kind, 40)
      if (!meeting.participants.some(p => p.id === to) || !['offer', 'answer', 'ice', 'renegotiate'].includes(kind)) {
        return NextResponse.json({ error: 'Bad meeting signal.' }, { status: 400 })
      }
      const signal: Signal = { id: id('sig'), from: me.id, to, kind, data: b.data ?? null, at: now() }
      meeting.signals.push(signal)
      meeting.signals = meeting.signals.filter(s => now() - s.at < 120_000).slice(-400)
      await save()
      return NextResponse.json({ ok: true, signal: { id: signal.id, at: signal.at } })
    }

    if (b.type === 'shared') {
      const canDrive = isAdmin || me.canControl || meeting.allowAnyoneControl ||
        meeting.shared.controllerId === me.id || meeting.shared.presenterId === me.id
      const canPresent = isAdmin || me.canPresent || meeting.allowAnyonePresent
      if (!canDrive && !canPresent) {
        return NextResponse.json({ error: 'The meeting admin has not given you the shared screen yet. Request control first.' }, { status: 403 })
      }
      const type = ['none', 'screen', 'report', 'url', 'document', 'agent', 'whiteboard'].includes(b.shared?.type) ? b.shared.type : 'none'
      meeting.shared = {
        type,
        title: clean(b.shared?.title, 160) || 'Shared screen',
        url: clean(b.shared?.url, 1000) || undefined,
        body: clean(b.shared?.body, 12000) || undefined,
        period: clean(b.shared?.period, 40) || undefined,
        agentId: clean(b.shared?.agentId, 80) || undefined,
        presenterId: type === 'none' ? undefined : (clean(b.shared?.presenterId, 100) || me.id),
        controllerId: type === 'none' ? undefined : (clean(b.shared?.controllerId, 100) || me.id),
        updatedAt: now(),
      }
      meeting.participants.forEach(p => { p.sharing = meeting.shared.type === 'screen' && p.id === meeting.shared.presenterId })
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    if (b.type === 'request-control') {
      me.controlRequestedAt = now()
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    if (b.type === 'control') {
      if (!isAdmin) return NextResponse.json({ error: 'Only the person who started the meeting can change who controls the screen.' }, { status: 403 })
      const target = meeting.participants.find(p => p.id === clean(b.targetId, 100))
      if (b.action === 'allow-anyone-control') meeting.allowAnyoneControl = Boolean(b.value)
      else if (b.action === 'allow-anyone-present') meeting.allowAnyonePresent = Boolean(b.value)
      else if (!target) return NextResponse.json({ error: 'That person is not in the meeting.' }, { status: 404 })
      else if (b.action === 'grant-control') { target.canControl = true; target.controlRequestedAt = undefined; meeting.shared.controllerId = target.id }
      else if (b.action === 'revoke-control') { target.canControl = target.role === 'admin'; if (meeting.shared.controllerId === target.id) meeting.shared.controllerId = meeting.adminId }
      else if (b.action === 'grant-present') { target.canPresent = true }
      else if (b.action === 'revoke-present') { target.canPresent = target.role === 'admin' }
      else if (b.action === 'make-presenter') {
        target.canPresent = true; target.canControl = true
        meeting.shared.presenterId = target.id; meeting.shared.controllerId = target.id; meeting.shared.updatedAt = now()
      } else if (b.action === 'take-back') {
        meeting.shared.presenterId = meeting.adminId; meeting.shared.controllerId = meeting.adminId; meeting.shared.updatedAt = now()
      } else return NextResponse.json({ error: 'Unknown meeting control action.' }, { status: 400 })
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    if (b.type === 'take-control') {
      if (!isAdmin && !me.canControl && !meeting.allowAnyoneControl) {
        me.controlRequestedAt = now()
        await save()
        return NextResponse.json({ error: 'Control requested. The meeting admin has to allow it.', meeting: publicState(meeting, me) }, { status: 403 })
      }
      me.canControl = true
      me.controlRequestedAt = undefined
      meeting.shared.controllerId = me.id
      meeting.shared.updatedAt = now()
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    if (b.type === 'leave') {
      me.lastSeen = 0; me.muted = true; me.sharing = false
      if (meeting.shared.presenterId === me.id) meeting.shared = { type: 'none', title: 'Shared screen', updatedAt: now() }
      await save()
      return NextResponse.json({ ok: true })
    }

    if (b.type === 'end') {
      if (!isAdmin) return NextResponse.json({ error: 'Only the meeting admin can end the meeting.' }, { status: 403 })
      meeting.endedAt = now()
      meeting.shared = { type: 'none', title: 'Shared screen', updatedAt: now() }
      meeting.participants.forEach(p => { p.sharing = false; p.muted = true })
      await save()
      return NextResponse.json({ ok: true, meeting: publicState(meeting, me) })
    }

    return NextResponse.json({ error: 'Unknown meeting action.' }, { status: 400 })
  } catch (error) {
    return NextResponse.json({ error: clean((error as Error).message, 300) || 'Meeting action failed.' }, { status: 400 })
  }
}
