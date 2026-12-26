/**
 * Agent Office product config — the layer that replaces Hermes-specific wiring.
 * Departments/captain/town/BYOK live here so the 3D office, panels, and any
 * future hosted billing read one source of truth.
 */
export const DEPARTMENTS = [
  'Development','Marketing','Sales','Customer Service',
  'Product','Studio','Finance','Design','Library',
] as const
export type Department = (typeof DEPARTMENTS)[number]

/** Rooms that exist in the current 3D layout; the rest get rooms as layout grows. */
export const DEPARTMENT_ROOMS: Partial<Record<Department,string>> = {
  Development:'tech', Marketing:'growth', Sales:'growth', Studio:'content',
}

export const CAPTAINS_CHAIR = {
  label: "Captain's Chair", division: 'exec',
  blurb: 'Command center: every agent, every screen, every job in flight.',
} as const

export const TOWN_ACTIONS = [
  { id:'lunch', label:'Lunch run', prompt:'Scout lunch options near the office and report the best pick.' },
  { id:'promote', label:'Promote the business', prompt:'Draft and queue a promotion for the business; nothing posts without approval.' },
  { id:'errand', label:'Run an errand', prompt:'Handle the errand the captain assigns and report back with evidence.' },
] as const

/** Bring-your-own-keys providers. Keys are server-side env only, never stored in the page. */
export const BYOK_PROVIDERS = [
  { id:'openai', label:'OpenAI', baseUrl:'https://api.openai.com/v1', envKey:'AI_API_KEY' },
  { id:'anthropic', label:'Anthropic', baseUrl:'https://api.anthropic.com/v1', envKey:'ANTHROPIC_API_KEY' },
  { id:'openrouter', label:'OpenRouter', baseUrl:'https://openrouter.ai/api/v1', envKey:'OPENROUTER_API_KEY' },
  { id:'gemini', label:'Google Gemini', baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai', envKey:'GEMINI_API_KEY' },
  { id:'groq', label:'Groq', baseUrl:'https://api.groq.com/openai/v1', envKey:'GROQ_API_KEY' },
  { id:'xai', label:'xAI', baseUrl:'https://api.x.ai/v1', envKey:'XAI_API_KEY' },
  { id:'mistral', label:'Mistral', baseUrl:'https://api.mistral.ai/v1', envKey:'MISTRAL_API_KEY' },
  { id:'together', label:'Together', baseUrl:'https://api.together.xyz/v1', envKey:'TOGETHER_API_KEY' },
  { id:'custom', label:'Custom OpenAI-compatible', baseUrl:'', envKey:'AI_API_KEY' },
] as const
