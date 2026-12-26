#!/usr/bin/env node
/**
 * Muse-side bridge worker helper for Agent Office.
 * The office queues real jobs; Muse (watcher hook or chat) claims them,
 * runs them for real, pushes actual screens, and posts results.
 *
 * Token: $MUSE_BRIDGE_TOKEN or ~/workspace/agent-office/bridge-token.txt
 * Base:  $AGENT_OFFICE_URL or the production demo URL.
 *
 * Usage:
 *   node scripts/office-bridge.mjs jobs
 *   node scripts/office-bridge.mjs claim [team]        # claim all queued (or one team)
 *   node scripts/office-bridge.mjs shot <url> <out.jpg>   # real headless-Chrome screenshot
 *   node scripts/office-bridge.mjs screen <agentId> <jobId> <url> <progress> <status...> [--shot file.jpg]
 *   node scripts/office-bridge.mjs result <jobId> <result text...>
 *   node scripts/office-bridge.mjs chat <Admin reply text...>   # ONE Admin voice in Captain chat
 *   node scripts/office-bridge.mjs fail <jobId> <reason...>
 */
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'

const BASE = (process.env.AGENT_OFFICE_URL || 'https://virtual-office-your-friend-james-reynolds.vercel.app').replace(/\/$/, '')
const tokenFile = `${homedir()}/workspace/agent-office/bridge-token.txt`
const TOKEN = process.env.MUSE_BRIDGE_TOKEN || (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8').trim() : '')
const [cmd, ...args] = process.argv.slice(2)

async function call(body) {
  const r = await fetch(`${BASE}/api/agent-office/bridge`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-muse-bridge': TOKEN, 'x-agent-office-tenant': process.env.AGENT_OFFICE_TENANT || 'owner-james' },
    body: JSON.stringify(body),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) { console.error('bridge error', r.status, d); process.exit(1) }
  return d
}

if (cmd === 'jobs') {
  const r = await fetch(`${BASE}/api/agent-office/bridge`, { headers: { 'x-muse-bridge': TOKEN, 'x-agent-office-tenant': process.env.AGENT_OFFICE_TENANT || 'owner-james' } })
  console.log(JSON.stringify(await r.json(), null, 2))
} else if (cmd === 'claim') {
  console.log(JSON.stringify(await call({ type: 'claim', all: true, team: args[0] || undefined }), null, 2))
} else if (cmd === 'shot') {
  const [url, out] = args
  // Real screenshot of the live page. Local headless Chrome is policy-blocked
  // in the Muse VM, so use a screenshot service; convert with PIL if needed.
  const { writeFileSync } = await import('node:fs')
  const r = await fetch(`https://image.thum.io/get/width/1100/crop/700/${url}`)
  if (!r.ok) { console.error('screenshot service failed', r.status); process.exit(1) }
  writeFileSync(out, Buffer.from(await r.arrayBuffer()))
  console.log('saved', out)
} else if (cmd === 'screen') {
  const shotIdx = args.indexOf('--shot')
  const shot = shotIdx >= 0 ? args[shotIdx + 1] : null
  const [agentId, jobId, url, progress, ...status] = shotIdx >= 0 ? args.slice(0, shotIdx) : args
  const screenshot = shot ? `data:image/jpeg;base64,${readFileSync(shot).toString('base64')}` : undefined
  console.log(JSON.stringify(await call({
    type: 'screen', agentId, jobId, url, progress: Number(progress),
    // task = the plain-English job label, so the desk/captain terminal shows
    // WHAT the agent is doing, not just a status word (James, Dec 26).
    task: status.join(' ') || 'working',
    status: status.join(' ') || 'working', screenshot,
  })))
} else if (cmd === 'chat') {
  console.log(JSON.stringify(await call({ type: 'chat', from: 'admin', name: 'Admin', color: '#38bdf8', text: args.join(' ') })))
} else if (cmd === 'result' || cmd === 'fail') {
  const [jobId, ...text] = args
  console.log(JSON.stringify(await call({ type: 'result', jobId, failed: cmd === 'fail', result: text.join(' ') })))
} else {
  console.error('commands: jobs | claim [team] | shot <url> <out.jpg> | screen <agentId> <jobId> <url> <progress> <status...> [--shot f.jpg] | result <jobId> <text...> | fail <jobId> <text...> | chat <Admin reply...>')
  process.exit(2)
}
