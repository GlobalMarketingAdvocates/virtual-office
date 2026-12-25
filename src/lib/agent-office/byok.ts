import { BYOK_PROVIDERS, TOWN_ACTIONS } from './config'

/**
 * BYOK driver — server-side only. Keys come from env, never reach the page.
 * OpenAI-compatible providers (openai/openrouter/custom) share one path;
 * Anthropic uses its Messages API.
 */
export type ByokStatus = { provider: string; label: string; configured: boolean; model: string }

function activeProvider() {
  const wanted = (process.env.AI_PROVIDER || 'openai').toLowerCase()
  return BYOK_PROVIDERS.find((p) => p.id === wanted) ?? BYOK_PROVIDERS[0]
}

export function byokStatus(): ByokStatus {
  const p = activeProvider()
  return {
    provider: p.id,
    label: p.label,
    configured: Boolean(process.env[p.envKey]),
    model: process.env.AI_MODEL || '',
  }
}

export async function byokChat(prompt: string): Promise<string> {
  const p = activeProvider()
  const key = process.env[p.envKey]
  if (!key) throw new Error(`BYOK not configured: set ${p.envKey} (provider ${p.id})`)
  const model = process.env.AI_MODEL
  if (!model) throw new Error('BYOK not configured: set AI_MODEL')

  if (p.id === 'anthropic') {
    const res = await fetch(`${p.baseUrl}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 1024, messages: [{ role: 'user', content: prompt }] }),
    })
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`)
    const data = (await res.json()) as { content?: { type: string; text?: string }[] }
    return data.content?.find((c) => c.type === 'text')?.text ?? ''
  }

  const base = process.env.AI_BASE_URL || p.baseUrl
  if (!base) throw new Error('BYOK custom provider: set AI_BASE_URL')
  const res = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
  })
  if (!res.ok) throw new Error(`${p.label} ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  return data.choices?.[0]?.message?.content ?? ''
}

export function townPrompt(actionId: string, detail = ''): string {
  const action = TOWN_ACTIONS.find((a) => a.id === actionId)
  if (!action) throw new Error(`Unknown town action: ${actionId}`)
  return detail ? `${action.prompt}\n\nCaptain's detail: ${detail}` : action.prompt
}

/** BYOK with the captain's own key supplied per-request. Never stored or logged. */
export async function byokChatWith(opts:{provider?:string;model?:string;apiKey?:string;baseUrl?:string},prompt:string):Promise<string>{
  const p=BYOK_PROVIDERS.find(x=>x.id===(opts.provider||'').toLowerCase())??BYOK_PROVIDERS[0]
  if(!opts.apiKey) throw new Error('No API key supplied')
  if(!opts.model) throw new Error('No model supplied')
  if(p.id==='anthropic'){
    const res=await fetch(`${p.baseUrl}/messages`,{method:'POST',headers:{'content-type':'application/json','x-api-key':opts.apiKey,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:opts.model,max_tokens:1024,messages:[{role:'user',content:prompt}]})})
    if(!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0,200)}`)
    const d=(await res.json()) as {content?:{type:string;text?:string}[]}; return d.content?.find(c=>c.type==='text')?.text??''
  }
  const base=opts.baseUrl||p.baseUrl; if(!base) throw new Error('Custom provider needs a base URL')
  const res=await fetch(`${base.replace(/\/$/,'')}/chat/completions`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${opts.apiKey}`},body:JSON.stringify({model:opts.model,messages:[{role:'user',content:prompt}]})})
  if(!res.ok) throw new Error(`${p.label} ${res.status}: ${(await res.text()).slice(0,200)}`)
  const d=(await res.json()) as {choices?:{message?:{content?:string}}[]}; return d.choices?.[0]?.message?.content??''
}
