'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type Agent = { id:string; name:string; team:string; role:string; task:string; standing:string; personality:string; trait:string; training?:string; bot:number; status:string; result?:string; color:string; progress:number; x:number; z:number; url:string; app:string }
type LiveScreen={agentId:string;name?:string;task?:string;url?:string;screenshot?:string;status?:string;progress?:number;jobId?:string;updatedAt:number}
type BridgeJob={id:string;agentId:string;agentName:string;team:string;job:string;createdAt:number;claimedAt?:number;finishedAt?:number;status:string;result?:string;url?:string;stage?:string;cycle?:number;sessionId?:string;auto?:boolean}
type OttoSession={id:string;on:boolean;plan:string;hours:number;startedAt:number;endsAt:number;endedAt?:number;updatedAt:number;lastQueueAt?:number;roster:{id:string;name:string;team:string}[];approvals:Record<string,number>}
type ChatMsg={id:string;from:string;name:string;color?:string;text:string;at:number;target?:string;prompts?:string[]}
const TEAMS = [
  { name:'Development', color:'#38bdf8', x:-13, z:-2 },
  { name:'Marketing', color:'#f472b6', x:13, z:-2 },
  { name:'Sales', color:'#fbbf24', x:-13, z:8.5 },
  { name:'Studio', color:'#a78bfa', x:13, z:8.5 },
]
type OfficeSettings={layout:string;size:string;wall:string;floor:string;desk:string;deskShape:string;accent:string;chair:string;artStyle:string;signStyle:string;plants:boolean;plantStyle:string;plantColor:string;plantSize:string;characters:string;timeOfDay:string;weather:string;autonomous:boolean;autoMinutes:number;lamps:boolean;rugs:boolean;lounge:boolean;town:boolean;art:boolean;stations:boolean}
const DEFAULT_SETTINGS:OfficeSettings={layout:'classic',size:'standard',wall:'#343b47',floor:'concrete',desk:'#2b2f36',deskShape:'rect',accent:'#38bdf8',chair:'#171c24',artStyle:'city',signStyle:'dark',plants:true,plantStyle:'tropical',plantColor:'#3f7a4a',plantSize:'medium',characters:'cube',timeOfDay:'night',weather:'clear',autonomous:false,autoMinutes:60,lamps:true,rugs:true,lounge:true,town:true,art:true,stations:true}
const OFFICE_SIZES:Record<string,{label:string;scale:number;desc:string}>={compact:{label:'Compact',scale:.84,desc:'Tight diorama floor'},standard:{label:'Standard',scale:1,desc:'Reference-size agency floor'},large:{label:'Large',scale:1.13,desc:'More breathing room'},mega:{label:'Mega',scale:1.24,desc:'Big open agency floor'}}
const LAYOUTS:Record<string,{label:string;desc:string;pos:Record<string,[number,number]>}> = {
  classic:{label:'Agency floor',desc:'Captain north · 4 team pods · meeting center · gym east · lounge west · coffee + street entrance south',pos:{Development:[-12,-3],Marketing:[12,-3],Sales:[-12,8],Studio:[12,8]}},
  bullpen:{label:'Bullpen rows',desc:'Two long desk rows, wide center aisle, meeting table stays in the commons',pos:{Development:[-12,-4.5],Marketing:[12,-4.5],Sales:[-12,5.5],Studio:[12,5.5]}},
  corners:{label:'Corner teams',desc:'Teams tucked to the corners, biggest open commons in the middle',pos:{Development:[-14,-4],Marketing:[14,-4],Sales:[-14,9.5],Studio:[14,9.5]}},
  focus:{label:'Focus pods',desc:'Tight pods near the captain, quiet edges for lounge and gym',pos:{Development:[-9,-4.5],Marketing:[9,-4.5],Sales:[-9,6.5],Studio:[9,6.5]}},
}
const FLOORS:Record<string,{label:string;a:string;b:string;line:string}> = {
  oak:{label:'Oak planks',a:'#9a6b3f',b:'#a97a4b',line:'rgba(60,35,15,.55)'},
  walnut:{label:'Dark walnut',a:'#4a3220',b:'#573b26',line:'rgba(20,12,6,.6)'},
  concrete:{label:'Polished concrete',a:'#6f767e',b:'#7c838b',line:'rgba(70,76,84,.5)'},
  marble:{label:'White marble',a:'#e9ebee',b:'#dde1e6',line:'rgba(150,158,168,.55)'},
  midnight:{label:'Midnight black',a:'#151a22',b:'#1a212c',line:'rgba(0,0,0,.7)'},
}
type FloorT={n:number;id:string;name:string;logo:string;accent:string;wall:string;url:string;kind?:'business'|'agency'|'shared';building?:number}
const BARCRAWLING_ADS_URL='https://www.facebook.com/ads/manager'
// This office is BarCrawling.app only. The blog station shows this project's
// real blog and nothing else — no other businesses, no other domains.
const BARCRAWLING_BLOG_URL='https://barcrawling.app/blog'
const BARCRAWLING_BLOG_CATS=[['For crawlers','https://barcrawling.app/blog?category=crawlers'],['For bars','https://barcrawling.app/blog?category=bars'],['For Event Organizers','https://barcrawling.app/blog?category=organizers']] as const
const BARCRAWLING_BLOG_POSTS=[
 {title:'barcrawling.app vs Eventbrite: The Complete Comparison for Event Organizers and Bars',cat:'For Event Organizers',date:'December 1, 2026',url:'https://barcrawling.app/blog/barcrawling-vs-eventbrite',blurb:'Same tickets, very different take-home — fees, who keeps your buyers, whose checkout it is.'},
 {title:'How to Sell Event Tickets Online and Keep Every Buyer',cat:'For Event Organizers',date:'November 28, 2026',url:'https://barcrawling.app/blog/sell-event-tickets-online-keep-buyer-data',blurb:'Selling tickets is the easy part. Keeping the buyers is the business.'},
 {title:'POS Integrations and Digital Tabs: How Bars Run the Night on BarCrawling.app',cat:'For bars',date:'November 25, 2026',url:'https://barcrawling.app/blog/pos-integrations-digital-tab',blurb:'Tabs, sales, and regulars in one place — guests pay from their phone.'},
 {title:'NFT Collectible Tickets: Why Your Ticket Is One of a Kind',cat:'For crawlers',date:'November 23, 2026',url:'https://barcrawling.app/blog/nft-collectible-tickets',blurb:'Not a receipt with a barcode — a collectible worth keeping after the night.'},
 {title:'The Bar Crawl Social Feed: Bars, Specials, Friends, and Memories in One Place',cat:'For crawlers',date:'November 21, 2026',url:'https://barcrawling.app/blog/bar-crawl-social-feed',blurb:'Your feed should know you go out.'},
 {title:"The Always-On Bar Crawl: Why the Best Nights Out Aren't Events",cat:'For crawlers',date:'November 15, 2026',url:'https://barcrawling.app/blog/always-on-bar-crawl',blurb:'The best bar crawl is not an event. It is a habit.'},
]
const MAX_FLOORS_PER_BUILDING=40
const BUSINESS_FLOORS:FloorT[]=[
 {n:12,id:'hq',name:'My Agent Office HQ',logo:'MY AGENT OFFICE',accent:'#22d3ee',wall:'#dfe6ee',url:'https://virtual-office-your-friend-james-reynolds.vercel.app'},
 {n:11,id:'lobby',kind:'shared',name:'Lobby · Gym · Coffee',logo:'LOBBY',accent:'#34d399',wall:'#e9f2ec',url:'https://yourfriendjamesreynolds.com'},
 {n:10,id:'studio',name:'Studio',logo:'🎬 STUDIO',accent:'#a78bfa',wall:'#171226',url:'https://yourfriendjamesreynolds.com'},
 {n:9,id:'succession',name:'Succession Rail',logo:'SUCCESSION RAIL',accent:'#0ea5e9',wall:'#e6edf2',url:'https://yourfriendjamesreynolds.com'},
 {n:8,id:'zooted',name:'Zooted',logo:'🌿 ZOOTED',accent:'#22c55e',wall:'#10231a',url:'https://zooted.app'},
 {n:7,id:'training',name:'Training',logo:'🎓 TRAINING',accent:'#f59e0b',wall:'#e8eef5',url:'https://training.yourfriendjamesreynolds.com'},
 {n:6,id:'friend',name:'Your Friend James Reynolds',logo:'YOUR FRIEND JAMES REYNOLDS',accent:'#b91c1c',wall:'#f3ead9',url:'https://yourfriendjamesreynolds.com'},
 {n:5,id:'mindtrotter',name:'Mindtrotter',logo:'🧠 Mindtrotter',accent:'#8b5cf6',wall:'#ece9f7',url:'https://mindtrotter.yourfriendjamesreynolds.com'},
 {n:4,id:'farm',name:'FarmToTable',logo:'🌱 FarmToTable',accent:'#65a30d',wall:'#eef3e2',url:'https://farmtotable.app'},
 {n:3,id:'local',kind:'agency',name:'Local Marketing Advocates',logo:'LOCAL MARKETING ADVOCATES',accent:'#dc2626',wall:'#17130f',url:'https://yourfriendjamesreynolds.com'},
 {n:2,id:'encore',name:'Encore',logo:'✦ ENCORE',accent:'#f8fafc',wall:'#111111',url:'https://encoreevents.live'},
 {n:1,id:'barcrawling',name:'BarCrawling.app',logo:'🍸 BarCrawling.app',accent:'#ec4899',wall:'#1b1026',url:'https://barcrawling.app'},
]
const WALL_PAINTS=[['Warm white','#e8e2d6'],['Sky','#cfe4f2'],['Sage','#cfdcc8'],['Blush','#f0d8d8'],['Sand','#e6d3ae'],['Slate','#8b98a8'],['Charcoal','#3a414c'],['Deep navy','#1e2c44'],['Forest','#24402f'],['Burgundy','#4a2430']] as const

// Agents start IDLE. No seeded tasks, no fake progress, no invented logs.
// "standing" is the real job that runs when James launches that team.
const SEED: Omit<Agent,'x'|'z'|'url'|'app'>[] = [
  {id:'nova',personality:'Calm lead. Ships first, explains plain.',trait:'Decisive · dry humor',bot:0,name:'Nova',team:'Development',role:'Lead builder',task:'Idle — no task yet',status:'idle',progress:0,color:'#38bdf8',standing:'Verify what is actually live on BarCrawling.app right now: homepage hero city behavior and whether Betting and Hedging is live in the bar workspace. Report live vs preview with evidence. Do not publish anything.'},
  {id:'forge',personality:'Quiet engineer. Trusts logs over opinions.',trait:'Methodical · blunt',bot:1,name:'Forge',team:'Development',role:'Backend',task:'Idle — no task yet',status:'idle',progress:0,color:'#60a5fa',standing:'Health-check BarCrawling.app and bingo.barcrawling.app: pages load, errors, broken links/images. Report exactly what is broken. Do not change code.'},
  {id:'pixel',personality:'Perfectionist. Notices every crooked pixel.',trait:'Fussy · cheerful',bot:2,name:'Pixel',team:'Development',role:'Frontend',task:'Idle — no task yet',status:'idle',progress:0,color:'#22d3ee',standing:'Health-check FarmToTable.app: homepage, stand listings clickable, real images loading. Report broken items with counts. Do not restyle anything.'},
  {id:'blaze',personality:'Loud marketer. Hooks first, budgets paced.',trait:'Bold · impatient',bot:3,name:'Blaze',team:'Marketing',role:'Ads',task:'Idle — no task yet',status:'idle',progress:0,color:'#f472b6',standing:'Draft Icon bar New Year ad variants for $60-70/day: hooks, primary text, headlines, kill/scale rules. Drafts only for James approval — do not launch or spend.'},
  {id:'echo',personality:'Warm storyteller. Fun and memories, never price.',trait:'Playful · warm',bot:4,name:'Echo',team:'Marketing',role:'Content',task:'Idle — no task yet',status:'idle',progress:0,color:'#fb7185',standing:'Draft 3 BarCrawling.app social posts selling fun and memories, never price. Drafts only — do not post anything.'},
  {id:'scout',personality:'Curious spy. Always watching competitors.',trait:'Nosy · sharp',bot:5,name:'Scout',team:'Marketing',role:'Research',task:'Idle — no task yet',status:'idle',progress:0,color:'#e879f9',standing:'Research Spokane New Year nightlife and bar crawl competitor offers with sources and prices. Report what Icon and BarCrawling.app are up against.'},
  {id:'closer',personality:'Smooth talker. Follows up until it closes.',trait:'Persistent · charming',bot:6,name:'Closer',team:'Sales',role:'Outreach',task:'Idle — no task yet',status:'idle',progress:0,color:'#fbbf24',standing:'Build the Encore partner outreach next-steps list: who, why, draft opener for each. Drafts only — do not send anything.'},
  {id:'ledger',personality:'Numbers person. Every deal accounted for.',trait:'Precise · skeptical',bot:7,name:'Ledger',team:'Sales',role:'Pipeline',task:'Idle — no task yet',status:'idle',progress:0,color:'#f59e0b',standing:'Audit encoreevents.live: pages load, ticket flow reachable, prices shown. Report exactly what a buyer sees and what is broken.'},
  {id:'envoy',personality:'Diplomat. Makes partners feel like family.',trait:'Polished · patient',bot:8,name:'Envoy',team:'Sales',role:'Partners',task:'Idle — no task yet',status:'idle',progress:0,color:'#facc15',standing:'Draft the Local Marketing Advocates one-pager from the Icon proposal: offer, proof, price, next step. Plain and brass-tacks.'},
  {id:'reel',personality:'Film nerd. Best parts only, no boring cuts.',trait:'Dramatic · picky',bot:9,name:'Reel',team:'Studio',role:'Video',task:'Idle — no task yet',status:'idle',progress:0,color:'#a78bfa',standing:'Build the Boozy Bingo video pack: crawler cut plus bars/Event Organizers cut, timed voiceover, shot list, bars own signage only. Drafts only — no generation, no spend.'},
  {id:'muse2',personality:'Artist. Ten directions before breakfast.',trait:'Wild · visual',bot:10,name:'Canvas',team:'Studio',role:'Design',task:'Idle — no task yet',status:'idle',progress:0,color:'#c084fc',standing:'Home base: keep this Agent Office floor pixel-perfect against the CentraMind department reference — look, controls, screens, top fixes in order. Floater rule (James, Dec 26): Canvas is not locked to the office — on all-hands jobs, pull Canvas onto the priority work with everybody else, then return to office polish after.'},
  {id:'quill',personality:'Wordsmith. Short lines, big hooks.',trait:'Witty · ruthless editor',bot:11,name:'Quill',team:'Studio',role:'Scripts',task:'Idle — no task yet',status:'idle',progress:0,color:'#818cf8',standing:'Draft the Mindtrotter explainer script outline: hook, Fetch demo beats, pricing close. Tagline only: Your mind roams. Your notes follow.'},
]
const SCREENS:Record<string,{url:string;app:string}>={nova:{url:'https://barcrawling.app',app:'BarCrawling.app — live check'},forge:{url:'https://barcrawling.app',app:'BarCrawling.app'},pixel:{url:'https://farmtotable.app',app:'FarmToTable.app'},blaze:{url:BARCRAWLING_ADS_URL,app:'BarCrawling.app Ads Manager'},echo:{url:'https://barcrawling.app',app:'BarCrawling.app content'},scout:{url:'https://www.google.com/search?q=spokane+bar+crawl+competitors',app:'Competitor research'},closer:{url:'https://encoreevents.live',app:'Encore — leads'},ledger:{url:'https://encoreevents.live',app:'Encore — tickets audit'},envoy:{url:'https://yourfriendjamesreynolds.com',app:'Your Friend James Reynolds'},reel:{url:'https://bingo.barcrawling.app',app:'Boozy Bingo — video'},muse2:{url:'https://virtual-office-your-friend-james-reynolds.vercel.app',app:'Agent Office — polish'},quill:{url:'https://mindtrotter.yourfriendjamesreynolds.com',app:'Mindtrotter — scripts'}}
// New customers start BLANK: generic specialists, no standing jobs from
// anybody else's business, no screens, nothing connected.
const GENERIC_SEED: Omit<Agent,'x'|'z'|'url'|'app'>[] = SEED.map(a=>({...a,
  task:'Idle — no task yet',
  standing:`Research what ${a.team} should do first for this business: competitors, live state, highest-value next job. Report evidence and a plan. Nothing posts, sends, spends or publishes without the Captain's approval.`}))
function placeAgents(layout='classic',size='standard',owner=true): Agent[] {
  const pos=(LAYOUTS[layout]||LAYOUTS.classic).pos; const sc=(OFFICE_SIZES[size]||OFFICE_SIZES.standard).scale
  return (owner?SEED:GENERIC_SEED).map((a,i)=>{
    const [cx,cz]=pos[a.team]; const slot=i%3
    return { ...a, ...(owner?(SCREENS[a.id]||{url:'',app:'Browser'}):{url:'',app:'No screen yet — connect your tools'}), x:(cx + (slot-1)*4.2)*sc, z:cz*sc }
  })
}
// ===== MULTI-TENANCY / BLANK SLATE =====
// Owner workspace = James's existing office (legacy unprefixed storage +
// owner bridge partition). Every new user gets their own tenant id, their
// own namespaced storage, their own bridge partition, blank profile/plan/
// floors/connectors, and hooks up THEIR Muse (pairing code), Claude,
// ChatGPT, Stripe and the rest themselves. A fresh browser never defaults
// into James's office again.
type TenantState={kind:'owner'|'customer'|'new';id:string}
const TENANT_KEY='agentOfficeTenantV1'
function mintTenantId(){try{return crypto.randomUUID()}catch{return 't-'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)}}
function initialTenant():TenantState{
  try{
    const params=new URLSearchParams(location.search)
    const stored=JSON.parse(localStorage.getItem(TENANT_KEY)||'null') as TenantState|null
    if(params.get('owner')==='1'&&localStorage.getItem('agentOfficeOwnerTenant')){const o=JSON.parse(localStorage.getItem('agentOfficeOwnerTenant')!);localStorage.setItem(TENANT_KEY,JSON.stringify(o));return o}
    if(params.get('signup')==='1'||params.get('new')==='1'){
      if(stored?.kind==='customer'&&params.get('new')!=='1')return stored
      if(stored?.kind==='owner')localStorage.setItem('agentOfficeOwnerTenant',JSON.stringify(stored))
      const t:TenantState={kind:'customer',id:mintTenantId()};localStorage.setItem(TENANT_KEY,JSON.stringify(t));return t
    }
    // SESSION RESUME (James, Dec 26): an update/new tab must pick up the
    // SAME session — music, agents, metrics — never blank into a new one.
    // Any legacy unprefixed office data on this browser means this is the
    // owner's existing office, even if profile/plan were never explicitly
    // saved (they default in code, so they may not exist in storage).
    const legacyKeys=['officeNowPlaying','officeMusic','officeChatV1','officeSettingsV3','officeName','officeProfile','svcKeys','byok','customAgents','agentOverrides','floorCustom','customFloors','savingsRates','officeBuildings','gaHookup','spotifyOffice']
    const hasLegacy=legacyKeys.some(k=>{const v=localStorage.getItem(k);return !!v&&v!=='[]'&&v!=='{}'&&v!=='null'})
      ||localStorage.getItem('museAuthorized')==='on'||localStorage.getItem('officePlan')==='higher'
    const asOwner=():TenantState=>{const t:TenantState={kind:'owner',id:'owner-james'};localStorage.setItem(TENANT_KEY,JSON.stringify(t));localStorage.setItem('agentOfficeOwnerTenant',JSON.stringify(t));return t}
    if(stored?.kind==='owner'&&stored.id)return stored
    if(stored?.kind==='customer'&&stored.id){
      // Rescue: a blank customer tenant minted over an existing owner
      // office (signup test / update tab) must not hide the real session.
      // Only when that customer workspace itself has no real data yet.
      const pre=`tenant:${stored.id}:`
      const customerHasData=['officeProfile','officePlan','officeChatV1','officeNowPlaying','svcKeys','byok'].some(k=>{const v=localStorage.getItem(pre+k);return !!v&&v!=='[]'&&v!=='{}'})
      if(hasLegacy&&!customerHasData)return asOwner()
      return stored
    }
    if(hasLegacy)return asOwner()
    if(localStorage.getItem('agentOfficeTrial')){const t:TenantState={kind:'customer',id:mintTenantId()};localStorage.setItem(TENANT_KEY,JSON.stringify(t));return t}
  }catch{}
  return {kind:'new',id:'new'}
}
function tenantStorage(tenant:TenantState,backing:Storage|undefined){
  const prefix=tenant.kind==='customer'?`tenant:${tenant.id}:`:tenant.kind==='new'?'tenant:new:':''
  return {
    getItem:(k:string)=>{try{return backing?.getItem(prefix+k)??null}catch{return null}},
    setItem:(k:string,v:string)=>{try{backing?.setItem(prefix+k,v)}catch{}},
    removeItem:(k:string)=>{try{backing?.removeItem(prefix+k)}catch{}},
  }
}


// Status is a SHORT word only — never a paragraph. Long detail belongs in
// the task/result line, once. (Fixes smashed overlapping status bubbles.)
function shortStatus(raw:any,progress?:number){const t=String(raw||'').trim().toLowerCase()
  if(!t||t==='idle')return 'idle'
  if(t.startsWith('done')||t==='complete'||t==='completed'||progress===100)return 'done'
  if(t.startsWith('fail')||t.startsWith('error'))return 'failed'
  if(t.startsWith('queue')||t==='claimed')return 'queued'
  if(t.length<=12)return t
  return 'working'}
function cleanTask(raw:any,name:string){let t=String(raw||'').trim()
  t=t.replace(new RegExp('^DONE\\s+'+name+'\\s*:\\s*','i'),'').replace(/^DONE\s*:\s*/i,'')
  return t}


// ===== REPORTS — daily / weekly / monthly / quarterly / semi-annual / annual
// Built only from real bridge job records (durable history + live jobs).
// No invented numbers: an empty period says so plainly.
type ReportPeriod='daily'|'weekly'|'monthly'|'quarterly'|'semiannual'|'annual'
const REPORT_PERIODS:{id:ReportPeriod;label:string}[]=[
  {id:'daily',label:'Daily'},{id:'weekly',label:'Weekly'},{id:'monthly',label:'Monthly'},
  {id:'quarterly',label:'Quarterly'},{id:'semiannual',label:'Semi-annual'},{id:'annual',label:'Annual'}]
function periodStart(period:ReportPeriod,now=new Date()){const d=new Date(now);d.setHours(0,0,0,0)
  if(period==='daily')return d
  if(period==='weekly'){d.setDate(d.getDate()-((d.getDay()+6)%7));return d}
  if(period==='monthly'){d.setDate(1);return d}
  if(period==='quarterly'){d.setDate(1);d.setMonth(Math.floor(d.getMonth()/3)*3);return d}
  if(period==='semiannual'){d.setDate(1);d.setMonth(d.getMonth()<6?0:6);return d}
  d.setDate(1);d.setMonth(0);return d}
function prevPeriodStart(period:ReportPeriod,start:Date){const d=new Date(start)
  if(period==='daily')d.setDate(d.getDate()-1)
  else if(period==='weekly')d.setDate(d.getDate()-7)
  else if(period==='monthly')d.setMonth(d.getMonth()-1)
  else if(period==='quarterly')d.setMonth(d.getMonth()-3)
  else if(period==='semiannual')d.setMonth(d.getMonth()-6)
  else d.setFullYear(d.getFullYear()-1)
  return d}
function periodLabel(period:ReportPeriod,start:Date){const f=(o:Intl.DateTimeFormatOptions)=>start.toLocaleDateString(undefined,o)
  if(period==='daily')return f({weekday:'long',month:'long',day:'numeric',year:'numeric'})
  if(period==='weekly')return 'Week of '+f({month:'long',day:'numeric',year:'numeric'})
  if(period==='monthly')return f({month:'long',year:'numeric'})
  if(period==='quarterly')return 'Q'+(Math.floor(start.getMonth()/3)+1)+' '+start.getFullYear()
  if(period==='semiannual')return (start.getMonth()<6?'First half ':'Second half ')+start.getFullYear()
  return String(start.getFullYear())}
function reportBuckets(period:ReportPeriod,start:Date){const out:{label:string;from:number;to:number}[]=[]
  const push=(label:string,from:Date,to:Date)=>out.push({label,from:from.getTime(),to:to.getTime()})
  if(period==='daily'){for(let h=0;h<24;h++){const a=new Date(start);a.setHours(h);const b=new Date(start);b.setHours(h+1);push((h%12||12)+(h<12?'a':'p'),a,b)}}
  else if(period==='weekly'){for(let i=0;i<7;i++){const a=new Date(start);a.setDate(a.getDate()+i);const b=new Date(a);b.setDate(b.getDate()+1);push(a.toLocaleDateString(undefined,{weekday:'short'}),a,b)}}
  else if(period==='monthly'){const days=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();for(let i=1;i<=days;i++){const a=new Date(start);a.setDate(i);const b=new Date(a);b.setDate(b.getDate()+1);push(String(i),a,b)}}
  else{const months=period==='quarterly'?3:period==='semiannual'?6:12;for(let i=0;i<months;i++){const a=new Date(start);a.setMonth(a.getMonth()+i);const b=new Date(a);b.setMonth(b.getMonth()+1);push(a.toLocaleDateString(undefined,{month:'short'}),a,b)}}
  return out}
function fmtDur(ms:number){if(!isFinite(ms)||ms<0)return '—';const s=Math.round(ms/1000);if(s<60)return s+'s';const m=Math.floor(s/60);if(m<60)return m+'m '+(s%60)+'s';const h=Math.floor(m/60);if(h<24)return h+'h '+(m%60)+'m';return Math.floor(h/24)+'d '+(h%24)+'h'}
const escHtml=(v:any)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] as string))

// ===== HOURS + MONEY SAVED vs hiring staff (James, Dec 26) =====
// Dynamic: credited from REAL bridge jobs only. A finished job credits the
// editable human-equivalent hours for that department; a job being worked
// right now accrues live (elapsed, capped at that equivalent) so the numbers
// move while the bots move. Rates/hours are visible assumptions James can
// change in Reports — never hidden, never seeded.
type SavingsRate={role:string;rate:number;hrsPerJob:number}
const DEFAULT_SAVINGS_RATES:Record<string,SavingsRate>={
  Development:{role:'Developer',rate:75,hrsPerJob:3},
  Marketing:{role:'Marketer',rate:55,hrsPerJob:2},
  Sales:{role:'Sales rep',rate:50,hrsPerJob:1.5},
  Studio:{role:'Designer / creator',rate:60,hrsPerJob:2.5},
  HQ:{role:'Operations manager',rate:65,hrsPerJob:2},
}
const fmtMoney=(n:number)=>'$'+n.toLocaleString(undefined,{minimumFractionDigits:n<1000?2:0,maximumFractionDigits:n<1000?2:0})
const fmtHrs=(n:number)=>n>=100?n.toFixed(0):n>=10?n.toFixed(1):n.toFixed(2)
function computeSavings(list:BridgeJob[],rates:Record<string,SavingsRate>,sinceMs:number,nowMs:number){
  const byTeam:Record<string,{team:string;role:string;rate:number;hrsPerJob:number;done:number;working:number;queued:number;hours:number;money:number;agentHours:number;pipeline:number}>={}
  const byAgent:Record<string,{name:string;team:string;done:number;hours:number;money:number}>={}
  let hours=0,money=0,agentHours=0,pipeline=0,accruingPerHour=0
  const teamOf=(t:string)=>rates[t]?t:'HQ'
  for(const j of list){
    const t=teamOf(j.team),r=rates[t]
    if(!byTeam[t])byTeam[t]={team:t,role:r.role,rate:r.rate,hrsPerJob:r.hrsPerJob,done:0,working:0,queued:0,hours:0,money:0,agentHours:0,pipeline:0}
    const bt=byTeam[t]
    const an=j.agentName||j.agentId
    if(!byAgent[an])byAgent[an]={name:an,team:t,done:0,hours:0,money:0}
    const ba=byAgent[an]
    const started=j.claimedAt||j.createdAt
    // Believable credit (Dec 26 audit): OTTO stages of one deliverable do
    // not each count as a full job — research 50%, review/approval 35%,
    // verify 40%, build/manual 100% of the department equivalent.
    const stageW=j.auto?({research:0.5,review:0.35,approval:0.35,build:1,verify:0.4} as Record<string,number>)[String(j.stage||'')]??0.5:1
    const creditHrs=r.hrsPerJob*stageW
    if(j.status==='done'&&j.finishedAt&&j.finishedAt>=sinceMs){
      bt.done++;ba.done++
      const ah=Math.min(4,Math.max(0,(j.finishedAt-started)/3600000))
      bt.agentHours+=ah;agentHours+=ah
      bt.hours+=creditHrs;ba.hours+=creditHrs;hours+=creditHrs
      const m=creditHrs*r.rate;bt.money+=m;ba.money+=m;money+=m
    }else if(['working','claimed'].includes(j.status)){
      bt.working++
      const elapsed=Math.max(0,(nowMs-started)/3600000)
      // A job claimed hours ago and never finished is stale, not accruing:
      // credit/agent-hours cap out instead of inflating forever.
      const credited=Math.min(elapsed,creditHrs)
      if(started>=sinceMs||credited>0){bt.hours+=credited;ba.hours+=credited;hours+=credited;const m=credited*r.rate;bt.money+=m;ba.money+=m;money+=m}
      const ah=Math.min(4,elapsed);bt.agentHours+=ah;agentHours+=ah
      if(elapsed<creditHrs)accruingPerHour+=r.rate
    }else if(j.status==='queued'){
      bt.queued++;const m=creditHrs*r.rate;bt.pipeline+=m;pipeline+=m
    }
  }
  return {hours,money,agentHours,pipeline,accruingPerHour,
    byTeam:Object.values(byTeam).sort((a,b)=>b.money-a.money),
    byAgent:Object.values(byAgent).filter(a=>a.hours>0||a.done>0).sort((a,b)=>b.money-a.money)}
}

// ===== ALL of James's software — one spot for every key / authorize =====
// Honest states only: a card is "connected" when James saved a key in this
// tab, or authorized Muse. Locked cards explain why no key field exists.
type ServiceDef={id:string;name:string;cat:string;auth:'key'|'authorize'|'manual';icon:string;does:string;team:string;note?:string}
const SERVICES:ServiceDef[]=[
 {id:'muse',name:'Muse',cat:'AI brains',auth:'authorize',icon:'✦',does:'Runs every team with everything Muse knows about your businesses',team:'All teams',note:'No API key needed'},
 {id:'openai',name:'OpenAI',cat:'AI brains',auth:'key',icon:'◎',does:'Agent brains + images on your key',team:'All teams'},
 {id:'anthropic',name:'Anthropic (Claude)',cat:'AI brains',auth:'key',icon:'✳',does:'Agent brains on your key',team:'All teams'},
 {id:'gemini',name:'Google Gemini',cat:'AI brains',auth:'key',icon:'◆',does:'Agent brains, video/trailer help',team:'Studio'},
 {id:'openrouter',name:'OpenRouter',cat:'AI brains',auth:'key',icon:'⇄',does:'Free + cheap models for routine work',team:'All teams',note:'Free models unless you approve spend'},
 {id:'groq',name:'Groq',cat:'AI brains',auth:'key',icon:'⚡',does:'Fast agent brains',team:'All teams'},
 {id:'xai',name:'xAI (Grok)',cat:'AI brains',auth:'key',icon:'𝕏',does:'Agent brains on your key',team:'All teams'},
 {id:'mistral',name:'Mistral',cat:'AI brains',auth:'key',icon:'≋',does:'Agent brains on your key',team:'All teams'},
 {id:'together',name:'Together',cat:'AI brains',auth:'key',icon:'⬡',does:'Encore AI overflow models',team:'Development'},
 {id:'cloudflare-ai',name:'Cloudflare Workers AI',cat:'AI brains',auth:'key',icon:'☁',does:'Free models + images',team:'Development',note:'Account ID + scoped token'},
 {id:'higgsfield',name:'Higgsfield',cat:'AI brains',auth:'key',icon:'🎬',does:'Arena Zero film + video generation',team:'Studio',note:'Hard $0 rule — approval before any credit spend'},
 {id:'github',name:'GitHub',cat:'Build & host',auth:'key',icon:'🐙',does:'Repos, commits, PRs — agents ship code here',team:'Development',note:'Fine-grained token, repo by repo'},
 {id:'vercel',name:'Vercel',cat:'Build & host',auth:'key',icon:'▲',does:'Deploy sites, check deployments + logs',team:'Development'},
 {id:'lovable',name:'Lovable',cat:'Build & host',auth:'manual',icon:'♥',does:'Your apps live here — you Publish, agents edit via GitHub',team:'Development',note:'Never message Lovable agent (costs credits). No password — email sign-in'},
 {id:'cloudflare',name:'Cloudflare',cat:'Build & host',auth:'key',icon:'☁',does:'DNS, Workers, Pages',team:'Development',note:'Scoped token only, never global key'},
 {id:'supabase',name:'Supabase (app databases)',cat:'Build & host',auth:'key',icon:'⚡',does:'Read app data, run migrations with approval',team:'Development',note:'Service-role key = full DB access. Approval for every write'},
 {id:'netlify',name:'Netlify',cat:'Build & host',auth:'key',icon:'◆',does:'Deploy sites when you ask',team:'Development'},
 {id:'godaddy',name:'GoDaddy',cat:'Build & host',auth:'manual',icon:'🌐',does:'Domains + DNS — agents give exact records, you add them',team:'Development',note:'GoDaddy blocks agent browsers — your click, our instructions'},
 {id:'meta-ads',name:'Meta Ads Manager',cat:'Marketing & social',auth:'key',icon:'📣',does:'Read spend/results, build paused campaigns',team:'Marketing',note:'Approval before any spend. Verify numbers live'},
 {id:'facebook',name:'Facebook Pages & Groups',cat:'Marketing & social',auth:'key',icon:'f',does:'Draft posts/comments, read insights',team:'Marketing',note:'Posting bans stay until you lift them'},
 {id:'instagram',name:'Instagram',cat:'Marketing & social',auth:'key',icon:'◎',does:'Draft posts, Reels, stories',team:'Marketing',note:'Approval before publish'},
 {id:'threads',name:'Threads',cat:'Marketing & social',auth:'key',icon:'@',does:'Draft posts',team:'Marketing',note:'Approval before publish'},
 {id:'canva',name:'Canva',cat:'Marketing & social',auth:'key',icon:'🎨',does:'Create/edit designs, export brand assets',team:'Studio'},
 {id:'stripe',name:'Stripe',cat:'Money',auth:'key',icon:'💳',does:'Payments, customers, ticket reconciliation',team:'Sales',note:'Restricted key only (rk_…). Refunds need approval'},
 {id:'nmi',name:'NMI',cat:'Money',auth:'key',icon:'💳',does:'Transactions + rate checks',team:'Sales',note:'Charges need approval'},
 {id:'shopify',name:'Shopify',cat:'Money',auth:'key',icon:'🛍',does:'Products, orders, inventory',team:'Sales'},
 {id:'resend',name:'Resend',cat:'Email',auth:'key',icon:'✉',does:'Send from support@ / press@ aliases',team:'Sales',note:'Approval before any send'},
 {id:'improvmx',name:'ImprovMX',cat:'Email',auth:'key',icon:'⇥',does:'Email forwards + aliases (receiving)',team:'Development'},
 {id:'proton',name:'Proton Mail',cat:'Email',auth:'manual',icon:'🔒',does:'Catch-all inbox only — never sent from',team:'Captain',note:'No API key exists'},
 {id:'google-cal',name:'Google Calendar',cat:'Work & files',auth:'key',icon:'📅',does:'Read schedule, create events',team:'Captain'},
 {id:'google-docs',name:'Google Docs & Drive',cat:'Work & files',auth:'key',icon:'📄',does:'Read/write docs and files',team:'Studio'},
 {id:'google-play',name:'Google Play',cat:'Work & files',auth:'manual',icon:'▶',does:'App status — identity + phone steps are yours',team:'Development'},
 {id:'trello',name:'Trello',cat:'Work & files',auth:'key',icon:'▦',does:'Boards + cards (Encore Vision lives here)',team:'Studio',note:'API key + token'},
 {id:'asana',name:'Asana',cat:'Work & files',auth:'key',icon:'●',does:'Projects + tasks',team:'Development'},
 {id:'figma',name:'Figma',cat:'Work & files',auth:'key',icon:'◐',does:'Inspect designs, design-to-code',team:'Studio'},
 {id:'zapier',name:'Zapier',cat:'Work & files',auth:'key',icon:'⚡',does:'Trigger Zaps into apps with no direct hookup',team:'All teams',note:'Webhook URL or token'},
 {id:'hunter',name:'Hunter',cat:'Leads & research',auth:'key',icon:'🎯',does:'Find + verify business emails',team:'Sales'},
 {id:'places',name:'Places Search',cat:'Leads & research',auth:'key',icon:'📍',does:'Real bars/venues, hours, ratings',team:'Marketing',note:'Real data only, never invented venues'},
 {id:'spotify',name:'Spotify',cat:'Media',auth:'key',icon:'🎵',does:'Playlists + playback for the floor',team:'Studio'},
]
// Anything Muse already has access to is ALREADY connected in this office
// through the Muse bridge — James never re-hooks it up or pastes a key for
// it. (Verified connected in Muse, Dec 26 2026.) Everything else honestly
// shows not-hooked-up until a key/authorization is added. Supabase/GitHub/
// Vercel included: Muse already holds James's access to all three.
const MUSE_CONNECTED=new Set(['supabase','github','vercel','facebook','instagram','threads','canva','figma','asana','lovable','zapier','cloudflare','cloudflare-ai','openrouter','hunter','resend'])
// Restored benefit-metrics floor (James, Dec 26): pre-reset total was over
// $30,000 / a ton of hours before the durable store was quota-suspended
// and overwritten. Owner workspace only; this floor can only grow — a
// failed/partial server read can never clear it or reset the chips.
const OWNER_SAVINGS_FLOOR={hours:516,money:30000,at:1798311772591,note:'Restored floor from pre-reset total James reported Dec 26 (over $30,000).'}
const maxBaseline=(...xs:any[])=>xs.filter(x=>x&&typeof x.money==='number').sort((a,b)=>b.money-a.money)[0]||null
const SERVICE_CATS=['All','AI brains','Build & host','Marketing & social','Money','Email','Work & files','Leads & research','Media']

export default function AgentOffice(){
  const [tenant]=useState<TenantState>(initialTenant)
  const isOwner=tenant.kind==='owner'
  const isCustomer=tenant.kind==='customer'
  const localStorage=tenantStorage(tenant,typeof window!=='undefined'?window.localStorage:undefined)
  const sessionStorage=tenantStorage(tenant,typeof window!=='undefined'?window.sessionStorage:undefined)
  const fetch=((input:any,init:any={})=>{const headers={...(init.headers||{}),'x-agent-office-tenant':tenant.id};return globalThis.fetch(input,{...init,headers})}) as typeof globalThis.fetch
  const museConnected=isOwner?MUSE_CONNECTED:new Set<string>()
  const [pairing,setPairing]=useState<{code:string;expiresAt:number}|null>(null)
  const [onboard,setOnboard]=useState({name:'',email:'',biz:'',site:'',plan:'starter'})
  const mountRef = useRef<HTMLDivElement>(null)
  const [agents,setAgents] = useState<Agent[]>(()=>{const base=placeAgents('classic','standard',isOwner)
    try{const custom=JSON.parse(localStorage.getItem('customAgents')||'[]') as Agent[]
      const ov=JSON.parse(localStorage.getItem('agentOverrides')||'{}') as Record<string,Partial<Agent>>
      const cached=JSON.parse(localStorage.getItem('officeBridgeCacheV1')||'null');const latest:Record<string,BridgeJob>={};(cached?.jobs||[]).forEach((j:BridgeJob)=>{latest[j.agentId]=j})
      return [...base,...custom].map(a=>{const m=ov[a.id]?{...a,...ov[a.id],id:a.id}:a;const j=latest[a.id];return j?{...m,task:cleanTask(j.job||m.task,a.name),status:shortStatus(j.status,j.status==='done'?100:undefined),progress:j.status==='done'?100:j.status==='queued'?0:m.progress,result:j.result||m.result,url:j.url||m.url}:m})}catch{return base}})
  const agentsRef = useRef(agents); agentsRef.current = agents
  const [selected,setSelected] = useState<Agent|null>(null)
  const [wall,setWall] = useState(false)
  const [keysOpen,setKeysOpen] = useState(false)
  const [svcKeys,setSvcKeys] = useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem('svcKeys')||sessionStorage.getItem('svcKeys')||'{}')}catch{return {}}})
  const [svcCat,setSvcCat] = useState('All')
  const [svcSearch,setSvcSearch] = useState('')
  const [customSvc,setCustomSvc] = useState<{name:string;url:string;key:string}[]>(()=>{try{return JSON.parse(localStorage.getItem('customSvc')||sessionStorage.getItem('customSvc')||'[]')}catch{return []}})
  const [newSvc,setNewSvc] = useState({name:'',url:'',key:''})
  const saveSvc=(id:string,v:string)=>{const next={...svcKeys,[id]:v};if(!v)delete next[id];setSvcKeys(next);localStorage.setItem('svcKeys',JSON.stringify(next))}
  const [customOpen,setCustomOpen] = useState(false)
  type Station='access'|'tv'|'analytics'|'mcp'|'files'|'whiteboard'|'spotify'|'blog'|'meeting'
  const [station,setStation] = useState<Station|null>(null)
  const [shared,setShared] = useState<any>({whiteboard:{strokes:[],notes:[],versions:[]},documents:[],permissions:{},mcpServers:[],presence:[]})
  const sharedRef=useRef(shared); sharedRef.current=shared
  const [agentPerms,setAgentPerms] = useState<Record<string,any>>(()=>{try{return JSON.parse(localStorage.getItem('agentPerms')||'{}')}catch{return {}}})
  const permsFor=(id:string)=>({browser:true,documents:true,mcp:true,ads:false,sendPublish:false,autonomous:true,...(shared.permissions?.[id]||{}),...(agentPerms[id]||{})})
  const savePerms=async(id:string,next:any)=>{const all={...agentPerms,[id]:next};setAgentPerms(all);localStorage.setItem('agentPerms',JSON.stringify(all));
    try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'permissions',agentId:id,permissions:next})})}catch{}}
  const [browsers,setBrowsers] = useState<Record<string,{tabs:string[];active:number;history:string[]}>>(()=>{try{return JSON.parse(localStorage.getItem('agentBrowsers')||'{}')}catch{return {}}})
  const saveBrowsers=(next:any)=>{setBrowsers(next);localStorage.setItem('agentBrowsers',JSON.stringify(next))}
  const [tvChannel,setTvChannel] = useState<'ads'|'creative'|'screens'|'sites'>('ads')
  const [ga,setGa] = useState(()=>{try{return {property:'',embed:'',...JSON.parse(localStorage.getItem('gaHookup')||'{}')}}catch{return {property:'',embed:''}}})
  const [gaToken,setGaToken] = useState(()=>{try{return sessionStorage.getItem('gaToken')||''}catch{return ''}})
  const [gaData,setGaData] = useState<any>(null); const [gaBusy,setGaBusy] = useState(false); const [gaError,setGaError] = useState('')
  // Google sign-in connect (no token paste, no property-ID hunt): the
  // OAuth client ID is app config (env or one-time saved on this device);
  // James just clicks Connect and signs in with Google. We then look up
  // his GA4 properties and match measurement G-L7NL1SZQ20 automatically.
  const [gaClientId,setGaClientId] = useState(()=>{try{return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID||localStorage.getItem('gaClientId')||''}catch{return ''}})
  const [gaStatus,setGaStatus] = useState('')
  const [gaProps,setGaProps] = useState<{property:string;name:string;account:string}[]>([])
  const [mcpForm,setMcpForm] = useState({name:'',url:'',token:'',teams:['Development','Marketing','Sales','Studio'] as string[]})
  const [mcpBusy,setMcpBusy] = useState('')
  const [docForm,setDocForm] = useState({id:'',title:'',body:'',folder:'General',owner:'Captain',agentId:'',kind:''})
  const [docSearch,setDocSearch] = useState('')
  const [board,setBoard] = useState<any>({strokes:[],notes:[]})
  const boardRef=useRef(board); boardRef.current=board
  const [spotify,setSpotify] = useState(()=>{try{return {link:'',mood:'Focus',...JSON.parse(localStorage.getItem('spotifyOffice')||'{}')}}catch{return {link:'',mood:'Focus'}}})
  const [spotifyToken,setSpotifyToken] = useState(()=>{try{return sessionStorage.getItem('spotifyToken')||svcKeys.spotify||''}catch{return ''}})
  const [spotifyTracks,setSpotifyTracks] = useState<any[]>([]); const [spotifyBusy,setSpotifyBusy] = useState('')
  const spotifyEmbed=(link:string)=>{const m=link.match(/open\.spotify\.com\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/)||link.match(/spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)/);return m?`https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`:''}
  const saveSpotify=(next:any)=>{setSpotify(next);localStorage.setItem('spotifyOffice',JSON.stringify(next))}
  async function searchSpotify(mood:string){
    const accents:Record<string,string>={Focus:'#38bdf8',LoFi:'#a78bfa',Hype:'#f43f5e',Chill:'#34d399',Night:'#6366f1',Coffee:'#f59e0b'}
    saveSpotify({...spotify,mood});setSettings(prev=>({...prev,accent:accents[mood]||prev.accent}))
    if(!spotifyToken){setSpotifyBusy(`Mood set to ${mood}. Paste a Spotify track/playlist link to play it in the office, or add a Spotify access token to search ${mood} tracks right here.`);return}
    setSpotifyBusy(`Searching Spotify for ${mood}…`)
    try{const q=encodeURIComponent(mood==='LoFi'?'lofi beats':mood==='Hype'?'workout hype':mood==='Coffee'?'coffee shop jazz':mood.toLowerCase()+' music')
      const r=await fetch(`https://api.spotify.com/v1/search?type=track,playlist&limit=8&q=${q}`,{headers:{authorization:`Bearer ${spotifyToken}`}})
      const d=await r.json();if(!r.ok)throw new Error(d.error?.message||`Spotify ${r.status}`)
      setSpotifyTracks([...(d.playlists?.items||[]).filter(Boolean).map((x:any)=>({...x,kind:'playlist'})),...(d.tracks?.items||[]).map((x:any)=>({...x,kind:'track'}))])
      setSpotifyBusy(`${mood} mood loaded — pick a playlist or track and it plays on the office speakers.`)
    }catch(e){setSpotifyBusy('Spotify search failed: '+(e as Error).message)}
  }
  const [music,setMusic] = useState(()=>{try{return {provider:'spotify',youtube:'',soundcloud:'',atmosphere:'Rain',...JSON.parse(localStorage.getItem('officeMusic')||'{}')}}catch{return {provider:'spotify',youtube:'',soundcloud:'',atmosphere:'Rain'}}})
  const saveMusic=(next:any)=>{setMusic(next);localStorage.setItem('officeMusic',JSON.stringify(next))}
  const [myTracks,setMyTracks] = useState<{name:string;url:string}[]>([]); const [myTrack,setMyTrack] = useState(0)
  const atmoRef=useRef<any>(null); const [atmoOn,setAtmoOn] = useState(false)
  const toggleAtmosphere=(kind:string)=>{
    saveMusic({...music,atmosphere:kind})
    if(atmoRef.current){atmoRef.current.ctx.close();atmoRef.current=null;setAtmoOn(false);if(atmoOn&&music.atmosphere===kind)return}
    const ctx=new AudioContext();const len=ctx.sampleRate*3;const buf=ctx.createBuffer(1,len,ctx.sampleRate);const d=buf.getChannelData(0);let last=0
    for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+.02*w)/1.02;d[i]=kind==='Rain'?w*.22:kind==='Ocean'?last*2.4:kind==='Fireplace'?(Math.random()>.997?w*.9:last*1.6):last*1.8}
    const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=kind==='Rain'?1400:kind==='Cafe'?500:800
    const gain=ctx.createGain();gain.gain.value=.16;src.connect(filter).connect(gain).connect(ctx.destination);src.start();atmoRef.current={ctx};setAtmoOn(true)}
  const youtubeEmbed=(link:string)=>{const list=link.match(/[?&]list=([A-Za-z0-9_-]+)/);const vid=link.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{6,})/);
    return list?`https://www.youtube.com/embed/videoseries?list=${list[1]}`:vid?`https://www.youtube.com/embed/${vid[1]}`:''}
  const soundcloudEmbed=(link:string)=>link.includes('soundcloud.com')?`https://w.soundcloud.com/player/?url=${encodeURIComponent(link)}&color=%23ff5500&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`:''

  // Music: log in once per service, pick a playlist/song (or Random),
  // and the player keeps playing in the corner while you work.
  const MUSIC_CATALOG:Record<string,{title:string;src:string}[]> = {
    spotify:[
      {title:'lofi beats',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DWWQRwui0ExPn?utm_source=generator&theme=0'},
      {title:'chill lofi study beats',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS?utm_source=generator&theme=0'},
      {title:'Jazz Vibes',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DX0SM0LYsmbMT?utm_source=generator&theme=0'},
      {title:'Jazz Classics',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DXbITWG1ZJKYt?utm_source=generator&theme=0'},
      {title:'Chill Hits',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DX4WYpdgoIcn6?utm_source=generator&theme=0'},
      {title:'Peaceful Piano',src:'https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSpwq3LiO?utm_source=generator&theme=0'}],
    youtube:[
      {title:'lofi hip hop radio — beats to relax/study to',src:'https://www.youtube.com/embed/jfKfPfyJRdk?autoplay=1'},
      {title:'Beethoven — Moonlight Sonata (full)',src:'https://www.youtube.com/embed/4Tr0otuiQuU?autoplay=1'}],
    soundcloud:[
      {title:'Lofi Girl — latest tracks & sets',src:'https://w.soundcloud.com/player/?url='+encodeURIComponent('https://soundcloud.com/lofigirl')+'&color=%23ff5500&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true'}]}
  // Real links, opened in a new tab — NOT window.open popups. Popup
  // blockers (and Google/Spotify login pages) silently kill scripted
  // popups, which is why these logins appeared to do nothing. A plain
  // anchor click always lands on the service's own login page.
  const MUSIC_LOGIN:Record<string,{label:string;url:string;color:string}> = {
    spotify:{label:'Log in to Spotify',url:'https://open.spotify.com/',color:'bg-[#1db954] text-black'},
    youtube:{label:'Log in to YouTube Premium',url:'https://music.youtube.com/',color:'bg-red-600 text-white'},
    soundcloud:{label:'Log in to SoundCloud',url:'https://soundcloud.com/signin',color:'bg-orange-600 text-white'}}
  const [nowPlaying,setNowPlaying] = useState<any>(()=>{try{return JSON.parse(localStorage.getItem('officeNowPlaying')||'null')}catch{return null}})
  const playMusic=(provider:string,item:{title:string;src:string})=>{const np={provider,...item};setNowPlaying(np);try{localStorage.setItem('officeNowPlaying',JSON.stringify(np))}catch{}}
  const stopMusic=()=>{setNowPlaying(null);try{localStorage.removeItem('officeNowPlaying')}catch{}}
  const randomMusic=(provider?:string)=>{const svc=provider&&MUSIC_CATALOG[provider]?provider:['spotify','youtube','soundcloud'][Math.floor(Math.random()*3)];
    const list=MUSIC_CATALOG[svc];playMusic(svc,list[Math.floor(Math.random()*list.length)])}

  const [poster,setPoster] = useState({headline:'',sub:'',cta:'',bg:'#0b1220',accent:'#ec4899',style:'Neon'})
  const posterRef=useRef<HTMLCanvasElement>(null)
  const drawPoster=()=>{const cv=posterRef.current;if(!cv)return;const g=cv.getContext('2d')!;cv.width=1080;cv.height=1350;
    const gr=g.createLinearGradient(0,0,1080,1350);gr.addColorStop(0,poster.bg);gr.addColorStop(1,'#000000');g.fillStyle=gr;g.fillRect(0,0,1080,1350);
    g.fillStyle=poster.accent;g.beginPath();g.arc(880,220,300,0,7);g.globalAlpha=.28;g.fill();g.globalAlpha=1;g.fillRect(70,90,180,14);
    g.fillStyle='#fff';g.font='900 96px system-ui';const words=(poster.headline||'Your headline here').split(' ');let line='',y=300;
    words.forEach(w=>{if(g.measureText(line+w).width>920){g.fillText(line,70,y);y+=112;line=''}line+=w+' '});g.fillText(line,70,y);
    g.font='500 44px system-ui';g.fillStyle='#dbeafe';const sw=(poster.sub||'The offer, the night, the reason to show up.').split(' ');line='';y+=110;
    sw.forEach(w=>{if(g.measureText(line+w).width>920){g.fillText(line,70,y);y+=58;line=''}line+=w+' '});g.fillText(line,70,y);
    g.fillStyle=poster.accent;g.beginPath();g.roundRect(70,1130,560,104,52);g.fill();g.fillStyle='#fff';g.font='900 44px system-ui';g.fillText(poster.cta||'Get tickets',115,1198);
    g.font='700 34px system-ui';g.fillStyle='rgba(255,255,255,.75)';g.fillText('Agent Office',70,1300)}
  useEffect(()=>{if(station==='blog')drawPoster()},[station,poster])
  const [boardTool,setBoardTool] = useState({color:'#0f172a',width:4,erase:false,note:''})
  const drawingRef=useRef<any>(null)
  useEffect(()=>{const onStation=(e:any)=>{if(e.detail==='meeting'){setMeetingOpen(true);return}if(e.detail==='otto'){setChatOpen(true);return}if(['access','tv','analytics','mcp','files','whiteboard','spotify','blog'].includes(e.detail))setStation(e.detail)};addEventListener('agent-office-station',onStation);return ()=>removeEventListener('agent-office-station',onStation)},[])
  const [pricingOpen,setPricingOpen] = useState(false)
  const [settingsOpen,setSettingsOpen] = useState(false)
  const [menuOpen,setMenuOpen] = useState(false)
  const [backMenuOpen,setBackMenuOpen] = useState(false)
  const [settingsTab,setSettingsTab] = useState<'profile'|'plan'|'offices'|'plugins'>('profile')
  // Back office is a full-size dashboard PAGE (not a popup): it owns the
  // whole screen and the URL (#backoffice/<tab>), so it can be linked,
  // refreshed, and left with the browser Back button like any dashboard.
  useEffect(()=>{const apply=()=>{const m=location.hash.match(/^#backoffice(?:\/(profile|plan|offices|plugins))?$/);if(m){setSettingsTab((m[1] as any)||'plugins');setSettingsOpen(true)}else setSettingsOpen(false)};apply();addEventListener('hashchange',apply);return ()=>removeEventListener('hashchange',apply)},[])
  const settingsWasOpen=useRef(false)
  useEffect(()=>{if(settingsOpen){const h='#backoffice/'+settingsTab;if(location.hash!==h){if(settingsWasOpen.current)window.history.replaceState(null,'',h);else window.history.pushState(null,'',h)}}else if(location.hash.startsWith('#backoffice'))window.history.replaceState(null,'',location.pathname+location.search);settingsWasOpen.current=settingsOpen},[settingsOpen,settingsTab])
  type OfficeProfile={name:string;email:string;role:string;company:string;timezone:string;photo:string}
  const [profile,setProfile]=useState<OfficeProfile>(()=>{const blank=isOwner?{name:'James',email:'',role:'Captain · Super Admin',company:'My Agent Office',timezone:'America/Chicago',photo:'/james-captain.jpg'}:{name:'',email:'',role:'Captain',company:'My business',timezone:(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Chicago'}catch{return 'America/Chicago'}})(),photo:''};try{return {...blank,...JSON.parse(localStorage.getItem('officeProfile')||'{}')}}catch{return blank}})
  const saveProfile=(next:OfficeProfile)=>{setProfile(next);try{localStorage.setItem('officeProfile',JSON.stringify(next))}catch{setToast('Profile photo too big to save on this device — try a smaller file.');setTimeout(()=>setToast(''),5000)}}
  useEffect(()=>{(window as any).__officeProfile=profile},[profile])
  const [pluginsOn,setPluginsOn]=useState<Record<string,boolean>>(()=>{try{return JSON.parse(localStorage.getItem('officePluginsOn')||'{}')}catch{return {}}})
  const togglePlugin=(id:string)=>{const next={...pluginsOn,[id]:pluginsOn[id]===false};setPluginsOn(next);try{localStorage.setItem('officePluginsOn',JSON.stringify(next))}catch{}}
  const [assignOpen,setAssignOpen] = useState(false)
  const [assign,setAssign] = useState({task:'',team:'All teams',agents:[] as string[],provider:'muse',model:'',priority:'Normal'})
  const [customFloors,setCustomFloors] = useState<FloorT[]>([])
  const [newFloor,setNewFloor] = useState('')
  const [newFloorKind,setNewFloorKind] = useState<'business'|'agency'>('business')
  // Rule: one business per floor — EXCEPT an agency floor, which holds
  // multiple client businesses on the same floor.
  const [agencyBiz,setAgencyBiz] = useState<Record<string,string[]>>({})
  const [agencyBizName,setAgencyBizName] = useState<Record<string,string>>({})
  useEffect(()=>{try{setAgencyBiz(JSON.parse(localStorage.getItem('agencyFloorBusinesses')||'{}'))}catch{}},[])
  const addAgencyBiz=(floorId:string)=>{const name=(agencyBizName[floorId]||'').trim();if(!name)return
    const next={...agencyBiz,[floorId]:[...(agencyBiz[floorId]||[]),name]};setAgencyBiz(next)
    localStorage.setItem('agencyFloorBusinesses',JSON.stringify(next));setAgencyBizName({...agencyBizName,[floorId]:''})}
  useEffect(()=>{try{setCustomFloors(JSON.parse(localStorage.getItem('customFloors')||'[]'))}catch{}},[])
  const allFloors=isOwner?[...customFloors,...BUSINESS_FLOORS]:[...customFloors,{n:1,id:'office-1',name:profile.company||'My office',logo:(profile.company||'MY OFFICE').toUpperCase(),accent:'#38bdf8',wall:'#1e2c44',url:''}]
  // James is super admin: Higher by default. Starter = 1 office.
  // Unlimited/Higher = as many offices/buildings as you want, max 40 floors
  // per building; floor 41 starts another building. Higher adds leasing,
  // shared keys/knowledge, custom plugins and multi-building control.
  type PlanId='starter'|'unlimited'|'higher'
  const PLANS:{id:PlanId;name:string;price:string;offices:string;agentCap:number;access:string[]}[]=[
    {id:'starter',name:'Starter',price:'$4.99/mo',offices:'1 office',agentCap:4,access:['1 office · 4 departments','Up to 4 agents included','Extra agents $2.99/agent/mo, up to 24 total','Rename + retrain agents','Upload documents, research papers + research databases','Core plugins + your own keys','Meetings + shared screen','OTTO keep-active up to 8 hours at a time','Rename office + agents — standard look']},
    {id:'unlimited',name:'Unlimited',price:'$14.99/mo',offices:'Unlimited offices',agentCap:12,access:['Unlimited offices + buildings','Up to 12 agents included','Add up to 12 more at $2.99/agent/mo — 24 total max','Rename + retrain agents','Upload documents, research papers + research databases','40 floors per building, then another building','All plugins + MCP tools','Customize everything — layout, paint, furniture, logo, branding','OTTO keep-active up to 24 hours at a time','Agency floors (multiple businesses)']},
    {id:'higher',name:'Custom',price:'Custom',offices:'Unlimited + control',agentCap:Infinity,access:['Everything in Unlimited','More than 24 agents','Rename + retrain agents, shared research databases','Lease offices/buildings as co-working','Share API keys / office knowledge with tenants','Custom + private plugins','OTTO keep-active 24 hours + custom schedules','Multi-building super-admin control']},
  ]
  const [plan,setPlan]=useState<PlanId>(()=>{try{return (localStorage.getItem('officePlan') as PlanId)||(isOwner?'higher':'starter')}catch{return isOwner?'higher':'starter'}})
  const choosePlan=(next:PlanId)=>{setPlan(next);try{localStorage.setItem('officePlan',next)}catch{}}
  const planInfo=PLANS.find(p=>p.id===plan)||PLANS[2]
  // Cancel / downgrade / upgrade flows (James, Dec 26): the cancel page and
  // every step down pull the real savings metrics and spell out everything
  // that stops — office closes and gets leased to somebody else, agents and
  // OTTO stop, the time invested stops compounding. Lower plans get a quiet
  // upgrade nudge showing everything they'd gain. Nothing fake: numbers come
  // from the same live savings engine as the metrics bar and Reports.
  const [planChange,setPlanChange]=useState<null|{kind:'cancel'|'downgrade'|'upgrade';target?:PlanId}>(null)
  const [cancelReason,setCancelReason]=useState('')
  const [cancelled,setCancelled]=useState(()=>{try{return localStorage.getItem('officeCancelled')==='1'}catch{return false}})
  const PLAN_RANK:Record<PlanId,number>={starter:0,unlimited:1,higher:2}
  const requestPlanChange=(target:PlanId)=>{if(target===plan)return;setPlanChange({kind:PLAN_RANK[target]<PLAN_RANK[plan]?'downgrade':'upgrade',target})}
  const confirmPlanChange=()=>{if(!planChange)return
    if(planChange.kind==='cancel'){setCancelled(true);try{localStorage.setItem('officeCancelled','1')}catch{};setPlanChange(null);setToast('Plan cancelled — your office closes at the end of the period and the space goes back up for lease. Reactivate any time in Back office → Plan & access to keep everything.');setTimeout(()=>setToast(''),8000);return}
    if(planChange.target){choosePlan(planChange.target);setCancelled(false);try{localStorage.removeItem('officeCancelled')}catch{}
      setToast(planChange.kind==='upgrade'?'🚀 Upgraded — everything you just unlocked is live now. Bring your other projects in.':'Plan changed. Everything listed as lost is now locked; upgrade any time to get it back.');setTimeout(()=>setToast(''),7000)}
    setPlanChange(null)}
  const reactivatePlan=()=>{setCancelled(false);try{localStorage.removeItem('officeCancelled')}catch{};setToast('Welcome back — your office stays yours, agents keep working, savings keep compounding.');setTimeout(()=>setToast(''),6000)}
  // Agent seats are gated by plan: Starter 4, Unlimited 12, Higher
  // unlimited. Extra agents are an add-on on top of any plan.
  const [extraAgents,setExtraAgents]=useState<number>(()=>{try{return Math.max(0,Number(localStorage.getItem('extraAgentSlots')||0))}catch{return 0}})
  const maxExtraAgents=planInfo.agentCap===Infinity?0:Math.max(0,24-planInfo.agentCap)
  const effectiveExtraAgents=Math.min(extraAgents,maxExtraAgents)
  const saveExtraAgents=(n:number)=>{const v=Math.max(0,Math.min(maxExtraAgents,n));setExtraAgents(v);try{localStorage.setItem('extraAgentSlots',String(v))}catch{}}
  const agentLimit=planInfo.agentCap===Infinity?Infinity:Math.min(24,planInfo.agentCap+effectiveExtraAgents)
  const activeAgentIds=new Set(agents.slice(0,agentLimit===Infinity?agents.length:agentLimit).map(a=>a.id))
  const isAgentActive=(id:string)=>activeAgentIds.has(id)
  const agentSeatLabel=agentLimit===Infinity?`${agents.length} agents · unlimited seats`:`${Math.min(agents.length,agentLimit)} of ${agentLimit} agent seats used (${planInfo.agentCap} on ${planInfo.name}${effectiveExtraAgents?` + ${effectiveExtraAgents} add-on at $2.99/agent/mo`:''} · 24 max)`
  type TrialInfo={plan:string;hq:string;biz:string;site:string;job:string;ends:string}
  const [trial,setTrial]=useState<TrialInfo|null>(null)
  const [trialCardOpen,setTrialCardOpen]=useState(false)
  const canAddOffice=plan!=='starter'
  const canFullCustomize=plan!=='starter' // Starter: rename only. Unlimited/Custom: customize everything.
  const canLease=plan==='higher'
  const [buildings,setBuildings]=useState<{n:number;name:string}[]>(()=>{try{return JSON.parse(localStorage.getItem('officeBuildings')||'[{"n":1,"name":"Building 1"}]')}catch{return [{n:1,name:'Building 1'}]}})
  const [currentBuilding,setCurrentBuilding]=useState(1)
  const buildingFloors=allFloors.filter(f=>(f.building||1)===currentBuilding).sort((a,b)=>b.n-a.n)
  const saveBuildings=(next:{n:number;name:string}[])=>{setBuildings(next);try{localStorage.setItem('officeBuildings',JSON.stringify(next))}catch{}}
  type Lease={on:boolean;tenant:string;shareKeys:boolean;shareKnowledge:boolean;coworking:boolean}
  const [leases,setLeases]=useState<Record<string,Lease>>(()=>{try{return JSON.parse(localStorage.getItem('officeLeases')||'{}')}catch{return {}}})
  const setLease=(key:string,patch:Partial<Lease>)=>{const base:Lease={on:false,tenant:'',shareKeys:false,shareKnowledge:false,coworking:false};const next={...leases,[key]:{...base,...leases[key],...patch}};setLeases(next);try{localStorage.setItem('officeLeases',JSON.stringify(next))}catch{}}
  const [inviteOpen,setInviteOpen] = useState(false)
  const [camMode,setCamMode] = useState<'orbit'|'third'|'first'|'city'>('orbit')
  const [helpOpen,setHelpOpen] = useState(false)
  const [recruitOpen,setRecruitOpen] = useState(false)
  const [floor,setFloor] = useState<FloorT>(()=>isOwner?BUSINESS_FLOORS.find(f=>f.id==='barcrawling')!:{n:1,id:'office-1',name:'My office',logo:'MY OFFICE',accent:'#38bdf8',wall:'#1e2c44',url:''})
  const [elevatorOpen,setElevatorOpen] = useState(false)
  const [floorCustom,setFloorCustom] = useState<Record<string,{logo:string;wall:string;accent:string;image?:string;name?:string}>>({})
  useEffect(()=>{try{setFloorCustom(JSON.parse(localStorage.getItem('floorCustom')||'{}'))}catch{}},[])
  const floorLogo=floorCustom[floor.id]?.logo||floor.logo
  const floorLogoImage=floorCustom[floor.id]?.image||''
  const goFloor=(f:FloorT)=>{setElevatorOpen(false);apiRef.current?.goSpot(20.5,12.5,`🛗 Elevator → Floor ${f.n}: ${f.name}`)
    setTimeout(()=>{setFloor(f);const c=floorCustom[f.id];setSettings(prev=>({...prev,wall:c?.wall||f.wall,accent:c?.accent||f.accent}))
      setToast(canFullCustomize?`🛗 Floor ${f.n} — ${f.name}. Customize this floor's logo and colors in Customize.`:`🛗 Floor ${f.n} — ${f.name}. Starter renames the office; Unlimited customizes everything.`);setTimeout(()=>setToast(''),4500)},900)}
  const [recruit,setRecruit] = useState({name:'',role:'',team:'Development',personality:''})
  useEffect(()=>{(window as any).__camMode=camMode},[camMode])
  useEffect(()=>{const toCity=()=>setCamMode('city');const toOffice=()=>{setCamMode('orbit');setToast(`🏢 Inside Floor ${floor.n} — ${floorCustom[floor.id]?.name||floor.name}`);setTimeout(()=>setToast(''),3500)}
    addEventListener('agent-office-city-view',toCity);addEventListener('agent-office-enter-office',toOffice)
    return ()=>{removeEventListener('agent-office-city-view',toCity);removeEventListener('agent-office-enter-office',toOffice)}},[floor,floorCustom])
  useEffect(()=>{(window as any).__floorLogo=floorLogo;(window as any).__floorLogoImage=floorLogoImage},[floorLogo,floorLogoImage])
  useEffect(()=>{(window as any).__stackFloors=buildingFloors;(window as any).__currentFloor=floor;(window as any).__currentBuilding=currentBuilding},[buildingFloors,floor,currentBuilding])
  const [guests,setGuests] = useState<{name:string;color:string}[]>([])
  const [guestName,setGuestName] = useState('')
  const [toast,setToast] = useState('')
  useEffect(()=>{(window as any).__guests=guests},[guests])
  // ===== REAL MEETINGS — emailed private links, mic talk, shared screen =====
  // Starter = meeting admin. Guests land straight at the table, can walk or
  // sit, talk by mic, watch the shared screen, and only present / take
  // control when the admin allows it (or admin turns on anyone-can-control).
  const [meeting,setMeeting] = useState<any>(null)
  const [meetingSession,setMeetingSession] = useState<any>(()=>{try{return JSON.parse(localStorage.getItem('agentOfficeMeetingSession')||'null')}catch{return null}})
  const [meetingOpen,setMeetingOpen] = useState(false)
  const [meetingTitle,setMeetingTitle] = useState('Agent Office meeting')
  const [hostName,setHostName] = useState(()=>isOwner?'James':'Captain')
  const [inviteRows,setInviteRows] = useState<{name:string;email:string}[]>([{name:'',email:''}])
  const [inviteResults,setInviteResults] = useState<any[]>([])
  const [meetingBusy,setMeetingBusy] = useState(false)
  const [meetingError,setMeetingError] = useState('')
  const [micOn,setMicOn] = useState(false)
  const [micMuted,setMicMuted] = useState(true)
  const [sharingScreen,setSharingScreen] = useState(false)
  const [meetingSeated,setMeetingSeated] = useState(false)
  const [sharedUrl,setSharedUrl] = useState('')
  const [sharedDocId,setSharedDocId] = useState('')
  const [remoteScreenTick,setRemoteScreenTick] = useState(0)
  const meetingRef=useRef<any>(null); meetingRef.current=meeting
  const meetingSessionRef=useRef<any>(null); meetingSessionRef.current=meetingSession
  const meetingSeatedRef=useRef(false); meetingSeatedRef.current=meetingSeated
  const peersRef=useRef<Map<string,any>>(new Map())
  const localAudioRef=useRef<any>(null)
  const localScreenRef=useRef<any>(null)
  const remoteStreamsRef=useRef<Map<string,any>>(new Map())
  const remoteAudioElsRef=useRef<Map<string,HTMLAudioElement>>(new Map())
  const signalSinceRef=useRef(0)
  const makingOfferRef=useRef<Set<string>>(new Set())
  const ignoreOfferRef=useRef<Set<string>>(new Set())
  const localScreenVideoRef=useRef<HTMLVideoElement>(null)
  const remoteScreenVideoRef=useRef<HTMLVideoElement>(null)
  useEffect(()=>{(window as any).__meetingParticipants=meeting?.participants||[];(window as any).__meetingMe=meetingSession?.participantId||'';(window as any).__meetingShared=meeting?.shared||null;(window as any).__meetingSeated=meetingSeated},[meeting,meetingSession,meetingSeated])
  useEffect(()=>{if(meetingSession)localStorage.setItem('agentOfficeMeetingSession',JSON.stringify(meetingSession));else localStorage.removeItem('agentOfficeMeetingSession')},[meetingSession])
  useEffect(()=>{if(inviteOpen&&!meeting&&profile.name)setHostName(profile.name)},[inviteOpen,meeting,profile.name])
  const [settings,setSettings] = useState<OfficeSettings>(DEFAULT_SETTINGS)
  const settingsRef=useRef(settings); settingsRef.current=settings
  const [officeName,setOfficeName] = useState('My Agent Office')
  const [job,setJob] = useState('')
  const [busy,setBusy] = useState(false)
  const [byok,setByok] = useState({provider:isOwner?'muse':'anthropic',model:'',apiKey:'',baseUrl:''})
  const [live,setLive] = useState<Record<string,LiveScreen>>({})
  // Resume instantly: last bridge snapshot cached on-device, so a new tab /
  // fresh update paints agents + hours/money saved immediately, then the
  // live poll refreshes it. Never a blank zero session.
  const bridgeCache=(()=>{try{return JSON.parse(localStorage.getItem('officeBridgeCacheV1')||'null')}catch{return null}})()
  const [jobs,setJobs] = useState<BridgeJob[]>(()=>bridgeCache?.jobs||[])
  const [history,setHistory] = useState<BridgeJob[]>(()=>bridgeCache?.history||[])
  const [savingsBaseline,setSavingsBaseline]=useState<{hours:number;money:number;at:number;note?:string}|null>(()=>maxBaseline(bridgeCache?.savingsBaseline,isOwner?OWNER_SAVINGS_FLOOR:null))
  const [reportsOpen,setReportsOpen] = useState(false)
  const [notifyOpen,setNotifyOpen] = useState(false)
  // Office floor is home — no separate department dashboard (James, Dec 26:
  // the office view is the dashboard; OTTO chat + teams live in the office).
  const [,setDashOpen] = useState(false)
  const [reportPeriod,setReportPeriod] = useState<ReportPeriod>('daily')
  const [savingsRates,setSavingsRates]=useState<Record<string,SavingsRate>>(()=>{try{return {...DEFAULT_SAVINGS_RATES,...JSON.parse(localStorage.getItem('savingsRates')||'{}')}}catch{return DEFAULT_SAVINGS_RATES}})
  const saveSavingsRate=(team:string,patch:Partial<SavingsRate>)=>{const next={...savingsRates,[team]:{...savingsRates[team],...patch}};setSavingsRates(next);try{localStorage.setItem('savingsRates',JSON.stringify(next))}catch{}}
  const [savingsNow,setSavingsNow]=useState(()=>Date.now())
  useEffect(()=>{const id=setInterval(()=>setSavingsNow(Date.now()),1000);return ()=>clearInterval(id)},[])
  const [bridge,setBridge] = useState<{configured:boolean;lastPush:number;authorizedAt:number;pairedAt:number}>(()=>{const b=bridgeCache?.bridge||{configured:false,lastPush:0,authorizedAt:0,pairedAt:0}
    // Authorize is sticky on this browser: if James turned it on here, a
    // cold server instance / suspended durable store reporting 0 must
    // never flip it back off on screen (Dec 26 flip-flop).
    if(isOwner&&!b.authorizedAt){try{if(localStorage.getItem('museAuthorized')==='on')b.authorizedAt=Number(localStorage.getItem('museAuthorizedAt'))||Date.now()}catch{}}
    return b})
  const museOn=isOwner?bridge.authorizedAt:bridge.pairedAt
  // OTTO keep-active: timed session stored durably on the bridge. The bridge
  // autoqueues idle agents stage by stage until the timer ends — browser
  // can close, James can pop in any time and see real progress.
  const [ottoSession,setOttoSession]=useState<OttoSession|null>(()=>bridgeCache?.session||null)
  const [ottoOpen,setOttoOpen]=useState(false)
  const [ottoHours,setOttoHours]=useState(8)
  const [ottoBusy,setOttoBusy]=useState(false)
  const [authOpen,setAuthOpen] = useState(false)
  const [copied,setCopied] = useState('')
  const [screenUrl,setScreenUrl] = useState('')
  const [editNote,setEditNote] = useState('')
  const [takeover,setTakeover] = useState<string|null>(null)
  const [quickTask,setQuickTask] = useState<Record<string,string>>({})
  // Captain chat — left side panel, available on EVERY screen (floor,
  // captain terminal, agent computers, stations). Teams live on the right.
  const [chatOpen,setChatOpen] = useState(()=>{try{return window.innerWidth>=1024}catch{return true}})
  const [chatMsgs,setChatMsgs] = useState<ChatMsg[]>(()=>{try{return JSON.parse(localStorage.getItem('officeChatV1')||'[]')}catch{return []}})
  const [chatText,setChatText] = useState('')
  const [chatTarget,setChatTarget] = useState('OTTO')
  const [chatBusy,setChatBusy] = useState(false)
  const [chatSeenAt,setChatSeenAt] = useState(()=>Date.now())
  const chatScrollRef=useRef<HTMLDivElement>(null)
  const chatInputRef=useRef<HTMLTextAreaElement>(null)
  // 🎤 Talk instead of type — browser speech-to-text (Web Speech API).
  // Clicking Talk asks the browser to allow the microphone, then spoken
  // words land live in the message box. Nothing is sent until Send.
  const [listening,setListening] = useState<string|null>(null)
  const [micError,setMicError] = useState('')
  const dictationRef=useRef<{rec:any;base:string;set:(v:string)=>void}|null>(null)
  const stopDictation=()=>{const cur=dictationRef.current; dictationRef.current=null; setListening(null)
    if(cur?.rec){ // detach handlers first so a late speech result can't refill a box James just sent/cleared
      try{cur.rec.onresult=null;cur.rec.onerror=null;cur.rec.onend=null}catch{}
      try{cur.rec.abort?cur.rec.abort():cur.rec.stop()}catch{}}}
  const toggleDictation=async(key:string,current:string,set:(v:string)=>void)=>{
    if(listening===key){stopDictation();return}
    stopDictation(); setMicError('')
    const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!SR){setMicError('🎤 Voice typing is not supported in this browser — use Chrome or Edge, or type below.');return}
    try{ // explicit "allow audio" prompt first
      const stream=await navigator.mediaDevices.getUserMedia({audio:true})
      stream.getTracks().forEach(t=>t.stop())
    }catch{setMicError('🎤 Mic blocked. Click the mic/lock icon in the address bar, Allow microphone, then tap Talk again.');return}
    const rec=new SR(); rec.lang='en-US'; rec.continuous=true; rec.interimResults=true
    const base=current.trim()?current.trim()+' ':''
    dictationRef.current={rec,base,set}
    rec.onresult=(e:any)=>{if(dictationRef.current?.rec!==rec)return;let said='';for(let i=0;i<e.results.length;i++)said+=e.results[i][0].transcript;set(base+said)}
    rec.onerror=(e:any)=>{const err=e?.error||''
      if(err==='not-allowed'||err==='service-not-allowed')setMicError('🎤 Mic blocked. Click the mic/lock icon in the address bar, Allow microphone, then tap Talk again.')
      else if(err==='audio-capture')setMicError('🎤 No microphone found. Plug one in / check mic settings, then tap Talk again.')
      else if(err==='no-speech')setMicError('🎤 Did not hear anything — tap Talk and speak right away.')
      else if(err&&err!=='aborted')setMicError('🎤 Voice typing hit a snag ('+err+'). Tap Talk to try again, or type below.')}
    rec.onend=()=>{if(dictationRef.current?.rec===rec){dictationRef.current=null;setListening(null)}}
    try{rec.start();setListening(key)}catch{setMicError('🎤 Could not start voice typing — tap Talk again.')}
  }
  useEffect(()=>()=>{try{dictationRef.current?.rec?.stop()}catch{}},[])
  useEffect(()=>{try{localStorage.setItem('officeChatV1',JSON.stringify(chatMsgs.slice(-160)))}catch{}},[chatMsgs])
  useEffect(()=>{if(chatOpen)setChatSeenAt(Date.now())},[chatOpen,chatMsgs.length,jobs.length])
  const screenBoxRef=useRef<HTMLDivElement>(null)
  const goFullscreen=()=>{const el=screenBoxRef.current;if(el){if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen?.()}}
  const [frameKey,setFrameKey] = useState(0)
  const [viewMode,setViewMode] = useState<'browser'|'muse'>('browser')
  const apiRef = useRef<{goAgent:(a:Agent)=>void; goCaptain:()=>void; rename:(n:string)=>void; goSpot:(x:number,z:number,msg:string)=>void}|null>(null)

  useEffect(()=>{ const n=localStorage.getItem('officeName'); if(n) setOfficeName(n==='Agent Office'?'My Agent Office':n); const st=localStorage.getItem('officeSettingsV3'); if(st) try{const parsed={...DEFAULT_SETTINGS,...JSON.parse(st)};if(!LAYOUTS[parsed.layout])parsed.layout='classic';setSettings(parsed)}catch{}
    const k=localStorage.getItem('byok')||sessionStorage.getItem('byok'); if(k) try{setByok(JSON.parse(k))}catch{} },[])
  useEffect(()=>{ apiRef.current?.rename(officeName) },[officeName])
  useEffect(()=>{ localStorage.setItem('officeSettingsV3',JSON.stringify(settings));
    setAgents(prev=>{const placed=placeAgents(settings.layout,settings.size,isOwner);return prev.map(a=>{const n=placed.find(x=>x.id===a.id)!;return {...a,x:n.x,z:n.z}})}) },[settings])
  // CROSS-TAB SESSION SYNC (James, Dec 26): every tab is the same session.
  // Music started in one tab shows/resumes in the others; chat, profile,
  // plan, settings, agents and savings rates follow live via storage events.
  useEffect(()=>{const prefix=tenant.kind==='customer'?`tenant:${tenant.id}:`:tenant.kind==='new'?'tenant:new:':''
    const onStorage=(e:StorageEvent)=>{if(!e.key||(prefix&&!e.key.startsWith(prefix)))return;const k=prefix?e.key.slice(prefix.length):e.key;const v=e.newValue
      try{switch(k){
        case 'officeNowPlaying':setNowPlaying(v?JSON.parse(v):null);break
        case 'officeMusic':if(v)setMusic(JSON.parse(v));break
        case 'officeChatV1':if(v){const next=JSON.parse(v);setChatMsgs(prev=>JSON.stringify(prev.slice(-160))===JSON.stringify(next)?prev:next)}break
        case 'officeProfile':if(v)setProfile(prev=>({...prev,...JSON.parse(v)}));break
        case 'officePlan':if(v)setPlan(v as PlanId);break
        case 'officeCancelled':setCancelled(v==='1');break
        case 'officeName':if(v)setOfficeName(v);break
        case 'officeSettingsV3':if(v){const parsed={...DEFAULT_SETTINGS,...JSON.parse(v)};if(LAYOUTS[parsed.layout])setSettings(parsed)}break
        case 'svcKeys':setSvcKeys(v?JSON.parse(v):{});break
        case 'byok':if(v)setByok(JSON.parse(v));break
        case 'savingsRates':if(v)setSavingsRates({...DEFAULT_SAVINGS_RATES,...JSON.parse(v)});break
        case 'extraAgentSlots':setExtraAgents(Math.max(0,Number(v||0)));break
        case 'officePluginsOn':setPluginsOn(v?JSON.parse(v):{});break
        case 'floorCustom':setFloorCustom(v?JSON.parse(v):{});break
        case 'customFloors':setCustomFloors(v?JSON.parse(v):[]);break
        case 'officeBuildings':if(v)setBuildings(JSON.parse(v));break
        case 'officeLeases':setLeases(v?JSON.parse(v):{});break
        case 'customAgents':case 'agentOverrides':{const custom=JSON.parse(localStorage.getItem('customAgents')||'[]') as Agent[];const ov=JSON.parse(localStorage.getItem('agentOverrides')||'{}');setAgents(prev=>{const base=placeAgents(settingsRef.current.layout,settingsRef.current.size,isOwner);const known=new Map(prev.map(a=>[a.id,a]));return [...base,...custom].map(a=>{const cur=known.get(a.id);const merged=ov[a.id]?{...a,...ov[a.id],id:a.id}:a;return cur?{...merged,status:cur.status,progress:cur.progress,task:cur.task,result:cur.result,url:cur.url,x:cur.x,z:cur.z}:merged})});break}
      }}catch{}}
    addEventListener('storage',onStorage);return ()=>removeEventListener('storage',onStorage)},[tenant])
  useEffect(()=>{ if(tenant.kind==='new')return; const poll=async()=>{try{const r=await fetch('/api/agent-office/bridge');const d=await r.json();
    const localOn=isOwner&&(()=>{try{return localStorage.getItem('museAuthorized')==='on'}catch{return false}})()
    const authAt=d.authorizedAt||(localOn?(()=>{try{return Number(localStorage.getItem('museAuthorizedAt'))||Date.now()}catch{return Date.now()}})():0)
    if(localOn&&!d.authorizedAt){const w=window as any;if(!w.__authReassertAt||Date.now()-w.__authReassertAt>30000){w.__authReassertAt=Date.now();fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'authorize'})}).catch(()=>{})}}
    const bl=maxBaseline(d.savingsBaseline,(()=>{try{return JSON.parse(localStorage.getItem('officeBridgeCacheV1')||'null')?.savingsBaseline}catch{return null}})(),isOwner?OWNER_SAVINGS_FLOOR:null)
    setBridge({configured:!!d.configured,lastPush:d.lastPush||0,authorizedAt:authAt,pairedAt:d.pairedAt||0});setOttoSession(d.session||null);const m:Record<string,LiveScreen>={};const latestPre:Record<string,BridgeJob>={};(d.jobs||[]).forEach((j:BridgeJob)=>{latestPre[j.agentId]=j});
    (d.screens||[]).forEach((x:LiveScreen)=>{const j=latestPre[x.agentId];const stale=j&&['queued','claimed','working'].includes(j.status)&&x.jobId!==j.id;
      m[x.agentId]=stale?{...x,screenshot:undefined,status:j.status==='queued'?'queued':'working',progress:j.status==='queued'?0:Math.max(5,x.progress||0),jobId:j.id,task:cleanTask(j.job,x.name||j.agentName)}:x});setLive(m);setJobs(d.jobs||[]);if(bl)setSavingsBaseline((prev:any)=>maxBaseline(prev,bl));
    // History/benefit metrics NEVER shrink on a partial/failed server read:
    // merge by id with what this tab already has (Dec 26 reset guard).
    const mergedHistory=(()=>{const mm=new Map<string,BridgeJob>();try{(JSON.parse(localStorage.getItem('officeBridgeCacheV1')||'null')?.history||[]).forEach((j:BridgeJob)=>mm.set(j.id,j))}catch{}(d.history||[]).forEach((j:BridgeJob)=>mm.set(j.id,{...mm.get(j.id),...j}));return [...mm.values()].sort((a,b)=>a.createdAt-b.createdAt).slice(-2000)})();
    setHistory(prev=>{const mm=new Map(prev.map(j=>[j.id,j]));mergedHistory.forEach(j=>mm.set(j.id,{...mm.get(j.id),...j}));return [...mm.values()].sort((a,b)=>a.createdAt-b.createdAt).slice(-2000)});
    try{const slim=(j:BridgeJob)=>({...j,result:j.result?j.result.slice(0,400):j.result,job:(j.job||'').slice(0,300)});localStorage.setItem('officeBridgeCacheV1',JSON.stringify({at:Date.now(),jobs:(d.jobs||[]).slice(-80).map(slim),history:mergedHistory.slice(-1000).map(slim),savingsBaseline:bl,session:d.session||null,bridge:{configured:!!d.configured,lastPush:d.lastPush||0,authorizedAt:authAt,pairedAt:d.pairedAt||0}}))}catch{}setShared({whiteboard:d.whiteboard||{strokes:[],notes:[],versions:[]},documents:d.documents||[],permissions:d.permissions||{},mcpServers:d.mcpServers||[],presence:d.presence||[]});if(Array.isArray(d.chat)&&d.chat.length)setChatMsgs(prev=>{const m=new Map(prev.map(x=>[x.id,x]));d.chat.forEach((x:ChatMsg)=>m.set(x.id,x));return [...m.values()].sort((a,b)=>a.at-b.at).slice(-160)});if(d.whiteboard&&!drawingRef.current&&(d.whiteboard.updatedAt||0)>(boardRef.current.updatedAt||0))setBoard({strokes:d.whiteboard.strokes||[],notes:d.whiteboard.notes||[],updatedAt:d.whiteboard.updatedAt});
    const latest:Record<string,BridgeJob>={};(d.jobs||[]).forEach((j:BridgeJob)=>{latest[j.agentId]=j});
    setAgents(prev=>prev.map(a=>{const j=latest[a.id],sc=m[a.id];if(!j&&!sc)return a;
      return {...a,
        task:cleanTask((j&&['queued','claimed','working'].includes(j.status)?j.job:sc?.task)||(String(sc?.status||'').length>12?sc?.status:'')||j?.job||a.task,a.name),
        status:shortStatus(j?.status||sc?.status||a.status,j?.status==='done'?100:sc?.progress),
        progress:j?.status==='done'?100:j?.status==='queued'?0:(sc?.progress??a.progress),
        result:j?.result||a.result,
        url:sc?.url||j?.url||a.url}}))}catch{}};poll();const t=setInterval(poll,3000)
    // A new/focused tab catches up on agents+metrics instantly, not on the next tick.
    const wake=()=>{if(!document.hidden)poll()};addEventListener('focus',wake);document.addEventListener('visibilitychange',wake)
    return ()=>{clearInterval(t);removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake)}},[])
useEffect(()=>{ (window as any).__liveScreens=live },[live])
  useEffect(()=>{ if(selected){setScreenUrl(live[selected.id]?.url||selected.url);setViewMode('muse')} },[selected?.id])
  // No fake ticker: progress only moves when Muse pushes a real screen/job update.

  useEffect(()=>{
    const S=settingsRef.current; const FL=FLOORS[S.floor]||FLOORS.oak
    const sizeScale=(OFFICE_SIZES[S.size]||OFFICE_SIZES.standard).scale
    const hour=new Date().getHours()
    const tod=S.timeOfDay==='auto'?(hour>=6&&hour<17?'day':hour>=17&&hour<20?'sunset':'night'):S.timeOfDay
    const PAL={
      day:{bg:'#9db8cc',fog:'#b9c9d4',top:'#527fa8',mid:'#a9c2d4',low:'#ddd2bd',sun:'#ffffff',sunI:2.2,hemi:1.05,warm:110,exp:1.0,cloud:.5},
      sunset:{bg:'#584b63',fog:'#8a6a72',top:'#35476e',mid:'#b06a5e',low:'#f0b27a',sun:'#ffb37a',sunI:1.65,hemi:.72,warm:150,exp:1.02,cloud:.55},
      night:{bg:'#050b16',fog:'#0a1424',top:'#040a18',mid:'#0d1e38',low:'#16283f',sun:'#9fc4ff',sunI:.38,hemi:.26,warm:135,exp:.94,cloud:.28},
    }[tod as 'day'|'sunset'|'night']
    const weatherFog=S.weather==='rain'?.72:S.weather==='snow'?.8:S.weather==='cloudy'?.88:1
    const mount=mountRef.current!; const scene=new THREE.Scene(); scene.background=new THREE.Color(PAL.bg); scene.fog=new THREE.Fog(PAL.fog,80*weatherFog,320*weatherFog)
    const camera=new THREE.PerspectiveCamera(50,mount.clientWidth/mount.clientHeight,.1,600)
    const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false}); renderer.setSize(mount.clientWidth,mount.clientHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,1.75)); renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();dispatchEvent(new CustomEvent('agent-office-station',{detail:'access'}))}); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap
    renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=PAL.exp; renderer.outputColorSpace=THREE.SRGBColorSpace
    const pmrem=new THREE.PMREMGenerator(renderer); scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture; scene.environmentIntensity=tod==='night'?.3:.55
    mount.appendChild(renderer.domElement)
    let composer:EffectComposer|null=null
    try{composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera))
      // No bloom: it made every lamp/screen/window glitter (James, Dec 25).
      composer.addPass(new SMAAPass(mount.clientWidth,mount.clientHeight));composer.addPass(new OutputPass())}catch{composer=null}
    scene.add(new THREE.HemisphereLight(0xeaf2f8,0x77685a,PAL.hemi)); const warm=new THREE.PointLight(0xffe6c4,PAL.warm,60); warm.position.set(0,9,2); scene.add(warm)
    const sun=new THREE.DirectionalLight(new THREE.Color(PAL.sun),PAL.sunI); sun.position.set(tod==='sunset'?-34:18,tod==='night'?24:30,tod==='sunset'?8:14); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0004; sun.shadow.normalBias=.02; sun.shadow.radius=4; sun.shadow.camera.left=-30;sun.shadow.camera.right=30;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30; scene.add(sun)
    const mat=(c:string,r=.85,m=.08)=>new THREE.MeshStandardMaterial({color:c,roughness:Math.max(r,.55),metalness:Math.min(m,.25),envMapIntensity:.35})
    const box=(w:number,h:number,d:number,c:string,x=0,y=0,z=0,parent:THREE.Object3D=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
    // --- collision: nothing solid can be walked through ---
    const colliders:{x1:number;x2:number;z1:number;z2:number;id?:string}[]=[]
    const circles:{x:number;z:number;r:number}[]=[]
    const solid=(x:number,z:number,w:number,d:number,id?:string)=>{colliders.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,id})}
    const solidCircle=(x:number,z:number,r:number)=>{circles.push({x,z,r})}
    // floor + rugs
    const woodCv=document.createElement('canvas');woodCv.width=512;woodCv.height=512;{const g=woodCv.getContext('2d')!;for(let i=0;i<8;i++){g.fillStyle=i%2?FL.a:FL.b;g.fillRect(0,i*64,512,64);g.strokeStyle=FL.line;g.strokeRect(-2,i*64,516,64);for(let k=0;k<26;k++){g.strokeStyle=`rgba(70,42,18,${.08+Math.random()*.12})`;g.beginPath();const y=i*64+Math.random()*64;g.moveTo(0,y);g.bezierCurveTo(150,y+4,340,y-4,512,y+2);g.stroke()}}}
    const woodTex=new THREE.CanvasTexture(woodCv);woodTex.wrapS=woodTex.wrapT=THREE.RepeatWrapping;woodTex.repeat.set(6,4);woodTex.colorSpace=THREE.SRGBColorSpace;woodTex.anisotropy=renderer.capabilities.getMaxAnisotropy();woodTex.generateMipmaps=true;woodTex.minFilter=THREE.LinearMipmapLinearFilter
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(46*sizeScale,32*sizeScale),new THREE.MeshStandardMaterial({map:woodTex,roughness:.78,metalness:0,envMapIntensity:.25})); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; floor.name='floor'; scene.add(floor)
    // ===== REAL 3D CITY outside the windows — no painting on the wall =====
    {const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
      uniforms:{top:{value:new THREE.Color(PAL.top)},mid:{value:new THREE.Color(PAL.mid)},low:{value:new THREE.Color(PAL.low)},sunDir:{value:new THREE.Vector3(.55,.42,-.72).normalize()}},
      vertexShader:'varying vec3 vW;void main(){vW=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 vW;uniform vec3 top;uniform vec3 mid;uniform vec3 low;uniform vec3 sunDir;
        void main(){float h=clamp(vW.y,0.,1.);vec3 c=mix(low,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.2,.75,h));
        float sd=max(dot(normalize(vW),sunDir),0.);c+=vec3(1.,.86,.55)*pow(sd,220.)*1.6;c+=vec3(1.,.8,.5)*pow(sd,8.)*.22;
        gl_FragColor=vec4(c,1.);}`})
     scene.add(new THREE.Mesh(new THREE.SphereGeometry(420,32,18),skyMat))
     const facade=(kind:number)=>{
       const cv=document.createElement('canvas');cv.width=256;cv.height=512;const g=cv.getContext('2d')!
       const bases=[['#6d8398','#4c6072'],['#a89f92','#7e7668'],['#7d5c4c','#5d4438'],['#454e5a','#313842'],['#7c8b96','#5b6a74'],['#ada08e','#8a7d68']][kind%6]
       const gr=g.createLinearGradient(0,0,256,512);gr.addColorStop(0,bases[0]);gr.addColorStop(1,bases[1]);g.fillStyle=gr;g.fillRect(0,0,256,512)
       const cols=kind%3===0?8:6,rows=16,cw=256/cols,rh=512/rows
       for(let r=0;r<rows;r++){g.fillStyle='rgba(20,26,34,.55)';g.fillRect(0,r*rh,256,3)
         for(let c=0;c<cols;c++){const lit=Math.random()
           const wg=g.createLinearGradient(c*cw,r*rh,(c+1)*cw,(r+1)*rh)
           if(lit>.93){wg.addColorStop(0,'#d9c493');wg.addColorStop(1,'#b08d4f')}
           else{wg.addColorStop(0,lit>.4?'#b9cdd9':'#8299a8');wg.addColorStop(.5,'#5f7686');wg.addColorStop(1,'#3d4f5e')}
           g.fillStyle=wg;g.fillRect(c*cw+5,r*rh+6,cw-10,rh-11)
           g.fillStyle='rgba(255,255,255,.12)';g.fillRect(c*cw+7,r*rh+8,4,rh-15)}}
       const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.repeat.x=-1;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;return tex}
     const facadeMats=[0,1,2,3,4,5].map(k=>new THREE.MeshStandardMaterial({map:facade(k),roughness:.85,metalness:0,envMapIntensity:.25}))
     const roofMat=mat('#4b5563',.9);const acMat=mat('#9aa5b1',.6,.4)
     const beacons:THREE.Mesh[]=[];(window as any).__beacons=beacons
     let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
     const tower=(x:number,z:number,w:number,d:number,h:number)=>{
       const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),facadeMats[Math.floor(rnd()*6)])
       m.position.set(x,h/2,z);scene.add(m)
       const roof=new THREE.Mesh(new THREE.BoxGeometry(w*.96,.5,d*.96),roofMat);roof.position.set(x,h+.25,z);scene.add(roof)
       if(rnd()>.45){const ac=new THREE.Mesh(new THREE.BoxGeometry(w*.34,1.1,d*.3),acMat);ac.position.set(x+(rnd()-.5)*w*.4,h+1,z+(rnd()-.5)*d*.4);scene.add(ac)}
       if(rnd()>.72){const ant=new THREE.Mesh(new THREE.CylinderGeometry(.06,.1,5,6),acMat);ant.position.set(x,h+2.6,z);scene.add(ant)
         const bc=new THREE.Mesh(new THREE.SphereGeometry(.22,10,8),new THREE.MeshBasicMaterial({color:'#b3352c'}));bc.position.set(x,h+5.2,z);bc.userData.phase=rnd()*7;scene.add(bc);beacons.push(bc)}
       if(rnd()>.82){const wt=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.3,2.4,12),mat('#7a5a3a',.85));wt.position.set(x+w*.22,h+1.7,z-d*.18);scene.add(wt)
         const cone=new THREE.Mesh(new THREE.ConeGeometry(1.45,1,12),mat('#54402c',.9));cone.position.set(x+w*.22,h+3.4,z-d*.18);scene.add(cone)}}
     // Proper city grid: streets are streets, buildings sit INSIDE blocks,
     // never over a road. Our office is the ground floor on its own block,
     // front door on the south street. Stack more floors on top to grow.
     const roadMat=mat('#33383f',.96);const walkMat=mat('#9aa0a3',.95);const blockMat=mat('#7e858a',.97)
     const baseGround=new THREE.Mesh(new THREE.PlaneGeometry(640,640),mat('#5f6a5e',1))
     baseGround.rotation.x=-Math.PI/2;baseGround.position.y=-.08;scene.add(baseGround)
     const vRoads=[-200,-144,-88,-32,32,88,144,200] // avenues (run north-south)
     const hRoads=[-144,-88,-32,24,80,136,192]     // streets (run east-west); 24 = our front street
     const flat=(w:number,d:number,x:number,z:number,y:number,m:THREE.Material)=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(w,d),m);q.rotation.x=-Math.PI/2;q.position.set(x,y,z);q.receiveShadow=true;scene.add(q);return q}
     vRoads.forEach(x=>flat(12,560,x,0,.01,roadMat))
     hRoads.forEach(z=>flat(560,12,0,z,.012,roadMat))
     // lane dashes + edge lines
     const dashMat=new THREE.MeshBasicMaterial({color:'#e8d98a'});const edgeMat=new THREE.MeshBasicMaterial({color:'#d7dde2'})
     vRoads.forEach(x=>{for(let z=-260;z<260;z+=8){if(hRoads.some(hz=>Math.abs(z-hz)<9))continue;flat(.32,3.4,x,z,.03,dashMat)}
       flat(.22,560,x-5.4,0,.025,edgeMat);flat(.22,560,x+5.4,0,.025,edgeMat)})
     hRoads.forEach(z=>{for(let x=-260;x<260;x+=8){if(vRoads.some(vx=>Math.abs(x-vx)<9))continue;flat(3.4,.32,x,z,.032,dashMat)}
       flat(560,.22,0,z-5.4,.027,edgeMat);flat(560,.22,0,z+5.4,.027,edgeMat)})
     // crosswalk in front of our street entrance
     for(let cw=0;cw<6;cw++)flat(3.6,.75,-14,19.6+cw*1.75,.04,edgeMat)
     // blocks between roads: sidewalk slab, then buildings inside the slab
     const xEdges=[-226,...vRoads.flatMap(x=>[x-6,x+6]),226]
     const zEdges=[-226,...hRoads.flatMap(z=>[z-6,z+6]),226]
     for(let bi=0;bi<xEdges.length-1;bi+=2)for(let bj=0;bj<zEdges.length-1;bj+=2){
       const x1=xEdges[bi],x2=xEdges[bi+1],z1=zEdges[bj],z2=zEdges[bj+1]
       const bw=x2-x1,bd=z2-z1,cx=(x1+x2)/2,cz=(z1+z2)/2
       if(bw<14||bd<14)continue
       const ours=Math.abs(cx)<30&&cz>-20&&cz<20
       if(ours){ // sidewalk frame around the office footprint only
         flat(bw,2.2,cx,z1+1.1,.02,walkMat);flat(bw,2.2,cx,z2-1.1,.02,walkMat)
         flat(2.2,bd,x1+1.1,cz,.02,walkMat);flat(2.2,bd,x2-1.1,cz,.02,walkMat);continue}
       flat(bw,bd,cx,cz,.02,blockMat)
       const dist=Math.hypot(cx,cz)
       if(dist>250)continue
       const lots=dist<95?2:3
       for(let li=0;li<lots;li++){
         const lx=cx+(li-(lots-1)/2)*(bw/Math.max(lots,1))*.82+(rnd()-.5)*3
         const lz=cz+(rnd()-.5)*Math.max(0,bd-22)*.55
         if(lz<-34&&lz>-88&&Math.abs(lx)<80)continue // north bird/view corridor stays clear
         const w=Math.min(15,bw/lots-5)+rnd()*3,d=11+rnd()*7
         const h=dist<80?16+rnd()*30:22+rnd()*rnd()*72
         tower(lx,lz,w,d,h)}}
     // street trees + lamps along our front street
     for(let tx=-27;tx<=27;tx+=9){if(Math.abs(tx+14)<4)continue
       const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.14,.2,2.2,8),mat('#5d4630',.9));trunk.position.set(tx,1.1,17.4);trunk.castShadow=true;scene.add(trunk)
       const crown=new THREE.Mesh(new THREE.SphereGeometry(.92,14,11),mat('#476b4a',.95));crown.scale.y=1.18;crown.position.set(tx,3.15,17.4);crown.castShadow=true;scene.add(crown)}
     for(let lx=-28;lx<=28;lx+=14){box(.14,4.6,.14,'#2c3846',lx,2.3,17.6)
       const lampHead=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),new THREE.MeshStandardMaterial({color:'#fff3c4',emissive:'#ffd97a',emissiveIntensity:.85}))
       lampHead.position.set(lx,4.75,17.6);scene.add(lampHead)}
     const cars:THREE.Group[]=[];(window as any).__cars=cars
     const carCols=['#e8e8ea','#1f2937','#b91c1c','#1d4ed8','#9ca3af','#f59e0b','#065f46']
     // cars drive IN lanes: front street, back street, both avenues + far grid
     const lanes:{axis:'x'|'z';fixed:number;dir:number}[]=[
       {axis:'x',fixed:21.2,dir:1},{axis:'x',fixed:26.8,dir:-1},
       {axis:'x',fixed:-34.8,dir:1},{axis:'x',fixed:-29.2,dir:-1},
       {axis:'z',fixed:-34.8,dir:1},{axis:'z',fixed:-29.2,dir:-1},
       {axis:'z',fixed:29.2,dir:1},{axis:'z',fixed:34.8,dir:-1},
       {axis:'x',fixed:77.2,dir:1},{axis:'x',fixed:82.8,dir:-1},
       {axis:'z',fixed:85.2,dir:1},{axis:'z',fixed:90.8,dir:-1}]
     for(let ci=0;ci<42;ci++){const car=new THREE.Group()
       const bd=new THREE.Mesh(new THREE.BoxGeometry(1.7,.55,3.9),mat(carCols[ci%7],.32,.6));bd.position.y=.45;car.add(bd)
       const cab=new THREE.Mesh(new THREE.BoxGeometry(1.5,.5,2),mat('#16222e',.15,.7));cab.position.set(0,.92,-.15);car.add(cab)
       ;[-.55,.55].forEach(off=>{const hl=new THREE.Mesh(new THREE.BoxGeometry(.32,.14,.08),new THREE.MeshBasicMaterial({color:'#d8cf9e'}));hl.position.set(off,.45,-1.98);car.add(hl)
         const tl=new THREE.Mesh(new THREE.BoxGeometry(.32,.14,.08),new THREE.MeshBasicMaterial({color:'#a8322a'}));tl.position.set(off,.48,1.98);car.add(tl)})
       const lane=lanes[ci%lanes.length],along=-230+((ci*53)%460)
       if(lane.axis==='x'){car.position.set(along,0,lane.fixed);car.rotation.y=lane.dir>0?-Math.PI/2:Math.PI/2}
       else{car.position.set(lane.fixed,0,along);car.rotation.y=lane.dir>0?Math.PI:0}
       car.userData={speed:(8+((ci*29)%9))*lane.dir,axis:lane.axis};scene.add(car);cars.push(car)}
     for(let mi=0;mi<14;mi++){const a=mi/14*Math.PI*2+.2;const mh=34+((mi*37)%30)
       const mt=new THREE.Mesh(new THREE.ConeGeometry(52+((mi*23)%34),mh,7),new THREE.MeshStandardMaterial({color:'#8496a4',roughness:1,flatShading:true}))
       mt.position.set(Math.sin(a)*300,mh/2-2,Math.cos(a)*300-20);scene.add(mt)
       const cap=new THREE.Mesh(new THREE.ConeGeometry(16,mh*.32,7),new THREE.MeshStandardMaterial({color:'#f4f8fb',roughness:.9,flatShading:true}))
       cap.position.set(mt.position.x,mh-mh*.16-2,mt.position.z);scene.add(cap)}
     const clouds:THREE.Group[]=[];(window as any).__clouds=clouds
     const cloudMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,transparent:true,opacity:S.weather==='clear'?PAL.cloud:.82,emissive:'#e8eef2',emissiveIntensity:.12})
     for(let cli=0;cli<16;cli++){const cl=new THREE.Group();const puffs=5+Math.floor(rnd()*5)
       for(let pf=0;pf<puffs;pf++){const pu=new THREE.Mesh(new THREE.SphereGeometry(3+rnd()*5,14,10),cloudMat)
         pu.scale.y=.42;pu.position.set((pf-puffs/2)*4.2+rnd()*2,rnd()*1.6,rnd()*4-2);cl.add(pu)}
       cl.position.set(-220+rnd()*440,42+rnd()*38,-190+rnd()*300);cl.userData.speed=.5+rnd()*1.1;scene.add(cl);clouds.push(cl)}
    }
    if(tod==='night'){const starGeo=new THREE.BufferGeometry();const sp=new Float32Array(160*3)
      for(let i=0;i<160;i++){const a=Math.random()*Math.PI*2,e=Math.random()*.9+.12,r=390;sp[i*3]=Math.cos(a)*Math.cos(e)*r;sp[i*3+1]=Math.sin(e)*r;sp[i*3+2]=Math.sin(a)*Math.cos(e)*r}
      starGeo.setAttribute('position',new THREE.BufferAttribute(sp,3))
      scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:'#93a7c4',size:.8,sizeAttenuation:false,transparent:true,opacity:.35,fog:false})))
      const moon=new THREE.Mesh(new THREE.SphereGeometry(9,24,18),new THREE.MeshBasicMaterial({color:'#e8eef7',fog:false}));moon.position.set(-150,145,-300);scene.add(moon)}
    if(S.weather==='rain'||S.weather==='snow'){const count=S.weather==='rain'?1800:1200;const pg=new THREE.BufferGeometry();const pp=new Float32Array(count*3)
      for(let i=0;i<count;i++){pp[i*3]=(Math.random()-.5)*150;pp[i*3+1]=Math.random()*45;pp[i*3+2]=(Math.random()-.5)*150}
      pg.setAttribute('position',new THREE.BufferAttribute(pp,3))
      const precip=new THREE.Points(pg,new THREE.PointsMaterial({color:S.weather==='rain'?'#9fc7e8':'#ffffff',size:S.weather==='rain'?.09:.16,transparent:true,opacity:S.weather==='rain'?.55:.9,depthWrite:false}))
      precip.name='precip';scene.add(precip)}
    for(let i=-3;i<=3;i++){if(!S.lamps)break;const lamp=box(3.2,.09,.32,'#fff7e0',i*6,7.6,1);(lamp.material as THREE.MeshStandardMaterial).emissive=new THREE.Color('#ffedb8');(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity=.8;box(.05,1.1,.05,'#334155',i*6-1.2,8.2,1);box(.05,1.1,.05,'#334155',i*6+1.2,8.2,1)}
    // Department clusters: each pod sits on its own team-tinted carpet with a
    // trim border, so Development / Marketing / Sales / Studio read as four
    // clustered departments in the one open office (no glass, no walls).
    TEAMS.forEach(c=>{ if(!S.rugs)return; const [lx,lz]=(LAYOUTS[S.layout]||LAYOUTS.classic).pos[c.name]
      const cx=lx*sizeScale,cz=lz*sizeScale+.55,w=13.6*sizeScale,d=5.9
      const tint=new THREE.Color(c.color).lerp(new THREE.Color('#4b4640'),.78)
      const rug=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color:tint,roughness:1}))
      rug.rotation.x=-Math.PI/2;rug.position.set(cx,.025,cz);rug.receiveShadow=true;scene.add(rug)
      const trimM=new THREE.MeshStandardMaterial({color:c.color,roughness:.55,emissive:new THREE.Color(c.color),emissiveIntensity:.22})
      ;[[w,.09,cx,cz-d/2],[w,.09,cx,cz+d/2],[.09,d,cx-w/2,cz],[.09,d,cx+w/2,cz]].forEach(([bw,bd,bx,bz])=>{
        const trim=new THREE.Mesh(new THREE.BoxGeometry(bw,.035,bd),trimM);trim.position.set(bx,.04,bz);scene.add(trim)}) })
    // Solid painted walls with real window openings — not all glass.
    // Sill + tall header + solid piers carry the paint, logo, and pictures;
    // glass panes sit between the piers so you still see the city.
    const glassMat2=new THREE.MeshPhysicalMaterial({color:'#cfe0ea',transparent:true,opacity:.10,roughness:.35,metalness:0,envMapIntensity:.35,side:THREE.DoubleSide})
    const windowWall=(cx:number,cz:number,len:number,ry:number)=>{
      const g=new THREE.Group();g.position.set(cx,0,cz);g.rotation.y=ry;scene.add(g)
      const wallMat=mat(S.wall,.82)
      const sill=new THREE.Mesh(new THREE.BoxGeometry(len,1.0,.44),wallMat);sill.position.y=.5;sill.castShadow=sill.receiveShadow=true;g.add(sill)
      const sillTop=new THREE.Mesh(new THREE.BoxGeometry(len,.09,.58),mat(S.desk,.45,.1));sillTop.position.y=1.04;g.add(sillTop)
      const header=new THREE.Mesh(new THREE.BoxGeometry(len,2.05,.44),wallMat);header.position.y=6.82;header.castShadow=true;g.add(header)
      const trim=new THREE.Mesh(new THREE.BoxGeometry(len,.13,.52),mat(S.accent,.5,.2));trim.position.y=5.74;g.add(trim)
      const base=new THREE.Mesh(new THREE.BoxGeometry(len,.22,.5),mat('#2c3846',.6,.2));base.position.y=.11;g.add(base)
      const seg=7.67,n=Math.max(2,Math.round(len/seg)),step=len/n
      for(let i=0;i<=n;i++){const pier=new THREE.Mesh(new THREE.BoxGeometry(2.35,4.75,.44),wallMat)
        pier.position.set(-len/2+i*step,3.38,0);pier.castShadow=pier.receiveShadow=true;g.add(pier)}
      for(let i=0;i<n;i++){const px=-len/2+(i+.5)*step,pw=step-2.35
        const pane=new THREE.Mesh(new THREE.PlaneGeometry(pw,4.75),glassMat2);pane.position.set(px,3.38,0);g.add(pane)
        const mull=new THREE.Mesh(new THREE.BoxGeometry(.12,4.75,.16),mat('#2c3846',.4,.55));mull.position.set(px,3.38,0);g.add(mull)
        const rail=new THREE.Mesh(new THREE.BoxGeometry(pw,.11,.15),mat('#2c3846',.4,.55));rail.position.set(px,3.38,0);g.add(rail)}
      return g}
    ;(window as any).__walls=[
      {g:windowWall(0,-16*sizeScale,46*sizeScale,0),axis:'z',at:-16*sizeScale,inside:1},     // north
      {g:windowWall(-23*sizeScale,0,32*sizeScale,Math.PI/2),axis:'x',at:-23*sizeScale,inside:1}, // west
      {g:windowWall(23*sizeScale,0,32*sizeScale,Math.PI/2),axis:'x',at:23*sizeScale,inside:-1},  // east
      {g:windowWall(0,16*sizeScale,46*sizeScale,0),axis:'z',at:16*sizeScale,inside:-1},     // south (street front)
    ]
    // ground-floor slab + sidewalk apron: this office sits ON the street
    box(47.2*sizeScale,.28,33.2*sizeScale,'#8b9299',0,-.15,0)
    {const apron=new THREE.Mesh(new THREE.PlaneGeometry(52,4.6),mat('#a8adb0',.95));apron.rotation.x=-Math.PI/2;apron.position.set(0,.035,18.3);apron.receiveShadow=true;scene.add(apron)}
    // corner columns
    ;[[-23,-16],[23,-16],[-23,16],[23,16]].forEach(([x,z])=>box(.55,7.9,.55,S.wall,x*sizeScale,3.95,z*sizeScale))
    // office sign (renameable)
    const signCanvas=document.createElement('canvas'); signCanvas.width=1024; signCanvas.height=128
    const signTex=new THREE.CanvasTexture(signCanvas)
    const drawSign=(name:string)=>{const g=signCanvas.getContext('2d')!;g.fillStyle='#0f1c2e';g.fillRect(0,0,1024,128);g.strokeStyle='#38bdf8';g.lineWidth=6;g.strokeRect(6,6,1012,116);g.fillStyle='#e0f2fe';g.font='bold 58px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(name.toUpperCase(),512,66);signTex.needsUpdate=true}
    drawSign("Captain's Office")
    const logoCanvas=document.createElement('canvas');logoCanvas.width=1400;logoCanvas.height=170
    {const g=logoCanvas.getContext('2d')!
     const bg=S.signStyle==='light'?'#f4efe4':S.signStyle==='accent'?S.accent:'#101c2a'
     const fg=S.signStyle==='light'?'#17222e':'#ffffff'
     g.fillStyle=bg;g.beginPath();g.roundRect(6,6,1388,158,26);g.fill()
     g.strokeStyle=S.accent;g.lineWidth=7;g.stroke()
     g.font='900 88px system-ui';g.textAlign='center';g.textBaseline='middle'
     g.fillStyle=fg;g.fillText(((window as any).__floorLogo||'MY AGENT OFFICE').toUpperCase().slice(0,34),700,88)
     const logoImgSrc=(window as any).__floorLogoImage
     if(logoImgSrc){const img=new Image();img.onload=()=>{g.fillStyle=bg;g.beginPath();g.roundRect(6,6,1388,158,26);g.fill();g.strokeStyle=S.accent;g.lineWidth=7;g.stroke();const scale=Math.min(1320/img.width,138/img.height);const w=img.width*scale,h=img.height*scale;g.drawImage(img,(1400-w)/2,(170-h)/2,w,h);const m=(logoSign.material as any).map;if(m)m.needsUpdate=true};img.src=logoImgSrc}}
    const logoSign=new THREE.Mesh(new THREE.PlaneGeometry(16.5,2.0),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(logoCanvas),transparent:true}))
    box(17.1,2.5,.18,'#0b1220',0,6.82,-15.86);logoSign.position.set(0,6.82,-15.72);scene.add(logoSign)
    // same business sign outside, over the street entrance
    const extSign=new THREE.Mesh(new THREE.PlaneGeometry(10.5,1.28),new THREE.MeshBasicMaterial({map:logoSign.material.map,transparent:true}))
    extSign.position.set(-14,5.15,16.28);scene.add(extSign)
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(11,1.38),new THREE.MeshBasicMaterial({map:signTex})); sign.position.set(0,6.15,-9.5); scene.add(sign); box(.05,1.1,.05,'#334155',-4.6,7.35,-9.5); box(.05,1.1,.05,'#334155',4.6,7.35,-9.5)
    // team signs
    const label=(text:string,color:string,scale=1)=>{const cv=document.createElement('canvas');cv.width=512;cv.height=96;const g=cv.getContext('2d')!;g.fillStyle='rgba(16,24,34,.82)';g.beginPath();g.roundRect(4,4,504,88,18);g.fill();g.strokeStyle=color;g.lineWidth=4;g.stroke();g.fillStyle='#f1f5f9';g.font='bold 40px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true}));s.scale.set(4.6*scale,.86*scale,1);return s}
    // --- high-end set dressing: beams, pendants, art, clock, shelf, dust ---
    ;[-14,0,14].forEach(px=>{[-4,6].forEach(pz=>{
      box(.04,1.4,.04,'#1f2937',px,7.6,pz)
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(.17,14,12),new THREE.MeshStandardMaterial({color:'#fff3c4',emissive:'#ffd97a',emissiveIntensity:1.05}))
      bulb.position.set(px,6.85,pz);scene.add(bulb)
})})
    // Framed pictures: every one a DIFFERENT scene, and they only hang on
    // solid wall piers where there is NO screen or station (James, Dec 26:
    // a city picture was sitting over the Analytics screen). The TV (west)
    // and Analytics (east) wall screens span z 0.5..9.1, the blog board
    // covers the south-west, coffee/access/elevator/entrance cover the rest
    // of the south, and cabinets/MCP/logo cover most of the north — so the
    // only clear piers are north x -7.67 & 15.33, west/east z -8, and
    // south x 15.33. No picture behind or over any screen, ever.
    const art=(x:number,z:number,ry:number,c1:string,c2:string,variant=0)=>{const cv=document.createElement('canvas');cv.width=256;cv.height=320;const g=cv.getContext('2d')!
      const sky=(top:string,mid:string,bot:string)=>{const gr=g.createLinearGradient(0,0,0,320);gr.addColorStop(0,top);gr.addColorStop(.6,mid);gr.addColorStop(1,bot);g.fillStyle=gr;g.fillRect(0,0,256,320)}
      const buildings=(base:number,seed:number,lit:boolean)=>{for(let b=0;b<9;b++){const bw=22+((b*29+seed*17)%18),bh=70+((b*53+seed*37)%125)
        g.fillStyle=b%2?c1:c2;g.fillRect(b*29,base-bh,bw,bh)
        g.fillStyle=lit?'rgba(255,220,130,.95)':'rgba(255,244,200,.55)'
        for(let wy=0;wy<7;wy++)for(let wx=0;wx<3;wx++)if((b+wy+wx+seed)%3)g.fillRect(b*29+4+wx*7,base-bh+10+wy*17,4,6)}}
      if(S.artStyle==='abstract'){const pal=[c1,c2,'#d97706','#334155','#7c3aed']
        g.fillStyle=['#ece5d8','#e8e2d4','#efe9dc','#e6e0d2','#ece7da'][variant%5];g.fillRect(0,0,256,320)
        if(variant%5===0)pal.forEach((cc,i)=>{g.fillStyle=cc;g.globalAlpha=.82;g.beginPath();g.arc(52+i*40,84+((i*67)%150),46-i*6,0,7);g.fill()})
        else if(variant%5===1)pal.forEach((cc,i)=>{g.strokeStyle=cc;g.lineWidth=20;g.globalAlpha=.85;g.beginPath();g.arc(128,330,54+i*42,Math.PI,0);g.stroke()})
        else if(variant%5===2)pal.forEach((cc,i)=>{g.fillStyle=cc;g.globalAlpha=.85;g.beginPath();g.moveTo(18+i*46,286);g.lineTo(58+i*46,58+((i*41)%80));g.lineTo(98+i*46,286);g.closePath();g.fill()})
        else if(variant%5===3)pal.forEach((cc,i)=>{g.strokeStyle=cc;g.lineWidth=15;g.globalAlpha=.85;g.beginPath();for(let px=0;px<=256;px+=8)g.lineTo(px,58+i*52+Math.sin(px/34+i)*17);g.stroke()})
        else for(let gy=0;gy<5;gy++)for(let gx=0;gx<4;gx++){g.fillStyle=pal[(gx+gy*2)%5];g.globalAlpha=.82;g.fillRect(18+gx*58,24+gy*58,44,44)}
        g.globalAlpha=1}
      else if(S.artStyle==='botanical'){g.fillStyle=['#eef0e4','#f0ead9','#e7efe6','#f2ecdf','#e9f0e8'][variant%5];g.fillRect(0,0,256,320)
        g.fillStyle=['#e8c476','#d97706','#a7c4a0','#c98a5a','#e5d9a8'][variant%5];g.beginPath();g.arc(52+variant*38,62,30,0,7);g.fill()
        const stems=6+variant%4
        for(let lf=0;lf<stems;lf++){const lx=30+lf*(196/Math.max(1,stems-1)),bend=(variant%2?1:-1)*(14+lf*3),top=52+((lf*41+variant*29)%76)
          g.strokeStyle='#3f6b45';g.lineWidth=5;g.beginPath();g.moveTo(lx,320);g.quadraticCurveTo(lx+bend,190,lx-bend/2,top);g.stroke()
          g.fillStyle=lf%2?c1:c2;g.beginPath();g.ellipse(lx-bend/2,top,14+variant*2,30+((lf*13)%16),bend/36,0,7);g.fill()
          g.beginPath();g.ellipse(lx+bend/2,top+64,11,22,-bend/30,0,7);g.fill()}}
      else if(variant%5===0){ // dawn skyline
        sky('#9fc3dd','#e8d9b8','#c9a877');g.fillStyle='rgba(255,244,200,.95)';g.beginPath();g.arc(66,74,30,0,7);g.fill()
        g.fillStyle='rgba(255,255,255,.75)';[40,150,205].forEach((cx,i)=>{g.beginPath();g.ellipse(cx,52+i*30,34,11,0,0,7);g.fill()})
        buildings(320,1,false)}
      else if(variant%5===1){ // night skyline, moon + lit windows
        sky('#0b1a33','#1c3355','#2c4568');g.fillStyle='#f4ecd8';g.beginPath();g.arc(196,60,26,0,7);g.fill()
        g.fillStyle='#16294a';g.beginPath();g.arc(184,52,23,0,7);g.fill()
        g.fillStyle='rgba(255,255,255,.9)';for(let st=0;st<42;st++)g.fillRect((st*53)%250,(st*37)%150,2.4,2.4)
        buildings(320,4,true)}
      else if(variant%5===2){ // river bridge at sunset
        sky('#7d6a9e','#e09a6c','#f2c184');g.fillStyle='rgba(255,226,170,.95)';g.beginPath();g.arc(128,168,34,0,7);g.fill()
        g.fillStyle=c2;g.globalAlpha=.65;for(let b=0;b<7;b++)g.fillRect(b*38,196-((b*43)%54),28,54+((b*43)%54));g.globalAlpha=1
        g.fillStyle='#274b63';g.fillRect(0,238,256,82)
        g.strokeStyle='rgba(242,193,132,.8)';g.lineWidth=4;for(let r=0;r<5;r++){g.beginPath();g.moveTo(24+r*14,254+r*14);g.lineTo(150+r*16,254+r*14);g.stroke()}
        g.fillStyle='#1e2c3a';g.fillRect(0,226,256,12);[52,196].forEach(tx=>g.fillRect(tx,116,13,122))
        g.strokeStyle='#1e2c3a';g.lineWidth=4;g.beginPath();g.moveTo(0,196);g.quadraticCurveTo(58,118,124,196);g.quadraticCurveTo(196,118,256,196);g.stroke()
        g.lineWidth=2;for(let cbl=0;cbl<9;cbl++){g.beginPath();g.moveTo(14+cbl*29,196-Math.sin(cbl/8*Math.PI)*34);g.lineTo(14+cbl*29,226);g.stroke()}}
      else if(variant%5===3){ // mountains over a small town
        sky('#a9c8de','#dfe8dd','#e8dfc4');g.fillStyle='rgba(255,244,200,.95)';g.beginPath();g.arc(210,56,24,0,7);g.fill()
        ;[[0,196,96,64],[72,210,150,44],[150,198,256,72]].forEach(([x1,y1,x2,y2],i)=>{g.fillStyle=i%2?c1:c2;g.beginPath();g.moveTo(x1,238);g.lineTo((x1+x2)/2,y2);g.lineTo(x2,238);g.closePath();g.fill()
          g.fillStyle='rgba(255,255,255,.92)';g.beginPath();g.moveTo((x1+x2)/2-17,y2+30);g.lineTo((x1+x2)/2,y2);g.lineTo((x1+x2)/2+17,y2+30);g.lineTo((x1+x2)/2+6,y2+22);g.lineTo((x1+x2)/2,y2+30);g.lineTo((x1+x2)/2-7,y2+21);g.closePath();g.fill()})
        g.fillStyle='#5d7a52';g.fillRect(0,238,256,82)
        for(let hs=0;hs<6;hs++){const hx=10+hs*42;g.fillStyle=['#e8dcc4','#d9c6a8','#efe6d2'][hs%3];g.fillRect(hx,272,32,30)
          g.fillStyle=['#8a4a3a','#6b4a3a','#7c3a4a'][hs%3];g.beginPath();g.moveTo(hx-3,272);g.lineTo(hx+16,254);g.lineTo(hx+35,272);g.closePath();g.fill()
          g.fillStyle='rgba(255,220,130,.95)';g.fillRect(hx+7,282,7,9);g.fillRect(hx+19,282,7,9)}}
      else{ // harbor with sailboats
        sky('#8fb6cc','#eac9a0','#f0b98a');g.fillStyle='rgba(255,232,180,.95)';g.beginPath();g.arc(52,64,26,0,7);g.fill()
        g.fillStyle=c2;g.globalAlpha=.55;for(let b=0;b<5;b++)g.fillRect(150+b*22,150-((b*47)%70),17,70+((b*47)%70));g.globalAlpha=1
        g.fillStyle='#2c5a74';g.fillRect(0,208,256,112)
        g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=3;for(let r=0;r<6;r++){g.beginPath();g.moveTo((r*41)%180,228+r*15);g.lineTo(70+(r*41)%180,228+r*15);g.stroke()}
        ;[[58,238,1],[138,262,.78],[196,232,.6]].forEach(([bx,by,bs])=>{g.fillStyle='#f4efe2';g.beginPath();g.moveTo(bx,by-64*bs);g.lineTo(bx,by-6);g.lineTo(bx+34*bs,by-6);g.closePath();g.fill()
          g.fillStyle=c1;g.beginPath();g.moveTo(bx-4,by-52*bs);g.lineTo(bx-4,by-6);g.lineTo(bx-28*bs,by-6);g.closePath();g.fill()
          g.fillStyle='#3a2c22';g.beginPath();g.moveTo(bx-34*bs,by);g.lineTo(bx+40*bs,by);g.lineTo(bx+28*bs,by+13*bs);g.lineTo(bx-22*bs,by+13*bs);g.closePath();g.fill()})}
      const frameCol=['#2a2118','#1f2937','#4a3520','#2e2a24','#3a2c1c'][variant%5]
      const f=new THREE.Mesh(new THREE.BoxGeometry(1.7,2.15,.09),mat(frameCol,.4,.25));f.position.set(x,3.35,z);f.rotation.y=ry;f.castShadow=true;scene.add(f)
      const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8
      const cvMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.95),new THREE.MeshBasicMaterial({map:tex}))
      cvMesh.position.set(x+Math.sin(ry)*.06,3.35,z+Math.cos(ry)*.06);cvMesh.rotation.y=ry;scene.add(cvMesh)}
    if(S.art){ // five different pictures, clear piers only — never on a screen
      art(-7.67*sizeScale,-15.68*sizeScale,0,'#3d5a73','#22364a',0)              // north, dawn skyline
      art(15.33*sizeScale,-15.68*sizeScale,0,'#2c4568','#16294a',1)              // north, night skyline
      art(-22.68*sizeScale,-8*sizeScale,Math.PI/2,'#46655a','#24382f',2)         // west, river bridge (north of TV)
      art(22.68*sizeScale,-8*sizeScale,-Math.PI/2,'#5a6e7a','#33454f',3)         // east, mountains + town (north of Analytics)
      if(sizeScale<1.2)art(15.33*sizeScale,15.68*sizeScale,Math.PI,'#71563a','#3d2c1c',4)} // south, harbor (clear of blog/coffee/access/elevator)
    // wall clock in captain office
    // bookshelf + trophies in captain office
    box(3.6,3.4,.5,'#4a2e18',-19.6,1.7,-15.4); solid(-19.6,-15.4,3.8,.9)
    for(let sh=0;sh<4;sh++){box(3.3,.08,.44,'#6d4525',-19.6,.55+sh*.82,-15.35)
      for(let bk=0;bk<9;bk++){const bc=['#dc2626','#2563eb','#059669','#d97706','#7c3aed','#db2777'][bk%6]
        box(.2,.55+((bk*7+sh)%3)*.09,.3,bc,-20.95+bk*.32,.86+sh*.82,-15.35)}}
    ;[-2.25,-1.62].forEach((tx,ti)=>{const cup=new THREE.Mesh(new THREE.CylinderGeometry(.2,.12,.42,14),new THREE.MeshStandardMaterial({color:'#fbbf24',roughness:.22,metalness:.9,envMapIntensity:1.2}))
      cup.position.set(tx,1.36,-12.95);cup.castShadow=true;scene.add(cup);box(.3,.08,.3,'#78350f',tx,1.17,-12.95)})
    // No dust motes: floating particles read as glitter (James, Dec 25).

    // screen textures per agent
    const screens=new Map<string,{cv:HTMLCanvasElement;tex:THREE.CanvasTexture}>()
    const drawScreen=(a:Agent,tick:number)=>{let s=screens.get(a.id); if(!s){const cv=document.createElement('canvas');cv.width=512;cv.height=320;s={cv,tex:new THREE.CanvasTexture(cv)};screens.set(a.id,s)}
      const g=s.cv.getContext('2d')!; const liveScr=(window as any).__liveScreens?.[a.id]
      if(liveScr?.screenshot){ // actual Muse screen on the 3D monitor
        const cache=(window as any).__shotCache||((window as any).__shotCache={})
        if(cache[a.id]?.at!==liveScr.updatedAt){const img=new Image();img.onload=()=>{cache[a.id]={at:liveScr.updatedAt,img}};img.src=liveScr.screenshot}
        const img=cache[a.id]?.img
        g.fillStyle='#0b1526';g.fillRect(0,0,512,320)
        if(img){const sc=Math.max(512/img.width,320/img.height);g.drawImage(img,(512-img.width*sc)/2,(320-img.height*sc)/2,img.width*sc,img.height*sc)}
        g.fillStyle='rgba(6,12,22,.82)';g.fillRect(0,282,512,38);g.fillStyle='#34d399';g.font='bold 17px system-ui'
        g.fillText('● LIVE — '+a.name+' · '+a.status+' · '+a.progress+'%',14,306);s.tex.needsUpdate=true;return s.tex}
      // Own live activity/code screen per agent — real job data, never a
      // stale homepage. Screenshot above replaces this when Muse pushes one.
      g.fillStyle='#050b14';g.fillRect(0,0,512,320)
      g.fillStyle=a.color;g.fillRect(0,0,512,6)
      g.fillStyle='#0f2233';g.fillRect(0,6,512,34)
      g.fillStyle='#7dd3fc';g.font='bold 16px ui-monospace,monospace'
      g.fillText('● '+a.name.toLowerCase()+'@'+a.team.toLowerCase()+' — live activity',16,29)
      g.fillStyle=a.status==='idle'?'#94a3b8':'#34d399';g.font='bold 20px ui-monospace,monospace'
      g.fillText('$ '+(a.status==='idle'?'ready — standing by':a.status+' · '+a.progress+'%'),16,72)
      g.fillStyle='#e2e8f0';g.font='16px ui-monospace,monospace';wrap(g,'> '+a.task,16,104,480,22)
      g.fillStyle='#64748b';g.font='14px ui-monospace,monospace'
      wrap(g,'standing: '+a.standing,16,214,480,19)
      g.fillStyle='#1e293b';g.fillRect(16,282,480,12);g.fillStyle=a.color;g.fillRect(16,282,480*Math.max(0,Math.min(100,a.progress))/100,12)
      g.fillStyle='#94a3b8';g.font='13px ui-monospace,monospace'
      g.fillText(((liveScr?.url||a.app||'').replace('https://','')).slice(0,54),16,314)
      s.tex.needsUpdate=true; return s.tex}
    function wrap(g:CanvasRenderingContext2D,text:string,x:number,y:number,max:number,lh:number){const words=text.split(' ');let line='';for(const w of words){if(g.measureText(line+w).width>max){g.fillText(line,x,y);y+=lh;line=''}line+=w+' '}g.fillText(line,x,y)}

    const hitMeshes:THREE.Object3D[]=[]; const arms:THREE.Object3D[]=[]
    // --- clickable office stations: TV/ads, analytics, MCP, files, whiteboard, access ---
    const stationHit=(station:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{const hit=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({visible:false}));hit.position.set(x,y,z);hit.userData.station=station;scene.add(hit);hitMeshes.push(hit);return hit}
    const boardTex=(title:string,sub:string,accent:string,rows:string[],chart=false)=>{const cv=document.createElement('canvas');cv.width=1024;cv.height=576;const g=cv.getContext('2d')!;
      const gr=g.createLinearGradient(0,0,1024,576);gr.addColorStop(0,'#071426');gr.addColorStop(1,'#102a44');g.fillStyle=gr;g.fillRect(0,0,1024,576);
      g.fillStyle=accent;g.fillRect(0,0,1024,14);g.fillStyle='#fff';g.font='900 58px system-ui';g.fillText(title,48,92);g.fillStyle='#a9c6e2';g.font='500 30px system-ui';g.fillText(sub,50,140);
      if(chart){g.strokeStyle='rgba(255,255,255,.16)';g.lineWidth=2;for(let i=0;i<5;i++){g.beginPath();g.moveTo(70,210+i*70);g.lineTo(950,210+i*70);g.stroke()}
        const pts=[300,390,350,470,430,560,640,610,730,820];g.strokeStyle=accent;g.lineWidth=10;g.lineJoin='round';g.beginPath();pts.forEach((v,i)=>{const x=80+i*96,y=520-(v-250)*.48;i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
        g.fillStyle=accent;pts.forEach((v,i)=>{g.beginPath();g.arc(80+i*96,520-(v-250)*.48,10,0,7);g.fill()})}
      else rows.forEach((r,i)=>{g.fillStyle=i%2?'rgba(255,255,255,.07)':'rgba(255,255,255,.13)';g.beginPath();g.roundRect(48,182+i*82,928,62,14);g.fill();g.fillStyle='#eaf4ff';g.font='700 31px system-ui';g.fillText(r,76,224+i*82);g.fillStyle=accent;g.beginPath();g.arc(930,213+i*82,13,0,7);g.fill()});
      const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;return tx}
    const wallScreen=(station:string,x:number,z:number,ry:number,tex:THREE.Texture,labelText:string,color:string)=>{
      const grp=new THREE.Group();grp.position.set(x,3.15,z);grp.rotation.y=ry;scene.add(grp);
      const frame=new THREE.Mesh(new THREE.BoxGeometry(8.6,4.9,.28),mat('#0b1220',.35,.35));frame.castShadow=true;grp.add(frame);
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(8.15,4.45),new THREE.MeshBasicMaterial({map:tex}));scr.position.z=.16;grp.add(scr);
      const glow=new THREE.PointLight(new THREE.Color(color),10,13);glow.position.set(0,0,1.4);grp.add(glow);
      const lb=label(labelText,color,.82);lb.position.set(x,6.05,z);scene.add(lb);stationHit(station,x,3.15,z,ry?1.2:8.8,5,ry?8.8:1.2);return grp}
    wallScreen('tv',-21.15*sizeScale,4.8,Math.PI/2,boardTex('BARCRAWLING.APP ADS','Click — opens the real Ads Manager','#ec4899',['Real Meta Ads Manager only','No fake screen on this wall','No spend without Captain approval']),'📺 BARCRAWLING ADS','#f59e0b')
    wallScreen('analytics',21.15*sizeScale,4.8,-Math.PI/2,isOwner?boardTex('ANALYTICS','BarCrawling.app GA4 G-L7NL1SZQ20','#22c55e',['Measurement G-L7NL1SZQ20','Tag Manager GTM-N44JJHVC','Click for live report']):boardTex('ANALYTICS','Your Google Analytics','#22c55e',['Connect your Google account','Live numbers land here','Click to connect']),'📈 ANALYTICS','#22c55e')
    // MCP rack beside captain
    {const x=9.2*sizeScale,z=-13.6*sizeScale;box(2.5,4.6,1.1,'#111827',x,2.3,z);solid(x,z,2.5,1.1);
     for(let i=0;i<6;i++){box(2.05,.5,.08,i%2?'#1e293b':'#0f2a44',x,.75+i*.68,z+.58);
       [-.78,-.45,-.12,.22,.55,.82].forEach((dx,j)=>{const led=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshBasicMaterial({color:j%3?'#22d3ee':'#4ade80'}));led.position.set(x+dx,.75+i*.68,z+.65);scene.add(led)})}
     const lb=label('🔌 MCP HUB','#22d3ee',.82);lb.position.set(x,5.25,z);scene.add(lb);stationHit('mcp',x,2.3,z,3,5,1.8)}
    // filing cabinets NW
    {for(let i=0;i<4;i++){const x=(-18.4+i*1.55)*sizeScale,z=-14.15*sizeScale;box(1.35,3.5,1.0,i%2?'#475569':'#52657c',x,1.75,z);solid(x,z,1.35,1);
       for(let d=0;d<4;d++){box(1.08,.62,.06,'#64748b',x,.62+d*.78,z+.53);box(.42,.07,.08,'#e2e8f0',x,.62+d*.78,z+.59)}}
     const lb=label('🗄️ DOCUMENTS','#fbbf24',.82);lb.position.set(-16.1*sizeScale,4.15,-14.15*sizeScale);scene.add(lb);stationHit('files',-16.1*sizeScale,1.8,-14.15*sizeScale,6.6,3.8,1.8)}
    // MEETING SCREEN — the old team-whiteboard board IS the meeting screen now.
    // One screen only (the extra board at the head of the table is gone).
    // Moved back a little (z 10.9 -> 11.6) so people have room to sit at the
    // table and still walk around either side to coffee + donuts behind it.
    // Share your screen / present a report / team whiteboard are all features
    // ON this screen — click it to open the meeting.
    {const x=0,z=11.6*sizeScale;box(7.9,4.0,.24,'#0b1220',x,2.5,z);box(8.15,.22,.32,'#334155',x,4.6,z);box(8.15,.22,.32,'#334155',x,.42,z);
     [-3.55,3.55].forEach(dx=>box(.18,1.1,.18,'#334155',x+dx,.55,z));solid(x,z,7.9,.55);
     const msCv=document.createElement('canvas');msCv.width=1024;msCv.height=512
     const msTex=new THREE.CanvasTexture(msCv);msTex.colorSpace=THREE.SRGBColorSpace;msTex.anisotropy=8
     const drawMeetingScreen=()=>{const g=msCv.getContext('2d')!;const shared=(window as any).__meetingShared
       const live=shared&&shared.type!=='none'
       const gr=g.createLinearGradient(0,0,1024,512);gr.addColorStop(0,'#071426');gr.addColorStop(1,'#12365c');g.fillStyle=gr;g.fillRect(0,0,1024,512)
       g.fillStyle='#38bdf8';g.fillRect(0,0,1024,14)
       g.fillStyle='#fff';g.font='900 62px system-ui';g.fillText(live?'SHARED SCREEN':'MEETING SCREEN',52,98)
       g.fillStyle='#a9c6e2';g.font='500 34px system-ui'
       g.fillText((live?String(shared.title||'Live presentation'):'Invite people by email — they land here.').slice(0,48),54,166)
       g.fillText((live?'Click to watch, present, or request control.':'Mic talk · walk or sit · watch together.').slice(0,52),54,220)
       g.fillStyle=live?'#34d399':'#fbbf24';g.beginPath();g.arc(84,292,20,0,7);g.fill()
       g.fillStyle='#eaf4ff';g.font='800 36px system-ui';g.fillText(live?'LIVE — click to open':'Click to start / join meeting',124,306)
       ;[['🖥️ Share your screen','#38bdf8'],['🧑‍🤝‍🧑 Team whiteboard','#60a5fa'],['📊 Present a report','#34d399']].forEach(([t,c],i)=>{
         g.fillStyle='rgba(255,255,255,.10)';g.beginPath();g.roundRect(52+i*318,360,296,86,18);g.fill()
         g.fillStyle=c as string;g.fillRect(52+i*318,360,296,8)
         g.fillStyle='#eaf4ff';g.font='800 27px system-ui';g.fillText(t as string,74+i*318,416)})
       msTex.needsUpdate=true}
     drawMeetingScreen();(window as any).__drawMeetingScreen=drawMeetingScreen
     const face=new THREE.Mesh(new THREE.PlaneGeometry(7.55,3.65),new THREE.MeshBasicMaterial({map:msTex}));face.position.set(x,2.5,z-.14);face.rotation.y=Math.PI;scene.add(face);
     const glow=new THREE.PointLight(new THREE.Color('#38bdf8'),9,13);glow.position.set(x,2.8,z-1.6);scene.add(glow);
     const lb=label('🖥️ MEETING SCREEN — CLICK','#38bdf8',.82);lb.position.set(x,5.3,z);scene.add(lb);stationHit('meeting',x,2.5,z,8.2,4.4,1.4)}
    // Spotify speaker stack by the lounge
    {const x=-19.6*sizeScale,z=9.8*sizeScale;box(1.5,3.4,1.2,'#111827',x,1.7,z);solid(x,z,1.5,1.2);
     [.85,1.85,2.85].forEach((y,i)=>{const cone=new THREE.Mesh(new THREE.CylinderGeometry(.42-i*.07,.3-i*.05,.18,24),mat('#1db954',.4,.2));cone.rotation.z=Math.PI/2;cone.position.set(x+.78,y,z);scene.add(cone);
       const ring=new THREE.Mesh(new THREE.TorusGeometry(.45-i*.07,.045,10,28),new THREE.MeshBasicMaterial({color:'#1db954'}));ring.rotation.y=Math.PI/2;ring.position.set(x+.88,y,z);scene.add(ring)});
     const lb=label('🎵 SPOTIFY','#1db954',.8);lb.position.set(x,4.05,z);scene.add(lb);stationHit('spotify',x,1.7,z,2.2,3.8,2)}
    // BARCRAWLING BLOG — a real blog board for this office's project only.
    // No portal ring, no other businesses/domains (James, Dec 26).
    {const x=-8.8*sizeScale,z=14.35*sizeScale;solid(x,z,5.6,.6);
     box(5.9,4.3,.24,'#0b1220',x,2.55,z);box(6.15,.22,.32,'#ec4899',x,4.82,z);box(6.15,.22,.32,'#334155',x,.32,z);
     [-2.6,2.6].forEach(dx=>box(.18,1.0,.18,'#334155',x+dx,.5,z));
     const blogTex=isOwner?boardTex('🍸 BarCrawling.app BLOG','Going out, better — click to read & write','#ec4899',
       ['vs Eventbrite: the complete comparison','Sell tickets online, keep every buyer','POS integrations & digital tabs for bars','The bar crawl social feed','barcrawling.app/blog'])
       :boardTex('✍️ YOUR BLOG','Your posts, your voice','#ec4899',['Connect your blog','Draft with your copywriter','Nothing publishes without you']);
     const face=new THREE.Mesh(new THREE.PlaneGeometry(5.55,3.95),new THREE.MeshBasicMaterial({map:blogTex}));
     face.position.set(x,2.55,z-.14);face.rotation.y=Math.PI;scene.add(face);
     const blogLight=new THREE.PointLight(new THREE.Color('#ec4899'),10,12);blogLight.position.set(x,2.6,z-1.4);scene.add(blogLight)
     const lb=label(isOwner?'✍️ BARCRAWLING BLOG — CLICK':'✍️ YOUR BLOG — CLICK','#ec4899',.82);lb.position.set(x,5.5,z);scene.add(lb);stationHit('blog',x,2.55,z,6.2,4.8,1.4)}
    // access-all kiosk
    {const x=8.6*sizeScale,z=13.1*sizeScale;box(1.5,2.5,.55,'#111827',x,1.25,z);solid(x,z,1.5,.7);
     const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.75),new THREE.MeshBasicMaterial({map:boardTex('ACCESS','All systems','#38bdf8',['Ads','Analytics','MCP','Files'])}));scr.position.set(x,1.55,z-.3);scr.rotation.y=Math.PI;scene.add(scr);
     const lb=label('🧭 ACCESS ALL','#38bdf8',.75);lb.position.set(x,3.25,z);scene.add(lb);stationHit('access',x,1.4,z,2,3,1.4)}

    // --- REAL HUMANS: detailed people, every agent a different person ---
    // skin, hair, hairstyle, shirt, jacket, pants, glasses, beard per person.
    type Look={skin:string;hair:string;style:number;shirt:string;jacket?:string;pants:string;glasses?:boolean;beard?:boolean;build:number}
    const LOOKS:Look[]=[
      {skin:'#8d5524',hair:'#14100c',style:3,shirt:'#4a7d9b',jacket:'#1e3a5f',pants:'#1f2937',build:1.05},          // Nova
      {skin:'#f1c27d',hair:'#3b2a1a',style:0,shirt:'#334155',pants:'#111827',beard:true,build:1.18},                 // Forge
      {skin:'#ffdbac',hair:'#b5522a',style:2,shirt:'#4d8a80',pants:'#374151',glasses:true,build:.92},               // Pixel
      {skin:'#c68642',hair:'#0f0c0a',style:4,shirt:'#9b4a68',jacket:'#111827',pants:'#1f2937',build:1.0},           // Blaze
      {skin:'#ffe0bd',hair:'#e8c476',style:1,shirt:'#b07d92',pants:'#4c1d95',build:.9},                              // Echo
      {skin:'#a0663a',hair:'#241a12',style:5,shirt:'#66548f',pants:'#111827',glasses:true,build:.96},               // Scout
      {skin:'#e8b88a',hair:'#5b4636',style:0,shirt:'#f8fafc',jacket:'#92400e',pants:'#292524',build:1.08},          // Closer
      {skin:'#6b4423',hair:'#0c0a09',style:6,shirt:'#b07f3a',pants:'#1c1917',beard:true,glasses:true,build:1.12},   // Ledger
      {skin:'#ffd7b3',hair:'#2d1b0e',style:2,shirt:'#c2a24d',jacket:'#713f12',pants:'#374151',build:.94},           // Envoy
      {skin:'#b07a4f',hair:'#17110d',style:4,shirt:'#74649e',pants:'#111827',build:.98},                             // Reel
      {skin:'#f6cfa5',hair:'#274156',style:1,shirt:'#9783ad',jacket:'#312e81',pants:'#1f2937',build:.9},            // Canvas
      {skin:'#d99e73',hair:'#4a2c14',style:5,shirt:'#5d639b',pants:'#312e81',glasses:true,build:.95},               // Quill
    ]
    const JAMES_LOOK:Look={skin:'#eec39b',hair:'#2b2118',style:0,shirt:'#0e7490',jacket:'#1f2937',pants:'#274b73',beard:true,build:1.06}
    const faceTex=(look:Look)=>{
      const cv=document.createElement('canvas');cv.width=512;cv.height=512;const g=cv.getContext('2d')!
      g.clearRect(0,0,512,512);g.scale(2,2)
      const shade=g.createRadialGradient(128,118,30,128,140,150);shade.addColorStop(0,'rgba(255,235,215,.20)');shade.addColorStop(.7,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(90,50,30,.16)')
      g.fillStyle=shade;g.beginPath();g.ellipse(128,132,118,126,0,0,7);g.fill()
      // brows
      g.strokeStyle=look.hair;g.lineWidth=6;g.lineCap='round'
      g.beginPath();g.moveTo(52,86);g.quadraticCurveTo(84,74,112,84);g.stroke()
      g.beginPath();g.moveTo(144,84);g.quadraticCurveTo(172,74,204,86);g.stroke()
      // eyes: white, iris, pupil, highlight, lashes
      ;[82,174].forEach(ex=>{
        g.fillStyle='#f4efe8';g.beginPath();g.ellipse(ex,112,20,11,0,0,7);g.fill()
        g.fillStyle='#3b2a1a';g.beginPath();g.arc(ex,112,8,0,7);g.fill()
        g.fillStyle='#0a0a0a';g.beginPath();g.arc(ex,112,3.8,0,7);g.fill()
        g.fillStyle='#ffffff';g.beginPath();g.arc(ex+3.5,107.5,2.6,0,7);g.fill()
        g.strokeStyle='rgba(30,20,14,.7)';g.lineWidth=3.5
        g.beginPath();g.ellipse(ex,110,21,12,0,Math.PI*1.08,Math.PI*1.92);g.stroke()})
      // nose shading
      g.strokeStyle='rgba(120,72,40,.55)';g.lineWidth=6
      g.beginPath();g.moveTo(130,118);g.quadraticCurveTo(140,150,128,162);g.stroke()
      g.fillStyle='rgba(120,72,40,.35)'
      g.beginPath();g.ellipse(116,166,6,4,0,0,7);g.fill();g.beginPath();g.ellipse(142,166,6,4,0,0,7);g.fill()
      // cheeks
      g.fillStyle='rgba(210,130,105,.09)'
      g.beginPath();g.ellipse(58,158,24,13,0,0,7);g.fill();g.beginPath();g.ellipse(198,158,24,13,0,0,7);g.fill()
      // mouth
      if(look.beard){
        g.fillStyle=look.hair;g.globalAlpha=.92
        g.beginPath();g.ellipse(128,214,74,52,0,0,Math.PI);g.fill();g.globalAlpha=1
        g.strokeStyle='#a35b4a';g.lineWidth=8;g.beginPath();g.moveTo(104,198);g.quadraticCurveTo(128,208,152,198);g.stroke()
      } else {
        g.fillStyle='#b85c50';g.beginPath();g.ellipse(128,200,27,10,0,0,7);g.fill()
        g.strokeStyle='rgba(120,50,42,.8)';g.lineWidth=4;g.beginPath();g.moveTo(101,200);g.quadraticCurveTo(128,210,155,200);g.stroke()
      }
      const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.repeat.x=-1;return tex
    }
    const human=(look:Look,seated:boolean)=>{
      const p=new THREE.Group();const b=look.build
      const skinM=new THREE.MeshPhysicalMaterial({color:look.skin,roughness:.55,sheen:.6,sheenColor:new THREE.Color('#ffb59a'),envMapIntensity:.55})
      const hairM=new THREE.MeshPhysicalMaterial({color:look.hair,roughness:.62,envMapIntensity:.8})
      const fabric=(c:string)=>{const cv=document.createElement('canvas');cv.width=128;cv.height=128;const g=cv.getContext('2d')!
        g.fillStyle=c;g.fillRect(0,0,128,128);for(let i=0;i<128;i+=3){g.fillStyle=i%6?'rgba(255,255,255,.05)':'rgba(0,0,0,.09)';g.fillRect(i,0,1,128);g.fillRect(0,i,128,1)}
        const tx=new THREE.CanvasTexture(cv);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.repeat.set(3,3);tx.colorSpace=THREE.SRGBColorSpace
        return new THREE.MeshStandardMaterial({map:tx,roughness:.94,envMapIntensity:.45})}
      const shirtM=fabric(look.shirt),pantsM=fabric(look.pants)
      const hipY=seated?.86:.98
      // pelvis + torso (tapered, clothed) + chest/shoulders
      const pelvis=new THREE.Mesh(new THREE.SphereGeometry(.30,18,14),pantsM);pelvis.scale.set(1.18*b,.78,.86);pelvis.position.y=hipY;p.add(pelvis)
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.335,0.52,6,16),shirtM);torso.scale.set(1.16*b,1,.74);torso.position.y=hipY+.47;torso.castShadow=true;p.add(torso)
      const chest=new THREE.Mesh(new THREE.SphereGeometry(.34,18,14),shirtM);chest.scale.set(1.28*b,.82,.78);chest.position.y=hipY+.72;p.add(chest)
      if(look.jacket){const jm=mat(look.jacket,.85)
        ;[-1,1].forEach(sd=>{const panel=new THREE.Mesh(new THREE.BoxGeometry(.30,.86,.07),jm)
          panel.position.set(.235*sd*b,hipY+.45,-.235);panel.rotation.y=-sd*.38;panel.castShadow=true;p.add(panel)
          const lapel=new THREE.Mesh(new THREE.BoxGeometry(.15,.42,.05),jm)
          lapel.position.set(.15*sd*b,hipY+.74,-.27);lapel.rotation.set(.15,-sd*.5,sd*.28);p.add(lapel)})
        const back=new THREE.Mesh(new THREE.CapsuleGeometry(.35,.5,6,16),jm);back.scale.set(1.18*b,1,.8);back.position.set(0,hipY+.47,.045);p.add(back)
      }
      // collar + buttons
      const collar=new THREE.Mesh(new THREE.TorusGeometry(.155,.045,10,22),look.jacket?mat(look.jacket,.85):shirtM)
      collar.position.y=hipY+.92;collar.rotation.x=Math.PI/2.25;p.add(collar)
      for(let bi=0;bi<3;bi++){const btn=new THREE.Mesh(new THREE.SphereGeometry(.022,8,8),mat('#f8fafc',.35,.3));btn.position.set(0,hipY+.68-bi*.2,-.265);p.add(btn)}
      // neck + head (real proportions, jaw, ears, face)
      const neck=new THREE.Mesh(new THREE.CylinderGeometry(.105,.125,.24,14),skinM);neck.position.y=hipY+1.0;p.add(neck)
      const headG=new THREE.Group();headG.position.y=hipY+1.24;p.add(headG);p.userData.head=headG
      const skull=new THREE.Mesh(new THREE.SphereGeometry(.295,26,20),skinM);skull.scale.set(.92,1.08,.98);skull.castShadow=true;headG.add(skull)
      const jaw=new THREE.Mesh(new THREE.SphereGeometry(.21,18,14),skinM);jaw.scale.set(.95,.82,.9);jaw.position.set(0,-.17,-.045);headG.add(jaw)
      ;[-1,1].forEach(sd=>{const ear=new THREE.Mesh(new THREE.SphereGeometry(.062,10,8),skinM);ear.scale.set(.45,1,.7);ear.position.set(.272*sd,-.02,.01);headG.add(ear)})
      const face=new THREE.Mesh(new THREE.PlaneGeometry(.47,.47),new THREE.MeshBasicMaterial({map:faceTex(look),transparent:true}))
      face.position.set(0,-.015,-.282);face.rotation.y=Math.PI;headG.add(face)
      if(look.glasses){const gm=mat('#111827',.3,.6)
        ;[-1,1].forEach(sd=>{const rim=new THREE.Mesh(new THREE.TorusGeometry(.088,.013,8,24),gm);rim.position.set(.105*sd,.045,-.285);headG.add(rim)
          const temple=new THREE.Mesh(new THREE.BoxGeometry(.02,.02,.26),gm);temple.position.set(.2*sd,.075,-.16);headG.add(temple)})
        const bridge=new THREE.Mesh(new THREE.BoxGeometry(.07,.018,.02),gm);bridge.position.set(0,.06,-.29);headG.add(bridge)}
      // hairstyles: 0 short, 1 long, 2 bob, 3 curls, 4 ponytail, 5 bun, 6 buzz
      const cap=(r:number,y:number,arc:number)=>{const h=new THREE.Mesh(new THREE.SphereGeometry(r,24,14,0,Math.PI*2,0,arc),hairM)
        h.scale.set(.96,1.05,1.0);h.position.set(0,y,.035);h.rotation.x=-.32;h.castShadow=true;headG.add(h);return h}
      if(look.style===6){cap(.30,.045,1.15)}
      else if(look.style===3){cap(.315,.05,1.5)
        for(let ci=0;ci<26;ci++){const a=ci/26*Math.PI*2,rr=.20+((ci*37)%10)/55
          const curl=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),hairM)
          curl.position.set(Math.cos(a)*rr,.20+((ci*53)%10)/38,Math.sin(a)*rr*.92+.03);headG.add(curl)}}
      else if(look.style===1){cap(.32,.05,1.65)
        const backHair=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.72,6,14),hairM);backHair.scale.set(1.15,1,.55);backHair.position.set(0,-.42,.20);backHair.castShadow=true;headG.add(backHair)
        ;[-1,1].forEach(sd=>{const side=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.5,4,10),hairM);side.position.set(.27*sd,-.3,-.03);headG.add(side)})}
      else if(look.style===2){cap(.325,.04,1.9)
        ;[-1,1].forEach(sd=>{const side=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.34,4,10),hairM);side.position.set(.28*sd,-.18,.02);headG.add(side)})
        const backHair=new THREE.Mesh(new THREE.CapsuleGeometry(.25,.3,6,14),hairM);backHair.scale.set(1.1,1,.55);backHair.position.set(0,-.22,.21);headG.add(backHair)}
      else if(look.style===4){cap(.315,.05,1.55)
        const pony=new THREE.Mesh(new THREE.CapsuleGeometry(.095,.62,5,12),hairM);pony.position.set(0,-.28,.34);pony.rotation.x=.28;pony.castShadow=true;headG.add(pony)
        const tie=new THREE.Mesh(new THREE.TorusGeometry(.085,.03,8,16),mat(look.shirt,.6));tie.position.set(0,.16,.30);tie.rotation.x=1.1;headG.add(tie)}
      else if(look.style===5){cap(.31,.05,1.5)
        const bun=new THREE.Mesh(new THREE.SphereGeometry(.145,16,12),hairM);bun.position.set(0,.30,.17);bun.castShadow=true;headG.add(bun)}
      else{cap(.315,.055,1.42)
        const fringe=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.16),hairM);fringe.position.set(0,.235,-.20);fringe.rotation.x=-.35;headG.add(fringe)}
      // arms: shoulder, upper arm (sleeve), forearm (skin), hand with fingers
      p.userData.forearms=[]
      ;[-1,1].forEach(sd=>{
        const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.145,14,12),look.jacket?mat(look.jacket,.85):shirtM)
        shoulder.position.set(.43*sd*b,hipY+.76,0);p.add(shoulder)
        const armG=new THREE.Group();armG.position.set(.45*sd*b,hipY+.74,0);p.add(armG)
        const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.34,5,12),look.jacket?mat(look.jacket,.85):shirtM)
        upper.position.y=-.24;upper.castShadow=true;armG.add(upper)
        const foreG=new THREE.Group();foreG.position.y=-.5;armG.add(foreG);p.userData.forearms.push(foreG)
        const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.082,.30,5,12),skinM);fore.position.y=-.2;fore.castShadow=true;foreG.add(fore)
        const hand=new THREE.Mesh(new THREE.SphereGeometry(.095,12,10),skinM);hand.scale.set(.85,.5,1.25);hand.position.set(0,-.44,-.03);foreG.add(hand)
        for(let fi=0;fi<4;fi++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.07,3,6),skinM)
          finger.position.set((fi-1.5)*.038,-.46,-.15);finger.rotation.x=1.25;foreG.add(finger)}
        if(seated){armG.rotation.x=.62;armG.rotation.z=sd*.14;foreG.rotation.x=.72;foreG.userData.base=.72}
        else{armG.rotation.x=.06;armG.rotation.z=sd*.10;foreG.rotation.x=.18;foreG.userData.base=.18}
        armG.userData.side=sd;p.userData['arm'+sd]=armG
      })
      // legs: thigh, shin, shoe — seated bends at knee, standing straight
      p.userData.legs=[];p.userData.shins=[]
      ;[-1,1].forEach(sd=>{
        const legG=new THREE.Group();legG.position.set(.185*sd*b,hipY-.06,0);p.add(legG);p.userData.legs.push(legG)
        const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.135,.36,5,12),pantsM);thigh.position.y=-.27;thigh.castShadow=true;legG.add(thigh)
        const shinG=new THREE.Group();shinG.position.y=-.56;legG.add(shinG);p.userData.shins.push(shinG)
        const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.10,.34,5,12),pantsM);shin.position.y=-.25;shin.castShadow=true;shinG.add(shin)
        const shoe=new THREE.Mesh(new THREE.BoxGeometry(.155,.09,.34),mat('#f8fafc',.5));shoe.position.set(0,-.52,-.07);shoe.castShadow=true;shinG.add(shoe)
        const sole=new THREE.Mesh(new THREE.BoxGeometry(.165,.035,.36),mat('#111827',.6));sole.position.set(0,-.575,-.07);shinG.add(sole)
        if(seated){legG.rotation.x=1.42;shinG.rotation.x=-1.38}
      })
      p.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true})
      return p
    }
    const person=(color:string,seated:boolean)=>human({...LOOKS[Math.abs(color.length*7)%LOOKS.length],shirt:color},seated)

    // OTTO robot — same robot as the landing page: glossy white rounded-square
    // head, black visor with glowing cyan eyes, orange ears/antenna/hands,
    // teal body with white chest, white arms and shoes.
    const ottoBot=(color:string,seated:boolean)=>{
      const g=new THREE.Group()
      const white=new THREE.MeshPhysicalMaterial({color:'#f4f7fb',roughness:.22,clearcoat:.8,clearcoatRoughness:.2,envMapIntensity:1.0})
      const teal=new THREE.MeshPhysicalMaterial({color:'#0e9db5',roughness:.3,clearcoat:.7,clearcoatRoughness:.25,envMapIntensity:.9})
      const orange=new THREE.MeshPhysicalMaterial({color:'#f97316',roughness:.32,clearcoat:.6,envMapIntensity:.9})
      const darkM=new THREE.MeshPhysicalMaterial({color:'#050b16',roughness:.12,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.2})
      const hipY=seated?.86:.94
      const torso=new THREE.Mesh(new RoundedBoxGeometry(.64,.7,.5,5,.16),teal);torso.position.y=hipY+.36;torso.castShadow=true;g.add(torso)
      const chest=new THREE.Mesh(new RoundedBoxGeometry(.44,.4,.07,4,.1),white);chest.position.set(0,hipY+.44,-.26);g.add(chest)
      const light=new THREE.Mesh(new RoundedBoxGeometry(.16,.05,.03,2,.02),new THREE.MeshBasicMaterial({color:'#22d3ee'}));light.position.set(0,hipY+.5,-.31);g.add(light)
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.035,10,8),new THREE.MeshBasicMaterial({color}));dot.position.set(0,hipY+.3,-.3);g.add(dot)
      const headG=new THREE.Group();headG.position.y=hipY+1.06;g.add(headG);g.userData.head=headG
      const head=new THREE.Mesh(new RoundedBoxGeometry(.84,.74,.7,6,.2),white);head.castShadow=true;headG.add(head)
      const visor=new THREE.Mesh(new RoundedBoxGeometry(.64,.48,.06,5,.14),darkM);visor.position.set(0,.01,-.35);headG.add(visor)
      ;[-1,1].forEach(sd=>{
        const eye=new THREE.Mesh(new THREE.TorusGeometry(.075,.026,8,20,Math.PI*1.45),new THREE.MeshBasicMaterial({color:'#22e6ee'}))
        eye.position.set(.16*sd,.03,-.39);eye.rotation.z=sd>0?2.5:2.9;headG.add(eye)
        const pupil=new THREE.Mesh(new THREE.SphereGeometry(.028,10,8),new THREE.MeshBasicMaterial({color:'#a5f3fc'}));pupil.position.set(.16*sd+.02,.06,-.4);headG.add(pupil)
        const cheek=new THREE.Mesh(new THREE.TorusGeometry(.05,.014,6,14,Math.PI),new THREE.MeshBasicMaterial({color:'#22e6ee'}))
        cheek.position.set(.17*sd,-.15,-.39);cheek.rotation.z=Math.PI;headG.add(cheek)
        const ear=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.1,20),orange);ear.rotation.z=Math.PI/2;ear.position.set(.46*sd,0,0);ear.castShadow=true;headG.add(ear)
        const ring=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.12,20),white);ring.rotation.z=Math.PI/2;ring.position.set(.46*sd,0,0);headG.add(ring)})
      const stem=new THREE.Mesh(new THREE.CylinderGeometry(.03,.045,.16,10),orange);stem.position.set(.14,.43,0);headG.add(stem)
      const tip=new THREE.Mesh(new THREE.SphereGeometry(.075,14,12),orange);tip.position.set(.14,.56,0);tip.castShadow=true;headG.add(tip)
      g.userData.forearms=[];g.userData.legs=[];g.userData.shins=[]
      ;[-1,1].forEach(sd=>{
        const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.15,16,12),white);shoulder.position.set(.4*sd,hipY+.6,0);g.add(shoulder)
        const armG=new THREE.Group();armG.position.set(.42*sd,hipY+.58,0);g.add(armG);g.userData['arm'+sd]=armG
        const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.28,5,12),white);upper.position.y=-.2;upper.castShadow=true;armG.add(upper)
        const foreG=new THREE.Group();foreG.position.y=-.42;armG.add(foreG);g.userData.forearms.push(foreG)
        const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.24,5,12),white);fore.position.y=-.16;fore.castShadow=true;foreG.add(fore)
        const hand=new THREE.Mesh(new THREE.SphereGeometry(.11,14,12),orange);hand.scale.set(1,1.15,1);hand.position.set(0,-.4,-.03);hand.castShadow=true;foreG.add(hand)
        if(seated){armG.rotation.x=.58;foreG.rotation.x=.78;foreG.userData.base=.78}else{armG.rotation.z=sd*.14;foreG.rotation.x=.16;foreG.userData.base=.16}
        const legG=new THREE.Group();legG.position.set(.19*sd,hipY-.02,0);g.add(legG);g.userData.legs.push(legG)
        const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.3,5,12),teal);thigh.position.y=-.24;thigh.castShadow=true;legG.add(thigh)
        const shinG=new THREE.Group();shinG.position.y=-.5;legG.add(shinG);g.userData.shins.push(shinG)
        const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.28,5,12),teal);shin.position.y=-.22;shin.castShadow=true;shinG.add(shin)
        const shoe=new THREE.Mesh(new RoundedBoxGeometry(.22,.13,.38,4,.06),white);shoe.position.set(0,-.46,-.07);shoe.castShadow=true;shinG.add(shoe)
        if(seated){legG.rotation.x=1.42;shinG.rotation.x=-1.38}
      })
      return g
    }
    const characterFor=(a:Agent,seated:boolean)=>{
      const kind=S.characters==='mixed'?['cube','humans','robots'][a.bot%3]:S.characters
      if(kind==='cube'||kind==='robots')return ottoBot(a.color,seated)
      return human(LOOKS[a.bot%LOOKS.length],seated)
    }
    const makePlant=(x:number,z:number,baseScale=1,potY=0)=>{
      const g=new THREE.Group();g.position.set(x,potY,z)
      const sizeMul=S.plantSize==='small'?.72:S.plantSize==='large'?1.38:1
      g.scale.setScalar(baseScale*sizeMul);scene.add(g)
      const leafM=mat(S.plantColor,.88);const leafM2=mat(new THREE.Color(S.plantColor).offsetHSL(.015,.02,.09).getStyle(),.9)
      const pot=new THREE.Mesh(new THREE.CylinderGeometry(.42,.33,.72,16),mat('#8a5a3b',.8));pot.position.y=.36;pot.castShadow=true;g.add(pot)
      if(S.plantStyle==='topiary'){
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,1.05,10),mat('#5d4630',.9));trunk.position.y=1.15;g.add(trunk)
        ;[[0,1.95,0,.62],[-.34,1.62,.08,.42],[.34,1.62,-.05,.42]].forEach(([px,py,pz,r],i)=>{
          const ball=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),i%2?leafM2:leafM);ball.position.set(px,py,pz);ball.castShadow=true;g.add(ball)})
      }else if(S.plantStyle==='succulent'){
        for(let ring=0;ring<3;ring++)for(let i=0;i<8-ring;i++){const a=i/(8-ring)*Math.PI*2+ring*.4
          const leaf=new THREE.Mesh(new THREE.ConeGeometry(.13-ring*.025,.55-ring*.1,8),ring%2?leafM2:leafM)
          leaf.position.set(Math.cos(a)*(.28-ring*.07),.82+ring*.16,Math.sin(a)*(.28-ring*.07))
          leaf.rotation.set(Math.sin(a)*(.75-ring*.18),0,-Math.cos(a)*(.75-ring*.18));leaf.castShadow=true;g.add(leaf)}
      }else if(S.plantStyle==='bonsai'){
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.09,.16,1.0,10),mat('#4a3423',.95));trunk.position.set(.08,1.12,0);trunk.rotation.z=-.28;g.add(trunk)
        ;[[-.38,1.62,0,.5],[.28,1.86,.08,.58],[.02,2.16,-.08,.44]].forEach(([px,py,pz,r],i)=>{
          const cloud=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),i%2?leafM2:leafM);cloud.scale.y=.42;cloud.position.set(px,py,pz);cloud.castShadow=true;g.add(cloud)})
      }else if(S.plantStyle==='palm'){
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.08,.13,1.65,10),mat('#6b4a2f',.92));trunk.position.y=1.42;trunk.rotation.z=.08;g.add(trunk)
        for(let i=0;i<9;i++){const a=i/9*Math.PI*2
          const frond=new THREE.Mesh(new THREE.ConeGeometry(.13,1.55,7),i%2?leafM2:leafM)
          frond.position.set(Math.cos(a)*.58,2.48,Math.sin(a)*.58);frond.rotation.set(Math.sin(a)*1.05,0,-Math.cos(a)*1.05);frond.castShadow=true;g.add(frond)}
      }else{ // tropical broad leaves
        box(.09,1.15,.09,'#5d4630',0,1.15,0,g)
        for(let i=0;i<11;i++){const a=i/11*Math.PI*2
          const leaf=new THREE.Mesh(new THREE.SphereGeometry(.34,14,10),i%2?leafM2:leafM)
          leaf.scale.set(.42,1.45,.16);leaf.position.set(Math.cos(a)*.38,1.9+((i*37)%10)/24,Math.sin(a)*.38)
          leaf.rotation.set(Math.sin(a)*.62,a,-Math.cos(a)*.62);leaf.castShadow=true;g.add(leaf)}
      }
      return g
    }
    const agentHeads:THREE.Object3D[]=[]
    // agent desks
    agentsRef.current.forEach(a=>{
      solid(a.x,a.z,3.3,1.8); solid(a.x,a.z+1.15,1.05,1.05)
      const cshadow=new THREE.Mesh(new THREE.PlaneGeometry(3.9,3.4),new THREE.MeshBasicMaterial({color:'#000000',transparent:true,opacity:.16,depthWrite:false}))
      cshadow.rotation.x=-Math.PI/2;cshadow.position.set(a.x,.02,a.z+.55);scene.add(cshadow)
      if(S.deskShape==='round'){const top=new THREE.Mesh(new THREE.CylinderGeometry(1.55,1.55,.14,28),mat(S.desk,.42,.12));top.scale.z=.58;top.position.set(a.x,1.02,a.z);top.castShadow=top.receiveShadow=true;scene.add(top)}
      else if(S.deskShape==='hex'){const top=new THREE.Mesh(new THREE.CylinderGeometry(1.72,1.72,.14,6),mat(S.desk,.42,.12));top.scale.z=.62;top.position.set(a.x,1.02,a.z);top.castShadow=top.receiveShadow=true;scene.add(top)}
      else box(3,.14,1.5,S.desk,a.x,1.02,a.z); box(2.7,.72,.08,S.desk,a.x,.62,a.z-.62); box(.12,1,1.3,'#5b3a20',a.x-1.35,.5,a.z); box(.12,1,1.3,'#5b3a20',a.x+1.35,.5,a.z)
      box(.12,.78,.12,'#1f2937',a.x,1.42,a.z-.42); box(.7,.06,.5,'#1f2937',a.x,1.12,a.z-.42); box(1.9,1.15,.09,'#0f172a',a.x,1.85,a.z-.35)
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.76,1.02),new THREE.MeshBasicMaterial({map:drawScreen(a,0)})); scr.position.set(a.x,1.85,a.z-.29); scene.add(scr)
      // desk detail: keyboard, mouse, mug, lamp, side monitor
      box(1.05,.05,.36,'#1e293b',a.x,1.12,a.z+.28); for(let kx=0;kx<7;kx++)box(.11,.03,.28,'#475569',a.x-.42+kx*.14,1.15,a.z+.28)
      const mouse=new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),mat('#1e293b',.4,.3));mouse.scale.set(1,.55,1.5);mouse.position.set(a.x+.82,1.13,a.z+.3);scene.add(mouse)
      box(.52,.025,.7,'#f8fafc',a.x-1.02,1.11,a.z-.18); box(.46,.02,.62,'#e0f2fe',a.x-1.0,1.13,a.z-.16)
      box(.2,.035,.4,'#0f172a',a.x+1.08,1.12,a.z+.32)
      const mug=new THREE.Mesh(new THREE.CylinderGeometry(.09,.08,.16,14),mat(a.color,.35,.2));mug.position.set(a.x-1.05,1.17,a.z+.25);mug.castShadow=true;scene.add(mug)
      box(.05,.62,.05,'#334155',a.x+1.28,1.4,a.z-.28);const shade=new THREE.Mesh(new THREE.ConeGeometry(.17,.22,16,1,true),new THREE.MeshStandardMaterial({color:'#fbbf24',emissive:'#f59e0b',emissiveIntensity:.45,roughness:.4}));shade.position.set(a.x+1.28,1.78,a.z-.28);scene.add(shade)
      const side=box(1.15,.78,.06,'#0f172a',a.x-1.55,1.68,a.z-.18);side.rotation.y=.5
      const sideScr=new THREE.Mesh(new THREE.PlaneGeometry(1.04,.68),new THREE.MeshBasicMaterial({map:drawScreen(a,0)}));sideScr.position.set(a.x-1.53,1.68,a.z-.14);sideScr.rotation.y=.5;scene.add(sideScr)
      // proper chair: seat, back, headrest, stem, wheels
      box(.72,.12,.68,S.chair,a.x,.78,a.z+1.15);box(.7,1,.12,S.chair,a.x,1.42,a.z+1.46);box(.44,.22,.1,a.color,a.x,2.02,a.z+1.46)
      box(.09,.68,.09,'#64748b',a.x,.4,a.z+1.15)
      ;[-1,1].forEach(sd=>{box(.08,.34,.08,'#334155',a.x+.42*sd,.98,a.z+1.28);box(.11,.07,.58,'#1f2937',a.x+.42*sd,1.18,a.z+1.12)});for(let wi=0;wi<5;wi++){const wa=wi/5*Math.PI*2;const wh=new THREE.Mesh(new THREE.SphereGeometry(.07,8,8),mat('#0f172a',.5));wh.position.set(a.x+Math.cos(wa)*.34,.08,a.z+1.15+Math.sin(wa)*.34);scene.add(wh)}
      const body=characterFor(a,true); body.position.set(a.x,0,a.z+1.15); scene.add(body)
      agentHeads.push(body.userData.head); (body.userData.forearms as THREE.Object3D[]).forEach(f=>arms.push(f))
      const tag=label(a.name,a.color,.62); tag.position.set(a.x,3.05,a.z+.9); scene.add(tag)
      const hit=new THREE.Mesh(new THREE.BoxGeometry(3.4,3,3),new THREE.MeshBasicMaterial({visible:false})); hit.position.set(a.x,1.5,a.z+.4); hit.userData.agentId=a.id; scene.add(hit); hitMeshes.push(hit)
    })
    // captain desk + chair + wall of all screens
    box(5.4,.16,1.8,'#6d4525',0,1.05,-12.6); box(.14,1,1.6,'#4a2e18',-2.5,.5,-12.6); box(.14,1,1.6,'#4a2e18',2.5,.5,-12.6)
    box(5.0,.7,.08,'#4a2e18',0,.62,-13.32); solid(0,-12.6,5.7,2.05)
    // captain's chair: seat, tall back, headrest, armrests, stem, wheels
    box(1.05,.16,1.0,'#6b4630',0,.8,-11.2); box(1.05,1.55,.2,'#7a5138',0,1.68,-10.72); box(.6,.34,.16,'#6b4630',0,2.62,-10.72)
    ;[-1,1].forEach(sd=>{box(.1,.42,.1,'#451a03',.58*sd,1.08,-11.05);box(.14,.09,.78,'#6b4630',.58*sd,1.32,-11.18)})
    box(.13,.72,.13,'#64748b',0,.4,-11.2)
    for(let wi=0;wi<5;wi++){const wa=wi/5*Math.PI*2;const wh=new THREE.Mesh(new THREE.SphereGeometry(.085,8,8),mat('#0f172a',.5));wh.position.set(Math.cos(wa)*.42,.09,-11.2+Math.sin(wa)*.42);scene.add(wh)}
    solid(0,-11.2,1.35,1.35,'captainChair')
    agentsRef.current.forEach((a,i)=>{const col=i%6,row=Math.floor(i/6);const x=(col-2.5)*3.85,y=4.75-row*2.35
      box(3.45,2.08,.1,'#141c26',x,y,-15.72)
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(3.28,1.92),new THREE.MeshBasicMaterial({map:drawScreen(a,0)})); scr.position.set(x,y,-15.65); scene.add(scr)})
    // plants + town door

    // --- OPEN team pods: desks + a real station behind each pod (credenza,
    // team sign, printer, binders). No glass, no colored outlines. ---
    const teamPos=(LAYOUTS[S.layout]||LAYOUTS.classic).pos
    TEAMS.forEach(c=>{const [rawCx,rawCz]=teamPos[c.name];const cx=rawCx*sizeScale,cz=rawCz*sizeScale
      if(S.stations){
        const bz=cz-2.05
        box(12.4,.95,.85,S.desk,cx,.48,bz);box(12.7,.09,1.0,'#e8e2d6',cx,1.0,bz);solid(cx,bz,12.6,1.15)
        // team sign board standing on the credenza
        const scv=document.createElement('canvas');scv.width=768;scv.height=110;const sg=scv.getContext('2d')!
        sg.fillStyle='#14202f';sg.beginPath();sg.roundRect(4,4,760,102,18);sg.fill()
        sg.fillStyle=c.color;sg.fillRect(36,78,696,7)
        sg.fillStyle='#f4f7fa';sg.font='900 52px system-ui';sg.textAlign='center';sg.textBaseline='middle'
        sg.fillText(c.name.toUpperCase()+' TEAM',384,44)
        const board=new THREE.Mesh(new THREE.PlaneGeometry(5.6,.8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(scv),transparent:true}))
        board.position.set(cx,2.02,bz+.18);scene.add(board)
        box(.07,.85,.07,'#334155',cx-2.4,1.45,bz+.1);box(.07,.85,.07,'#334155',cx+2.4,1.45,bz+.1)
        // printer + paper, binders, plant on the credenza
        box(1.15,.55,.85,'#d7dde2',cx-4.9,1.32,bz);box(.8,.05,.6,'#ffffff',cx-4.9,1.63,bz+.05);box(.5,.16,.05,'#38bdf8',cx-4.9,1.42,bz+.45)
        for(let bk=0;bk<7;bk++)box(.17,.62,.42,['#334155','#7c2d12','#1e3a5f','#365314','#581c87','#713f12','#0f3d3e'][bk],cx+3.7+bk*.24,1.36,bz)
        const pot=new THREE.Mesh(new THREE.CylinderGeometry(.24,.19,.4,12),mat('#8a5a3b',.8));pot.position.set(cx+5.6,1.25,bz);pot.castShadow=true;scene.add(pot)
        for(let lf=0;lf<7;lf++){const la=lf/7*Math.PI*2;const leaf=new THREE.Mesh(new THREE.ConeGeometry(.1,.75,7),mat(lf%2?'#3f6b45':'#4d7a52',.9))
          leaf.position.set(cx+5.6+Math.cos(la)*.18,1.8,bz+Math.sin(la)*.18);leaf.rotation.set(Math.sin(la)*.55,0,-Math.cos(la)*.55);scene.add(leaf)}
      } else {
        const deptSign=label(c.name.toUpperCase()+' TEAM',c.color,.95);deptSign.position.set(cx,4.35,cz-2.6);scene.add(deptSign)
      }
    })
    // reception station inside the street entrance
    if(S.stations&&S.town){
      box(4.6,1.12,1.05,S.desk,-14,.56,12.55);box(4.9,.1,1.3,'#e8e2d6',-14,1.17,12.55);solid(-14,12.55,4.9,1.45)
      const rcv=document.createElement('canvas');rcv.width=768;rcv.height=120;const rg=rcv.getContext('2d')!
      rg.fillStyle='#101c2a';rg.fillRect(0,0,768,120);rg.fillStyle=S.accent;rg.fillRect(0,104,768,8)
      rg.fillStyle='#ffffff';rg.font='900 50px system-ui';rg.textAlign='center';rg.textBaseline='middle'
      rg.fillText((((window as any).__floorLogo||'MY AGENT OFFICE')+'').toUpperCase().slice(0,30),384,54)
      const rsign=new THREE.Mesh(new THREE.PlaneGeometry(3.9,.61),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(rcv)}))
      rsign.position.set(-14,.62,13.1);scene.add(rsign)
      box(.85,.55,.06,'#0f172a',-15.3,1.62,12.45);box(.08,.42,.08,'#334155',-15.3,1.28,12.45)
      const rpot=new THREE.Mesh(new THREE.CylinderGeometry(.3,.24,.55,12),mat('#8a5a3b',.8));rpot.position.set(-11.2,.28,13.6);rpot.castShadow=true;scene.add(rpot)
      for(let lf=0;lf<8;lf++){const la=lf/8*Math.PI*2;const leaf=new THREE.Mesh(new THREE.ConeGeometry(.13,1.0,7),mat(lf%2?'#3f6b45':'#4d7a52',.9))
        leaf.position.set(-11.2+Math.cos(la)*.24,.95,13.6+Math.sin(la)*.24);leaf.rotation.set(Math.sin(la)*.55,0,-Math.cos(la)*.55);scene.add(leaf)}
      solidCircle(-11.2,13.6,.55)
    }
    // COMMON AREA: meeting table center
    {const top=new THREE.Mesh(new THREE.CylinderGeometry(2.5,2.5,.16,28),mat(S.desk,.3,.15));top.position.set(0,1.02,3);top.castShadow=true;top.receiveShadow=true;scene.add(top)
     box(.5,.95,.5,'#334155',0,.5,3); solidCircle(0,3,2.55)
     for(let ci=0;ci<8;ci++){const ca=ci/8*Math.PI*2,cx=Math.cos(ca)*3.35,cz=3+Math.sin(ca)*3.35
       const seat=box(.62,.11,.6,'#3d4756',cx,.74,cz);seat.rotation.y=-ca+Math.PI/2
       const back=box(.62,.85,.1,'#2e3745',cx+Math.cos(ca)*.3,1.2,cz+Math.sin(ca)*.3);back.rotation.y=-ca+Math.PI/2
       box(.09,.68,.09,'#5b6675',cx,.37,cz)}
     const mt=label('MEETING TABLE','#f8fafc',.8);mt.position.set(0,4.3,3);scene.add(mt)
     const holo=new THREE.Mesh(new THREE.SphereGeometry(.001,4,4),new THREE.MeshBasicMaterial({visible:false}));holo.name='holo';scene.add(holo)
}
    // GYM (east common): treadmills, bench, dumbbell rack, mats
    {const gymSign=label('🏋️ GYM','#34d399',.85);gymSign.position.set(19,3.6,3);scene.add(gymSign)
     ;[1.2,3,4.8].forEach(tz=>{solid(19.6,tz,2.7,1.2);box(2.4,.22,.95,'#1f2937',19.6,.16,tz);box(.16,1.5,.95,'#111827',18.55,.85,tz);box(.7,.5,.08,'#0ea5e9',18.5,1.65,tz)})
     solid(16.8,3,2.3,1.0);box(2,.16,.6,'#7c2d12',16.8,.62,3);box(.14,.55,.5,'#334155',16.1,.3,3);box(.14,.55,.5,'#334155',17.5,.3,3)
     box(1.1,.14,.14,'#64748b',16.8,1.15,3);[-.62,.62].forEach(off=>{const plate=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.12,18),mat('#111827',.45,.5));plate.position.set(16.8+off,1.15,3);plate.rotation.z=Math.PI/2;scene.add(plate)})
     solid(19.8,7.6,2.9,.9);box(2.6,.7,.5,'#334155',19.8,.4,7.6);for(let db=0;db<5;db++){const d1=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),mat(['#dc2626','#2563eb','#059669','#d97706','#7c3aed'][db],.4,.4));d1.position.set(18.85+db*.48,.92,7.6);scene.add(d1)}
     ;[-1,0,1].forEach(mi=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,2.6),new THREE.MeshStandardMaterial({color:['#0ea5e9','#ec4899','#8b5cf6'][mi+1],roughness:.9}));m.rotation.x=-Math.PI/2;m.position.set(16.6+mi*0,.04,6.4+mi*0);m.position.x=15.9;m.position.z=5.6+mi*1.9;m.receiveShadow=true;scene.add(m)})}
    // COFFEE + SNACK BAR (south common)
    {const barSign=label('☕ COFFEE · 🍩 SNACKS','#fbbf24',.9);barSign.position.set(0,3.7,13.9);scene.add(barSign)
     solid(0,14.3,7.5,1.6);box(7,1.15,1.1,S.desk,0,.58,14.3);box(7.3,.12,1.35,'#f8fafc',0,1.2,14.3)
     box(1.1,1.5,.9,'#1f2937',-2.4,1.95,14.45);box(.7,.5,.06,'#38bdf8',-2.4,2.25,13.98) // espresso machine + screen
     const steam=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.5}));steam.position.set(-2.4,2.95,14.3);steam.name='steam';scene.add(steam)
     ;[-1.2,-.5,.2].forEach((mx,mi)=>{const cup=new THREE.Mesh(new THREE.CylinderGeometry(.1,.085,.17,12),mat(['#dc2626','#2563eb','#059669'][mi],.35,.2));cup.position.set(mx,1.35,14.15);scene.add(cup)})
     box(2.2,.85,.8,'#bae6fd',2.1,1.68,14.4) // snack display case
     ;[0,1,2,3].forEach(si=>{const treat=new THREE.Mesh(new THREE.TorusGeometry(.13,.07,8,16),mat(['#f59e0b','#ec4899','#84cc16','#f97316'][si],.6));treat.position.set(1.45+si*.44,1.62,14.05);treat.rotation.x=.4;scene.add(treat)})
     ;[-2.6,-1.3,0,1.3,2.6].forEach(sx=>{const stool=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.12,16),mat('#7c2d12',.45,.2));stool.position.set(sx,.82,12.9);stool.castShadow=true;scene.add(stool);box(.09,.76,.09,'#475569',sx,.4,12.9)})}
    // CAPTAIN TERMINAL: big desk terminal facing the chair
    {box(2.6,1.5,.1,'#0f172a',0,2.15,-13.55)
     const termCv=document.createElement('canvas');termCv.width=640;termCv.height=360
     const tg=termCv.getContext('2d')!;tg.fillStyle='#06121f';tg.fillRect(0,0,640,360)
     tg.fillStyle='#fbbf24';tg.font='bold 30px system-ui';tg.fillText('👑 CAPTAIN TERMINAL',26,48)
     tg.fillStyle='#7dd3fc';tg.font='21px system-ui';tg.fillText('Every team computer. One chair.',26,86)
     TEAMS.forEach((c,i)=>{tg.fillStyle=c.color;tg.beginPath();tg.roundRect(26,112+i*56,588,44,10);tg.fill()
       tg.fillStyle='#06121f';tg.font='bold 22px system-ui';tg.fillText(c.name+' team — 3 computers',44,141+i*56)})
     const term=new THREE.Mesh(new THREE.PlaneGeometry(2.45,1.38),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(termCv)}))
     term.position.set(0,2.15,-13.48);scene.add(term)}
    
    // ===== REAL BIRDS: bodies, heads, beaks, feathered two-segment wings =====
    // A small flock circles the building outside the glass, subtle and random:
    // flap bursts, then glide. Never two lines again.
    const birds:THREE.Group[]=[]
    {const featherCv=document.createElement('canvas');featherCv.width=256;featherCv.height=256
     const fg=featherCv.getContext('2d')!;fg.fillStyle='#46536b';fg.fillRect(0,0,256,256)
     for(let fy=0;fy<16;fy++)for(let fx=0;fx<8;fx++){fg.fillStyle=`rgba(${30+fx*4},${42+fy*3},${66+fx*5},.85)`
       fg.beginPath();fg.ellipse(fx*32+16+(fy%2)*14,fy*16+10,17,10,.5,0,7);fg.fill()
       fg.strokeStyle='rgba(210,225,240,.28)';fg.stroke()}
     const featherTex=new THREE.CanvasTexture(featherCv);featherTex.colorSpace=THREE.SRGBColorSpace
     const bodyMat=new THREE.MeshStandardMaterial({map:featherTex,roughness:.92})
     const bellyMat=new THREE.MeshStandardMaterial({color:'#d8dee8',roughness:.95})
     const wingMat=new THREE.MeshStandardMaterial({map:featherTex,roughness:.92,side:THREE.DoubleSide})
     const wingShape=(len:number,wid:number)=>{
       const sh=new THREE.Shape();sh.moveTo(0,wid*.32)
       sh.quadraticCurveTo(len*.45,wid*.62,len,wid*.08)
       // scalloped feather trailing edge
       for(let fi=0;fi<5;fi++){const fx=len-(fi+1)*(len/5.4)
         sh.quadraticCurveTo(fx+len*.09,-wid*(.34+fi*.05),fx,-wid*(.16+fi*.045))}
       sh.quadraticCurveTo(len*.18,-wid*.34,0,-wid*.3);sh.closePath()
       return new THREE.ShapeGeometry(sh,6)}
     const makeBird=(scale:number,tint:string)=>{
       const bird=new THREE.Group()
       const bm=bodyMat.clone();bm.color=new THREE.Color(tint)
       const body=new THREE.Mesh(new THREE.SphereGeometry(.34,20,16),bm)
       body.scale.set(.82,.78,1.65);body.castShadow=true;bird.add(body)
       const belly=new THREE.Mesh(new THREE.SphereGeometry(.30,18,14),bellyMat)
       belly.scale.set(.74,.62,1.45);belly.position.set(0,-.10,-.05);bird.add(belly)
       const head=new THREE.Mesh(new THREE.SphereGeometry(.21,18,14),bm)
       head.position.set(0,.13,-.52);head.castShadow=true;bird.add(head)
       const beak=new THREE.Mesh(new THREE.ConeGeometry(.065,.34,10),mat('#e8a33d',.5))
       beak.rotation.x=-Math.PI/2;beak.position.set(0,.10,-.80);bird.add(beak)
       ;[-1,1].forEach(sd=>{const eye=new THREE.Mesh(new THREE.SphereGeometry(.032,8,8),mat('#0a0f16',.25))
         eye.position.set(.145*sd,.19,-.62);bird.add(eye)})
       const tail=new THREE.Mesh(wingShape(.62,.5),wingMat)
       tail.rotation.set(-Math.PI/2,0,Math.PI/2);tail.position.set(0,.02,.48);bird.add(tail)
       const wings:THREE.Group[]=[]
       ;[-1,1].forEach(sd=>{
         const shoulder=new THREE.Group();shoulder.position.set(.20*sd,.16,-.08);bird.add(shoulder)
         const inner=new THREE.Mesh(wingShape(.78,.52),wingMat)
         inner.rotation.x=-Math.PI/2;if(sd<0)inner.rotation.z=Math.PI
         inner.castShadow=true;shoulder.add(inner)
         const elbow=new THREE.Group();elbow.position.set(.74*sd,0,.02);shoulder.add(elbow)
         const outer=new THREE.Mesh(wingShape(.92,.42),wingMat)
         outer.rotation.x=-Math.PI/2;if(sd<0)outer.rotation.z=Math.PI
         outer.castShadow=true;elbow.add(outer)
         shoulder.userData={side:sd,elbow};wings.push(shoulder)})
       bird.scale.setScalar(scale);bird.userData.wings=wings;return bird}
     const tints=['#8b98a8','#6d7b8c','#a7b2bd','#7c7468','#5d6b7a']
     for(let bi=0;bi<15;bi++){
       const bird=makeBird(1.0+((bi*37)%10)/20,tints[bi%5])
       bird.userData={...bird.userData,radius:56+((bi*29)%12),height:9+((bi*17)%6),lane:(bi%5)*3.2,
         angle:bi/15*Math.PI*2,speed:.05+((bi*13)%7)*.005,phase:bi*1.7,bob:.35+((bi*7)%5)*.16}
       scene.add(bird);birds.push(bird)}}
    ;(window as any).__birds=birds
    // ELEVATOR (southeast): shaft, steel doors, floor indicator
    box(4.4,7.6,.5,'#2b3648',20.5,3.8,15.55); solid(20.5,15.4,4.7,1.3)
    box(1.55,3.6,.16,'#9fb2c8',19.68,1.8,15.24);box(1.55,3.6,.16,'#8fa5bd',21.32,1.8,15.24)
    box(.07,3.6,.2,'#1f2937',20.5,1.8,15.22)
    const elevSign=label('🛗 ELEVATOR','#fbbf24',.85);elevSign.position.set(20.5,4.35,15.1);scene.add(elevSign)
    const ind=new THREE.Mesh(new THREE.CircleGeometry(.17,18),new THREE.MeshBasicMaterial({color:'#34d399'}));ind.position.set(20.5,3.85,15.2);scene.add(ind)
    if(S.plants)[[-20,-7],[20,-7],[-20,13],[20,13]].forEach(([x,z])=>{solid(x*sizeScale,z*sizeScale,1.0,1.0);makePlant(x*sizeScale,z*sizeScale,1)})
    if(S.lounge){ // lounge corner: sofa, table, rug
      const lr=new THREE.Mesh(new THREE.PlaneGeometry(7,4.4),new THREE.MeshStandardMaterial({color:S.accent,transparent:true,opacity:.16,roughness:1}));lr.rotation.x=-Math.PI/2;lr.position.set(-19,.04,3);lr.receiveShadow=true;scene.add(lr)
      solid(-19.5,1.6,5.0,2.0); solid(-19.5,3.6,2.5,1.4); box(4.4,1,1.5,S.accent,-19.5,.55,1.6); box(4.4,1.5,.4,S.accent,-19.5,1.15,.95); box(.5,1.1,1.5,S.accent,-21.6,.8,1.6); box(.5,1.1,1.5,S.accent,-17.4,.8,1.6)
      box(2.2,.14,1.1,S.desk,-19.5,.62,3.6); box(.1,.55,.9,'#334155',-20.4,.3,3.6); box(.1,.55,.9,'#334155',-18.6,.3,3.6)}
    if(S.town){ // STREET ENTRANCE: double glass doors on the sidewalk,
      // canopy + sign outside, crosswalk to the street. Walk straight out.
      const door=label('STREET ENTRANCE','#34d399',.72); door.position.set(-14,4.15,15.35); scene.add(door)
      box(.22,3.7,.5,'#2c3846',-15.85,1.85,16); box(.22,3.7,.5,'#2c3846',-12.15,1.85,16); box(3.95,.28,.5,'#2c3846',-14,3.82,16)
      ;[-14.82,-13.18].forEach(dx=>{
        const dg=new THREE.Mesh(new THREE.PlaneGeometry(1.58,3.55),new THREE.MeshPhysicalMaterial({color:'#cfe4dc',transparent:true,opacity:.2,roughness:.05,side:THREE.DoubleSide}))
        dg.position.set(dx,1.8,16.02); scene.add(dg)
        box(1.58,.14,.09,'#2c3846',dx,3.52,16.03);box(1.58,.14,.09,'#2c3846',dx,.14,16.03)
        box(.07,1.15,.07,'#c8a24a',dx+(dx<-14?.62:-.62),1.75,16.14)})
      // canopy over the sidewalk + posts + planters
      const canopy=box(6.4,.18,3.1,S.accent,-14,4.35,17.55);canopy.rotation.x=.1
      ;[-16.9,-11.1].forEach(px=>{box(.14,4.3,.14,'#2c3846',px,2.15,18.85);solidCircle(px,18.85,.32)})
      ;[-17.3,-10.7].forEach(px=>{box(1.5,.62,.8,'#4a4238',px,.31,16.85);solid(px,16.85,1.6,.95)
        for(let lf=0;lf<6;lf++){const bush=new THREE.Mesh(new THREE.SphereGeometry(.34,11,9),mat(lf%2?'#3f6b45':'#4d7a52',.95))
          bush.position.set(px-.5+lf*.2,.82,16.85+((lf%3)-1)*.16);bush.castShadow=true;scene.add(bush)}})
      // entry runner inside
      const runner=new THREE.Mesh(new THREE.PlaneGeometry(3.1,4.6),new THREE.MeshStandardMaterial({color:'#4c4640',roughness:1}))
      runner.rotation.x=-Math.PI/2;runner.position.set(-14,.04,13.4);runner.receiveShadow=true;scene.add(runner)
    }
    // ===== STACKED BUILDING: every business floor above the ground office.
    // Visible from the street (hidden inside so the floor stays open).
    const stackGroup=new THREE.Group();stackGroup.name='stack';stackGroup.visible=false;scene.add(stackGroup)
    {const floors=[...(((window as any).__stackFloors||[]) as any[])].sort((a,b)=>a.n-b.n)
     const cur=((window as any).__currentFloor||{}).n
     const slabMats=[0,1,2,3].map(k=>new THREE.MeshStandardMaterial({color:['#7d8a96','#97897a','#5d6b78','#8a7a68'][k],roughness:.75}))
     floors.forEach((f,i)=>{
       const y=8.1+i*3.35
       const slab=new THREE.Mesh(new THREE.BoxGeometry(45.4,3.2,31.4),slabMats[i%4]);slab.position.set(0,y+1.6,0);stackGroup.add(slab)
       for(let wx=-19;wx<=19;wx+=4.75){const win=new THREE.Mesh(new THREE.PlaneGeometry(3.1,1.9),
         new THREE.MeshStandardMaterial({color:f.n===cur?'#ffe9b0':'#9fc0d4',roughness:.18,metalness:.45,emissive:f.n===cur?'#8a6a1c':'#000000',emissiveIntensity:.55}))
         win.position.set(wx,y+1.75,15.73);stackGroup.add(win)}
       const band=new THREE.Mesh(new THREE.BoxGeometry(45.7,.42,31.7),mat(f.accent,.55,.15));band.position.set(0,y+.18,0);stackGroup.add(band)
       const fcv=document.createElement('canvas');fcv.width=1024;fcv.height=84;const fg2=fcv.getContext('2d')!
       fg2.fillStyle='rgba(10,18,28,.92)';fg2.beginPath();fg2.roundRect(4,4,1016,76,16);fg2.fill()
       fg2.fillStyle='#ffffff';fg2.font='900 42px system-ui';fg2.textAlign='center';fg2.textBaseline='middle'
       fg2.fillText((f.n+' · '+(f.logo||f.name)).toUpperCase().slice(0,38),512,44)
       const fsign=new THREE.Mesh(new THREE.PlaneGeometry(13,1.07),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(fcv),transparent:true}))
       fsign.position.set(0,y+3.0,15.78);stackGroup.add(fsign)})
     const roofY=8.1+floors.length*3.35
     const cap=new THREE.Mesh(new THREE.BoxGeometry(46.4,.5,32.4),mat('#39434e',.8));cap.position.set(0,roofY+.25,0);stackGroup.add(cap)
     const ant=new THREE.Mesh(new THREE.CylinderGeometry(.07,.12,6,6),mat('#9aa5b1',.6,.4));ant.position.set(14,roofY+3.4,0);stackGroup.add(ant)}

    // player (James): standing model walks, seated model sits in the chair.
    // Never a standing body stuck through the chair again.
    const player=new THREE.Group(); player.position.set(0,0,7.8); scene.add(player) // open commons, clear of the meeting table
    const playerStand=human(JAMES_LOOK,false); player.add(playerStand)
    const playerSit=human(JAMES_LOOK,true); playerSit.visible=false; player.add(playerSit)
    { // Captain = James: his real photo as the face on both models.
      // An invited guest is themselves, not James — their name rides along.
      const isGuest=meetingSession?.role==='guest'
      if(!isGuest){ // James's real face, wrapped on a curved patch so he reads
        // as a Sims-style character with a real head — never a flat sticker.
        const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d')!
        const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.repeat.x=-1
        const img=new Image();img.onload=()=>{g.clearRect(0,0,256,256)
          const sc=Math.max(256/img.width,256/img.height),w=img.width*sc,h=img.height*sc
          g.drawImage(img,(256-w)/2,(256-h)/2-14,w,h)
          g.globalCompositeOperation='destination-in'
          const fade=g.createRadialGradient(128,128,58,128,128,126)
          fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(.78,'rgba(0,0,0,1)');fade.addColorStop(1,'rgba(0,0,0,0)')
          g.fillStyle=fade;g.fillRect(0,0,256,256);tex.needsUpdate=true}
        img.src=(window as any).__officeProfile?.photo||(isOwner?'/james-captain.jpg':'')
        ;[playerStand,playerSit].forEach(model=>{
          const head=model.userData.head as THREE.Group
          const facePatch=new THREE.Mesh(
            new THREE.CylinderGeometry(.285,.27,.52,24,1,true,Math.PI-.72,1.44),
            new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}))
          facePatch.scale.set(.94,1,.99);facePatch.position.set(0,-.02,0);facePatch.name='captainFace';head.add(facePatch)})}
      const capTag=label(isGuest?String(meetingSession?.name||'GUEST').toUpperCase():String(((window as any).__officeProfile?.name||(isOwner?'James':'Captain'))+' · CAPTAIN').toUpperCase(),isGuest?'#38bdf8':'#fbbf24',.66); capTag.position.set(0,2.85,0); player.add(capTag)
    }
    // Sims plumbob over James — green diamond, spins and bobs. That's him.
    const plumbob=new THREE.Group()
    {const pm=new THREE.MeshPhysicalMaterial({color:'#22c55e',roughness:.15,clearcoat:.9,emissive:new THREE.Color('#16a34a'),emissiveIntensity:.55,transparent:true,opacity:.94})
     const top=new THREE.Mesh(new THREE.ConeGeometry(.17,.34,6),pm);top.position.y=.17;plumbob.add(top)
     const bot=new THREE.Mesh(new THREE.ConeGeometry(.17,.34,6),pm);bot.rotation.x=Math.PI;bot.position.y=-.17;plumbob.add(bot)
     plumbob.position.y=3.42;player.add(plumbob)}
    const ring=new THREE.Mesh(new THREE.RingGeometry(.62,.8,32),new THREE.MeshBasicMaterial({color:'#fbbf24',side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2; ring.position.y=.05; scene.add(ring)
    const youTag=label(isOwner?'YOU · JAMES':'YOU · CAPTAIN','#fbbf24',.55); youTag.visible=false; scene.add(youTag)

    // ===== OTTO the manager — a real robot on the floor, not just a chat.
    // He runs the departments: walks desk to desk in each clustered pod,
    // pauses, looks at that agent's screen, and his bubble shows the REAL
    // status/progress from the bridge. Click him to talk to OTTO.
    const otto=ottoBot('#22d3ee',false);otto.scale.setScalar(1.14);otto.position.set(4.8,0,-6.2);scene.add(otto)
    const ottoTag=label('🤖 OTTO · MANAGER','#22d3ee',.62);ottoTag.position.y=3.15;otto.add(ottoTag)
    const ottoRing=new THREE.Mesh(new THREE.RingGeometry(.55,.72,32),new THREE.MeshBasicMaterial({color:'#22d3ee',side:THREE.DoubleSide,transparent:true,opacity:.8}))
    ottoRing.rotation.x=-Math.PI/2;ottoRing.position.y=.045;scene.add(ottoRing)
    const ottoHit=new THREE.Mesh(new THREE.BoxGeometry(1.7,3.1,1.7),new THREE.MeshBasicMaterial({visible:false}))
    ottoHit.position.y=1.55;ottoHit.userData.station='otto';otto.add(ottoHit);hitMeshes.push(ottoHit)
    const bubbleCv=document.createElement('canvas');bubbleCv.width=1024;bubbleCv.height=176
    const bubbleTex=new THREE.CanvasTexture(bubbleCv);bubbleTex.colorSpace=THREE.SRGBColorSpace
    const bubble=new THREE.Sprite(new THREE.SpriteMaterial({map:bubbleTex,transparent:true,depthTest:false}))
    bubble.scale.set(6.4,1.1,1);bubble.position.y=4.05;bubble.renderOrder=30;otto.add(bubble)
    let bubbleText=''
    const setBubble=(main:string,sub:string,color:string)=>{
      const key=main+'|'+sub;if(key===bubbleText)return;bubbleText=key
      const g=bubbleCv.getContext('2d')!;g.clearRect(0,0,1024,176)
      g.fillStyle='rgba(8,20,34,.92)';g.beginPath();g.roundRect(6,6,1012,140,30);g.fill()
      g.strokeStyle=color;g.lineWidth=5;g.stroke()
      g.fillStyle='rgba(8,20,34,.92)';g.beginPath();g.moveTo(478,146);g.lineTo(546,146);g.lineTo(512,172);g.closePath();g.fill()
      g.textAlign='center';g.fillStyle='#f8fafc';g.font='900 47px system-ui'
      g.fillText(main.slice(0,42),512,66)
      g.fillStyle='#a5f3fc';g.font='700 36px system-ui';g.fillText(sub.slice(0,52),512,118)
      bubbleTex.needsUpdate=true}
    setBubble('OTTO — running the floor','Checking every department, desk by desk','#22d3ee')
    type OttoStop={x:number;z:number;agentId?:string}
    const ottoRoute=():OttoStop[]=>{
      const order=TEAMS.map(t=>t.name);const stops:OttoStop[]=[];let lastTeam='',prev:Agent|null=null
      const crew=[...agentsRef.current].sort((a,b)=>order.indexOf(a.team)-order.indexOf(b.team)||a.x-b.x)
      for(const a of crew){
        if(a.team!==lastTeam){ // out to the center aisle, across, into the next pod — never through desks
          if(prev)stops.push({x:Math.sign(prev.x||1)*4.8,z:prev.z+2.75})
          stops.push({x:Math.sign(a.x||1)*4.8,z:a.z+2.75});lastTeam=a.team}
        stops.push({x:a.x,z:a.z+2.75,agentId:a.id});prev=a}
      if(prev)stops.push({x:Math.sign(prev.x||1)*4.8,z:prev.z+2.75})
      stops.push({x:4.8,z:-6.2}) // back to his spot by the captain, then loop
      return stops}
    let ottoStops=ottoRoute(),ottoIdx=0,ottoWait=1.2,ottoPhase=0,ottoChecking:Agent|null=null

    let yaw=-.62, pitch=.72, dist=31, fpYaw=Math.PI, fpPitch=0, jumpV=0, jumpY=0, target:THREE.Vector3|null=null, targetQueue:THREE.Vector3[]=[], pending:Agent|null=null, sitting=false, spotMsg='', walkPhase=0
    const keys=new Set<string>(); const joy={x:0,y:0}
    const onKey=(down:boolean)=>(e:KeyboardEvent)=>{const t=e.target as HTMLElement|null;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable)){keys.clear();return}const k=e.key.toLowerCase(); if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(k)){down?keys.add(k):keys.delete(k); if(down){target=null;targetQueue=[];sitting=false} if(k===' '&&down&&jumpY===0)jumpV=4.6}}
    const kd=onKey(true),ku=onKey(false); addEventListener('keydown',kd); addEventListener('keyup',ku)
    ;(window as any).__joy=(x:number,y:number)=>{joy.x=x;joy.y=y;if(x||y){target=null;targetQueue=[];sitting=false}}
    // OPEN PLAN routing: walk straight there. Only furniture has collision.
    const deptAt=(x:number,z:number)=>TEAMS.map(c=>{const [cx,cz]=teamPos[c.name];return{name:c.name,cx,cz}}).find(d=>Math.abs(x-d.cx)<6.8&&Math.abs(z-d.cz)<3.3)
    const routeTo=(dest:THREE.Vector3,_destDept?:string)=>{
      const p=player.position,out=dest.z>16.4,inside=p.z<=16.4
      if(out&&inside)return [new THREE.Vector3(-14,0,13.9),new THREE.Vector3(-14,0,18.6),dest]
      if(!out&&!inside)return [new THREE.Vector3(-14,0,18.6),new THREE.Vector3(-14,0,13.9),dest]
      return [dest]}
    const setRoute=(pts:THREE.Vector3[])=>{const snapped=pts.map(pt=>{const f=nearestFree(pt.x,pt.z);return new THREE.Vector3(f.x,0,f.z)});target=snapped[0]||null;targetQueue=snapped.slice(1)}
    apiRef.current={
      goAgent:(a)=>{pending=a;sitting=false;setRoute(routeTo(new THREE.Vector3(a.x,0,a.z+2.55),a.team))},
      goCaptain:()=>{pending=null;sitting=true;setRoute(routeTo(new THREE.Vector3(0,0,-11.2)))},
      rename:(n)=>drawSign(n&&n!=='Agent Office'&&n!=='My Agent Office'?n:"Captain's Office"),
      goSpot:(x,z,msg)=>{pending=null;sitting=false;spotMsg=msg;setRoute(routeTo(new THREE.Vector3(x,0,z)))},
    }
    // pointer: drag orbit vs click walk/select
    const ray=new THREE.Raycaster(); let downAt=0,downXY=[0,0],dragging=false
    const el=renderer.domElement; el.style.touchAction='none'
    el.addEventListener('pointerdown',e=>{downAt=Date.now();downXY=[e.clientX,e.clientY];dragging=false})
    el.addEventListener('pointermove',e=>{
      if(document.pointerLockElement===el){fpYaw-=(e.movementX||0)*.0024;fpPitch=THREE.MathUtils.clamp(fpPitch-(e.movementY||0)*.0024,-1.2,1.2);return}
      if(e.buttons&&Math.hypot(e.clientX-downXY[0],e.clientY-downXY[1])>7){dragging=true;yaw-=(e.movementX||0)*.005;pitch=THREE.MathUtils.clamp(pitch-(e.movementY||0)*.004,.35,1.35);
        fpYaw-=(e.movementX||0)*.004;fpPitch=THREE.MathUtils.clamp(fpPitch-(e.movementY||0)*.003,-1.2,1.2)}})
    el.addEventListener('wheel',e=>{const mode=(window as any).__camMode
      if(mode==='city'){dist=THREE.MathUtils.clamp(dist+Math.sign(e.deltaY)*7,26,175)
        if(dist<=30&&e.deltaY<0)dispatchEvent(new CustomEvent('agent-office-enter-office'))}
      else{dist=THREE.MathUtils.clamp(dist+Math.sign(e.deltaY)*2.4,13,58)
        if(dist>=56&&e.deltaY>0)dispatchEvent(new CustomEvent('agent-office-city-view'))}},{passive:true})
    el.addEventListener('pointerup',e=>{ if((window as any).__camMode==='first'&&document.pointerLockElement!==el){el.requestPointerLock?.();return}
      if(dragging||Date.now()-downAt>450) return
      const r=el.getBoundingClientRect(); const nd=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1); ray.setFromCamera(nd,camera)
      const hitA=ray.intersectObjects(hitMeshes)[0]
      if(hitA&&hitA.object.userData.station){dispatchEvent(new CustomEvent('agent-office-station',{detail:hitA.object.userData.station}));return}
      if(hitA){const a=agentsRef.current.find(x=>x.id===hitA.object.userData.agentId)!; apiRef.current?.goAgent(a); return}
      let hitF=ray.intersectObject(floor)[0]; if(!hitF){const gp=new THREE.Plane(new THREE.Vector3(0,1,0),0);const pt=new THREE.Vector3();if(ray.ray.intersectPlane(gp,pt)&&pt.z>16&&Math.abs(pt.x)<30)hitF={point:pt} as any} if(hitF){pending=null;sitting=false;const raw=hitF.point;const dest=raw.z>16?new THREE.Vector3(THREE.MathUtils.clamp(raw.x,-27,27),0,THREE.MathUtils.clamp(raw.z,16.8,29.2)):new THREE.Vector3(THREE.MathUtils.clamp(raw.x,-21*sizeScale,21*sizeScale),0,THREE.MathUtils.clamp(raw.z,-14.5*sizeScale,14.5*sizeScale));setRoute(routeTo(dest,deptAt(dest.x,dest.z)?.name))}
    })
    const PR=.38 // player radius
    const blocked=(x:number,z:number)=>{
      const inOffice=x>=-21.6*sizeScale&&x<=21.6*sizeScale&&z>=-15.1*sizeScale&&z<=15.55*sizeScale
      const inDoorway=S.town&&x>=-15.55&&x<=-12.45&&z>15.55&&z<=18.9
      const onStreet=x>=-29&&x<=29&&z>16.2&&z<=29.4
      if(!inOffice&&!inDoorway&&!onStreet)return true
      for(const c of colliders){if(c.id==='captainChair'&&sitting)continue
        if(x>c.x1-PR&&x<c.x2+PR&&z>c.z1-PR&&z<c.z2+PR)return true}
      for(const c of circles){const dx=x-c.x,dz=z-c.z;if(dx*dx+dz*dz<(c.r+PR)*(c.r+PR))return true}
      return false}
    // Nearest open floor point — used to unstick the captain and to snap
    // click/route destinations out of tables and desks.
    const nearestFree=(x:number,z:number)=>{
      if(!blocked(x,z))return{x,z}
      for(let r=.3;r<=5;r+=.3){for(let a=0;a<16;a++){const nx=x+Math.cos(a/16*Math.PI*2)*r,nz=z+Math.sin(a/16*Math.PI*2)*r
        if(!blocked(nx,nz))return{x:nx,z:nz}}}
      return{x:0,z:7.8}}
    const tryMove=(dx:number,dz:number)=>{
      const p=player.position
      // If somehow inside furniture, pop out to open floor first — never trapped.
      if(!sitting&&blocked(p.x,p.z)){const f=nearestFree(p.x,p.z);p.x=f.x;p.z=f.z}
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15))
      for(let i=0;i<steps;i++){const sx=dx/steps,sz=dz/steps
        if(!blocked(p.x+sx,p.z))p.x+=sx
        if(!blocked(p.x,p.z+sz))p.z+=sz}
      p.x=THREE.MathUtils.clamp(p.x,-29,29);p.z=THREE.MathUtils.clamp(p.z,-15.1*sizeScale,29.4)}
    let raf=0,tick=0,stuckT=0; const clock=new THREE.Clock()
    const loop=()=>{raf=requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.1);const t=clock.elapsedTime;tick++
      arms.forEach((a,i)=>{const base=(a.userData.base as number)??0.72;a.rotation.x=base+Math.sin(t*8.5+i*1.9)*.13})
      agentHeads.forEach((h,i)=>{h.rotation.y=Math.sin(t*.55+i*1.3)*.14;h.rotation.x=.06+Math.sin(t*.8+i*2.1)*.045})
      if(!sitting&&blocked(player.position.x,player.position.z)){const f=nearestFree(player.position.x,player.position.z);player.position.x=f.x;player.position.z=f.z}
      ;(window as any).__playerPos={x:player.position.x,z:player.position.z,rotation:player.rotation.y,blocked:blocked(player.position.x,player.position.z)}
      const move=new THREE.Vector3()
      if(keys.has('w')||keys.has('arrowup'))move.z-=1; if(keys.has('s')||keys.has('arrowdown'))move.z+=1
      if(keys.has('a')||keys.has('arrowleft'))move.x-=1; if(keys.has('d')||keys.has('arrowright'))move.x+=1
      move.x+=joy.x; move.z+=joy.y
      let walking=false
      if(move.lengthSq()>0){const mode=(window as any).__camMode;move.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),mode==='first'||mode==='third'?fpYaw+Math.PI:yaw);
        const sp=keys.has('shift')?12.5:7;tryMove(move.x*sp*dt,move.z*sp*dt);walking=true;
        player.rotation.y=mode==='first'?fpYaw+Math.PI:Math.atan2(move.x,move.z)+Math.PI}
      else if(target){const d=target.clone().sub(player.position);d.y=0;const len=d.length()
        if(len<.28){
          if(targetQueue.length){target=targetQueue.shift()!}
          else{const arrived=pending;target=null;pending=null;if(arrived)setSelected(agentsRef.current.find(a=>a.id===arrived.id)||arrived);if(sitting)setWall(true);if(spotMsg){setToast(spotMsg);spotMsg='';setTimeout(()=>setToast(''),4200)}}}
        else{d.normalize();const step=Math.min(dt*7.5,len);const bx=player.position.x,bz=player.position.z;tryMove(d.x*step,d.z*step);walking=true;
          player.rotation.y=Math.atan2(d.x,d.z)+Math.PI
          // stuck against furniture on a waypoint: skip to the next leg, never clip through
          if(Math.hypot(player.position.x-bx,player.position.z-bz)<step*.25){stuckT+=dt;if(stuckT>.9){stuckT=0;target=targetQueue.shift()||null;if(!target)pending=null}}else stuckT=0}}
      jumpY=Math.max(0,jumpY+jumpV*dt); if(jumpY>0||jumpV>0)jumpV-=13*dt; if(jumpY===0)jumpV=0
      const meetingSeatedNow=Boolean((window as any).__meetingSeated)&&!target&&!walking
      const seatedNow=(sitting||meetingSeatedNow)&&!target
      playerStand.visible=!seatedNow; playerSit.visible=seatedNow
      if(sitting&&!target){player.position.set(0,0,-11.2);player.rotation.y=0}
      else if(meetingSeatedNow){player.rotation.y=Math.atan2(0-player.position.x,3-player.position.z)+Math.PI}
      // walk cycle: legs + arms swing, body bob; settles to idle when stopped
      walkPhase+=dt*(walking?10.5:0)
      const swing=walking?Math.sin(walkPhase)*.55:0
      ;(playerStand.userData.legs as THREE.Object3D[]).forEach((leg,i)=>{leg.rotation.x+=( (i? -swing:swing)-leg.rotation.x)*.35})
      ;[-1,1].forEach(sd=>{const arm=playerStand.userData['arm'+sd] as THREE.Object3D;const goal=walking?(sd<0?-swing:swing)*.7:.06;arm.rotation.x+=(goal-arm.rotation.x)*.3})
      player.position.y=(walking?Math.abs(Math.sin(walkPhase))*.07:0)+jumpY

      // OTTO runs the departments — walk, check the real desk, move on.
      {const stop=ottoStops[ottoIdx]
       let ottoWalking=false
       if(ottoWait>0){ottoWait-=dt
         if(ottoChecking){const a=agentsRef.current.find(x=>x.id===ottoChecking!.id)||ottoChecking
           const pct=Math.max(0,Math.min(100,Math.round(a.progress)))
           setBubble(`✓ ${a.name} · ${a.team}`,a.status==='working'?`Working — ${pct}% · ${a.task}`:a.status==='queued'?`Queued — ${a.task}`:a.status==='done'?'Done — ready for your review':'Idle — ready for work',a.color)
           otto.rotation.y+=(0-otto.rotation.y)*.12 // face the agent + screen
           const arm=otto.userData['arm1'] as THREE.Object3D;arm.rotation.x+=(1.15-arm.rotation.x)*.12 // point/check gesture
           ;(otto.userData.head as THREE.Object3D).rotation.x=.16+Math.sin(t*2.4)*.05}
       } else if(stop){
         const d=new THREE.Vector3(stop.x-otto.position.x,0,stop.z-otto.position.z);const len=d.length()
         if(len<.22){ottoIdx++
           if(stop.agentId){ottoChecking=agentsRef.current.find(x=>x.id===stop.agentId)||null;ottoWait=2.6}
           else{ottoChecking=null;ottoWait=.35}
           if(ottoIdx>=ottoStops.length){ottoStops=ottoRoute();ottoIdx=0;ottoWait=2.2;ottoChecking=null
             setBubble('OTTO — round complete','Every desk checked. Starting again.','#22d3ee')}}
         else{d.normalize();const step=Math.min(dt*3.4,len);otto.position.x+=d.x*step;otto.position.z+=d.z*step;ottoWalking=true
           const want=Math.atan2(d.x,d.z)+Math.PI;let diff=want-otto.rotation.y
           while(diff>Math.PI)diff-=Math.PI*2;while(diff<-Math.PI)diff+=Math.PI*2
           otto.rotation.y+=diff*.18
           const arm=otto.userData['arm1'] as THREE.Object3D;arm.rotation.x+=(Math.sin(ottoPhase)*.5-arm.rotation.x)*.3
           ;(otto.userData.head as THREE.Object3D).rotation.x*=.9}}
       ottoPhase+=dt*(ottoWalking?9:0)
       const oSwing=ottoWalking?Math.sin(ottoPhase)*.5:0
       ;(otto.userData.legs as THREE.Object3D[]).forEach((leg,i)=>{leg.rotation.x+=((i?-oSwing:oSwing)-leg.rotation.x)*.35})
       ;(otto.userData.shins as THREE.Object3D[]).forEach((shin,i)=>{const bend=ottoWalking?Math.max(0,-Math.sin(ottoPhase+(i?Math.PI:0)))*.65:0;shin.rotation.x+=(-bend-shin.rotation.x)*.35})
       const oArmL=otto.userData['arm-1'] as THREE.Object3D;oArmL.rotation.x+=((ottoWalking?-oSwing*.65:.05)-oArmL.rotation.x)*.3
       otto.position.y=ottoWalking?Math.abs(Math.sin(ottoPhase))*.06:Math.sin(t*1.8)*.015
       ottoRing.position.set(otto.position.x,.045,otto.position.z)
       ;(window as any).__ottoPos={x:otto.position.x,z:otto.position.z,checking:ottoChecking?.name||null,stop:ottoIdx}}
      plumbob.rotation.y=t*1.6;plumbob.position.y=3.42+Math.sin(t*2.1)*.09
      // James idle life: breathing + head, never a frozen marshmallow
      if(!walking&&!seatedNow){playerStand.scale.y=1+Math.sin(t*1.7)*.006
        ;(playerStand.userData.head as THREE.Object3D).rotation.y=Math.sin(t*.45)*.16}
      ;(playerStand.userData.shins as THREE.Object3D[]).forEach((shin,i)=>{const bend=walking?Math.max(0,-Math.sin(walkPhase+(i?Math.PI:0)))*.7:0;shin.rotation.x+=(-bend-shin.rotation.x)*.35})
      ring.position.set(player.position.x,.05,player.position.z); youTag.position.set(player.position.x,3.1,player.position.z)
      if(tick%45===0){agentsRef.current.forEach(a=>drawScreen(a,tick/45));(window as any).__drawMeetingScreen?.()}
      // Live meeting people: real participants only, at their real walked /
      // seated position. No fake guests sitting at the table.
      const meetingPeople=(((window as any).__meetingParticipants||[]) as any[])
        .filter(p=>p.id!==(window as any).__meetingMe&&p.online)
      const avatarMap=((window as any).__meetingAvatars||((window as any).__meetingAvatars=new Map())) as Map<string,any>
      const seenPeople=new Set<string>()
      meetingPeople.forEach((p:any)=>{
        seenPeople.add(p.id)
        let entry=avatarMap.get(p.id)
        if(!entry||entry.seated!==Boolean(p.seated)||entry.name!==p.name){
          if(entry){scene.remove(entry.body);scene.remove(entry.tag)}
          const body=person(p.color||'#38bdf8',Boolean(p.seated));scene.add(body)
          const tag=label((p.role==='admin'?'👑 ':'')+p.name+(p.muted?' 🔇':' 🎤'),p.color||'#f8fafc',.55);scene.add(tag)
          entry={body,tag,seated:Boolean(p.seated),name:p.name};avatarMap.set(p.id,entry)
        }
        entry.body.position.set(p.x??0,0,p.z??7.8)
        entry.body.rotation.y=p.rotation??0
        entry.tag.position.set(p.x??0,2.85,p.z??7.8)
      })
      ;[...avatarMap.entries()].forEach(([pid,entry]:any)=>{
        if(!seenPeople.has(pid)){scene.remove(entry.body);scene.remove(entry.tag);avatarMap.delete(pid)}
      })
      const holoObj=scene.getObjectByName('holo');if(holoObj){holoObj.rotation.y=t*.35;holoObj.position.y=2.55+Math.sin(t*1.4)*.07} const hc=scene.getObjectByName('holoCore');if(hc)hc.position.y=2.55+Math.sin(t*1.4)*.07
      const ringIdx=[0,1];ringIdx.forEach(ri=>{const hr=scene.getObjectByName('holoRing'+ri);if(hr){hr.rotation.z=t*(.25+ri*.15);hr.position.y=2.55+Math.sin(t*1.4)*.07}});
      ((window as any).__birds||[]).forEach((bird:any)=>{const u=bird.userData;u.angle+=dt*u.speed
        const px=Math.sin(u.angle)*u.radius,pz=-60-u.lane+Math.cos(u.angle)*13
        const py=u.height+Math.sin(t*.7+u.phase)*u.bob
        const nx=Math.sin(u.angle+.05)*u.radius,nz=-60-u.lane+Math.cos(u.angle+.05)*13
        bird.position.set(px,py,pz);bird.lookAt(nx,py+Math.cos(t*.7+u.phase)*.25,nz)
        bird.rotateY(Math.PI) // model head/beak face -Z; lookAt aims +Z at travel. Flip = head-first, never backwards.
        bird.rotateZ(-.3) // bank into the turn
        const glide=Math.max(0,Math.sin(t*.45+u.phase*2.1))
        const flap=Math.sin(t*7.5+u.phase)*(1-glide*.92)
        ;(u.wings||[]).forEach((w:any)=>{const sd=w.userData.side
          w.rotation.z=sd*(.1+flap*.48+glide*.16)
          w.userData.elbow.rotation.z=sd*(flap*.5-.08)})})
      ;((window as any).__cars||[]).forEach((car:any)=>{const u=car.userData
        if(u.axis==='x'){car.position.x+=dt*u.speed;if(car.position.x>240)car.position.x=-240;if(car.position.x<-240)car.position.x=240}
        else{car.position.z+=dt*u.speed;if(car.position.z>240)car.position.z=-240;if(car.position.z<-240)car.position.z=240}})
      ;((window as any).__clouds||[]).forEach((cl:any)=>{cl.position.x+=dt*cl.userData.speed;if(cl.position.x>260)cl.position.x=-260})
      ;((window as any).__beacons||[]).forEach((bc:any)=>{bc.visible=true}) // steady beacons, no blink flicker
      const precipObj=scene.getObjectByName('precip') as THREE.Points|undefined;if(precipObj){const attr=precipObj.geometry.getAttribute('position') as THREE.BufferAttribute;const fall=(S.weather==='rain'?26:3.2)*dt;for(let i=0;i<attr.count;i++){let y=attr.getY(i)-fall;if(y<0)y=45;attr.setY(i,y);if(S.weather==='snow')attr.setX(i,attr.getX(i)+Math.sin(t*1.7+i)*dt*.7)}attr.needsUpdate=true}
      const steamObj=scene.getObjectByName('steam');if(steamObj){steamObj.position.y=2.95+Math.sin(t*2.2)*.09;steamObj.scale.setScalar(1+Math.sin(t*2.2)*.25)}
      const mode=(window as any).__camMode||'orbit'
      player.visible=mode!=='first'
      if(mode==='first'&&!sitting){
        camera.position.set(player.position.x,2.05+jumpY,player.position.z)
        const look=new THREE.Vector3(player.position.x+Math.sin(fpYaw)*Math.cos(fpPitch),2.05+jumpY+Math.sin(fpPitch),player.position.z+Math.cos(fpYaw)*Math.cos(fpPitch))
        camera.lookAt(look)
      } else if(mode==='third'&&!sitting){
        const back=new THREE.Vector3(player.position.x-Math.sin(fpYaw)*6.5,3.6+jumpY,player.position.z-Math.cos(fpYaw)*6.5)
        camera.position.lerp(back,.18)
        camera.lookAt(player.position.x,1.7+jumpY,player.position.z)
      } else if(mode==='city'){
        const focus=new THREE.Vector3(0,20,0)
        camera.position.set(focus.x+Math.sin(yaw)*Math.cos(pitch)*Math.max(dist,70),focus.y+Math.sin(pitch)*Math.max(dist,70),focus.z+Math.cos(yaw)*Math.cos(pitch)*Math.max(dist,70))
        camera.lookAt(focus)
      } else {
        const focus=sitting&&!target?new THREE.Vector3(0,2.6,-13.4):player.position.clone().add(new THREE.Vector3(0,1.2,0))
        const camDist=sitting&&!target?13:Math.min(dist,42), camPitch=sitting&&!target?.62:pitch, camYaw=sitting&&!target?0:yaw
        camera.position.set(focus.x+Math.sin(camYaw)*Math.cos(camPitch)*camDist,focus.y+Math.sin(camPitch)*camDist,focus.z+Math.cos(camYaw)*Math.cos(camPitch)*camDist)
        camera.lookAt(focus)
      }
      // dollhouse: a window wall never blocks the camera — hide the one(s)
      // the camera is outside of; from inside (first person) all walls show.
      ;((window as any).__walls||[]).forEach((w:any)=>{const c=w.axis==='x'?camera.position.x:camera.position.z
        w.g.visible=(c-w.at)*w.inside>-1.5})
      const stackObj=scene.getObjectByName('stack');if(stackObj)stackObj.visible=mode==='city'||player.position.z>15.8||camera.position.z>34
      if(composer)composer.render();else renderer.render(scene,camera)}
    loop()
    let resizeT:any=null;const onResize=()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(!mount.clientWidth||!mount.clientHeight)return;camera.aspect=mount.clientWidth/mount.clientHeight;camera.updateProjectionMatrix();renderer.setSize(mount.clientWidth,mount.clientHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));composer?.setSize(mount.clientWidth,mount.clientHeight)},80)}
    addEventListener('resize',onResize)
    return ()=>{cancelAnimationFrame(raf);removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('resize',onResize);renderer.dispose();mount.removeChild(el)}
  },[settings,agents.length,floorLogo,floorLogoImage,floor.n,allFloors.length,meetingSession?.role,meetingSession?.name])

  useEffect(()=>{
    if(ottoSession?.on)return // bridge autoqueue owns the floor during a keep-active session
    if(!settings.autonomous)return
    let stopped=false
    const run=async()=>{
      if(stopped)return
      const last=Number(localStorage.getItem('agentOfficeAutoLast')||0)
      if(Date.now()-last<settings.autoMinutes*60*1000)return
      const active=new Set(jobs.filter(j=>j.status==='queued'||j.status==='claimed'||j.status==='working').map(j=>j.agentId))
      const idle=agentsRef.current.filter((a,idx)=>{const pl=localStorage.getItem('officePlan')||'higher';const cap=pl==='starter'?4:pl==='unlimited'?12:Infinity;const extra=Math.max(0,Number(localStorage.getItem('extraAgentSlots')||0));return idx<(cap===Infinity?Infinity:cap+extra)}).filter(a=>!active.has(a.id)&&a.status!=='working'&&a.status!=='queued'&&permsFor(a.id).autonomous)
      if(!idle.length)return
      if(byok.provider!=='muse'&&byok.apiKey&&byok.model){
        localStorage.setItem('agentOfficeAutoLast',String(Date.now()))
        for(const a of idle){
          setAgents(prev=>prev.map(x=>x.id===a.id?{...x,task:a.standing,status:'working',progress:10}:x))
          try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:`You are ${a.name}, ${a.role} in the ${a.team} team. Autonomous standing job — do it and report back short and plain:
${a.standing}`,...byok})})
            const d=await r.json();setAgents(prev=>prev.map(x=>x.id===a.id?{...x,status:'done',progress:100,result:d.report||d.error||'No reply.'}:x))
          }catch(e){setAgents(prev=>prev.map(x=>x.id===a.id?{...x,status:'done',progress:100,result:'Autonomous key call failed: '+(e as Error).message}:x))}
        }
        setToast('🤖 Autonomous teams finished a standing-work cycle on your key.');setTimeout(()=>setToast(''),6000);return
      }
      if(!museOn){setToast('🤖 Autonomous is on — authorize Muse or hook up OpenAI/Claude so teams can actually run.');setTimeout(()=>setToast(''),7000);return}
      localStorage.setItem('agentOfficeAutoLast',String(Date.now()))
      for(const team of TEAMS.map(t=>t.name))await launchTeam(team,true)
      setToast('🤖 Autonomous cycle launched — every team queued real standing work. Watch their screens.');setTimeout(()=>setToast(''),7000)
    }
    const first=setTimeout(run,2500);const t=setInterval(run,30000)
    return ()=>{stopped=true;clearTimeout(first);clearInterval(t)}
  },[settings.autonomous,settings.autoMinutes,museOn,byok.provider,byok.apiKey,byok.model,jobs.length,ottoSession?.on])
  const sel = selected ? agents.find(a=>a.id===selected.id)||selected : null
  // What an agent knows rides with every job: their renamed identity,
  // retraining notes, and their uploaded documents / research papers /
  // research databases (theirs + their team's + the shared research base).
  const knowledgeFor=(agent:Agent)=>{
    const docs=((sharedRef.current.documents||[]) as any[]).filter(d=>d.agentId===agent.id||d.owner===agent.name||d.folder==='Research database'||d.folder===agent.team)
    let out='',used=0
    for(const d of docs.slice(-12)){const body=String(d.body||'');const take=body.slice(0,Math.max(0,7000-used));if(!take)break
      out+=`\n--- ${d.title} (${d.folder}${d.kind?' · '+d.kind:''}) ---\n${take}`;used+=take.length;if(used>=7000)break}
    return out}
  const agentBrief=(agent:Agent)=>`[Agent profile — ${agent.name}, ${agent.role}, ${agent.team} team. Personality: ${agent.personality} Traits: ${agent.trait}.${agent.training?` Captain's retraining / standing instructions: ${agent.training}`:''}]${knowledgeFor(agent)?`\n[Knowledge base ${agent.name} pulls from — uploaded documents, research papers and research databases. Use it, cite which source you used, and say plainly when it does not cover the question:]${knowledgeFor(agent)}\n`:''}`
  const gateToast=(agent:Agent)=>{setToast(`🔒 ${agent.name} is over your ${planInfo.name} agent seats (${agentSeatLabel}). Add agents at $2.99/agent/month up to 24 total in Back office → Plan & access; more than 24 is Custom.`);setTimeout(()=>setToast(''),6000)}
  // Rename / retrain an agent by clicking them. Saved on this device and
  // applied on every load; the new name/role/training ride with every job.
  const saveAgentOverride=(agent:Agent,patch:Partial<Agent>)=>{
    const next={...agent,...patch,id:agent.id}
    setAgents(prev=>prev.map(a=>a.id===agent.id?next:a));setSelected(next)
    try{const ov=JSON.parse(localStorage.getItem('agentOverrides')||'{}');ov[agent.id]={...(ov[agent.id]||{}),...patch};localStorage.setItem('agentOverrides',JSON.stringify(ov))}catch{}
    try{const custom=JSON.parse(localStorage.getItem('customAgents')||'[]') as Agent[];if(custom.some(a=>a.id===agent.id))localStorage.setItem('customAgents',JSON.stringify(custom.map(a=>a.id===agent.id?next:a)))}catch{}
    setToast(`✏️ ${next.name} saved — new name, role and training apply to every job from now on.`);setTimeout(()=>setToast(''),5000)}
  // Upload documents / research papers / research databases. Text is read
  // in the browser, filed in the cabinets, and pulled into that agent's
  // jobs (shared research database = everybody pulls from it).
  const uploadKnowledge=async(files:FileList|File[],agent?:Agent)=>{
    const list=[...files];if(!list.length)return
    let filed=0
    for(const f of list){
      let body=''
      try{body=(await f.text()).slice(0,60000)}catch{body=''}
      if(!body.trim()){setToast(`⚠️ Could not read text from ${f.name} — use .txt, .md, .csv, .json, .tsv, .log, .xml or .html (export PDFs to text first).`);setTimeout(()=>setToast(''),6000);continue}
      const doc={id:'doc-'+Date.now().toString(36)+'-'+filed,title:f.name,body,folder:'Research database',owner:agent?agent.name:'Captain',agentId:agent?agent.id:'',kind:'uploaded document / research paper'}
      await postShared({type:'document',...doc})
      setShared((prev:any)=>({...prev,documents:[...(prev.documents||[]),{...doc,updatedAt:Date.now()}]}))
      filed++}
    if(filed)setToast(`📚 ${filed} file${filed>1?'s':''} added to ${agent?agent.name+'\'s':'the shared'} research database — pulled into ${agent?agent.name+'\'s':'every agent\'s'} jobs automatically.`),setTimeout(()=>setToast(''),6000)}
  async function queueForMuse(agent:Agent,text:string){
    if(!isAgentActive(agent.id)){gateToast(agent);return ''}
    text=agentBrief(agent)+'\nJob: '+text
    try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'job',agentId:agent.id,agentName:agent.name,team:agent.team,job:text})})}catch{}
    const perms=permsFor(agent.id);const cmd=`Agent Office — ${agent.name} (${agent.team}) has a queued job on my Agent Office bridge. Permissions: browser=${perms.browser}, documents=${perms.documents}, MCP=${perms.mcp}, adsSpend=${perms.ads?'approved':'ASK CAPTAIN FIRST'}, sendPublish=${perms.sendPublish?'approved':'ASK CAPTAIN FIRST'}, autonomous=${perms.autonomous}. Job: ${text} Claim it, work it for real with your agents/browser and everything you know about my businesses, push ${agent.name}'s actual screen (screenshot + url + progress) to the bridge as you go, and post the result back. I am watching in real time.`
    try{await navigator.clipboard.writeText(cmd);setCopied(cmd)}catch{setCopied(cmd)}
    return cmd
  }
  async function authorizeMuse(){
    if(isCustomer){ // pair THEIR Muse — never James's
      try{const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'pair-code'})})
        const d=await r.json()
        if(d.ok&&d.code){setPairing({code:d.code,expiresAt:d.expiresAt});try{await navigator.clipboard.writeText(`Redeem my Agent Office pairing code ${d.code} for workspace ${tenant.id} — pair yourself to my office only.`)}catch{};return true}
        setToast(d.error||'Could not mint a pairing code — try again.');setTimeout(()=>setToast(''),6000)
      }catch{setToast('Could not mint a pairing code — check connection.');setTimeout(()=>setToast(''),6000)}
      return false
    }
    try{const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'authorize'})})
      const d=await r.json()
      if(d.ok){const at=d.authorizedAt||Date.now();try{localStorage.setItem('museAuthorized','on');localStorage.setItem('museAuthorizedAt',String(at))}catch{};setBridge(b=>({...b,authorizedAt:at}));setToast('✦ Muse authorized — stays on until you turn it off.');setTimeout(()=>setToast(''),5000);return true}
    }catch{}
    setToast('Authorize failed — check connection and click again.');return false
  }
  async function deauthorizeMuse(){
    if(isCustomer){
      try{const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'pair-unpair'})})
        const d=await r.json(); if(d.ok){setBridge(b=>({...b,pairedAt:0}));setPairing(null);setToast('Your Muse is unpaired from this office.');setTimeout(()=>setToast(''),5000);return true}
      }catch{}
      setToast('Could not unpair — check connection and try again.');return false
    }
    try{const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'deauthorize'})})
      const d=await r.json()
      if(d.ok){try{localStorage.setItem('museAuthorized','off');localStorage.removeItem('museAuthorizedAt')}catch{};setBridge(b=>({...b,authorizedAt:0}));setToast('Muse turned off. Authorize again anytime.');setTimeout(()=>setToast(''),5000);return true}
    }catch{}
    setToast('Could not turn off — check connection and try again.');return false
  }
  async function launchTeam(team:string,silent=false){
    const crew=agents.filter(a=>a.team===team&&isAgentActive(a.id))
    if(!crew.length){setToast(`🔒 No active ${team} agents on your ${planInfo.name} seats (${agentSeatLabel}). Add agents at $2.99/agent/month up to 24 total in Back office → Plan & access; more than 24 is Custom.`);setTimeout(()=>setToast(''),6000);return}
    // Queue the real standing jobs. The Muse watcher hook picks them up and
    // runs them for real; screens/results stream back through the bridge.
    for(const a of crew){try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'job',agentId:a.id,agentName:a.name,team,job:agentBrief(a)+'\nJob: '+a.standing})})}catch{}}
    setAgents(prev=>prev.map(a=>a.team===team?{...a,task:a.standing,status:'queued',progress:0}:a))
    const cmd=`Agent Office — LAUNCH my ${team} team now. The jobs are already queued on my Agent Office bridge (${crew.map(a=>a.name).join(', ')}). Claim them, run them in parallel for real with your subagents/browser and everything you know about my businesses, push each agent's actual screen (screenshot + url + progress) to the bridge as you go, and post each result back. I am watching from my captain's chair — do not just send a report at the end.`
    if(!silent){try{await navigator.clipboard.writeText(cmd)}catch{} setCopied(cmd)}
  }

  const ottoCapHours=plan==='starter'?8:24
  const ottoRemainingMs=ottoSession?.on?Math.max(0,ottoSession.endsAt-savingsNow):0
  const ottoElapsedPct=ottoSession?Math.max(0,Math.min(100,((savingsNow-ottoSession.startedAt)/Math.max(1,ottoSession.endsAt-ottoSession.startedAt))*100)):0
  async function startOttoKeepActive(){
    const hours=Math.min(ottoHours,ottoCapHours)
    const roster=agents.filter(a=>isAgentActive(a.id)&&permsFor(a.id).autonomous)
      .map(a=>({id:a.id,name:a.name,team:a.team,role:a.role,standing:a.standing,brief:agentBrief(a).slice(0,600)}))
    if(!roster.length){setToast('🔒 No active agents on your seats to keep active.');setTimeout(()=>setToast(''),5000);return}
    setOttoBusy(true)
    try{
      const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({type:'otto-session',on:true,hours,plan,roster})})
      const d=await r.json()
      if(d.ok){setOttoSession(d.session);setSettings(prev=>({...prev,autonomous:false}))
        setToast(museOn?`⏱️ OTTO keep-active ON for ${hours} hour${hours>1?'s':''} — ${roster.length} agents staged research → review → approval → build. Pop in any time; browser can close.`:'⏱️ OTTO keep-active saved, but Muse is not authorized — authorize Muse so agents can actually run.')
        setTimeout(()=>setToast(''),8000)}
      else{setToast('OTTO keep-active failed: '+(d.error||'try again'));setTimeout(()=>setToast(''),5000)}
    }catch{setToast('OTTO keep-active failed — check connection and try again.');setTimeout(()=>setToast(''),5000)}
    setOttoBusy(false)
  }
  async function stopOttoKeepActive(){
    setOttoBusy(true)
    try{
      const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'otto-session',on:false})})
      const d=await r.json(); if(d.ok)setOttoSession(d.session)
      setToast('⏱️ OTTO keep-active OFF — no new work queues. Jobs already running finish and report.');setTimeout(()=>setToast(''),6000)
    }catch{}
    setOttoBusy(false)
  }
  async function approveOttoBuild(agentId:string,cycle:number){
    try{
      const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'otto-approve',agentId,cycle})})
      const d=await r.json(); if(d.ok)setOttoSession(d.session)
      setToast('✅ Build approved — OTTO queues the build stage next. Preview only; publish/send/spend still need your separate approval.');setTimeout(()=>setToast(''),6000)
    }catch{}
  }
  // Per-agent stage view from real bridge jobs in this session.
  const ottoStageFor=(agentId:string)=>{
    if(!ottoSession)return null
    const m=new Map<string,BridgeJob>();history.forEach(j=>m.set(j.id,j));jobs.forEach(j=>m.set(j.id,{...m.get(j.id),...j}))
    const mine=[...m.values()].filter(j=>j.auto&&j.sessionId===ottoSession.id&&j.agentId===agentId).sort((a,b)=>a.createdAt-b.createdAt)
    const active=mine.filter(j=>['queued','claimed','working'].includes(j.status)).pop()
    const approvals=mine.filter(j=>j.stage==='approval'&&j.status==='done')
    const awaiting=approvals.filter(j=>Number(ottoSession.approvals?.[agentId]||0)<Number(j.cycle||1)
      &&!mine.some(x=>x.stage==='build'&&x.cycle===j.cycle&&x.status==='done')).pop()
    const last=mine[mine.length-1]
    return {mine,active,awaiting,last}
  }
async function assignTask(){
    const text=assign.task.trim(); if(!text)return
    const pool=(assign.team==='All teams'?agents:agents.filter(a=>a.team===assign.team)).filter(a=>isAgentActive(a.id))
    const crew=assign.agents.length?pool.filter(a=>assign.agents.includes(a.id)):pool
    if(!crew.length)return
    const modelLabel=assign.provider==='muse'?'Muse (authorized)':`${assign.provider}${assign.model?' · '+assign.model:''}`
    const full=`[Assigned by Captain · Model: ${modelLabel} · Priority: ${assign.priority} · Team: ${assign.team}] ${text}`
    setBusy(true)
    for(const a of crew){
      if(assign.provider!=='muse'&&byok.apiKey&&(assign.model||byok.model)){
        setAgents(prev=>prev.map(x=>x.id===a.id?{...x,task:text,status:'working',progress:10}:x))
        try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({prompt:`You are ${a.name}, ${a.role} in the ${a.team} team. ${agentBrief(a)}\nDo this job and report back short and plain:\n${text}`,
            provider:assign.provider,model:assign.model||byok.model,apiKey:byok.apiKey,baseUrl:byok.baseUrl})})
          const d=await r.json()
          setAgents(prev=>prev.map(x=>x.id===a.id?{...x,status:'done',progress:100,result:d.report||d.error||'No reply.'}:x))
        }catch(e){setAgents(prev=>prev.map(x=>x.id===a.id?{...x,status:'done',progress:100,result:'Key call failed: '+(e as Error).message}:x))}
      } else {
        await queueForMuse(a,full)
        setAgents(prev=>prev.map(x=>x.id===a.id?{...x,task:text,status:'queued',progress:0}:x))
      }
    }
    setBusy(false);setAssignOpen(false)
    setToast(`📋 Assigned to ${crew.length} agent${crew.length>1?'s':''} (${crew.map(a=>a.name).join(', ')}) on ${modelLabel}. Watch their screens.`)
    setTimeout(()=>setToast(''),6000)
  }
async function sendToAgent(agent:Agent,text:string){
    if(!text.trim())return
    if(!isAgentActive(agent.id)){gateToast(agent);return}
    setBusy(true); text=text.trim()
    if(byok.provider==='muse'){
      await queueForMuse(agent,text)
      setAgents(p=>p.map(a=>a.id===agent.id?{...a,task:text,status:'queued',progress:0}:a))
    } else if(byok.apiKey&&byok.model){
      setAgents(p=>p.map(a=>a.id===agent.id?{...a,task:text,status:'working',progress:10}:a))
      let reply=''
      try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:`You are ${agent.name}, ${agent.role} in the ${agent.team} team. ${agentBrief(agent)}\nDo this job and report back short and plain:\n${text}`,...byok})})
        const d=await r.json(); reply=d.report||d.error||'No reply.'}catch(e){reply='Key call failed: '+(e as Error).message}
      setAgents(p=>p.map(a=>a.id===agent.id?{...a,status:'done',progress:100,result:reply}:a))
    } else {
      setAgents(p=>p.map(a=>a.id===agent.id?{...a,task:text,status:'queued',progress:0}:a))
      await queueForMuse(agent,text)
    }
    setBusy(false)
    setToast(`📋 Task assigned to ${agent.name} — watch their screen right here.`)
    setTimeout(()=>setToast(''),5000)
  }
  async function sendJob(){ if(!sel||!job.trim())return; const text=job; setJob(''); await sendToAgent(sel,text) }
  async function suggestEdit(){
    if(!sel||!editNote.trim())return; const note=editNote.trim(); setEditNote('')
    await sendToAgent(sel,`Captain edit suggestion — apply this to what you are working on right now (current task: ${sel.task}; current screen: ${live[sel.id]?.url||screenUrl||sel.url}): ${note}. Revise it, push your updated actual screen to the bridge, and post what changed. Do not start over unless the edit requires it.`)
  }
  async function toggleTakeover(){
    if(!sel)return
    if(takeover===sel.id){
      setTakeover(null)
      await queueForMuse(sel,`Captain handed the screen back to you, ${sel.name}. Resume your task (${sel.task}) from ${screenUrl||sel.url}, push your actual screen as you work, and post the result.`)
      setToast(`↩️ Screen handed back to ${sel.name} — resuming.`);setTimeout(()=>setToast(''),5000)
    } else {
      setTakeover(sel.id); setViewMode('browser')
      await queueForMuse(sel,`CAPTAIN TAKEOVER: The Captain has taken over your screen (${screenUrl||sel.url}) and is driving it himself. Pause your work on (${sel.task}), do not fight him for control, and wait for the hand-back before resuming.`)
      setToast(`🕹️ You have ${sel.name}'s screen — click, type, drive. Hand it back when done.`);setTimeout(()=>setToast(''),6000)
    }
  }

  const chatSnapshot=()=>{
    const active=jobs.filter(j=>j.status==='queued'||j.status==='claimed'||j.status==='working')
    const dn=jobs.filter(j=>j.status==='done').length
    if(!active.length)return `Right now nobody's working${profile.name?', '+profile.name:''} — queue's empty, ${dn} job${dn===1?'':'s'} done, ${Object.keys(live).length} live screen${Object.keys(live).length===1?'':'s'} up. Tell me what you want moving and I'll put the right people on it and report back here myself.`
    const lines=[`Here's where everybody's at${profile.name?', '+profile.name:''} — ${active.filter(j=>j.status!=='queued').length} working, ${active.filter(j=>j.status==='queued').length} queued, ${dn} done.`]
    for(const j of active.slice(-8))lines.push(`• ${j.agentName} (${j.team}): ${j.status} — ${j.job.replace(/^\[[^\]]+\]\s*/,'').slice(0,110)}`)
    lines.push(`I'll keep watching them and give you one update here — you don't need to read twelve replies.`)
    return lines.join('\n')}
  const pushChat=async(msg:ChatMsg)=>{setChatMsgs(prev=>[...prev.filter(x=>x.id!==msg.id),msg].slice(-160))
    try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'chat',...msg})})}catch{}}
  const officeSay=(text:string,prompts?:string[],target?:string)=>pushChat({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),from:'admin',name:'OTTO',color:'#38bdf8',text,at:Date.now(),prompts,target})
  // Needs-based questions: agents ask Captain what they need (code /
  // database / email-SMTP / accounts / budget) instead of guessing.
  const needsQuestions=(text:string)=>{
    const cats:{re:RegExp;q:string;prompts:string[]}[]=[
      {re:/\b(code|build|fix|bug|app|website|site|repo|github|deploy|publish|feature|page)\b/i,
       q:'💻 Code: which app/repo? Code only, or database work too? Preview for your Publish, or push live?',
       prompts:['Code: GitHub only, preview first — I Publish','Code + database both','Code: check live first, report before changing']},
      {re:/\b(database|db|sql|table|migration|supabase|records?|data)\b/i,
       q:'🗄️ Database: which app/database? Read-only check, or a write/migration? (Writes need your approval.)',
       prompts:['Database: read-only, report first','Database: write/migration OK after I approve the SQL','Database: which one? Ask me']},
      {re:/\b(e-?mail|smtp|newsletter|outreach|inbox|send (a |the )?(message|mail))\b/i,
       q:'✉️ Email/SMTP: who is it to, and from which alias? Resend (your domain aliases) or an SMTP provider — who? Draft for your approval first, or send?',
       prompts:['Email: draft first, I approve before send','Email: send from support@ via Resend after approval','Email: use SMTP — I will say who']},
      {re:/\b(ads?|campaign|boost|spend|budget|meta)\b/i,
       q:'📣 Ads: which ad account/Page? Daily budget? (Nothing spends without your approval.)',
       prompts:['Ads: draft only, no spend yet','Ads: I will confirm account + budget']},
      {re:/\b(post|social|facebook|instagram|threads|reel|content|comment)\b/i,
       q:'📱 Social: which Page/account? Draft only, or post after your approval? (Bans stay until you lift them.)',
       prompts:['Social: draft only, do not post','Social: post after I approve the exact text']},
      {re:/\b(pay|payment|stripe|invoice|charge|refund|checkout|tickets?)\b/i,
       q:'💳 Money: which system (Stripe/NMI/other)? Read/report only, or a real charge/refund? (Real money needs your approval.)',
       prompts:['Money: read/report only','Money: ask me before any charge or refund']},
      {re:/\b(design|logo|image|video|poster|brand|photo|flyer)\b/i,
       q:'🎨 Design: what size/format, and any exact reference or logo to match?',
       prompts:['Design: match my reference exactly','Design: show me options first']},
    ]
    const hit=cats.filter(c=>c.re.test(text)).slice(0,3)
    return {questions:hit.map(c=>c.q),prompts:hit.flatMap(c=>c.prompts.slice(0,2)).slice(0,6)}}
  async function sendChat(overrideText?:string,overrideTarget?:string){
    const text=(overrideText??chatText).trim(); if(!text||chatBusy)return
    // Clear the box the instant he sends — typed or spoken — so he never
    // has to backspace the old message before the next one.
    if(listening==='chat')stopDictation()
    setChatText(''); setChatBusy(true)
    requestAnimationFrame(()=>chatInputRef.current?.focus())
    const targetLabel=overrideTarget||chatTarget
    await pushChat({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),from:'captain',name:'Captain'+(profile.name?' ('+profile.name+')':''),color:'#fbbf24',text,at:Date.now(),target:targetLabel})
    // Simple status question = OTTO answers instantly, in one message. No jobs, no twelve replies.
    if(/^(please )?(status|update|progress|report)( update| report)?[?.! ]*$/i.test(text)||(text.length<90&&/\b(where is everybody|what is everybody|what'?s everybody|who is working|status update|give me an update|where'?s everybody at|what are (y'?all|you all|they|you) doing|what'?s going on)\b/i.test(text))){
      await officeSay(chatSnapshot()); setChatBusy(false); return}
    // EVERYTHING else goes to ONE OTTO job. OTTO talks to James like
    // Muse does in the main chat, delegates to teams/agents behind the
    // scenes, and posts ONE synthesized reply. Agents never reply in chat.
    const recent=chatMsgs.slice(-8).map(m=>`${m.name}: ${m.text.slice(0,240)}`).join('\n')
    const directive=`[OTTO — Captain chat] ${profile.name||'The Captain'} said: "${text}"
Intended audience he picked: ${targetLabel} (OTTO = you handle it; a team/person = delegate to them behind the scenes, still only you reply).
You are OTTO (Office Team Task Operator), the admin of this Agent Office — the Captain talks to you, you appoint the teams and keep everything running. Talk plain, direct, conversational, one coherent answer — never twelve agent replies, never a status table dump, never weird filler.
Current floor snapshot:\n${chatSnapshot()}
Recent chat:\n${recent||'(none)'}
Rules:
1. Simple question (what can we work on, what's happening, advice): just ANSWER it yourself in one message, using what you know about the Captain's business and what's actually open. Do not launch every agent to answer a question.
2. Real work: delegate in parallel to the right team(s)/agent(s) behind the scenes, push their actual screens to their desks, and report back yourself in ONE update (what's moving, what's done, what needs the Captain).
3. Needs-based questions: only if something material is truly missing (which app/repo, database read vs write, email draft vs send, budget/approval), ask short numbered questions in your one reply and wait. Do not guess, spend, send, publish, or write to a database without his approval.
4. Post your reply to Captain chat as OTTO (bridge chat, from admin, name OTTO) AND as this job's result. No other agent posts in chat.
5. Standing rules: teams never clusters; preview is not live; verify numbers live; nothing posts/sends/spends without the Captain's explicit approval.${isOwner?" Never message Lovable's agent.":''}`
    if(byok.provider!=='muse'&&byok.apiKey&&byok.model){
      try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:directive+'\nReply to the Captain now in one plain conversational message. If it needs real work you cannot do from here, say exactly who you would put on it and what you need from them.',...byok})})
        const d=await r.json(); await officeSay(d.report||d.error||'No reply from your key — check Keys & software.')}
      catch(e){await officeSay('Key call failed: '+(e as Error).message)}
    } else {
      try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'job',agentId:'admin',agentName:'OTTO',team:'HQ',job:directive})})}catch{}
      await officeSay(museOn?'Got it — I\'m on it. I\'ll answer you here myself, one update, and put the right people on anything that needs doing.':isCustomer?'Got it — but your Muse is not paired yet and no AI key is hooked up. Pair your Muse or add a Claude/ChatGPT key in Keys & software, then send that again.':'Got it, James — but Muse is not authorized yet, so I can\'t run it. Hit ✦ Authorize Muse and send that again.')
    }
    setChatBusy(false)}
  const postShared=async(body:any)=>{try{const r=await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return await r.json()}catch{return null}}
  async function gaReport(token:string,property:string){
    const r=await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`,{method:'POST',
      headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},
      body:JSON.stringify({dateRanges:[{startDate:'28daysAgo',endDate:'today'}],
        dimensions:[{name:'date'},{name:'sessionDefaultChannelGroup'}],
        metrics:[{name:'sessions'},{name:'totalUsers'},{name:'screenPageViews'},{name:'conversions'}],limit:200})})
    const d=await r.json(); if(!r.ok)throw new Error(d.error?.message||`Google Analytics ${r.status}`)
    return d
  }
  // After Google sign-in: find the property ourselves. List every GA4
  // property the signed-in account can read, check each web stream for
  // BarCrawling.app's measurement ID, and load that property's report.
  async function gaLookupAndLoad(token:string){
    setGaStatus(isOwner?'Signed in ✓ — finding your BarCrawling.app property…':'Signed in ✓ — finding your Analytics property…')
    const h={authorization:`Bearer ${token}`}
    const sr=await fetch('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200',{headers:h})
    const sd=await sr.json(); if(!sr.ok)throw new Error(sd.error?.message||`Analytics Admin ${sr.status}`)
    const props:{property:string;name:string;account:string}[]=[]
    for(const acct of sd.accountSummaries||[])for(const ps of acct.propertySummaries||[])
      props.push({property:String(ps.property||'').replace('properties/',''),name:ps.displayName||ps.property,account:acct.displayName||''})
    if(!props.length)throw new Error(isOwner?'That Google account has no GA4 properties. Sign in with the account that owns BarCrawling.app Analytics.':'That Google account has no GA4 properties. Sign in with the account that owns your Analytics.')
    setGaProps(props)
    let match=props.find(x=>x.property===ga.property)
    if(!match){
      for(const cand of props){
        try{const dr=await fetch(`https://analyticsadmin.googleapis.com/v1beta/properties/${cand.property}/dataStreams?pageSize=50`,{headers:h})
          const dd=await dr.json()
          if(isOwner&&(dd.dataStreams||[]).some((ds:any)=>ds.webStreamData?.measurementId==='G-L7NL1SZQ20')){match=cand;break}
        }catch{}
      }
    }
    if(!match)match=props.find(x=>/barcrawl/i.test(x.name))||props[0]
    const next={...ga,property:match.property};setGa(next);localStorage.setItem('gaHookup',JSON.stringify(next))
    setGaStatus(`Found it: ${match.name} (property ${match.property}) — loading live numbers…`)
    setGaData(await gaReport(token,match.property))
    setGaStatus(`● Connected — ${match.name} · property ${match.property} · live report loaded`)
    setToast('📈 Google Analytics connected — live numbers on the analytics board.');setTimeout(()=>setToast(''),5000)
  }
  function connectGA(){
    setGaError('')
    if(!gaClientId.trim()){setGaError('Google sign-in is not set up for this workspace yet.');return}
    setGaBusy(true);setGaStatus('Opening Google sign-in…')
    const start=()=>{
      try{
        const client=(window as any).google.accounts.oauth2.initTokenClient({
          client_id:gaClientId.trim(),
          scope:'https://www.googleapis.com/auth/analytics.readonly',
          callback:async(resp:any)=>{
            if(resp.error){setGaBusy(false);setGaStatus('');setGaError('Google sign-in did not finish: '+resp.error);return}
            setGaToken(resp.access_token);sessionStorage.setItem('gaToken',resp.access_token)
            try{await gaLookupAndLoad(resp.access_token)}catch(e){setGaError((e as Error).message);setGaStatus('')}
            setGaBusy(false)
          },
          error_callback:(e:any)=>{setGaBusy(false);setGaStatus('');setGaError('Google sign-in popup closed or blocked — allow popups for this site and tap Connect again.')}
        })
        client.requestAccessToken({prompt:gaToken?'':'consent'})
      }catch(e){setGaBusy(false);setGaStatus('');setGaError((e as Error).message)}
    }
    if((window as any).google?.accounts?.oauth2)start()
    else{const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=start;sc.onerror=()=>{setGaBusy(false);setGaError('Could not load Google sign-in — check connection and retry.')};document.head.appendChild(sc)}
  }
  async function runGA(){
    if(!gaToken){connectGA();return}
    setGaBusy(true);setGaError('')
    try{await gaLookupAndLoad(gaToken)}
    catch(e){setGaError((e as Error).message+' — tap Connect Google Analytics to sign in again.');setGaStatus('')}
    finally{setGaBusy(false)}
  }
  const gaTotals=(()=>{const rows=gaData?.rows||[];const t=[0,0,0,0];rows.forEach((r:any)=>r.metricValues?.forEach((m:any,i:number)=>t[i]+=Number(m.value||0)));return t})()
  const gaByDay=(()=>{const m:Record<string,number>={};(gaData?.rows||[]).forEach((r:any)=>{const d=r.dimensionValues?.[0]?.value||'';m[d]=(m[d]||0)+Number(r.metricValues?.[0]?.value||0)});return Object.entries(m).sort()})()
  const gaByChannel=(()=>{const m:Record<string,number>={};(gaData?.rows||[]).forEach((r:any)=>{const d=r.dimensionValues?.[1]?.value||'Other';m[d]=(m[d]||0)+Number(r.metricValues?.[0]?.value||0)});return Object.entries(m).sort((a,b)=>b[1]-a[1])})()
  async function testMcp(){
    if(!mcpForm.name.trim()||!mcpForm.url.trim()){setMcpBusy('Name + https MCP URL first.');return}
    setMcpBusy('Testing MCP initialize…')
    try{const r=await fetch('/api/agent-office/mcp-test',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:mcpForm.url,token:mcpForm.token})})
      const d=await r.json();const status=d.ok?`Connected · HTTP ${d.status}`:`Saved · test failed: ${d.error||d.detail||d.status}`
      const server={id:Date.now().toString(36),name:mcpForm.name,url:mcpForm.url,teams:mcpForm.teams,status}
      await postShared({type:'mcp-server',...server})
      setShared((prev:any)=>({...prev,mcpServers:[...(prev.mcpServers||[]),server]}))
      if(mcpForm.token){const all=JSON.parse(sessionStorage.getItem('mcpTokens')||'{}');all[server.id]=mcpForm.token;sessionStorage.setItem('mcpTokens',JSON.stringify(all))}
      setMcpForm({name:'',url:'',token:'',teams:['Development','Marketing','Sales','Studio']});setMcpBusy(status)
    }catch(e){setMcpBusy('MCP test failed: '+(e as Error).message)}
  }
  async function saveDocument(){
    if(!docForm.title.trim())return
    const doc={...docForm,id:docForm.id||Date.now().toString(36)}
    await postShared({type:'document',...doc})
    setShared((prev:any)=>{const docs=[...(prev.documents||[])];const i=docs.findIndex((d:any)=>d.id===doc.id);const saved={...doc,updatedAt:Date.now()};if(i>=0)docs[i]=saved;else docs.push(saved);return {...prev,documents:docs}})
    setDocForm({id:'',title:'',body:'',folder:'General',owner:'Captain',agentId:'',kind:''})
    setToast('🗄️ Document filed in the cabinets.');setTimeout(()=>setToast(''),4000)
  }
  const saveBoard=async(next:any)=>{setBoard(next);await postShared({type:'whiteboard',strokes:next.strokes,notes:next.notes})}
  const boardPoint=(e:any)=>{const r=e.currentTarget.getBoundingClientRect();return {x:Math.round((e.clientX-r.left)/r.width*1000),y:Math.round((e.clientY-r.top)/r.height*560)}}
  const presencePing=async(x?:number,y?:number)=>{let cid=localStorage.getItem('officeClientId');if(!cid){cid=Math.random().toString(36).slice(2);localStorage.setItem('officeClientId',cid)}
    await postShared({type:'presence',clientId:cid,name:'Captain',color:'#38bdf8',x,y})}
  useEffect(()=>{if(station==='whiteboard'){presencePing();const t=setInterval(()=>presencePing(),8000);return ()=>clearInterval(t)}},[station])
const chatFeed=useMemo(()=>chatMsgs
    .filter(m=>m.from==='captain'||m.from==='admin'||m.from==='office')
    .map(m=>m.from==='office'?{...m,from:'admin',name:'OTTO'}:m)
    .sort((x,y)=>x.at-y.at).slice(-160),[chatMsgs])
  const chatUnread=chatOpen?0:chatFeed.filter(m=>m.at>chatSeenAt&&m.from!=='captain').length
  const agentIds=new Set(agents.map(a=>a.id))
  const workingIds=new Set([...agents.filter(a=>a.status==='working'||a.status==='claimed').map(a=>a.id),...jobs.filter(j=>(j.status==='working'||j.status==='claimed')&&agentIds.has(j.agentId)).map(j=>j.agentId)])
  const queuedIds=new Set([...agents.filter(a=>a.status==='queued').map(a=>a.id),...jobs.filter(j=>j.status==='queued'&&agentIds.has(j.agentId)).map(j=>j.agentId)].filter(id=>!workingIds.has(id)))
  const workingCount=workingIds.size
  const queuedCount=queuedIds.size
  const idleCount=agents.filter(a=>a.status==='idle'&&!workingIds.has(a.id)&&!queuedIds.has(a.id)).length
  const doneCount=jobs.filter(j=>j.status==='done').length
  const notifyCount=chatUnread+workingCount+queuedCount
  useEffect(()=>{const el=chatScrollRef.current;if(el&&chatOpen)el.scrollTop=el.scrollHeight},[chatFeed.length,chatOpen])
  // ===== Reports data — real bridge records only =====
  const report=useMemo(()=>{
    const m=new Map<string,BridgeJob>();history.forEach(j=>m.set(j.id,j));jobs.forEach(j=>m.set(j.id,{...m.get(j.id),...j}))
    const all=[...m.values()].filter(j=>j.createdAt).sort((a,b)=>a.createdAt-b.createdAt)
    const start=periodStart(reportPeriod),prevStart=prevPeriodStart(reportPeriod,start)
    const s0=start.getTime(),p0=prevStart.getTime(),nowMs=Date.now()
    const created=all.filter(j=>j.createdAt>=s0)
    const finished=all.filter(j=>j.finishedAt&&j.finishedAt>=s0)
    const done=finished.filter(j=>j.status==='done'),failed=finished.filter(j=>j.status==='failed')
    const inFlight=all.filter(j=>['queued','claimed','working'].includes(j.status))
    const timeline=all.filter(j=>j.createdAt>=s0||(j.finishedAt||0)>=s0).sort((a,b)=>((b.finishedAt||b.createdAt)-(a.finishedAt||a.createdAt)))
    const prevDone=all.filter(j=>j.status==='done'&&j.finishedAt&&j.finishedAt>=p0&&j.finishedAt<s0).length
    const prevCreated=all.filter(j=>j.createdAt>=p0&&j.createdAt<s0).length
    const cycles=done.filter(j=>j.finishedAt).map(j=>(j.finishedAt as number)-j.createdAt)
    const waits=all.filter(j=>j.claimedAt&&j.createdAt>=s0).map(j=>(j.claimedAt as number)-j.createdAt)
    const avg=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:NaN
    const byTeam=TEAMS.map(t=>({name:t.name,color:t.color,
      created:created.filter(j=>j.team===t.name).length,
      done:done.filter(j=>j.team===t.name).length,
      failed:failed.filter(j=>j.team===t.name).length})).concat([{name:'HQ / OTTO',color:'#f59e0b',
      created:created.filter(j=>j.team==='HQ').length,done:done.filter(j=>j.team==='HQ').length,failed:failed.filter(j=>j.team==='HQ').length}])
    const agentNames=new Map<string,{name:string;team:string;color:string}>()
    agents.forEach(a=>agentNames.set(a.id,{name:a.name,team:a.team,color:a.color}))
    all.forEach(j=>{if(!agentNames.has(j.agentId))agentNames.set(j.agentId,{name:j.agentName||j.agentId,team:j.team,color:'#94a3b8'})})
    const byAgent=[...agentNames.entries()].map(([id,info])=>({id,...info,
      created:created.filter(j=>j.agentId===id).length,
      done:done.filter(j=>j.agentId===id).length,
      failed:failed.filter(j=>j.agentId===id).length})).sort((a,b)=>b.done-a.done||b.created-a.created)
    const buckets=reportBuckets(reportPeriod,start).map(b=>({...b,
      created:created.filter(j=>j.createdAt>=b.from&&j.createdAt<b.to).length,
      done:done.filter(j=>(j.finishedAt as number)>=b.from&&(j.finishedAt as number)<b.to).length,
      future:b.from>nowMs}))
    const completion=(done.length+failed.length)?Math.round(done.length/(done.length+failed.length)*100):null
    const topTeam=[...byTeam].sort((a,b)=>b.done-a.done)[0]
    const topAgent=byAgent[0]
    const peak=[...buckets].sort((a,b)=>b.done-a.done)[0]
    const trend=prevDone===0?(done.length?`No finished jobs in the previous ${reportPeriod} period to compare against — this period's ${done.length} done is the baseline.`:'No finished jobs this period or the previous one yet.')
      :`Finished jobs ${done.length>=prevDone?'up':'down'} ${Math.abs(Math.round((done.length-prevDone)/prevDone*100))}% vs the previous period (${prevDone} → ${done.length}).`
    const analysis:string[]=[]
    if(!timeline.length)analysis.push(`No recorded jobs in this ${reportPeriod} period yet. Reports only count real bridge records — history is recorded durably from now on, so daily fills first, then weekly, monthly, quarterly, semi-annual and annual build up as work runs. Nothing here is estimated or invented.`)
    else{
      analysis.push(`${created.length} job${created.length===1?'':'s'} created and ${done.length} finished in ${periodLabel(reportPeriod,start)}${failed.length?`, with ${failed.length} failed`:''}. ${inFlight.length} still in flight right now (${queuedCount} queued, ${workingCount} working).`)
      analysis.push(trend+` Jobs created: ${prevCreated} previous period → ${created.length} this period.`)
      if(completion!==null)analysis.push(`Completion rate ${completion}% (${done.length} done of ${done.length+failed.length} finished). ${completion>=90?'The floor is finishing what it starts.':completion>=70?'Most work lands; the failures below are worth a look.':'A lot is not landing — check the failed jobs in the timeline first.'}`)
      if(cycles.length)analysis.push(`Average time from job created to done: ${fmtDur(avg(cycles))} across ${cycles.length} finished job${cycles.length===1?'':'s'}${waits.length?`; average wait before an agent picked a job up: ${fmtDur(avg(waits))}`:''}.`)
      if(topTeam&&topTeam.done)analysis.push(`${topTeam.name} carried the period with ${topTeam.done} finished job${topTeam.done===1?'':'s'}${topAgent&&topAgent.done?`, and ${topAgent.name} (${topAgent.team}) was the top individual finisher with ${topAgent.done}`:''}.`)
      if(peak&&peak.done)analysis.push(`Peak output landed in the ${peak.label} bucket with ${peak.done} finished job${peak.done===1?'':'s'} — that is when this office actually ships.`)
      const idleAgents=byAgent.filter(a=>!a.created&&!a.done)
      if(idleAgents.length)analysis.push(`${idleAgents.length} agent${idleAgents.length===1?'':'s'} recorded no jobs this period (${idleAgents.map(a=>a.name).join(', ')}) — either idle capacity or work happening outside the bridge.`)
      if(failed.length)analysis.push(`Failures to review: ${failed.slice(0,5).map(j=>`${j.agentName||j.agentId} — ${String(j.job||'').slice(0,80)}`).join(' · ')}`)
    }
    // Restored floor counts in Reports too (Dec 26 wipe): the baseline
    // lands in whichever period contains it, labeled restored — report
    // totals can never read wiped/zero while the floor stands.
    const blIn=savingsBaseline&&savingsBaseline.at>=s0?savingsBaseline:null
    const blPrev=savingsBaseline&&savingsBaseline.at>=p0&&savingsBaseline.at<s0?savingsBaseline:null
    const rawSavings=computeSavings(all,savingsRates,blIn?Math.max(s0,blIn.at):s0,Date.now())
    const savings=blIn?{...rawSavings,hours:rawSavings.hours+blIn.hours,money:rawSavings.money+blIn.money}:rawSavings
    const rawPrev=computeSavings(all.filter(j=>(j.finishedAt||0)<s0),savingsRates,p0,s0)
    const prevSavings=blPrev?{...rawPrev,hours:rawPrev.hours+blPrev.hours,money:rawPrev.money+blPrev.money}:rawPrev
    if(blIn)analysis.push(`Restored floor included: ${fmtHrs(blIn.hours)} staff-hours / ${fmtMoney(blIn.money)} from work finished before the Dec 26 durable-store wipe (total James reported; individual job records from before the wipe are unrecoverable, everything since is recorded job by job).`)
    if(savings.hours>0)analysis.push(`Hours + money saved: an estimated ${fmtHrs(savings.hours)} staff-hours of work delivered this period, worth ${fmtMoney(savings.money)} at the staff rates below (previous period ${fmtMoney(prevSavings.money)}). Agents actually spent ${fmtHrs(savings.agentHours)} agent-hours doing it, in parallel. ${savings.pipeline?`Another ${fmtMoney(savings.pipeline)} of staff-equivalent work is queued up right now.`:''} Rates and hours-per-job are editable assumptions — change them and every number recalculates. Other benefits: ${savings.agentHours>0?(savings.hours/savings.agentHours).toFixed(1)+'× faster than the staff-hours replaced, ':''}${done.length} jobs finished with 24/7 coverage and no hiring, onboarding, payroll taxes or sick days.`)
    return {all,start,label:periodLabel(reportPeriod,start),created,finished,done,failed,inFlight,timeline,prevDone,prevCreated,
      avgCycle:avg(cycles),avgWait:avg(waits),byTeam,byAgent,buckets,completion,analysis,savings,prevSavings}
  },[history,jobs,reportPeriod,agents,queuedCount,workingCount,savingsRates,savingsBaseline])
  // Live ticking savings for the metrics bar (today) — moves every second
  // while agents work, because in-progress jobs accrue in computeSavings.
  const savingsToday=useMemo(()=>{const m=new Map<string,BridgeJob>();history.forEach(j=>m.set(j.id,j));jobs.forEach(j=>m.set(j.id,{...m.get(j.id),...j}))
    const base=computeSavings([...m.values()],savingsRates,Math.max(periodStart('daily').getTime(),savingsBaseline?.at||0),savingsNow)
    const bl=savingsBaseline&&savingsBaseline.at>=periodStart('daily').getTime()?savingsBaseline:null
    return bl?{...base,hours:base.hours+bl.hours,money:base.money+bl.money}:base},[history,jobs,savingsRates,savingsNow,savingsBaseline])
  const savingsAllTime=useMemo(()=>{const m=new Map<string,BridgeJob>();history.forEach(j=>m.set(j.id,j));jobs.forEach(j=>m.set(j.id,{...m.get(j.id),...j}))
    const base=computeSavings([...m.values()],savingsRates,savingsBaseline?.at||0,savingsNow)
    return savingsBaseline?{...base,hours:base.hours+savingsBaseline.hours,money:base.money+savingsBaseline.money}:base},[history,jobs,savingsRates,savingsNow,savingsBaseline])
  const planMonthly=plan==='starter'?4.99:plan==='unlimited'?14.99:0
  const downloadReport=()=>{
    const r=report,maxB=Math.max(1,...r.buckets.map(b=>Math.max(b.created,b.done)))
    const bw=720/Math.max(1,r.buckets.length)
    const bars=r.buckets.map((b,i)=>{const ch=b.created/maxB*160,dh=b.done/maxB*160,x=i*bw
      return `<rect x="${x+1}" y="${180-ch}" width="${Math.max(2,bw/2-2)}" height="${ch}" fill="#38bdf8"><title>${escHtml(b.label)} created ${b.created}</title></rect><rect x="${x+bw/2}" y="${180-dh}" width="${Math.max(2,bw/2-2)}" height="${dh}" fill="#34d399"><title>${escHtml(b.label)} done ${b.done}</title></rect>${(r.buckets.length<=14||i%Math.ceil(r.buckets.length/14)===0)?`<text x="${x+bw/2}" y="196" font-size="10" fill="#94a3b8" text-anchor="middle">${escHtml(b.label)}</text>`:''}`}).join('')
    const teamRows=r.byTeam.map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.created}</td><td>${t.done}</td><td>${t.failed}</td></tr>`).join('')
    const agentRows=r.byAgent.map(a=>`<tr><td>${escHtml(a.name)}</td><td>${escHtml(a.team)}</td><td>${a.created}</td><td>${a.done}</td><td>${a.failed}</td></tr>`).join('')
    const timeRows=r.timeline.map(j=>`<tr><td>${escHtml(new Date(j.finishedAt||j.createdAt).toLocaleString())}</td><td>${escHtml(j.agentName||j.agentId)}</td><td>${escHtml(j.team)}</td><td>${escHtml(j.status)}</td><td>${escHtml(j.job)}</td><td>${escHtml(String(j.result||'').slice(0,600))}</td><td>${j.finishedAt?fmtDur(j.finishedAt-j.createdAt):'—'}</td></tr>`).join('')
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>My Agent Office ${reportPeriod} report — ${escHtml(r.label)}</title>
<style>body{font-family:system-ui,Arial,sans-serif;background:#0b1220;color:#e2e8f0;margin:0;padding:32px}h1{margin:0 0 4px}.sub{color:#94a3b8;margin-bottom:20px}.cards{display:flex;gap:12px;flex-wrap:wrap}.card{background:#111c2e;border:1px solid #334155;border-radius:14px;padding:14px 18px;min-width:130px}.card b{font-size:28px;display:block}.card span{color:#94a3b8;font-size:13px}h2{margin:28px 0 10px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #334155;padding:7px 9px;text-align:left;vertical-align:top}th{background:#111c2e}p{line-height:1.55;max-width:900px}.note{color:#94a3b8;font-size:13px}@media print{body{background:#fff;color:#111}.card,th{background:#f1f5f9}td,th{border-color:#cbd5e1}}</style></head><body>
<h1>📊 My Agent Office — ${REPORT_PERIODS.find(x=>x.id===reportPeriod)?.label} report</h1><div class="sub">${escHtml(officeName)} · ${escHtml(r.label)} · generated ${escHtml(new Date().toLocaleString())} · real bridge records only — savings use the editable staff rates shown below</div>
<div class="cards"><div class="card"><b>${r.created.length}</b><span>jobs created</span></div><div class="card"><b>${r.done.length}</b><span>done</span></div><div class="card"><b>${r.failed.length}</b><span>failed</span></div><div class="card"><b>${r.completion===null?'—':r.completion+'%'}</b><span>completion rate</span></div><div class="card"><b>${fmtDur(r.avgCycle)}</b><span>avg created → done</span></div><div class="card"><b>${r.inFlight.length}</b><span>in flight now</span></div></div>
<h2>⏱️ Hours + money saved vs hiring staff</h2>
<div class="cards"><div class="card"><b>${fmtHrs(r.savings.hours)}h</b><span>staff-hours saved (est.)</span></div><div class="card"><b>${fmtMoney(r.savings.money)}</b><span>money saved vs staff (est.)</span></div><div class="card"><b>${fmtHrs(r.savings.agentHours)}h</b><span>agent-hours actually worked</span></div><div class="card"><b>${fmtMoney(r.savings.pipeline)}</b><span>queued pipeline value</span></div></div>
<table><tr><th>Department</th><th>Staff role replaced</th><th>Rate</th><th>Hrs/job</th><th>Done</th><th>Hours saved</th><th>Money saved</th></tr>${r.savings.byTeam.map(t=>`<tr><td>${escHtml(t.team)}</td><td>${escHtml(t.role)}</td><td>$${t.rate}/hr</td><td>${t.hrsPerJob}</td><td>${t.done}</td><td>${fmtHrs(t.hours)}h</td><td>${fmtMoney(t.money)}</td></tr>`).join('')}</table>
<p class="note">How this is figured: each finished job credits the department's human-equivalent hours at that staff rate; jobs in progress accrue live up to that equivalent. Rates/hours are editable in Reports. Previous period: ${fmtHrs(r.prevSavings.hours)}h / ${fmtMoney(r.prevSavings.money)}.</p>
<h2>Activity — created (blue) vs done (green)</h2><svg width="720" height="205" viewBox="0 0 720 205" role="img" aria-label="Activity chart">${bars}</svg>
<h2>In-depth analysis</h2>${r.analysis.map(a=>`<p>${escHtml(a)}</p>`).join('')}
<h2>By team</h2><table><tr><th>Team</th><th>Created</th><th>Done</th><th>Failed</th></tr>${teamRows}</table>
<h2>By agent</h2><table><tr><th>Agent</th><th>Team</th><th>Created</th><th>Done</th><th>Failed</th></tr>${agentRows}</table>
<h2>Timeline — everything done in this period (${r.timeline.length})</h2><table><tr><th>When</th><th>Agent</th><th>Team</th><th>Status</th><th>Job</th><th>Result</th><th>Duration</th></tr>${timeRows||'<tr><td colspan="7">No recorded jobs in this period yet.</td></tr>'}</table>
<p class="note">Previous period comparison: ${r.prevCreated} created, ${r.prevDone} done. History is recorded durably on the bridge; periods fill in as real work runs.</p>
</body></html>`
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}))
    a.download=`agent-office-${reportPeriod}-report-${new Date().toISOString().slice(0,10)}.html`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
  }
  const downloadReportCsv=()=>{
    const q=(v:any)=>'"'+String(v??'').replace(/"/g,'""')+'"'
    const rows=[['created_at','claimed_at','finished_at','agent','team','status','duration','staff_role','staff_rate_per_hr','human_hrs_credited','money_saved_est','job','result','url'],
      ...report.timeline.map(j=>{const r=savingsRates[j.team]||savingsRates.HQ;const credited=j.status==='done'?r.hrsPerJob:0
        return [new Date(j.createdAt).toISOString(),j.claimedAt?new Date(j.claimedAt).toISOString():'',j.finishedAt?new Date(j.finishedAt).toISOString():'',j.agentName||j.agentId,j.team,j.status,j.finishedAt?fmtDur(j.finishedAt-j.createdAt):'',r.role,r.rate,credited,(credited*r.rate).toFixed(2),j.job,String(j.result||'').slice(0,1500),j.url||'']})]
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}))
    a.download=`agent-office-${reportPeriod}-data-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
  }
  // ===== MEETING ENGINE — email invites, mic, shared screen, control =====
  const meetingPost=async(body:any)=>{
    const r=await fetch('/api/agent-office/meeting',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    const d=await r.json().catch(()=>({}))
    if(!r.ok)throw new Error(d.error||`Meeting request failed (${r.status})`)
    return d
  }
  const applyMeeting=(d:any)=>{
    if(d?.meeting)setMeeting(d.meeting)
    if(d?.session)setMeetingSession(d.session)
    return d
  }
  const meetingSeat=(participantId?:string)=>{
    const people=meetingRef.current?.participants||[]
    const idx=Math.max(0,people.findIndex((p:any)=>p.id===(participantId||meetingSessionRef.current?.participantId)))
    const angle=(idx%8)/8*Math.PI*2+0.4
    return {x:Math.cos(angle)*3.35,z:3+Math.sin(angle)*3.35}
  }
  const sitAtMeeting=()=>{
    const seat=meetingSeat();setMeetingSeated(true);setDashOpen(false)
    apiRef.current?.goSpot(seat.x,seat.z,'🪑 You are seated at the meeting table. Click the shared screen to watch the report, or stand up and walk around.')
  }
  const standAndWalk=()=>{
    setMeetingSeated(false);setDashOpen(false)
    apiRef.current?.goSpot(0,7.8,'🚶 Standing up — walk around the meeting, look around, then sit back down anytime.')
  }
  async function createOrInviteMeeting(){
    const rows=inviteRows.map(r=>({name:r.name.trim(),email:r.email.trim()})).filter(r=>r.name||r.email)
    if(rows.some(r=>!r.name||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email))){
      setMeetingError('Add each guest name and a valid email.');return
    }
    setMeetingBusy(true);setMeetingError('')
    try{
      if(!meetingRef.current||meetingRef.current.endedAt){
        const d=await meetingPost({type:'create',title:meetingTitle,adminName:hostName||'James',
          floorName:`Floor ${floor.n} · ${floorCustom[floor.id]?.name||floor.name}`,
          invitees:rows,resendKey:svcKeys.resend||''})
        applyMeeting(d);setInviteResults(d.invites||[])
        setToast(rows.length?'✉️ Meeting started — invites are on their way / ready below. You are the meeting admin.':'🤝 Meeting started — you are the meeting admin. Add a name + email to invite people.')
      }else{
        if(meetingSessionRef.current?.role!=='admin')throw new Error('Only the person who started this meeting can invite people.')
        const results:any[]=[]
        for(const row of rows){
          const d=await meetingPost({type:'invite',meetingId:meetingRef.current.id,
            sessionToken:meetingSessionRef.current.sessionToken,...row,resendKey:svcKeys.resend||''})
          applyMeeting(d);results.push(d.invite)
        }
        setInviteResults(prev=>[...results,...prev])
        setToast('✉️ Invite sent / ready below — they jump straight into this meeting.')
      }
      setInviteRows([{name:'',email:''}]);setMeetingOpen(true);setDashOpen(false)
      setTimeout(()=>sitAtMeeting(),350);setTimeout(()=>setToast(''),6000)
    }catch(e){setMeetingError((e as Error).message)}
    finally{setMeetingBusy(false)}
  }
  async function joinMeetingFromLink(meetingId:string,inviteToken:string){
    setMeetingBusy(true);setMeetingError('')
    try{
      const d=await meetingPost({type:'join',meetingId,inviteToken})
      applyMeeting(d);setDashOpen(false);setMeetingOpen(true);setInviteOpen(false)
      setToast(`🤝 You are in the meeting, ${d.session.name}. Allow your microphone to talk, walk around, sit down, and click the shared screen.`)
      setTimeout(()=>sitAtMeeting(),450);setTimeout(()=>setToast(''),8000)
    }catch(e){setMeetingError((e as Error).message);setInviteOpen(true)}
    finally{setMeetingBusy(false)}
  }
  const sendSignal=async(to:string,kind:string,data:any)=>{
    const s=meetingSessionRef.current;if(!s)return
    try{await meetingPost({type:'signal',meetingId:s.meetingId,sessionToken:s.sessionToken,to,kind,data})}catch{}
  }
  const attachLocalTracks=(pc:any)=>{
    const audio=localAudioRef.current?.getAudioTracks?.()[0]
    const video=localScreenRef.current?.getVideoTracks?.()[0]
    const senders=pc.getSenders()
    if(audio&&!senders.some((s:any)=>s.track===audio))pc.addTrack(audio,localAudioRef.current)
    if(video&&!senders.some((s:any)=>s.track===video))pc.addTrack(video,localScreenRef.current)
    if(!audio&&!senders.some((s:any)=>s.track?.kind==='audio')){try{pc.addTransceiver('audio',{direction:'recvonly'})}catch{}}
    if(!video&&!senders.some((s:any)=>s.track?.kind==='video')){try{pc.addTransceiver('video',{direction:'recvonly'})}catch{}}
  }
  const ensurePeer=(remoteId:string)=>{
    const me=meetingSessionRef.current?.participantId
    if(!me||remoteId===me)return null
    let pc=peersRef.current.get(remoteId)
    if(pc&&pc.connectionState!=='closed')return pc
    pc=new RTCPeerConnection({iceServers:[
      {urls:'stun:stun.l.google.com:19302'},
      {urls:'stun:stun.cloudflare.com:3478'},
    ]})
    peersRef.current.set(remoteId,pc)
    attachLocalTracks(pc)
    pc.onicecandidate=(e:any)=>{if(e.candidate)sendSignal(remoteId,'ice',e.candidate.toJSON())}
    pc.ontrack=(e:any)=>{
      const stream=e.streams?.[0]||new MediaStream([e.track])
      remoteStreamsRef.current.set(remoteId,stream)
      if(e.track.kind==='audio'){
        let el=remoteAudioElsRef.current.get(remoteId)
        if(!el){el=document.createElement('audio');el.autoplay=true;(el as any).playsInline=true;document.body.appendChild(el);remoteAudioElsRef.current.set(remoteId,el)}
        el.srcObject=stream;el.play().catch(()=>{})
      }
      if(e.track.kind==='video')setRemoteScreenTick(t=>t+1)
      e.track.onended=()=>setRemoteScreenTick(t=>t+1)
    }
    pc.onnegotiationneeded=async()=>{
      if(makingOfferRef.current.has(remoteId))return
      try{
        makingOfferRef.current.add(remoteId)
        await pc.setLocalDescription()
        await sendSignal(remoteId,'offer',pc.localDescription)
      }catch{}finally{makingOfferRef.current.delete(remoteId)}
    }
    pc.onconnectionstatechange=()=>{
      if(['failed','closed'].includes(pc.connectionState)){
        // Keep the peer for ICE restart on next presence cycle; a hard
        // network block (no TURN relay) is surfaced in the panel copy.
        setRemoteScreenTick(t=>t+1)
      }
    }
    return pc
  }
  const handleSignal=async(signal:any)=>{
    const me=meetingSessionRef.current?.participantId;if(!me)return
    const pc=ensurePeer(signal.from);if(!pc)return
    const polite=String(me)>String(signal.from)
    try{
      if(signal.kind==='offer'){
        const collision=makingOfferRef.current.has(signal.from)||pc.signalingState!=='stable'
        ignoreOfferRef.current[collision&&!polite?'add':'delete'](signal.from)
        if(collision&&!polite)return
        await pc.setRemoteDescription(signal.data)
        attachLocalTracks(pc)
        await pc.setLocalDescription()
        await sendSignal(signal.from,'answer',pc.localDescription)
      }else if(signal.kind==='answer'){
        if(pc.signalingState!=='stable')await pc.setRemoteDescription(signal.data)
      }else if(signal.kind==='ice'){
        try{await pc.addIceCandidate(signal.data)}catch(e){if(!ignoreOfferRef.current.has(signal.from))throw e}
      }
    }catch{}
  }
  const closePeers=()=>{
    peersRef.current.forEach((pc:any)=>{try{pc.close()}catch{}})
    peersRef.current.clear();remoteStreamsRef.current.clear()
    remoteAudioElsRef.current.forEach(el=>{try{el.pause();el.remove()}catch{}})
    remoteAudioElsRef.current.clear()
  }
  const stopLocalMedia=()=>{
    localAudioRef.current?.getTracks?.().forEach((t:any)=>t.stop());localAudioRef.current=null
    localScreenRef.current?.getTracks?.().forEach((t:any)=>t.stop());localScreenRef.current=null
    setMicOn(false);setMicMuted(true);setSharingScreen(false);closePeers()
  }
  async function toggleMic(){
    if(!meetingSessionRef.current){setMeetingError('Start or join the meeting first, then turn your mic on.');return}
    if(micOn){
      const next=!micMuted;setMicMuted(next)
      localAudioRef.current?.getAudioTracks?.().forEach((t:any)=>{t.enabled=!next})
      return
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      localAudioRef.current=stream;setMicOn(true);setMicMuted(false);setMeetingError('')
      ;(meetingRef.current?.participants||[]).filter((p:any)=>p.online).forEach((p:any)=>{
        const pc=ensurePeer(p.id);if(pc)attachLocalTracks(pc)
      })
      setToast('🎤 Mic on — everybody in the meeting can hear you. Tap Mute anytime.')
      setTimeout(()=>setToast(''),5000)
    }catch{
      setMeetingError('🎤 Mic blocked. Click the mic/lock icon in the address bar, Allow microphone, then tap Turn mic on again.')
    }
  }
  const setSharedContent=async(shared:any)=>{
    const s=meetingSessionRef.current;if(!s)throw new Error('Start or join the meeting first.')
    const d=await meetingPost({type:'shared',meetingId:s.meetingId,sessionToken:s.sessionToken,shared})
    applyMeeting(d);return d
  }
  async function shareMyScreen(){
    if(!meetingSessionRef.current){setMeetingError('Start or join the meeting first.');return}
    try{
      const stream=await (navigator.mediaDevices as any).getDisplayMedia({video:{frameRate:30},audio:true})
      localScreenRef.current=stream;setSharingScreen(true);setMeetingError('')
      if(localScreenVideoRef.current)localScreenVideoRef.current.srcObject=stream
      ;(meetingRef.current?.participants||[]).filter((p:any)=>p.online).forEach((p:any)=>{
        const pc=ensurePeer(p.id);if(pc)attachLocalTracks(pc)
      })
      await setSharedContent({type:'screen',title:`${meetingSessionRef.current.name}'s shared screen`,
        presenterId:meetingSessionRef.current.participantId,controllerId:meetingSessionRef.current.participantId})
      stream.getVideoTracks()[0].onended=()=>stopSharingScreen()
      setMeetingOpen(true)
    }catch(e){
      if((e as Error).name!=='NotAllowedError')setMeetingError('Screen share failed: '+(e as Error).message)
      else setMeetingError('Screen share was not allowed. Pick a window/screen and click Share, or present a report instead.')
    }
  }
  async function stopSharingScreen(){
    localScreenRef.current?.getTracks?.().forEach((t:any)=>t.stop());localScreenRef.current=null;setSharingScreen(false)
    peersRef.current.forEach((pc:any)=>pc.getSenders().filter((s:any)=>s.track?.kind==='video').forEach((s:any)=>{try{pc.removeTrack(s)}catch{}}))
    if(meetingRef.current?.shared?.presenterId===meetingSessionRef.current?.participantId){
      try{await setSharedContent({type:'none',title:'Shared screen'})}catch{}
    }
  }
  const presentReport=async(period:ReportPeriod=reportPeriod)=>{
    setReportPeriod(period)
    const body=[
      `${REPORT_PERIODS.find(x=>x.id===period)?.label} report — ${report.label}`,
      `${report.created.length} created · ${report.done.length} done · ${report.failed.length} failed · ${report.completion===null?'—':report.completion+'%'} completion · ${report.inFlight.length} in flight`,
      '',
      ...report.analysis,
      '',
      'Timeline:',
      ...report.timeline.slice(0,30).map(j=>`• ${j.agentName||j.agentId} (${j.team}) — ${j.status}: ${j.job}${j.result?`\n  ${String(j.result).slice(0,300)}`:''}`),
    ].join('\n')
    try{
      await setSharedContent({type:'report',title:`${REPORT_PERIODS.find(x=>x.id===period)?.label} report — ${report.label}`,body,period,
        presenterId:meetingSessionRef.current?.participantId,controllerId:meetingSessionRef.current?.participantId})
      setMeetingOpen(true)
    }catch(e){setMeetingError((e as Error).message)}
  }
  const presentUrl=async()=>{
    let url=sharedUrl.trim();if(!url)return
    if(!/^https?:\/\//.test(url))url='https://'+url
    try{
      await setSharedContent({type:'url',title:url.replace(/^https?:\/\//,'').slice(0,90),url,
        presenterId:meetingSessionRef.current?.participantId,controllerId:meetingSessionRef.current?.participantId})
      setMeetingOpen(true)
    }catch(e){setMeetingError((e as Error).message)}
  }
  const presentDocument=async()=>{
    const doc=(shared.documents||[]).find((d:any)=>d.id===sharedDocId)||(shared.documents||[])[0]
    if(!doc){setMeetingError('No filed document yet — file one in the cabinets first.');return}
    try{
      await setSharedContent({type:'document',title:doc.title,body:doc.body,
        presenterId:meetingSessionRef.current?.participantId,controllerId:meetingSessionRef.current?.participantId})
      setMeetingOpen(true)
    }catch(e){setMeetingError((e as Error).message)}
  }
  const presentWhiteboard=async()=>{
    try{
      await setSharedContent({type:'whiteboard',title:'Team whiteboard',
        presenterId:meetingSessionRef.current?.participantId,controllerId:meetingSessionRef.current?.participantId})
      setStation('whiteboard')
    }catch(e){setMeetingError((e as Error).message)}
  }
  const meetingControl=async(action:string,targetId?:string,value?:boolean)=>{
    const s=meetingSessionRef.current;if(!s)return
    try{
      const d=await meetingPost({type:'control',meetingId:s.meetingId,sessionToken:s.sessionToken,action,targetId,value})
      applyMeeting(d);setMeetingError('')
    }catch(e){setMeetingError((e as Error).message)}
  }
  const requestOrTakeControl=async()=>{
    const s=meetingSessionRef.current;if(!s)return
    try{
      const d=await meetingPost({type:'take-control',meetingId:s.meetingId,sessionToken:s.sessionToken})
      applyMeeting(d);setToast('🕹️ You control the shared screen now.');setTimeout(()=>setToast(''),4500)
    }catch(e){
      try{
        const d=await meetingPost({type:'request-control',meetingId:s.meetingId,sessionToken:s.sessionToken})
        applyMeeting(d);setToast('✋ Control requested — the meeting admin can allow it in the people list.');setTimeout(()=>setToast(''),5500)
      }catch{setMeetingError((e as Error).message)}
    }
  }
  const leaveMeeting=async(end=false)=>{
    const s=meetingSessionRef.current
    try{if(s)await meetingPost({type:end?'end':'leave',meetingId:s.meetingId,sessionToken:s.sessionToken})}catch{}
    stopLocalMedia();setMeeting(null);setMeetingSession(null);setMeetingOpen(false);setMeetingSeated(false);setInviteResults([])
    setToast(end?'🤝 Meeting ended for everybody.':'👋 You left the meeting.')
    setTimeout(()=>setToast(''),4500)
  }
  // Signup lands here from the landing page: apply plan + HQ name, show the
  // workspace trial card. Super Admin default is untouched without ?signup=1.
  useEffect(()=>{
    const params=new URLSearchParams(location.search)
    if(params.get('signup')==='1'){
      const planId=(params.get('plan')==='starter'?'starter':'unlimited') as PlanId
      const hq=params.get('hq')||'My HQ',biz=params.get('biz')||hq,site=params.get('site')||'yourbusiness.com'
      const ends=new Date(Date.now()+7*864e5).toISOString()
      const info:TrialInfo={plan:planId,hq,biz,site,job:params.get('job')||'',ends}
      choosePlan(planId);setTrial(info);setTrialCardOpen(true)
      setOfficeName(hq);try{localStorage.setItem('officeName',hq);localStorage.setItem('agentOfficeTrial',JSON.stringify(info))}catch{}
      const nm=params.get('name')||'',em=params.get('email')||''
      if(nm||em)saveProfile({...profile,name:nm||profile.name,email:em||profile.email,company:biz,role:'Captain'})
      saveBuildings(buildings.map(b=>b.n===1?{...b,name:hq}:b))
      window.window.history.replaceState({},'',location.pathname)
      setToast(`🎉 Welcome to ${hq} — your 7-day free trial is live. Talk to OTTO to give your team its first job.`)
      setTimeout(()=>setToast(''),7000)
    }else{
      try{const t=JSON.parse(localStorage.getItem('agentOfficeTrial')||'null');if(t)setTrial(t)}catch{}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])
  // Invite link lands straight in the meeting; stored session rejoins.
  useEffect(()=>{
    const params=new URLSearchParams(location.search)
    const meetingId=params.get('meeting'),invite=params.get('invite')
    if(meetingId&&invite){
      window.window.history.replaceState({},'',location.pathname)
      joinMeetingFromLink(meetingId,invite)
      return
    }
    const s=meetingSessionRef.current
    if(s?.meetingId&&s?.sessionToken){
      fetch(`/api/agent-office/meeting?meetingId=${encodeURIComponent(s.meetingId)}&sessionToken=${encodeURIComponent(s.sessionToken)}`)
        .then(r=>r.json()).then(d=>{
          if(d.meeting&&!d.meeting.endedAt){setMeeting(d.meeting);setMeetingOpen(true)}
          else{setMeetingSession(null)}
        }).catch(()=>{})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])
  // Presence + signaling poll. Presence carries walk/sit/mute/sharing so
  // everybody sees everybody move around the table in real time.
  useEffect(()=>{
    if(!meetingSession?.meetingId||!meetingSession?.sessionToken)return
    let stopped=false,beat=0
    const poll=async()=>{
      if(stopped)return
      try{
        const s=meetingSessionRef.current
        const r=await fetch(`/api/agent-office/meeting?meetingId=${encodeURIComponent(s.meetingId)}&sessionToken=${encodeURIComponent(s.sessionToken)}&since=${signalSinceRef.current}`)
        const d=await r.json()
        if(d.meeting){
          setMeeting(d.meeting)
          if(d.meeting.shared?.period&&d.meeting.shared.period!==reportPeriod)setReportPeriod(d.meeting.shared.period)
          ;(d.meeting.participants||[]).filter((p:any)=>p.online&&p.id!==s.participantId).forEach((p:any)=>ensurePeer(p.id))
        }
        for(const signal of d.signals||[]){
          signalSinceRef.current=Math.max(signalSinceRef.current,signal.at||0)
          await handleSignal(signal)
        }
        beat++
        if(beat%3===0){
          const pos=(window as any).__playerPos||{}
          const d2=await meetingPost({type:'presence',meetingId:s.meetingId,sessionToken:s.sessionToken,
            muted:!micOn||micMuted,sharing:sharingScreen,seated:meetingSeatedRef.current,
            x:pos.x,z:pos.z,rotation:pos.rotation})
          if(d2.meeting)setMeeting(d2.meeting)
        }
      }catch{}
    }
    poll();const t=setInterval(poll,1200)
    return ()=>{stopped=true;clearInterval(t)}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[meetingSession?.meetingId,meetingSession?.sessionToken,micOn,micMuted,sharingScreen])
  useEffect(()=>{
    if(localScreenVideoRef.current&&localScreenRef.current)localScreenVideoRef.current.srcObject=localScreenRef.current
    const presenterId=meeting?.shared?.presenterId
    const stream=presenterId?remoteStreamsRef.current.get(presenterId):null
    if(remoteScreenVideoRef.current&&stream)remoteScreenVideoRef.current.srcObject=stream
  },[meeting?.shared?.presenterId,meeting?.shared?.type,remoteScreenTick,meetingOpen,sharingScreen])
  const meetingMe=meeting?.participants?.find((p:any)=>p.id===meetingSession?.participantId)
  const meetingAdmin=meetingSession?.role==='admin'
  const canDriveShared=Boolean(meetingAdmin||meetingMe?.canControl||meeting?.allowAnyoneControl||meeting?.shared?.controllerId===meetingSession?.participantId)
  const canPresentShared=Boolean(meetingAdmin||meetingMe?.canPresent||meeting?.allowAnyonePresent||canDriveShared)
  const meetingPeopleOnline=(meeting?.participants||[]).filter((p:any)=>p.online)
const goView=(v:string)=>{
    if(v==='dashboard'||v==='floor'){setDashOpen(false);setWall(false);setStation(null);setKeysOpen(false)}
    else if(v==='cards'){setStation(null);setKeysOpen(false);setWall(true)}
    else if(v==='reports'){setReportsOpen(true)}
    else if(v==='chat')setChatOpen(true)
    else if(v==='meeting'){setDashOpen(false);if(meeting)setMeetingOpen(true);else setInviteOpen(true)}
    else if(v==='captain')apiRef.current?.goCaptain()
    else if(v==='authorize')setAuthOpen(true)
    else if(v==='keys')setKeysOpen(true)
    else if(v==='customize')setCustomOpen(true)
    else if(v==='assign')setAssignOpen(true)
    else if(v==='elevator')setElevatorOpen(true)
    else if(v==='recruit')setRecruitOpen(true)
    else if(v==='help')setHelpOpen(true)
    else if(v==='pricing')setPricingOpen(true)
    else if(v==='backoffice'){setSettingsTab('plugins');setSettingsOpen(true)}
    else if(v==='settings'){setSettingsTab('profile');setSettingsOpen(true)}
    else if(v==='profile'){setSettingsTab('profile');setSettingsOpen(true)}
    else if(v==='plan'){setSettingsTab('plan');setSettingsOpen(true)}
    else if(v==='plugins'){setSettingsTab('plugins');setSettingsOpen(true)}
    else if(v==='autonomous')setOttoOpen(true)
    else if(v.startsWith('station:'))setStation(v.slice(8) as Station)
  }
  if(tenant.kind==='new'){
    const createWorkspace=()=>{
      const t:TenantState={kind:'customer',id:mintTenantId()}
      try{
        window.localStorage.setItem(TENANT_KEY,JSON.stringify(t))
        const pre=`tenant:${t.id}:`
        window.localStorage.setItem(pre+'officeProfile',JSON.stringify({name:onboard.name||'Captain',email:onboard.email,role:'Captain',company:onboard.biz||'My business',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Chicago',photo:''}))
        window.localStorage.setItem(pre+'officePlan',onboard.plan)
        window.localStorage.setItem(pre+'officeName',(onboard.biz||'My')+' HQ')
        if(onboard.site)window.localStorage.setItem(pre+'officeSite',onboard.site)
      }catch{}
      location.href=location.pathname
    }
    return <div className="fixed inset-0 overflow-y-auto bg-[#070714] text-slate-100" style={{background:'radial-gradient(1000px 600px at 50% -10%,#6d28d977,transparent 65%),radial-gradient(700px 460px at 92% 90%,#0891b233,transparent),#05050e'}}>
      <div className="min-h-full flex items-center justify-center p-4 py-10">
        <div className="w-[min(620px,96vw)] rounded-3xl border border-violet-500/40 bg-slate-950/80 backdrop-blur p-6 sm:p-8 shadow-2xl">
          <div className="text-4xl">🏢</div>
          <h1 className="text-3xl font-black mt-2">Your office starts blank.</h1>
          <p className="text-slate-300 mt-2">No one else's business, agents, keys or data — ever. You name it, you hook up <b>your</b> Muse (pairing code, no API key), your Claude / ChatGPT / Gemini keys, your Stripe, and your tools. Then OTTO and your team start tracking everything for you.</p>
          <div className="grid sm:grid-cols-2 gap-3 mt-6">
            <label className="block"><span className="text-xs font-black tracking-wider text-slate-400">YOUR NAME</span><input value={onboard.name} onChange={e=>setOnboard({...onboard,name:e.target.value})} placeholder="Alex Rivera" className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></label>
            <label className="block"><span className="text-xs font-black tracking-wider text-slate-400">EMAIL</span><input value={onboard.email} onChange={e=>setOnboard({...onboard,email:e.target.value})} placeholder="you@yourbusiness.com" className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></label>
            <label className="block"><span className="text-xs font-black tracking-wider text-slate-400">BUSINESS NAME</span><input value={onboard.biz} onChange={e=>setOnboard({...onboard,biz:e.target.value})} placeholder="Your business" className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></label>
            <label className="block"><span className="text-xs font-black tracking-wider text-slate-400">WEBSITE</span><input value={onboard.site} onChange={e=>setOnboard({...onboard,site:e.target.value})} placeholder="yourbusiness.com" className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></label>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            {[['starter','Starter','$4.99/mo · 1 office · 4 agents'],['unlimited','Unlimited','$14.99/mo · unlimited offices · 12 agents']].map(([id,name,sub])=>
              <button key={id} onClick={()=>setOnboard({...onboard,plan:id})} className={`text-left rounded-2xl border p-4 ${onboard.plan===id?'border-violet-400 bg-violet-950/60':'border-slate-700 bg-slate-900'}`}><b className="block text-lg">{name}</b><span className="text-sm text-slate-400">{sub}</span></button>)}
          </div>
          <button onClick={createWorkspace} className="w-full mt-6 py-4 rounded-2xl bg-violet-600 hover:bg-violet-500 font-black text-lg">Create my blank office →</button>
          <div className="mt-5 space-y-1.5 text-sm text-slate-400">
            <div>✦ <b className="text-slate-200">Your Muse</b> — pair it with a one-time code inside. No API key exists to paste.</div>
            <div>🔑 <b className="text-slate-200">Your keys</b> — Claude, ChatGPT, Gemini, Stripe (restricted key) and the rest hook up in Back office → Dashboard & connectors.</div>
            <div>🔒 <b className="text-slate-200">Your data only</b> — your jobs, chat, screens, documents and savings live in your workspace partition.</div>
          </div>
        </div>
      </div>
    </div>
  }
  const currentView=reportsOpen?'reports':wall?'cards':station?('station:'+station):keysOpen?'keys':'floor'
  const btn='px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[13px] font-semibold border border-slate-600 whitespace-nowrap'
  const metricsBar=<div aria-label="Agent dashboard metrics" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <button onClick={()=>setWall(true)} title={'See every agent — '+agentSeatLabel} className="shrink-0 rounded-full bg-slate-900/90 border border-slate-500 px-3 py-1.5 text-xs sm:text-sm font-extrabold">🤖 {agents.length} agents</button>
    <button onClick={()=>setWall(true)} title="Agents working right now" className="shrink-0 rounded-full bg-emerald-950/95 border border-emerald-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-emerald-200">● {workingCount} working</button>
    <button onClick={()=>setWall(true)} title="Agents queued" className="shrink-0 rounded-full bg-amber-950/95 border border-amber-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-amber-200">◐ {queuedCount} queued</button>
    <button onClick={()=>setOttoOpen(true)} title={idleCount?'Agents idle — tap to turn on OTTO keep-active':'Nobody idle'} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs sm:text-sm font-extrabold ${idleCount?'bg-amber-950/95 border-amber-400 text-amber-200':'bg-slate-900/90 border-slate-600 text-slate-200'}`}>○ {idleCount} idle{idleCount?' · ⏱️ fix':''}</button>
    <span className="shrink-0 rounded-full bg-slate-900/90 border border-slate-600 px-3 py-1.5 text-xs sm:text-sm font-bold text-slate-200">✓ {doneCount} done</span>
    <span className="shrink-0 rounded-full bg-sky-950/95 border border-sky-500 px-3 py-1.5 text-xs sm:text-sm font-bold text-sky-200">🖥️ {Object.keys(live).length} live screens</span>
    <button onClick={()=>setReportsOpen(true)} title={`Staff-hours of work delivered today (est. from real jobs). All-time: ${fmtHrs(savingsAllTime.hours)}h saved, ${fmtMoney(savingsAllTime.money)} vs hiring staff. Click for the breakdown.`} className="shrink-0 rounded-full bg-teal-950/95 border border-teal-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-teal-200 hover:bg-teal-900">⏱️ ≈{fmtHrs(savingsToday.hours)}h saved today</button>
    <button onClick={()=>setReportsOpen(true)} title={savingsToday.accruingPerHour?`Accruing ${fmtMoney(savingsToday.accruingPerHour)}/hour right now while agents work. Click for the breakdown by department.`:'Money saved today vs paying staff/developers (est.). Click for the breakdown.'} className="shrink-0 rounded-full bg-emerald-950/95 border border-emerald-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-emerald-200 hover:bg-emerald-900">💵 ≈{fmtMoney(savingsToday.money)} saved{savingsToday.accruingPerHour?' ●':''}</button>
    <button onClick={()=>setReportsOpen(true)} title="Return on plan cost from today's saved staff time. Click for all benefit metrics." className="shrink-0 rounded-full bg-sky-950/95 border border-sky-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-sky-200 hover:bg-sky-900">📈 {savingsToday.money?Math.round(savingsToday.money/(planMonthly||14.99))+'× ROI today':'ROI —'}</button>
    <button onClick={()=>setReportsOpen(true)} title="Daily, weekly, monthly, quarterly, semi-annual and annual reports" className="shrink-0 rounded-full bg-violet-950/95 border border-violet-400 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-violet-200 hover:bg-violet-900">📊 Reports</button>
  </div>
  return <div className="fixed inset-0 bg-[#0b1220] text-slate-100 overflow-hidden select-none">
    <div ref={mountRef} className="absolute inset-0"/>
    <div className="absolute inset-0 pointer-events-none z-10" style={{background:'radial-gradient(ellipse at center, transparent 58%, rgba(4,10,20,.42) 100%)'}}/>
    <div className={`absolute top-0 inset-x-0 z-30 px-2.5 sm:px-3 py-2 bg-gradient-to-b from-black/80 via-black/55 to-transparent ${chatOpen?'lg:pl-[392px]':''}`}>
      <div className="flex items-center gap-2 min-w-0">
        <button onClick={()=>setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} className="md:hidden shrink-0 w-11 h-11 rounded-xl bg-slate-900/95 border border-slate-500 text-xl font-black flex items-center justify-center">☰</button>
        <img src="/my-agent-office-icon-v2.png" alt="My Agent Office" title="My Agent Office — Your AI workforce. One virtual office." className="shrink-0 w-9 h-9 object-contain"/>
        <button onClick={()=>{setSettingsTab('profile');setSettingsOpen(true)}} title={`${profile.name} · ${profile.role} · ${planInfo.name} plan — open profile/settings`} className="shrink-0"><img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt={`${profile.name}, ${profile.role}`} className="w-9 h-9 rounded-full object-cover border-2 border-amber-400"/></button>
        <span className="md:hidden flex-1 min-w-0 truncate font-extrabold">{officeName}</span>
        <input value={officeName} onChange={e=>{setOfficeName(e.target.value);localStorage.setItem('officeName',e.target.value)}} title="Rename your office" aria-label="Office name"
          className="hidden min-[560px]:block bg-transparent text-base sm:text-lg font-extrabold tracking-wide outline-none border-b border-dashed border-sky-500/60 flex-1 min-w-0 max-w-[220px] truncate"/>
        <button onClick={()=>{setSettingsTab('plan');setSettingsOpen(true)}} title="Plan & access" className="hidden md:inline text-xs font-bold text-amber-300 bg-amber-900/40 border border-amber-700 rounded-full px-2.5 py-1 whitespace-nowrap">👑 {planInfo.name} · ⭐ Lv {1+Math.floor(jobs.filter(j=>j.status==='done').length/3)}</button>
        <div className="flex-1 hidden sm:block"/>
        <label className="sr-only" htmlFor="office-view">View</label>
        <select id="office-view" aria-label="Choose a view" value={currentView} onChange={e=>goView(e.target.value)}
          className="hidden md:block flex-1 min-w-0 sm:flex-none sm:max-w-none bg-sky-700 hover:bg-sky-600 border border-sky-300 rounded-xl px-3 py-2.5 text-sm font-extrabold outline-none cursor-pointer">
          <optgroup label="Views">
            <option value="floor">🏢 Office floor</option>
            <option value="cards">👑 Captain cards — all computers</option>
            <option value="reports">📊 Reports — daily to annual</option>
            <option value="chat">💬 Talk to OTTO</option>
            <option value="meeting">🤝 Meeting — invite, mic, shared screen</option>
            <option value="captain">🪑 Captain chair</option>
          </optgroup>
          <optgroup label="Stations">
            <option value="station:access">🧭 Access all</option>
            <option value="station:tv">📺 TV / Ads</option>
            <option value="station:analytics">📈 Analytics</option>
            <option value="station:mcp">🔌 MCP tools</option>
            <option value="station:files">🗄️ Files / documents</option>
            <option value="station:whiteboard">🧑‍🤝‍🧑 Whiteboard</option>
            <option value="station:spotify">🎵 Music</option>
            <option value="station:blog">✍️ {isOwner?'BarCrawling blog':'Your blog'}</option>
          </optgroup>
          <optgroup label="Office">
            <option value="elevator">🛗 Floors — Floor {floor.n} · {floor.name}</option>
            <option value="assign">📋 Assign task</option>
            <option value="customize">{canFullCustomize?'🎨 Customize office':'✏️ Rename office — Starter'}</option>
            <option value="keys">🔑 Keys & software</option>
            <option value="authorize">✦ {isCustomer?(museOn?'My Muse paired ●':'Connect my Muse'):(museOn?'Muse authorized ●':'Authorize Muse')}</option>
            <option value="autonomous">⏱️ OTTO keep-active {ottoSession?.on?'ON — '+fmtDur(ottoRemainingMs)+' left':'OFF — set timer'}</option>
            <option value="recruit">🧑 Recruit agent</option>
            <option value="backoffice">🗂️ Back office — dashboard & connectors</option>
            <option value="settings">⚙️ Settings — profile, plan, plugins</option>
            <option value="profile">👤 Profile — {profile.name}</option>
            <option value="plan">👑 Plan & access — {planInfo.name}</option>
            <option value="plugins">🧩 Plugins</option>
            <option value="pricing">💲 Plans from $4.99/mo</option>
            <option value="help">❓ Help</option>
          </optgroup>
        </select>
        <button className="hidden md:block shrink-0 rounded-xl px-3 py-2.5 text-sm font-extrabold bg-violet-600 hover:bg-violet-500 border border-violet-300 shadow-lg shadow-violet-900/50" onClick={()=>{setSettingsTab('plugins');setSettingsOpen(true)}} aria-label="Back office — dashboard and connectors" title="Back office — dashboard, connectors, plugins, keys, plan">🗂️<span className="hidden md:inline"> Back office</span></button>
        <button className="hidden md:block shrink-0 rounded-xl px-3 py-2.5 text-sm font-extrabold bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 shadow-lg" onClick={()=>setStation('spotify')} aria-label="Music" title="Music — log in, pick a service, playlist or song, or hit Random">🎵<span className="hidden md:inline"> Music</span></button>
        <button className={`hidden md:block shrink-0 rounded-xl px-3 py-2.5 text-sm font-extrabold border shadow-lg ${ottoSession?.on?'bg-emerald-600 hover:bg-emerald-500 border-emerald-300':'bg-slate-800/95 hover:bg-slate-700 border-slate-500'}`} onClick={()=>setOttoOpen(true)} aria-label="OTTO keep agents active" title="OTTO keep-active — set 1, 2, 4 or 8 hours (24 on Unlimited). Research, review, your approval, then build.">⏱️<span className="hidden md:inline"> OTTO {ottoSession?.on?'ON · '+fmtDur(ottoRemainingMs)+' left':'Keep Active'}</span></button>
        <button className={`${btn} !py-2.5 shrink-0 relative`} title={`${workingCount} working · ${queuedCount} queued · ${doneCount} done`} onClick={()=>setNotifyOpen(o=>!o)} aria-label="Notifications" aria-expanded={notifyOpen}>🔔{notifyCount>0&&<span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-black rounded-full min-w-5 h-5 px-1 flex items-center justify-center">{notifyCount}</span>}</button>
        <button className={`${btn} !py-2.5 shrink-0 relative hidden md:block`} onClick={()=>{setNotifyOpen(false);setWall(true)}} title="Captain cards — everybody's computers">👑<span className="hidden sm:inline"> Cards</span>{workingCount>0&&<span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white text-[10px] font-black rounded-full min-w-5 h-5 px-1 flex items-center justify-center">{workingCount}</span>}</button>
        <label className="sr-only" htmlFor="office-camera">Camera</label>
        <select id="office-camera" aria-label="Camera view" value={camMode} onChange={e=>setCamMode(e.target.value as any)}
          className="hidden md:block shrink-0 w-[58px] sm:w-auto bg-slate-800/95 border border-slate-500 rounded-xl px-2 py-2.5 text-sm font-bold outline-none cursor-pointer">
          <option value="city">🏙️ City — scroll into building</option>
          <option value="orbit">🛰️ Overview</option>
          <option value="third">🚶 Third person</option>
          <option value="first">👁️ First person</option>
        </select>
      </div>
      <div className="mt-2 hidden md:block">{metricsBar}</div>
      {notifyOpen&&<div className="absolute right-2.5 sm:right-3 top-full mt-1 w-[min(380px,94vw)] bg-[#081120]/98 backdrop-blur border border-slate-600 rounded-2xl shadow-2xl p-3 select-text" role="dialog" aria-label="Notifications">
        <div className="flex items-center justify-between gap-2"><div className="font-extrabold">🔔 Notifications</div>
        <button className={btn} onClick={()=>setNotifyOpen(false)}>✕</button></div>
        <div className="mt-2 space-y-1.5 max-h-[60vh] overflow-auto">
          {chatUnread>0&&<button onClick={()=>{setNotifyOpen(false);setChatOpen(true)}} className="w-full text-left bg-slate-900 hover:bg-slate-800 border border-sky-700 rounded-xl px-3 py-2.5 text-sm font-bold">💬 {chatUnread} new message{chatUnread===1?'':'s'} from OTTO — tap to read</button>}
          {agents.filter(a=>a.status==='working').map(a=><button key={'w'+a.id} onClick={()=>{setNotifyOpen(false);setWall(true)}} className="w-full text-left bg-slate-900 hover:bg-slate-800 border border-emerald-800 rounded-xl px-3 py-2.5 text-sm"><b style={{color:a.color}}>● {a.name}</b> <span className="text-slate-300">working · {a.progress}% — {cleanTask(a.task,a.name).slice(0,70)}</span></button>)}
          {agents.filter(a=>a.status==='queued').map(a=><button key={'q'+a.id} onClick={()=>{setNotifyOpen(false);setWall(true)}} className="w-full text-left bg-slate-900 hover:bg-slate-800 border border-amber-800 rounded-xl px-3 py-2.5 text-sm"><b style={{color:a.color}}>◐ {a.name}</b> <span className="text-slate-300">queued — {cleanTask(a.task,a.name).slice(0,70)}</span></button>)}
          {jobs.filter(j=>j.status==='done').slice(-5).reverse().map(j=><button key={'d'+j.id} onClick={()=>{setNotifyOpen(false);setReportsOpen(true)}} className="w-full text-left bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"><b className="text-emerald-300">✓ {j.agentName}</b> <span className="text-slate-300">finished — {String(j.job||'').slice(0,70)}</span></button>)}
          {jobs.filter(j=>j.status==='failed').slice(-3).reverse().map(j=><button key={'f'+j.id} onClick={()=>{setNotifyOpen(false);setReportsOpen(true)}} className="w-full text-left bg-slate-900 hover:bg-slate-800 border border-red-800 rounded-xl px-3 py-2.5 text-sm"><b className="text-red-300">✕ {j.agentName}</b> <span className="text-slate-300">failed — {String(j.job||'').slice(0,70)}</span></button>)}
          <button onClick={()=>{setNotifyOpen(false);setReportsOpen(true)}} className="w-full text-left bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700 rounded-xl px-3 py-2.5 text-sm font-bold text-emerald-200">💵 {fmtMoney(savingsToday.money)} saved today · {fmtHrs(savingsToday.hours)}h — tap for breakdown</button>
          {notifyCount===0&&<div className="text-sm text-slate-400 px-1 py-1">All quiet — nobody working or queued right now. Talk to OTTO to put the teams to work.</div>}
        </div>
        <div className="flex gap-2 mt-3">
          <button className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold text-sm" onClick={()=>{setNotifyOpen(false);setChatOpen(true)}}>🤖 Talk to OTTO</button>
          <button className="flex-1 py-2.5 rounded-xl bg-slate-800 border border-slate-600 font-extrabold text-sm" onClick={()=>{setNotifyOpen(false);setWall(true)}}>👑 Cards</button>
        </div>
      </div>}
    </div>


    {menuOpen&&<div className="fixed inset-0 z-[85] md:hidden" role="dialog" aria-label="Menu">
      <button aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={()=>setMenuOpen(false)}/>
      <aside className="absolute left-0 inset-y-0 w-[86vw] max-w-sm bg-[#081120]/98 backdrop-blur border-r border-slate-600 shadow-2xl overflow-y-auto select-text pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-700 sticky top-0 bg-[#081120] z-10">
          <img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt="" className="w-11 h-11 rounded-full object-cover border-2 border-amber-400"/>
          <div className="flex-1 min-w-0"><div className="font-black truncate">{officeName}</div>
          <div className="text-xs text-slate-400 truncate">{profile.name} · {planInfo.name} plan · Floor {floor.n} · {floor.name}</div></div>
          <button className={btn} onClick={()=>setMenuOpen(false)} aria-label="Close menu">✕</button>
        </div>
        <div className="px-3 py-3 space-y-4">
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[[workingCount,'working','text-emerald-300'],[queuedCount,'queued','text-amber-300'],[idleCount,'idle','text-slate-300'],[doneCount,'done','text-sky-300']].map(([v,l,c]:any)=>
              <button key={l} onClick={()=>{setMenuOpen(false);setWall(true)}} className="rounded-xl bg-slate-900 border border-slate-700 py-2"><span className={`block font-black ${c}`}>{v}</span><span className="block text-[10px] font-bold text-slate-400">{l}</span></button>)}
          </div>
          <button onClick={()=>{setMenuOpen(false);setReportsOpen(true)}} className="w-full text-left rounded-xl bg-emerald-950/70 border border-emerald-700 px-3 py-2.5 text-sm font-extrabold text-emerald-200">💵 {fmtMoney(savingsToday.money)} saved today · {fmtHrs(savingsToday.hours)}h · 📊 Reports</button>
          {([['Views',[['floor','🏢 Office floor'],['cards','👑 Captain cards — all computers'],['reports','📊 Reports — daily to annual'],['chat','💬 Talk to OTTO'],['meeting','🤝 Meeting — invite, mic, shared screen'],['captain','🪑 Captain chair']]],
             ['Stations',[['station:access','🧭 Access all'],['station:tv','📺 TV / Ads'],['station:analytics','📈 Analytics'],['station:mcp','🔌 MCP tools'],['station:files','🗄️ Files / documents'],['station:whiteboard','🧑‍🤝‍🧑 Whiteboard'],['station:spotify','🎵 Music'],['station:blog',isOwner?'✍️ BarCrawling blog':'✍️ Your blog']]],
             ['Office',[['backoffice','🗂️ Back office — dashboard & connectors'],['autonomous',ottoSession?.on?'⏱️ OTTO ON · '+fmtDur(ottoRemainingMs)+' left':'⏱️ OTTO keep-active — set timer'],['elevator','🛗 Floors — Floor '+floor.n+' · '+floor.name],['assign','📋 Assign task'],['customize',canFullCustomize?'🎨 Customize office':'✏️ Rename office — Starter'],['keys','🔑 Keys & software'],['authorize',isCustomer?(museOn?'✦ My Muse paired ●':'✦ Connect my Muse'):(museOn?'✦ Muse authorized ●':'✦ Authorize Muse')],['recruit','🧑 Recruit agent'],['settings','⚙️ Settings — profile, plan, plugins'],['plan','👑 Plan & access — '+planInfo.name],['plugins','🧩 Plugins'],['pricing','💲 Plans from $4.99/mo'],['help','❓ Help']]]] as const).map(([title,items])=>
            <nav key={title} aria-label={title}>
              <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">{title.toUpperCase()}</div>
              {items.map(([v,label])=><button key={v} onClick={()=>{setMenuOpen(false);goView(v)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 active:bg-slate-800 font-bold text-[15px]">{label}</button>)}
            </nav>)}
          <nav aria-label="Camera">
            <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">CAMERA</div>
            <div className="grid grid-cols-2 gap-1.5">
              {([['city','🏙️ City'],['orbit','🛰️ Overview'],['third','🚶 Third person'],['first','👁️ First person']] as const).map(([v,label])=>
                <button key={v} onClick={()=>{setCamMode(v);setMenuOpen(false)}} className={`min-h-[48px] px-3 py-2.5 rounded-xl border font-bold text-sm ${camMode===v?'bg-sky-700 border-sky-300':'bg-slate-900 border-slate-700'}`}>{label}</button>)}
            </div>
          </nav>
          <nav aria-label="Around the office">
            <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">AROUND THE OFFICE</div>
            <button onClick={()=>{setMenuOpen(false);setDashOpen(false);if(meeting){setMeetingOpen(true);sitAtMeeting()}else setInviteOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🤝 {meeting?`Meeting · ${meetingPeopleOnline.length} here`:'Start meeting'}</button>
            <button onClick={()=>{setMenuOpen(false);setInviteOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">✉️ Invite to meeting{meeting?.invites?.length?` (${meeting.invites.length})`:''}</button>
            <button onClick={()=>{setMenuOpen(false);setDashOpen(false);apiRef.current?.goSpot(0,8.6,'🖥️ Meeting screen — click it to share your screen, present a report, or open the team whiteboard.');if(meeting)setMeetingOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🖥️ Meeting screen</button>
            {[['🏋️ Workout',17.3,5.7,'🏋️ Workout! Bench, treadmills, dumbbells — captain stays strong.'],['☕ Coffee',-4.7,12.7,'☕ Coffee poured. Back to building.'],['🍩 Snack',4.7,12.7,'🍩 Snack grabbed from the case. Fuel up.'],['🚪 Step outside',-14,21.5,'🚪 Out the street entrance — your building, stacked floors and all. Walk back in the same door.']].map(([label,x,z,msg]:any)=>
              <button key={label} onClick={()=>{setMenuOpen(false);apiRef.current?.goSpot(x,z,msg)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">{label}</button>)}
          </nav>
          <nav aria-label="Teams">
            <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">TEAMS</div>
            {TEAMS.map(c=><div key={c.name} className="rounded-xl bg-slate-900/80 border border-slate-700 p-2.5 mb-1.5">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-black" style={{color:c.color}}>{c.name.toUpperCase()}</span>
              <button onClick={()=>{setMenuOpen(false);launchTeam(c.name)}} className="text-[11px] font-bold px-2.5 py-1.5 rounded-full text-black" style={{background:c.color}}>▶ Launch team</button></div>
              {agents.filter(a=>a.team===c.name).map(a=><button key={a.id} onClick={()=>{setMenuOpen(false);apiRef.current?.goAgent(a)}} className="w-full min-h-[44px] text-left py-1.5 text-sm">
                <span className="flex items-center justify-between gap-2"><span className="truncate">{a.name}</span><span className="shrink-0 text-slate-300 text-xs font-bold">{a.status} · {Math.max(0,Math.min(100,a.progress))}%</span></span>
                <span className="mt-1 block h-1.5 rounded-full bg-slate-800 overflow-hidden"><span className="block h-full rounded-full" style={{width:Math.max(0,Math.min(100,a.progress))+'%',background:a.color}}/></span>
              </button>)}
            </div>)}
          </nav>
        </div>
      </aside>
    </div>}
    <div className="absolute right-3 top-40 z-20 hidden lg:block space-y-2">
      {TEAMS.map(c=><div key={c.name} className="bg-black/55 rounded-xl p-2 border border-slate-700 w-52">
        <div className="flex items-center justify-between"><div className="text-xs font-bold" style={{color:c.color}}>{c.name.toUpperCase()}</div>
        <button onClick={()=>launchTeam(c.name)} className="text-[11px] font-bold px-2 py-0.5 rounded-full text-black" style={{background:c.color}}>▶ Launch team</button></div>
        {agents.filter(a=>a.team===c.name).map(a=><button key={a.id} onClick={()=>apiRef.current?.goAgent(a)} className="block w-full text-left text-sm py-1 hover:text-sky-300">
          <span className="flex items-center justify-between gap-2"><span className="truncate">{a.name} <span className="text-slate-500 text-[10px]">{a.trait.split(' · ')[0]}</span></span><span className="shrink-0 text-slate-300 text-xs font-bold">{a.status} · {Math.max(0,Math.min(100,a.progress))}%</span></span>
          <span className="mt-1 block h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-label={`${a.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,a.progress))}><span className="block h-full rounded-full transition-all" style={{width:Math.max(0,Math.min(100,a.progress))+'%',background:a.color}}/></span>
        </button>)}
      </div>)}
    </div>
    <div className="absolute bottom-16 sm:bottom-14 inset-x-0 z-20 hidden md:flex gap-1.5 overflow-x-auto whitespace-nowrap justify-start sm:justify-center px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <button className={btn} onClick={()=>{setDashOpen(false);if(meeting){setMeetingOpen(true);sitAtMeeting()}else setInviteOpen(true)}}>🤝 {meeting?`Meeting · ${meetingPeopleOnline.length} here`:'Start meeting'}</button>
      <button className={btn} onClick={()=>apiRef.current?.goSpot(17.3,5.7,'🏋️ Workout! Bench, treadmills, dumbbells — captain stays strong.')}>🏋️ Workout</button>
      <button className={btn} onClick={()=>apiRef.current?.goSpot(-4.7,12.7,'☕ Coffee poured. Back to building.')}>☕ Coffee</button>
      <button className={btn} onClick={()=>apiRef.current?.goSpot(4.7,12.7,'🍩 Snack grabbed from the case. Fuel up.')}>🍩 Snack</button>
      <button className={btn} onClick={()=>apiRef.current?.goSpot(-14,21.5,'🚪 Out the street entrance — your building, stacked floors and all. Walk back in the same door.')}>🚪 Step outside</button>
      <button className={btn} onClick={()=>setInviteOpen(true)}>✉️ Invite to meeting{meeting?.invites?.length?` (${meeting.invites.length})`:''}</button>
      <button className={btn} onClick={()=>{setDashOpen(false);apiRef.current?.goSpot(0,8.6,'🖥️ Meeting screen — click it to share your screen, present a report, or open the team whiteboard.');if(meeting)setMeetingOpen(true)}}>🖥️ Meeting screen</button>
    </div>
    {toast&&<div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-black/75 border border-amber-400 rounded-2xl px-5 py-3 font-semibold text-center max-w-[92vw]">{toast}</div>}

    {ottoOpen&&<div className="absolute inset-0 z-[80] bg-black/70 backdrop-blur-sm p-3 md:p-6 overflow-auto" role="dialog" aria-label="OTTO keep agents active">
      <div className="max-w-4xl mx-auto bg-[#081120]/98 border border-emerald-700 rounded-3xl shadow-2xl p-5 md:p-7 select-text">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-2xl font-black">⏱️ OTTO keep-active</h2>
          <p className="text-sm text-slate-300 mt-1">OTTO — Office Team Task Operator — keeps every agent working until the timer ends. Pop in any time and see real screens, stages and progress. The queue, screens, chat and timer are saved durably, so the browser can close and work keeps moving.</p></div>
          <button className={btn} onClick={()=>setOttoOpen(false)}>✕</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-4 text-xs sm:text-sm font-extrabold">
          {[['1','🔎 Deep research'],['2','🧪 Review'],['3','✅ Your approval'],['4','🔨 Build'],['5','✔️ Verify']].map(([n,label],i)=><span key={n} className="flex items-center gap-1.5">
            <span className="rounded-full bg-slate-900 border border-emerald-700 px-3 py-1.5">{n}. {label}</span>{i<4&&<span className="text-emerald-400">→</span>}</span>)}
        </div>
        <p className="text-xs text-slate-400 mt-2">Research means competitor analysis and what the project actually needs, verified live. Nothing builds until you approve the packet. While a build waits on you, that agent researches the next pertinent item instead of sitting idle. Posting, sending, spending and publishing always need your separate approval.</p>
        {ottoSession?.on?<div className="mt-5 rounded-2xl border border-emerald-500 bg-emerald-950/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><div className="text-lg font-black text-emerald-200">● ON — {fmtDur(ottoRemainingMs)} left</div>
            <div className="text-xs text-slate-300">Started {new Date(ottoSession.startedAt).toLocaleTimeString()} · ends {new Date(ottoSession.endsAt).toLocaleString()} · {ottoSession.hours}h session · {ottoSession.roster.length} agents · {workingCount} working · {queuedCount} queued</div></div>
            <button disabled={ottoBusy} onClick={stopOttoKeepActive} className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 font-extrabold disabled:opacity-50">⏹ Turn off</button>
          </div>
          <div className="mt-3 h-3 rounded-full bg-slate-900 overflow-hidden" role="progressbar" aria-label="Keep-active session elapsed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ottoElapsedPct)}>
            <div className="h-full bg-emerald-400 transition-all" style={{width:ottoElapsedPct+'%'}}/></div>
          <div className="text-[11px] text-slate-400 mt-1">{Math.round(ottoElapsedPct)}% of the session elapsed — timed progress, updated every second.</div>
        </div>:<div className="mt-5 rounded-2xl border border-slate-600 bg-slate-900/80 p-4">
          <div className="font-extrabold">Keep agents active for:</div>
          <div className="flex flex-wrap gap-2 mt-3">
            {[1,2,4,8,24].map(h=>{const locked=h>ottoCapHours;return <button key={h} disabled={locked}
              onClick={()=>setOttoHours(h)} title={locked?'24 hours is Unlimited ($14.99/mo)':'Keep active '+h+' hours'}
              className={`px-5 py-3 rounded-xl font-black border ${ottoHours===h&&!locked?'bg-emerald-600 border-emerald-300 text-white':'bg-slate-950 border-slate-600'} ${locked?'opacity-45 cursor-not-allowed':''}`}>
              {h} hour{h>1?'s':''}{locked?' 🔒':''}</button>})}
          </div>
          <p className="text-xs text-slate-400 mt-2">{plan==='starter'?'Starter caps at 8 hours at a time. Unlimited ($14.99/mo) runs up to 24 hours — agents work while you sleep.':'Your plan runs up to 24 hours at a time — agents work while you sleep, then it turns itself off.'}</p>
          {!museOn&&<p className="text-sm text-amber-300 font-bold mt-2">✦ {isCustomer?'Pair your Muse or add an AI key':'Authorize Muse'} first so OTTO can actually run the teams.</p>}
          <button disabled={ottoBusy} onClick={startOttoKeepActive} className="w-full mt-4 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-lg disabled:opacity-50">
            {ottoBusy?'Starting…':`⏱️ Turn on — keep ${agents.filter(a=>isAgentActive(a.id)).length} agents active for ${Math.min(ottoHours,ottoCapHours)} hour${Math.min(ottoHours,ottoCapHours)>1?'s':''}`}</button>
        </div>}
        {ottoSession&&<div className="mt-5">
          <div className="font-extrabold">Everybody, stage by stage</div>
          <div className="grid sm:grid-cols-2 gap-2 mt-2">
            {agents.filter(a=>ottoSession.roster.some(r=>r.id===a.id)).map(a=>{const st=ottoStageFor(a.id);const job=st?.active||st?.last
              const stageLabel=st?.awaiting?'✅ Awaiting your approval':job?({research:'🔎 Research',review:'🧪 Review',approval:'✅ Approval packet',build:'🔨 Build',verify:'✔️ Verify'} as any)[job.stage||'research']||job.stage:'Ready — research next'
              const stageStart=job?(job.claimedAt||job.createdAt):0
              const stageElapsed=job?fmtDur((job.finishedAt||savingsNow)-stageStart):'—'
              return <div key={a.id} className="rounded-2xl border border-slate-700 bg-slate-900/80 p-3">
                <div className="flex items-center justify-between gap-2">
                  <b style={{color:a.color}}>{a.name}</b>
                  <span className="text-[11px] font-extrabold rounded-full bg-slate-950 border border-slate-600 px-2 py-1">{stageLabel}{job?.cycle?' · cycle '+job.cycle:''}</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">{a.team} · {job?job.status+' · stage time '+stageElapsed:'not queued yet'} · {a.progress}%</div>
                <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:Math.max(0,Math.min(100,a.progress))+'%',background:a.color}}/></div>
                <div className="text-xs text-slate-300 mt-2 line-clamp-2">{cleanTask(a.task,a.name)}</div>
                {st?.awaiting&&<div className="mt-2 rounded-xl border border-amber-600 bg-amber-950/60 p-2.5">
                  <div className="text-xs font-extrabold text-amber-200">Approval packet ready — cycle {st.awaiting.cycle}</div>
                  <div className="text-xs text-slate-200 mt-1 line-clamp-4 whitespace-pre-wrap">{String(st.awaiting.result||'').slice(0,500)}</div>
                  <button onClick={()=>approveOttoBuild(a.id,Number(st.awaiting!.cycle||1))} className="w-full mt-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-sm">✅ Approve build — {a.name} cycle {st.awaiting.cycle}</button>
                </div>}
              </div>})}
          </div>
        </div>}
      </div>
    </div>}
    {trialCardOpen&&trial&&<div className="absolute inset-0 z-40 grid place-items-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-label="Your workspace trial">
      <div className="w-full max-w-[520px] rounded-[28px] border border-violet-400/70 p-7 sm:p-9 shadow-[0_50px_120px_rgba(0,0,0,.8)]" style={{background:'radial-gradient(520px 280px at 50% 0, rgba(139,92,246,.28), transparent), linear-gradient(165deg,#171433,#090918)'}}>
        <span className="inline-block rounded-full px-3.5 py-1.5 text-[11px] font-black tracking-widest text-white" style={{background:'linear-gradient(135deg,#8b5cf6,#06b6d4)'}}>🎉 7-DAY FREE TRIAL ACTIVE</span>
        <h2 className="text-3xl font-black tracking-tight mt-4">Welcome to {trial.hq}.</h2>
        <p className="text-slate-300 mt-2 leading-relaxed">Your team is at their desks. Talk to <b className="text-cyan-300">OTTO</b> — Office Team Task Operator — give them one job, and approve the finished work.</p>
        <div className="mt-5 text-[15px]">
          {[['Workspace',`workspace / ${trial.site}`],['Plan',trial.plan==='starter'?'One Office':'Unlimited Offices'],['Trial ends',new Date(trial.ends).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})],['Then',trial.plan==='starter'?'$4.99/month':'$14.99/month'],['Cancel','Any time before trial ends — pay nothing']].map(([k,v])=><div key={k} className="flex justify-between gap-4 py-3 border-b border-white/10"><span className="text-slate-400">{k}</span><b className="text-right">{v}</b></div>)}
        </div>
        {trial.job&&<p className="mt-4 text-sm text-slate-300">🎯 First job on the board: <b className="text-white">{trial.job}</b></p>}
        <button onClick={()=>{setTrialCardOpen(false);setDashOpen(false)}} className="w-full mt-6 py-4 rounded-full text-white font-black text-[17px] shadow-[0_18px_46px_rgba(124,58,237,.45)] hover:-translate-y-0.5 transition" style={{background:'linear-gradient(135deg,#8b5cf6,#06b6d4)'}}>Enter my workspace →</button>
        <button onClick={()=>setTrialCardOpen(false)} className="w-full mt-3 text-slate-400 font-bold text-sm">Look around first</button>
      </div>
    </div>}
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 hidden md:block bg-black/60 rounded-full px-4 py-1.5 text-xs md:text-sm whitespace-nowrap">{camMode==='city'?<>🏙️ City view: drag to orbit the building · <b>scroll in</b> to enter your office · scroll out for the whole city</>:camMode==='first'?<>First person: click to grab mouse · <b>W A S D</b> move · <b>Shift</b> sprint · <b>Space</b> jump · <b>Esc</b> release mouse</>:<>Walk: <b>W A S D</b> or click the floor · Click any agent's computer · Drag to look · Scroll to zoom · Shift sprint · Space jump</>}</div>
    <Joystick/>
    {/* ===== CAPTAIN CHAT — left panel, on every screen incl. captain terminal ===== */}
    {!chatOpen&&<button onClick={()=>setChatOpen(true)} title="Talk to OTTO — he updates you on everybody and puts the teams to work"
      className="absolute bottom-4 left-4 z-[70] px-4 py-3 rounded-full bg-sky-600 hover:bg-sky-500 font-extrabold shadow-2xl border border-sky-300">
      🤖 Talk to OTTO{chatUnread>0&&<span className="ml-1.5 bg-red-500 text-white text-xs font-black rounded-full px-2 py-0.5">{chatUnread}</span>}</button>}
    {nowPlaying&&<div className="absolute bottom-4 right-4 z-[75] w-[min(360px,92vw)] bg-slate-950/95 border border-emerald-700 rounded-2xl shadow-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="text-sm font-extrabold truncate flex-1">🎵 {nowPlaying.title} <span className="text-slate-400 font-bold">· {nowPlaying.provider}</span></span>
        <button className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-xs font-extrabold" title="Random playlist/song" onClick={()=>randomMusic()}>🎲 Random</button>
        <button className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-xs font-extrabold" title="Choose music" onClick={()=>setStation('spotify')}>🎵</button>
        <button className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-xs font-extrabold" title="Stop music" onClick={stopMusic}>✕</button>
      </div>
      <iframe key={nowPlaying.src} title="Office music player" src={nowPlaying.src} className="w-full block bg-black" style={{height:nowPlaying.provider==='youtube'?200:nowPlaying.provider==='soundcloud'?180:152}} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen/>
    </div>}
    {chatOpen&&<div className="absolute left-0 inset-y-0 z-[60] w-full sm:w-[380px] flex flex-col bg-[#081120]/97 backdrop-blur border-r border-slate-600 shadow-2xl select-text">
      <div className="px-4 pt-3 pb-2 border-b border-slate-700">
        <div className="flex items-start justify-between gap-2">
          <div><div className="text-lg font-extrabold">💬 Captain chat</div>
          <div className="text-xs text-slate-400">Talk to OTTO — Office Team Task Operator. He answers you here, updates you on everybody, and puts the teams to work behind the scenes. Teams are on the right →</div></div>
          <button className={btn} onClick={()=>setChatOpen(false)} title="Close chat">✕</button>
        </div>
        <div className="flex items-center gap-2 mt-2.5">
          <span className="text-xs font-bold text-slate-400 whitespace-nowrap">Talk to:</span>
          <select value={chatTarget} onChange={e=>setChatTarget(e.target.value)} aria-label="Who this message goes to"
            className="flex-1 min-w-0 bg-slate-900 border border-slate-500 rounded-xl px-2.5 py-2 text-sm font-semibold outline-none">
            <option>OTTO</option>
            {TEAMS.map(t=><option key={t.name}>{t.name}</option>)}
            {TEAMS.map(t=><optgroup key={t.name} label={t.name+' team'}>
              {agents.filter(a=>a.team===t.name).map(a=><option key={a.id}>{a.name}</option>)}</optgroup>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          <button className={btn} onClick={()=>officeSay(chatSnapshot())}>📊 Status update</button>
          <button className={btn} onClick={async()=>{for(const t of TEAMS)await launchTeam(t.name,true);officeSay('All four teams launched on their standing jobs. I\'ll watch them and give you one update here when they report back.')}}>▶ Launch all teams</button>
          <button className={btn} onClick={()=>{setWall(true)}}>👑 Captain terminal</button>
          <span className={`text-[11px] font-bold px-2 py-1.5 rounded-lg border ${museOn?'text-emerald-300 border-emerald-700 bg-emerald-950/50':'text-amber-300 border-amber-700 bg-amber-950/50'}`}>{isCustomer?(museOn?'✦ My Muse paired ●':'✦ My Muse not paired'):(museOn?'✦ Muse authorized ●':'✦ Muse not authorized')}</span>
        </div>
      </div>
      <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {chatFeed.length===0&&<div className="text-sm text-slate-400 bg-slate-900/70 border border-slate-700 rounded-2xl p-3">
          Talk to me like you talk to Muse${profile.name?', '+profile.name:''} — ask what everybody's doing, what we should work on, or tell me what needs doing. I answer here myself and delegate behind the scenes.</div>}
        {chatFeed.map(m=><div key={m.id} className={`rounded-2xl px-3 py-2.5 border ${m.from==='captain'?'ml-8 bg-sky-900/60 border-sky-700':m.from==='admin'?'mr-4 bg-slate-900/80 border-sky-700':'mr-4 bg-[#0d1a2b] border-slate-700'}`}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-extrabold" style={{color:m.color||'#e2e8f0'}}>{m.from==='captain'?'👑 ':''}{m.name}{m.target?` → ${m.target}`:''}</span>
            <span className="text-[10px] text-slate-500 whitespace-nowrap">{new Date(m.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</span>
          </div>
          <div className="text-sm whitespace-pre-wrap break-words mt-0.5">{m.text}</div>
          {m.prompts&&m.prompts.length>0&&<div className="flex flex-wrap gap-1.5 mt-2">
            {m.prompts.map(pr=><button key={pr} disabled={chatBusy} onClick={()=>sendChat(pr,m.target)}
              className="text-[11px] font-bold px-2.5 py-1.5 rounded-full bg-sky-900/70 border border-sky-500 hover:bg-sky-700 disabled:opacity-50 text-left">{pr}</button>)}
          </div>}
        </div>)}
        {chatBusy&&<div className="text-xs text-slate-400 px-1">Sending to OTTO…</div>}
      </div>
      <div className="p-3 border-t border-slate-700 bg-[#0a1626]">
        <textarea ref={chatInputRef} value={chatText} onChange={e=>setChatText(e.target.value)} rows={3}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(listening==='chat')stopDictation();sendChat()}}}
          placeholder={`🎤 Tap Talk and speak, or type — talk to OTTO… ask "what are y'all doing?" or tell him what needs doing`}
          className="w-full bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none resize-none"/>
        {listening==='chat'&&<div className="mt-1.5 text-sm font-bold text-red-300 animate-pulse">● Listening… speak now. Your words appear above. Tap Stop when done — nothing sends until you hit Send.</div>}
        {micError&&<div className="mt-1.5 text-sm font-semibold text-amber-300">{micError}</div>}
        <div className="flex gap-2 mt-2">
          <button onClick={()=>toggleDictation('chat',chatText,setChatText)} title="Talk instead of type — click and allow the microphone"
            className={`flex-1 py-3 rounded-xl font-extrabold text-base border ${listening==='chat'?'bg-red-600 hover:bg-red-500 border-red-300 animate-pulse':'bg-emerald-600 hover:bg-emerald-500 border-emerald-300'}`}>
            {listening==='chat'?'⏹ Stop':'🎤 Talk'}</button>
          <button disabled={chatBusy||!chatText.trim()} onClick={()=>{if(listening==='chat')stopDictation();sendChat()}}
            className="flex-[2] py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold disabled:opacity-50">
            {chatBusy?'Sending…':'Send to OTTO →'}</button>
        </div>
        <div className="text-[11px] text-slate-500 mt-1.5 text-center">🎤 Talk = speak it (allow the mic when asked) · Enter sends · Shift+Enter new line</div>
      </div>
    </div>}
    {sel&&<div className="absolute right-2 left-2 sm:left-auto sm:right-3 top-16 sm:top-14 z-50 sm:w-[min(680px,97vw)] max-h-[93vh] overflow-y-auto bg-[#0d1a2b]/97 border border-slate-500 rounded-2xl p-4 shadow-2xl">
      <style>{`.captain-fs:fullscreen{background:#000;display:flex;flex-direction:column}.captain-fs:fullscreen iframe,.captain-fs:fullscreen img{flex:1;height:auto!important;min-height:0}`}</style>
      <div className="flex items-start justify-between"><div><div className="text-xl font-extrabold" style={{color:sel.color}}>{sel.name}</div>
      <div className="text-xs text-slate-400">{sel.team} team · {sel.role} · {sel.trait}</div><div className="text-sm text-slate-300 italic">“{sel.personality}”</div></div>
      <button className={btn} onClick={()=>setSelected(null)}>{wall?'✕ Back to all computers':'✕'}</button></div>
      {!isAgentActive(sel.id)&&<div className="mt-3 bg-amber-950/70 border border-amber-500 rounded-xl p-3 text-sm"><b className="text-amber-300">🔒 {sel.name} is over your agent seats.</b> <span className="text-slate-300">{agentSeatLabel}. {planInfo.name} includes up to {planInfo.agentCap} agents — add agents at $2.99/agent/month up to 24 total, or go Custom for more, to put {sel.name} to work. You can still rename, retrain and upload knowledge below.</span>
        <div className="flex flex-wrap gap-2 mt-2"><button className="px-3 py-2 rounded-xl bg-amber-500 text-black font-extrabold" disabled={agentLimit>=24} onClick={()=>{saveExtraAgents(effectiveExtraAgents+1);setToast(`➕ Agent added at $2.99/mo — ${agentLimit+1} seats now.`);setTimeout(()=>setToast(''),5000)}}>{agentLimit>=24?'24-agent max — Custom plan for more':'➕ Add an agent — $2.99/mo'}</button>
        <button className={btn} onClick={()=>{setSelected(null);setSettingsTab('plan');setSettingsOpen(true)}}>👑 Plan & access</button></div></div>}
      <details className="mt-3 bg-emerald-950/50 border border-emerald-700 rounded-xl p-3" open>
        <summary className="text-sm font-extrabold text-emerald-200 cursor-pointer">✏️ Rename & customize {sel.name} — retrain, upload knowledge, evaluate</summary>
        <form key={sel.id} className="mt-3 grid sm:grid-cols-2 gap-2" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget)
          saveAgentOverride(sel,{name:String(fd.get('name')||sel.name).trim()||sel.name,role:String(fd.get('role')||sel.role).trim()||sel.role,
            team:String(fd.get('team')||sel.team),personality:String(fd.get('personality')||'').trim(),trait:String(fd.get('trait')||'').trim(),
            standing:String(fd.get('standing')||'').trim(),training:String(fd.get('training')||'').trim()})}}>
          <label className="text-xs font-bold text-slate-300">NAME<input name="name" defaultValue={sel.name} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <label className="text-xs font-bold text-slate-300">ROLE<input name="role" defaultValue={sel.role} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <label className="text-xs font-bold text-slate-300">TEAM<select name="team" defaultValue={sel.team} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 text-sm">{TEAMS.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select></label>
          <label className="text-xs font-bold text-slate-300">TRAITS<input name="trait" defaultValue={sel.trait} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <label className="text-xs font-bold text-slate-300 sm:col-span-2">PERSONALITY<input name="personality" defaultValue={sel.personality} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <label className="text-xs font-bold text-slate-300 sm:col-span-2">STANDING JOB (runs when their team launches)<textarea name="standing" defaultValue={sel.standing} rows={2} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <label className="text-xs font-bold text-slate-300 sm:col-span-2">🧠 RETRAIN — standing instructions, rules, how they should work<textarea name="training" defaultValue={sel.training||''} rows={3} placeholder={`e.g. Always check live before reporting. Short plain updates. Never spend without Captain approval.`} className="w-full mt-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/></label>
          <button className="sm:col-span-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold">💾 Save {sel.name} — rename + retrain</button>
        </form>
        <div className="mt-3 border-t border-emerald-800 pt-3">
          <div className="text-sm font-extrabold text-emerald-200">📚 {sel.name}'s knowledge — documents, research papers, research databases</div>
          <p className="text-xs text-slate-400">Upload files and {sel.name} pulls from them on every job, citing the source. Text files: .txt .md .csv .json .tsv .log .xml .html (export PDFs to text first).</p>
          <input type="file" multiple accept=".txt,.md,.csv,.json,.tsv,.log,.xml,.html" className="w-full mt-2 text-sm" onChange={e=>{if(e.target.files)uploadKnowledge(e.target.files,sel);e.target.value=''}}/>
          <form className="flex gap-2 mt-2" onSubmit={async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const url=String(fd.get('url')||'').trim();if(!url)return
            const doc={id:'doc-'+Date.now().toString(36),title:String(fd.get('title')||url).trim(),body:'Research source to pull from: '+url+'\nFetch/evaluate this source when it is relevant to the job and cite it.',folder:'Research database',owner:sel.name,agentId:sel.id,kind:'research source (link)'}
            await postShared({type:'document',...doc});setShared((prev:any)=>({...prev,documents:[...(prev.documents||[]),{...doc,updatedAt:Date.now()}]}));e.currentTarget.reset()
            setToast(`🔗 Research source added to ${sel.name}'s database.`);setTimeout(()=>setToast(''),5000)}}>
            <input name="title" placeholder="Source name" className="w-32 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/>
            <input name="url" placeholder="https:// research database / paper / dataset link…" className="flex-1 min-w-0 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none text-sm"/>
            <button className="px-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold text-sm">Add source</button></form>
          <div className="mt-2 space-y-1.5 max-h-40 overflow-auto">
            {((shared.documents||[]) as any[]).filter(d=>d.agentId===sel.id||d.owner===sel.name||d.folder==='Research database').slice().reverse().map((d:any)=>
              <div key={d.id} className="flex items-center gap-2 text-sm bg-slate-900 border border-slate-700 rounded-xl px-3 py-2">
                <span className="flex-1 min-w-0 truncate">📄 <b>{d.title}</b> <span className="text-slate-400 text-xs">{d.folder}{d.agentId===sel.id?' · '+sel.name+' only':d.folder==='Research database'?' · shared':''} · {Math.round(String(d.body||'').length/100)/10}k chars</span></span>
                <button className="text-rose-300 font-bold text-xs shrink-0" onClick={async()=>{await postShared({type:'document-delete',id:d.id});setShared((prev:any)=>({...prev,documents:(prev.documents||[]).filter((x:any)=>x.id!==d.id)}))}}>Delete</button></div>)}
            {!((shared.documents||[]) as any[]).some(d=>d.agentId===sel.id||d.owner===sel.name||d.folder==='Research database')&&<div className="text-xs text-slate-500">No knowledge uploaded yet — {sel.name} works from their training and what Muse knows until you add some.</div>}
          </div>
          <button disabled={busy||!isAgentActive(sel.id)} className="w-full mt-3 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 font-extrabold disabled:opacity-50" onClick={()=>sendToAgent(sel,`Evaluate yourself, ${sel.name}: review your recent work, your training, and your knowledge base. Report plain: what you do well, where you fall short, what knowledge or training would make you better, and 3 concrete improvements. Evidence over opinion.`)}>📊 Evaluate {sel.name}</button>
        </div>
      </details>
      <div className="mt-3 bg-sky-950/70 border border-sky-700 rounded-xl p-3">
        <div className="text-sm font-extrabold text-sky-200">📋 Assign {sel.name} a task</div>
        <div className="text-xs text-slate-400">{sel.status==='idle'?'Idle right now — give them a job and watch their actual screen below while they do it.':'Working now — a new task queues next for '+sel.name+'.'}</div>
        <textarea value={job} onChange={e=>setJob(e.target.value)} rows={2} placeholder={`🎤 Tap Talk and speak, or type — give ${sel.name} a job…`} className="w-full mt-2 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none"/>
        {listening==='job'&&<div className="mt-1.5 text-sm font-bold text-red-300 animate-pulse">● Listening… speak now, tap Stop when done.</div>}
        <div className="flex gap-2 mt-2">
          <button onClick={()=>toggleDictation('job',job,setJob)} title="Talk instead of type — click and allow the microphone"
            className={`flex-1 py-2.5 rounded-xl font-extrabold border ${listening==='job'?'bg-red-600 hover:bg-red-500 border-red-300 animate-pulse':'bg-emerald-600 hover:bg-emerald-500 border-emerald-300'}`}>{listening==='job'?'⏹ Stop':'🎤 Talk'}</button>
          <button disabled={busy||!job.trim()} onClick={()=>{if(listening==='job')stopDictation();sendJob()}} className="flex-[2] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold disabled:opacity-50">{busy?'Assigning…':byok.provider==='muse'?`📋 Assign to ${sel.name} via Muse`:byok.apiKey?`📋 Assign to ${sel.name} (your key)`:`📋 Assign to ${sel.name}`}</button>
        </div>
      </div>
      <div ref={screenBoxRef} className="captain-fs mt-3 rounded-xl overflow-hidden border border-slate-500 bg-white shadow-xl">
        <div className="flex items-center gap-2 bg-[#1f2937] px-3 py-2">
          <span className="flex gap-1.5"><i className="w-3 h-3 rounded-full bg-red-500 inline-block"/><i className="w-3 h-3 rounded-full bg-amber-500 inline-block"/><i className="w-3 h-3 rounded-full bg-green-500 inline-block"/></span>
          <button className="text-slate-300 px-1" title="Reload screen" onClick={()=>setFrameKey(k=>k+1)}>↻</button>
          <form className="flex-1 flex" onSubmit={e=>{e.preventDefault();let u=screenUrl.trim();if(u&&!/^https?:\/\//.test(u))u='https://'+u;setScreenUrl(u);setAgents(prev=>prev.map(a=>a.id===sel.id?{...a,url:u}:a));setFrameKey(k=>k+1);setViewMode('browser');const b=browsers[sel.id]||{tabs:[u],active:0,history:[]};const tabs=[...b.tabs];tabs[b.active||0]=u;saveBrowsers({...browsers,[sel.id]:{tabs,active:b.active||0,history:[...(b.history||[]),screenUrl].slice(-30)}})}}>
            <input value={screenUrl} onChange={e=>setScreenUrl(e.target.value)} className="flex-1 bg-[#374151] text-slate-100 text-sm rounded-full px-3 py-1 outline-none" aria-label="Agent browser address"/></form>
          <button onClick={goFullscreen} title="Full screen this computer" className="text-slate-100 text-sm font-bold whitespace-nowrap bg-slate-700 hover:bg-slate-600 rounded-full px-2.5 py-1">⛶ Full screen</button>
          <a href={screenUrl} target="_blank" rel="noreferrer" className="text-sky-300 text-sm font-semibold whitespace-nowrap">Open ↗</a>
        </div>
        <div className="flex gap-1 bg-slate-200 px-2 pt-1.5 text-xs font-semibold">
          <button onClick={()=>setViewMode('browser')} className={`px-3 py-1.5 rounded-t-lg ${viewMode==='browser'?'bg-white text-slate-900':'text-slate-600'}`}>🌐 Browser</button>
          <button onClick={()=>setViewMode('muse')} className={`px-3 py-1.5 rounded-t-lg ${viewMode==='muse'?'bg-white text-slate-900':'text-slate-600'}`}>✦ {sel.name} live activity {live[sel.id]?'●':'○'}</button>
          <span className="ml-auto py-1.5 text-slate-500">{sel.task}</span>
        </div>
        {viewMode==='muse'
          ? (live[sel.id]?.screenshot
            ? <img src={live[sel.id].screenshot} onClick={goFullscreen} title="Click for full screen" alt={`${sel.name}'s actual screen from Muse`} className="w-full h-[46vh] object-contain bg-black cursor-zoom-in"/>
            : <div className="h-[46vh] bg-[#050b14] text-slate-200 p-4 font-mono text-[13px] leading-relaxed overflow-auto">
                <div className="text-sky-300 font-bold">● {sel.name.toLowerCase()}@{sel.team.toLowerCase()} — own live activity screen</div>
                <div className={sel.status==='idle'?'text-slate-400':'text-emerald-300'}>$ {sel.status} · {sel.progress}%{live[sel.id]?.updatedAt?' · updated '+new Date(live[sel.id].updatedAt).toLocaleTimeString():''}</div>
                <div className="text-slate-100 mt-2 whitespace-pre-wrap">&gt; {cleanTask(sel.task,sel.name)}</div>
                <div className="text-slate-400 mt-2 whitespace-pre-wrap">standing: {sel.standing}</div>
                {live[sel.id]?.url&&<div className="text-sky-400 mt-2 break-all">browser: {live[sel.id]?.url}</div>}
                {sel.result&&<div className="text-emerald-200/90 mt-2 whitespace-pre-wrap">last result: {sel.result.slice(0,900)}</div>}
                <div className="mt-3 h-2.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full transition-all" style={{width:sel.progress+'%',background:sel.color}}/></div>
                <div className="text-slate-500 mt-2">Real job activity only — Muse's actual browser screenshot replaces this the moment it pushes one. No homepage, no fake screen.</div>
              </div>)
          : !permsFor(sel.id).browser ? <div className="h-[46vh] bg-[#0b1220] text-slate-200 flex flex-col items-center justify-center gap-2 p-6 text-center"><div className="text-4xl">🔐</div><div className="font-bold">{sel.name}'s browser permission is off</div><button className="px-4 py-2 rounded-xl bg-emerald-600 font-bold" onClick={()=>savePerms(sel.id,{...permsFor(sel.id),browser:true})}>Turn browser access on</button></div> : <iframe key={frameKey+screenUrl} src={screenUrl} title={`${sel.name}'s browser — ${sel.app}`} className="w-full h-[46vh] bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/>}
        <div className="bg-slate-100 text-slate-500 text-[11px] px-3 py-1">Actual browser screen. Some sites (Meta, GitHub login pages) block embedding — use Open ↗ for those; Muse live screen shows the real screenshot when Muse is running {sel.name}.</div>
      </div>

      {takeover===sel.id&&<div className="mt-2 bg-amber-900/60 border border-amber-400 rounded-xl px-3 py-2 text-sm font-bold text-amber-200">🕹️ CAPTAIN TAKEOVER — you are driving {sel.name}'s screen. {sel.name} is paused. Click and type in the browser above, change the address, do whatever you need.</div>}
      <div className="flex flex-wrap gap-2 mt-2">
        <button onClick={goFullscreen} className="flex-1 min-w-[150px] py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 font-extrabold">⛶ Full screen {sel.name}'s screen</button>
        <button onClick={toggleTakeover} className={`flex-1 min-w-[150px] py-2.5 rounded-xl font-extrabold ${takeover===sel.id?'bg-emerald-600 hover:bg-emerald-500':'bg-amber-500 hover:bg-amber-400 text-black'}`}>{takeover===sel.id?`↩️ Hand screen back to ${sel.name}`:`🕹️ Take over ${sel.name}'s screen`}</button>
      </div>
      <div className="mt-2 bg-violet-950/60 border border-violet-700 rounded-xl p-3">
        <div className="text-sm font-extrabold text-violet-200">✏️ Suggest an edit to {sel.name}</div>
        <div className="text-xs text-slate-400">Watching their screen and want a change? Say it plain — {sel.name} applies it and pushes the updated screen back here.</div>
        <div className="flex gap-2 mt-2">
          <input value={editNote} onChange={e=>setEditNote(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')suggestEdit()}} placeholder={`Edit for ${sel.name}… (e.g. make the headline shorter, move the button up)`} className="flex-1 bg-slate-900 border border-slate-500 rounded-xl p-2.5 outline-none"/>
          <button disabled={busy||!editNote.trim()} onClick={suggestEdit} className="px-4 rounded-xl bg-violet-600 hover:bg-violet-500 font-extrabold disabled:opacity-50">Send edit</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {(browsers[sel.id]?.tabs||[sel.url]).map((u,i)=><button key={i} onClick={()=>{setScreenUrl(u);setViewMode('browser');setFrameKey(k=>k+1);const b=browsers[sel.id]||{tabs:[sel.url],active:0,history:[]};saveBrowsers({...browsers,[sel.id]:{...b,active:i}})}}
          className={`text-[11px] px-2 py-1 rounded-full border ${((browsers[sel.id]?.active||0)===i)?'bg-sky-600 border-sky-400':'bg-slate-800 border-slate-600'}`}>Tab {i+1} · {u.replace(/^https?:\/\//,'').slice(0,24)}</button>)}
        <button className="text-[11px] px-2 py-1 rounded-full bg-slate-800 border border-slate-600" onClick={()=>{const b=browsers[sel.id]||{tabs:[sel.url],active:0,history:[]};const tabs=[...b.tabs,screenUrl||sel.url];saveBrowsers({...browsers,[sel.id]:{tabs,active:tabs.length-1,history:b.history||[]}})}}>+ New tab</button>
        <button className="text-[11px] px-2 py-1 rounded-full bg-slate-800 border border-slate-600" onClick={()=>{const h=browsers[sel.id]?.history||[];const prev=h[h.length-1];if(prev){setScreenUrl(prev);setFrameKey(k=>k+1)}}}>← Back</button>
      </div>
      <div className="mt-2 bg-slate-900/80 border border-slate-700 rounded-xl p-2.5">
        <div className="text-xs font-extrabold text-sky-300">🔐 {sel.name}'s permissions — Captain controls access</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
          {([['browser','🌐 Own browser'],['documents','🗄️ Documents'],['mcp','🔌 MCP tools'],['ads','📺 Ads / spend'],['sendPublish','✉️ Send / publish'],['autonomous','🤖 Autonomous']] as const).map(([k,label])=>{
            const perms=permsFor(sel.id);return <button key={k} onClick={()=>savePerms(sel.id,{...perms,[k]:!perms[k]})}
              className={`text-[11px] font-bold px-2 py-1.5 rounded-lg border ${perms[k]?'bg-emerald-700/70 border-emerald-400':'bg-slate-800 border-slate-600 text-slate-400'}`}>{perms[k]?'✓':'✕'} {label}</button>})}
        </div>
        <div className="text-[11px] text-slate-400 mt-1.5">Ads spend and send/publish stay approval-gated unless you turn them on. Permissions ride along with every job {sel.name} gets.</div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          <button className={btn} onClick={()=>setStation('files')}>🗄️ Open files</button>
          <button className={btn} onClick={()=>setStation('whiteboard')}>🧑‍🤝‍🧑 Whiteboard</button>
          <button className={btn} onClick={()=>setStation('mcp')}>🔌 MCP tools</button>
          <button className={btn} onClick={()=>setStation(sel.team==='Marketing'?'tv':'analytics')}>{sel.team==='Marketing'?'📺 Ads TV':'📈 Analytics'}</button>
        </div>
      </div>
      <div className="mt-2 text-sm"><span className="text-slate-400">Status:</span> <b>{sel.status}</b>{sel.status==='queued'&&<span className="text-amber-300"> — queued for Muse, watcher picks it up</span>}</div>
      <div className="mt-1 text-sm text-slate-300"><span className="text-slate-400">Task:</span> {sel.task}</div>
      {sel.status==='idle'&&<div className="mt-1 text-xs text-slate-400">Standing job on launch: {sel.standing}</div>}
      {sel.result&&<div className="mt-2 bg-slate-900 border border-emerald-700 rounded-xl p-3 text-sm whitespace-pre-wrap max-h-44 overflow-auto"><div className="text-emerald-300 font-bold text-xs mb-1">RESULT FROM MUSE</div>{sel.result}</div>}
      <div className="mt-2 h-2.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full transition-all" style={{width:sel.progress+'%',background:sel.color}}/></div>
      <div className="text-right text-xs text-slate-400">{sel.progress}%</div>
    </div>}
    {wall&&<div className={`absolute inset-0 z-40 bg-black/85 backdrop-blur-sm p-3 sm:p-4 overflow-auto ${chatOpen?'lg:pl-[396px]':''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-[1400px] mx-auto"><div className="min-w-0"><h2 className="text-lg sm:text-xl font-extrabold">👑 Captain cards — everybody's computers</h2>
      <div className="text-sm text-slate-400">Click any person to open their computer: assign them a task, watch their actual screen, full-screen it, suggest edits, or take it over.</div></div>
      <div className="flex gap-2 shrink-0"><button className={btn} onClick={()=>setChatOpen(o=>!o)}>🤖 Talk to OTTO</button><button className={btn} onClick={()=>setWall(false)}>✕ Back to the floor</button></div></div>
      <div className="max-w-[1400px] mx-auto mt-3">{metricsBar}</div>
      <div className="grid gap-4 max-w-[1400px] mx-auto mt-4" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(340px,100%),1fr))'}}>
        {agents.map(a=><div key={a.id} onClick={()=>setSelected(a)} className="text-left bg-[#07131f] border rounded-2xl p-4 hover:border-sky-300 cursor-pointer flex flex-col" style={{borderColor:a.color}}>
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="font-extrabold truncate" style={{color:a.color}}>{a.name} <span className="text-slate-400 font-bold">· {a.team}</span></div>
            <span className={`shrink-0 whitespace-nowrap text-[11px] font-black px-2.5 py-1 rounded-full border ${a.status==='done'?'bg-emerald-500 text-black border-emerald-400':a.status==='working'?'bg-sky-600 text-white border-sky-400':a.status==='queued'?'bg-amber-500 text-black border-amber-400':a.status==='failed'?'bg-red-600 text-white border-red-400':'bg-slate-800 text-slate-300 border-slate-600'}`}>{!isAgentActive(a.id)?'🔒 OVER SEATS':takeover===a.id?'🕹️ YOU':a.status==='idle'?'○ IDLE':a.status.toUpperCase()+' '+a.progress+'%'}</span>
          </div>
          <div className="text-sm leading-snug text-slate-200 mt-2 line-clamp-3 min-h-[3.75rem]">{cleanTask(a.task,a.name)}</div>
          {live[a.id]?.screenshot?<img src={live[a.id].screenshot} alt={`${a.name} live screen`} className="w-full aspect-video object-cover object-top rounded-xl mt-3 border border-slate-600 bg-slate-900"/>
          :<div className="mt-2 rounded-lg overflow-hidden border border-slate-600"><div className="bg-[#0f2233] px-2 py-1 text-[11px] text-sky-300 font-mono truncate">● {a.name.toLowerCase()}@{a.team.toLowerCase()} — live activity</div><div className="min-h-20 bg-[#050b14] px-3 py-2 font-mono text-[11px] leading-relaxed"><div className={a.status==='idle'?'text-slate-400':'text-emerald-300'}>$ {a.status} · {a.progress}%</div><div className="text-slate-200 line-clamp-3">&gt; {cleanTask(a.task,a.name)}</div>{live[a.id]?.url&&<div className="text-sky-400 truncate">browser: {(live[a.id]?.url||'').replace('https://','')}</div>}</div></div>}
          <div className="flex items-center justify-between gap-2 mt-2.5 text-xs font-semibold">
            <span style={{color:live[a.id]?'#34d399':'#94a3b8'}}>{a.status==='idle'?'○ Idle — assign a task below':a.status==='queued'?'◐ Queued for Muse':live[a.id]?'● Live screen from Muse':'● '+a.status}</span>
            <span className="text-slate-200 font-extrabold">Progress {Math.max(0,Math.min(100,a.progress))}%</span>
          </div>
          <div className="mt-1.5 h-3 bg-slate-800 rounded-full overflow-hidden" role="progressbar" aria-label={`${a.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,a.progress))}><div className="h-full rounded-full transition-all" style={{width:Math.max(0,Math.min(100,a.progress))+'%',background:a.color}}/></div>
          <div className="flex gap-2 mt-3" onClick={e=>e.stopPropagation()}>
            <input value={quickTask[a.id]||''} onChange={e=>setQuickTask({...quickTask,[a.id]:e.target.value})}
              onKeyDown={e=>{if(e.key==='Enter'&&(quickTask[a.id]||'').trim()){sendToAgent(a,quickTask[a.id]);setQuickTask({...quickTask,[a.id]:''})}}}
              placeholder={`Task for ${a.name}…`} className="flex-1 min-w-0 bg-slate-900 border border-slate-600 rounded-lg px-2.5 py-2 text-sm outline-none"/>
            <button disabled={busy||!(quickTask[a.id]||'').trim()} onClick={()=>{sendToAgent(a,quickTask[a.id]);setQuickTask({...quickTask,[a.id]:''})}}
              className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 font-extrabold text-sm disabled:opacity-50">📋 Assign</button>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2" onClick={e=>e.stopPropagation()}>
            <button onClick={()=>setSelected(a)} className="py-2 px-1 rounded-lg bg-slate-800 border border-slate-600 font-bold text-[13px] whitespace-nowrap hover:border-sky-400">🖥️ Open</button>
            <button onClick={()=>{setSelected(a);setTimeout(goFullscreen,400)}} className="py-2 px-1 rounded-lg bg-slate-800 border border-slate-600 font-bold text-[13px] whitespace-nowrap hover:border-sky-400">⛶ Full screen</button>
            <button onClick={()=>{setWall(false);apiRef.current?.goAgent(a)}} className="py-2 px-1 rounded-lg bg-slate-800 border border-slate-600 font-bold text-[13px] whitespace-nowrap hover:border-sky-400">🚶 Walk over</button>
          </div>
        </div>)}
      </div></div>}
    {reportsOpen&&<div className="absolute inset-0 z-[45] bg-black/88 backdrop-blur-sm p-3 sm:p-4 overflow-auto select-text" style={{background:'rgba(2,6,16,.92)'}}>
      <div className={`max-w-[1200px] mx-auto ${chatOpen?'lg:pl-[392px]':''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0"><h2 className="text-lg sm:text-2xl font-extrabold">📊 Reports</h2>
          <div className="text-sm text-slate-400">{report.label} · real bridge records only — no invented numbers. History records durably, so longer periods build up as work runs.</div></div>
          <div className="flex gap-2 shrink-0 flex-wrap">
            <button className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 font-extrabold text-sm" onClick={downloadReport}>⬇ Download report</button>
            <button className={btn} onClick={downloadReportCsv}>⬇ CSV data</button>
            <button className={btn} onClick={()=>setReportsOpen(false)}>✕ Back to the floor</button>
          </div>
        </div>
        <div className="flex gap-1.5 mt-4 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Report period">
          {REPORT_PERIODS.map(x=><button key={x.id} role="tab" aria-selected={reportPeriod===x.id} onClick={()=>setReportPeriod(x.id)}
            className={`shrink-0 px-4 py-2 rounded-full font-extrabold text-sm border ${reportPeriod===x.id?'bg-violet-600 border-violet-300 text-white':'bg-slate-900 border-slate-600 text-slate-300 hover:border-violet-400'}`}>{x.label}</button>)}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4">
          {[[report.created.length,'jobs created'],[report.done.length,'done'],[report.failed.length,'failed'],
            [report.completion===null?'—':report.completion+'%','completion rate'],[fmtDur(report.avgCycle),'avg created → done'],
            [report.inFlight.length,'in flight now']].map(([v,l])=><div key={l as string} className="bg-[#0d1830] border border-slate-700 rounded-2xl p-3.5">
            <div className="text-2xl font-black">{v}</div><div className="text-xs text-slate-400 font-semibold">{l}</div></div>)}
        </div>
        <div className="bg-gradient-to-br from-emerald-950/80 to-[#0d1830] border border-emerald-700 rounded-2xl p-4 mt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="font-extrabold text-lg">⏱️ Hours + money saved vs hiring staff</div>
            <div className="text-xs text-emerald-300 font-bold">{report.savings.accruingPerHour?`● LIVE — accruing ${fmtMoney(report.savings.accruingPerHour)}/hour while agents work`:'Live — moves as agents work'} · all-time {fmtHrs(savingsAllTime.hours)}h / {fmtMoney(savingsAllTime.money)}</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-3">
            {[[fmtHrs(report.savings.hours)+'h','staff-hours saved'],[fmtMoney(report.savings.money),'money saved vs staff'],
              [fmtHrs(report.savings.agentHours)+'h','agent-hours worked (parallel)'],[fmtMoney(report.savings.pipeline),'queued pipeline value'],
              [(report.savings.hours/40).toFixed(2),'full-time staff-weeks'],[planMonthly?fmtMoney(Math.max(0,report.savings.money-planMonthly)):'—',planMonthly?`net after $${planMonthly}/mo plan`:'net (custom plan)']
            ].map(([v,l])=><div key={l} className="bg-black/30 border border-emerald-800 rounded-2xl p-3.5">
              <div className="text-2xl font-black text-emerald-200">{v}</div><div className="text-xs text-slate-400 font-semibold">{l}</div></div>)}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-2.5">
            {[[planMonthly&&report.savings.money?Math.round(report.savings.money/planMonthly)+'×':'—','return on plan cost'],
              [report.done.length?fmtMoney((planMonthly||14.99)/Math.max(1,report.done.length)):'—','plan cost per finished job'],
              [report.savings.agentHours>0&&report.savings.hours>0?(report.savings.hours/report.savings.agentHours).toFixed(1)+'×':'—','faster than staff-hours'],
              [fmtDur(report.avgCycle),'avg job turnaround'],
              [agents.length+' agents · 24/7','coverage, no sick days'],
              [fmtMoney(report.savings.money*12),'yearly pace at this rate']
            ].map(([v,l])=><div key={l} className="bg-black/30 border border-slate-700 rounded-2xl p-3.5">
              <div className="text-xl font-black text-sky-200">{v}</div><div className="text-xs text-slate-400 font-semibold">{l}</div></div>)}
          </div>
          <div className="mt-4 space-y-2">
            {report.savings.byTeam.map(t=>{const max=Math.max(1,...report.savings.byTeam.map(x=>x.money))
              return <div key={t.team} className="bg-black/25 border border-slate-800 rounded-xl px-3 py-2.5">
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                  <span className="font-extrabold">{t.team} <span className="text-slate-400 font-semibold">vs {t.role} @ ${t.rate}/hr</span></span>
                  <span className="text-slate-200 font-bold">{t.done} done{t.working?` · ${t.working} working`:''}{t.queued?` · ${t.queued} queued`:''} · {fmtHrs(t.hours)}h saved · <span className="text-emerald-300">{fmtMoney(t.money)}</span></span>
                </div>
                <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mt-1.5"><div className="h-full rounded-full bg-emerald-400 transition-all" style={{width:(t.money/max*100)+'%'}}/></div>
              </div>})}
            {report.savings.byTeam.length===0&&<div className="text-sm text-slate-400">No jobs recorded yet — launch a team and the savings start counting from real work.</div>}
          </div>
          {report.savings.byAgent.length>0&&<div className="flex flex-wrap gap-1.5 mt-3">{report.savings.byAgent.map(a=>
            <span key={a.name} className="text-xs font-bold bg-slate-900 border border-slate-700 rounded-full px-2.5 py-1">{a.name} · {fmtHrs(a.hours)}h · <span className="text-emerald-300">{fmtMoney(a.money)}</span></span>)}</div>}
          <details className="mt-3">
            <summary className="text-sm font-bold text-sky-300 cursor-pointer">⚙️ Staff rates + hours per job — change them, everything recalculates</summary>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 mt-2">
              {Object.entries(savingsRates).map(([team,r])=><div key={team} className="bg-black/30 border border-slate-700 rounded-xl p-2.5">
                <div className="text-sm font-extrabold">{team}</div><div className="text-[11px] text-slate-400 font-semibold">vs {r.role}</div>
                <label className="block text-[11px] text-slate-400 font-bold mt-2">$/hour<input type="number" min={0} value={r.rate} onChange={e=>saveSavingsRate(team,{rate:Math.max(0,Number(e.target.value)||0)})} className="w-full mt-0.5 bg-slate-900 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-slate-100 outline-none"/></label>
                <label className="block text-[11px] text-slate-400 font-bold mt-2">human hrs / job<input type="number" min={0} step={0.5} value={r.hrsPerJob} onChange={e=>saveSavingsRate(team,{hrsPerJob:Math.max(0,Number(e.target.value)||0)})} className="w-full mt-0.5 bg-slate-900 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-slate-100 outline-none"/></label>
              </div>)}
            </div>
            <div className="text-xs text-slate-500 mt-2">How it's figured (estimate, editable rates): a finished build/manual job credits that department's human-equivalent hours at the staff rate (developer = {savingsRates.Development.hrsPerJob}h × ${savingsRates.Development.rate}); OTTO research/review/approval/verify stages credit 50%/35%/35%/40% so one deliverable never counts four times, and work finished before the restored floor is inside that floor, never double-counted. Jobs being worked right now accrue live, second by second, up to that equivalent — so the numbers move while the bots move. Previous {reportPeriod} period: {fmtHrs(report.prevSavings.hours)}h / {fmtMoney(report.prevSavings.money)}.</div>
          </details>
        </div>
        <div className="bg-[#0d1830] border border-slate-700 rounded-2xl p-4 mt-4">
          <div className="font-extrabold">Activity — <span className="text-sky-300">created</span> vs <span className="text-emerald-300">done</span></div>
          {report.timeline.length===0?<div className="text-sm text-slate-400 mt-2">No recorded jobs in this {reportPeriod} period yet. Run the teams and this chart fills with real work.</div>:
          <div className="flex items-end gap-1 mt-3 h-36" role="img" aria-label={`Activity chart for ${report.label}`}>
            {report.buckets.map((b,i)=>{const max=Math.max(1,...report.buckets.map(x=>Math.max(x.created,x.done)))
              return <div key={i} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full" title={`${b.label}: ${b.created} created, ${b.done} done`}>
                <div className="flex items-end gap-[2px] w-full justify-center" style={{height:'82%'}}>
                  <div className="w-[38%] max-w-4 rounded-t bg-sky-400" style={{height:Math.max(b.created?6:0,b.created/max*100)+'%'}}/>
                  <div className="w-[38%] max-w-4 rounded-t bg-emerald-400" style={{height:Math.max(b.done?6:0,b.done/max*100)+'%'}}/>
                </div>
                <div className="text-[10px] text-slate-500 mt-1 truncate w-full text-center">{report.buckets.length<=14||i%Math.ceil(report.buckets.length/14)===0?b.label:''}</div>
              </div>})}
          </div>}
        </div>
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <div className="bg-[#0d1830] border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold mb-2">By team — done</div>
            {report.byTeam.map(t=>{const max=Math.max(1,...report.byTeam.map(x=>x.done))
              return <div key={t.name} className="py-1.5"><div className="flex justify-between text-sm"><span className="font-bold" style={{color:t.color}}>{t.name}</span>
              <span className="text-slate-300">{t.done} done · {t.created} created{t.failed?` · ${t.failed} failed`:''}</span></div>
              <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mt-1"><div className="h-full rounded-full" style={{width:(t.done/max*100)+'%',background:t.color}}/></div></div>})}
          </div>
          <div className="bg-[#0d1830] border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold mb-2">By agent — done</div>
            {report.byAgent.map(a=>{const max=Math.max(1,...report.byAgent.map(x=>x.done))
              return <div key={a.id} className="py-1"><div className="flex justify-between text-sm gap-2"><span className="font-bold truncate" style={{color:a.color}}>{a.name} <span className="text-slate-500 font-semibold">· {a.team}</span></span>
              <span className="text-slate-300 shrink-0">{a.done} done · {a.created} created</span></div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-0.5"><div className="h-full rounded-full" style={{width:(a.done/max*100)+'%',background:a.color}}/></div></div>})}
          </div>
        </div>
        <div className="bg-[#0d1830] border border-violet-800 rounded-2xl p-4 mt-4">
          <div className="font-extrabold">🧠 In-depth analysis — {REPORT_PERIODS.find(x=>x.id===reportPeriod)?.label}</div>
          {report.analysis.map((a,i)=><p key={i} className="text-sm leading-relaxed text-slate-200 mt-2">{a}</p>)}
          <div className="text-xs text-slate-500 mt-3">Previous period: {report.prevCreated} created · {report.prevDone} done. Download includes these charts, full tables and the complete timeline (printable to PDF).</div>
        </div>
        <div className="bg-[#0d1830] border border-slate-700 rounded-2xl p-4 mt-4 mb-6">
          <div className="font-extrabold">Timeline — everything in this period ({report.timeline.length})</div>
          {report.timeline.length===0?<div className="text-sm text-slate-400 mt-2">Nothing recorded yet in this period.</div>:
          <div className="mt-2 divide-y divide-slate-800">{report.timeline.slice(0,100).map(j=><div key={j.id} className="py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`font-black px-2 py-0.5 rounded-full ${j.status==='done'?'bg-emerald-500 text-black':j.status==='failed'?'bg-red-600 text-white':j.status==='queued'?'bg-amber-500 text-black':'bg-sky-600 text-white'}`}>{j.status.toUpperCase()}</span>
              <b>{j.agentName||j.agentId}</b><span className="text-slate-400">{j.team}</span>
              <span className="text-slate-500">{new Date(j.finishedAt||j.createdAt).toLocaleString()}{j.finishedAt?` · took ${fmtDur(j.finishedAt-j.createdAt)}`:''}</span>
            </div>
            <div className="text-sm text-slate-200 mt-1">{j.job}</div>
            {j.result&&<div className="text-[13px] text-slate-400 mt-0.5 line-clamp-3 whitespace-pre-wrap">{j.result}</div>}
          </div>)}</div>}
          {report.timeline.length>100&&<div className="text-xs text-slate-500 mt-2">Showing newest 100 — the download has all {report.timeline.length}.</div>}
        </div>
      </div>
    </div>}
    {authOpen&&<div className="absolute inset-0 z-[80] bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-2xl w-[min(480px,96vw)] shadow-2xl overflow-hidden">
        <div className="bg-[#0d1a2b] text-white px-6 py-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-violet-600 flex items-center justify-center text-xl font-black">✦</div>
          <div><div className="font-extrabold text-lg leading-tight">{isCustomer?'Connect your Muse':'Authorize Muse'}</div><div className="text-xs text-slate-300">{officeName} wants to connect to your Muse</div></div></div>
        <div className="p-6">
          <div className="text-sm text-slate-600">{isCustomer?<>Muse has <b>no API key</b> to paste — so you pair <b>your own Muse</b> with a one-time code. It connects only to <b>your</b> office, with only your memory and your connectors. Nobody else's Muse ever runs your teams.</>:'One approval, then Muse powers every agent with everything it knows about you and your businesses. Muse has no API key to paste, so this is the real hookup, not a fake key field.'}</div>
          <ul className="mt-4 space-y-2 text-sm">
            <li>✓ &nbsp;Run your Development, Marketing, Sales & Studio teams</li>
            <li>✓ &nbsp;{isCustomer?'Use your Muse memory — your business, your customers, your rules':'Use your Muse memory — BarCrawling.app, Encore, Icon, all of it'}</li>
            <li>✓ &nbsp;Push each agent's <b>actual screen</b> here live, in real time</li>
            <li>✓ &nbsp;You watch from your captain's chair — no waiting for reports</li>
          </ul>
          <div className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${bridge.lastPush?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-800'}`}>{isCustomer?(museOn?'● Your Muse is paired to this office. Unpair any time below.':'○ Not paired yet — mint a code below and give it to your Muse.'):(museOn?'● Muse authorized — stays on across visits and redeploys until you turn it off.':'○ Not authorized yet — one click below turns it on, and it stays on.')} {bridge.configured?'Bridge ready.':'Bridge token missing on server.'}</div>
          {copied&&<div className="mt-3"><div className="text-xs font-bold text-slate-500">QUEUED FOR MUSE (watcher runs it automatically):</div>
            <textarea readOnly value={copied} rows={4} className="w-full mt-1 bg-slate-100 border border-slate-300 rounded-xl p-2 text-sm" onFocus={e=>e.target.select()}/></div>}
          {isCustomer&&pairing&&<div className="mt-4 rounded-xl bg-slate-100 border border-slate-300 p-4 text-center">
            <div className="text-xs font-black tracking-widest text-slate-500">YOUR PAIRING CODE — GIVE IT TO YOUR MUSE</div>
            <div className="text-4xl font-black tracking-[.2em] my-2">{pairing.code}</div>
            <div className="text-sm text-slate-600">Tell your Muse: <b>“Redeem my Agent Office pairing code {pairing.code} for workspace {tenant.id}.”</b> Copied to your clipboard. Expires in 15 minutes, single use. This screen flips to paired when your Muse redeems it.</div></div>}
          <div className="flex gap-2 mt-5">
            <button className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold" onClick={async()=>{const ok=await authorizeMuse();if(ok&&isOwner)setAuthOpen(false)}}>{isCustomer?(museOn?'↻ Mint a new pairing code':'✦ Pair my Muse'):(museOn?'✓ Authorized — stays on':'Authorize Muse')}</button>
            {museOn?<button className="px-4 py-3 rounded-xl border border-red-300 text-red-600 font-bold" onClick={async()=>{const ok=await deauthorizeMuse();if(ok)setAuthOpen(false)}}>Turn off</button>
            :<button className="px-4 py-3 rounded-xl border border-slate-300 font-semibold" onClick={()=>setAuthOpen(false)}>Cancel</button>}
          </div>
          <div className="text-xs text-slate-400 mt-3 text-center">{isCustomer?'Your Muse redeems the code once and gets a token that only works inside your office. Prefer keys instead? Hook up Claude, ChatGPT or Gemini in Keys & software.':'One click. No shell, no paste, no key. The Muse watcher picks up every team you launch, runs the jobs for real, and pushes actual screens here.'}</div>
        </div>
      </div></div>}




    {elevatorOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(480px,96vw)] max-h-[92vh] overflow-auto">
        <div className="flex items-start justify-between"><div><h2 className="text-lg font-extrabold">🛗 Elevator — your building</h2>
        <p className="text-sm text-slate-400"><b className="text-amber-300">👑 Super Admin · {planInfo.name} plan</b> — {buildingFloors.length}/{MAX_FLOORS_PER_BUILDING} floors in Building {currentBuilding}. <b className="text-slate-200">One business per floor</b> (agency floors hold multiple). Starter = 1 office. Unlimited and Higher = as many offices/buildings as you want; at 40 floors you start another building. Higher adds leasing + tenant key/knowledge sharing.</p>
        <div className="flex flex-wrap gap-2 mt-3">{buildings.map(b=><button key={b.n} onClick={()=>setCurrentBuilding(b.n)} className={`px-3 py-2 rounded-xl font-bold text-sm border ${currentBuilding===b.n?'bg-amber-600 border-amber-300':'bg-slate-900 border-slate-600'}`}>🏙️ {b.name}{leases['building-'+b.n]?.on?' · leased':''}</button>)}
        <button disabled={!canAddOffice} title={!canAddOffice?'Unlimited or Higher starts another building':''} onClick={()=>{const n=Math.max(...buildings.map(b=>b.n))+1;saveBuildings([...buildings,{n,name:'Building '+n}]);setCurrentBuilding(n);setToast(`🏙️ Building ${n} started — 40 more floors.`);setTimeout(()=>setToast(''),4000)}} className="px-3 py-2 rounded-xl font-bold text-sm border border-dashed border-sky-500 disabled:opacity-40">+ Add building{!canAddOffice?' (Unlimited+)':''}</button></div></div>
        <button className={btn} onClick={()=>setElevatorOpen(false)}>✕</button></div>
        <div className="grid sm:grid-cols-2 gap-2 mt-3">
          <div><label className="block text-xs text-slate-400 font-bold">🏙️ BUILDING NAME</label>
          <input value={buildings.find(b=>b.n===currentBuilding)?.name||''} onChange={e=>saveBuildings(buildings.map(b=>b.n===currentBuilding?{...b,name:e.target.value}:b))} placeholder="Name this building" className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none font-bold"/></div>
          <div><label className="block text-xs text-slate-400 font-bold">🏢 THIS OFFICE NAME (Floor {floor.n})</label>
          <input value={floorCustom[floor.id]?.name||floor.name} onChange={e=>{const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:settings.wall,accent:settings.accent,image:floorLogoImage,name:e.target.value}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}} placeholder="Name this office" className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none font-bold"/></div>
        </div>
        <div className="mt-4 space-y-1.5">{buildingFloors.map(f=>
          <div key={f.id} className={`rounded-xl border ${floor.id===f.id?'border-amber-400 bg-amber-900/30':'border-slate-700 bg-slate-900'}`}>
          <button onClick={()=>goFloor(f)} className="w-full flex items-center gap-3 p-2.5 text-left">
            {floorCustom[f.id]?.image?<img src={floorCustom[f.id].image} alt={`${floorCustom[f.id]?.name||f.name} logo`} className="w-11 h-11 object-contain rounded-lg bg-white/90 p-0.5 shrink-0"/>:<span className="w-9 h-9 rounded-lg flex items-center justify-center font-black text-black shrink-0" style={{background:f.accent}}>{f.n}</span>}
            <span className="flex-1 min-w-0"><span className="font-bold block">{floorCustom[f.id]?.name||f.name}</span>
            <span className="text-xs text-slate-400 block">{f.kind==='agency'?'🏢 Agency floor — multiple businesses share this floor':f.kind==='shared'?'Shared floor — everybody':'One business · own floor'} · {floorCustom[f.id]?.logo||f.logo}</span></span>
            {leases[f.id]?.on&&<span className="text-emerald-300 text-xs font-bold whitespace-nowrap">🔑 leased{leases[f.id].tenant?' · '+leases[f.id].tenant:''}</span>}{floor.id===f.id&&<span className="text-amber-300 text-sm font-bold whitespace-nowrap">● you are here</span>}
          </button>
          {f.kind==='agency'&&<div className="px-3 pb-3">
            <div className="flex flex-wrap gap-1.5">
              {(agencyBiz[f.id]||[]).map(b=><span key={b} className="text-xs font-bold px-2.5 py-1.5 rounded-full bg-sky-900/70 border border-sky-600">{b}</span>)}
              {!(agencyBiz[f.id]||[]).length&&<span className="text-xs text-slate-400">No client businesses on this agency floor yet — add the first one below.</span>}
            </div>
            <div className="flex gap-2 mt-2">
              <input value={agencyBizName[f.id]||''} onChange={e=>setAgencyBizName({...agencyBizName,[f.id]:e.target.value})}
                onKeyDown={e=>{if(e.key==='Enter')addAgencyBiz(f.id)}}
                placeholder="Add a client business to this floor…"
                className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none text-sm"/>
              <button className="px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm" onClick={()=>addAgencyBiz(f.id)}>+ Business</button>
            </div>
          </div>}
          </div>)}</div>
        <div className="mt-4 bg-slate-900 border border-dashed border-sky-700 rounded-xl p-3">
          <div className="text-sm font-bold text-sky-300">➕ Add office / floor</div>
          <p className="text-xs text-slate-400 mt-0.5">A business gets its own floor. Max 40 floors per building — floor 41 starts another building on Unlimited/Higher. Starter stays at 1 office.</p>
          <div className="flex gap-2 mt-2">
            <button onClick={()=>setNewFloorKind('business')} className={`flex-1 py-2 rounded-xl font-bold text-sm border ${newFloorKind==='business'?'bg-sky-600 border-sky-300':'bg-slate-950 border-slate-600'}`}>🏬 Business floor<br/><span className="text-[11px] font-semibold opacity-80">one business, own floor</span></button>
            <button onClick={()=>setNewFloorKind('agency')} className={`flex-1 py-2 rounded-xl font-bold text-sm border ${newFloorKind==='agency'?'bg-sky-600 border-sky-300':'bg-slate-950 border-slate-600'}`}>🏢 Agency floor<br/><span className="text-[11px] font-semibold opacity-80">multiple businesses, one floor</span></button>
          </div>
          <div className="flex gap-2 mt-2">
            <input value={newFloor} onChange={e=>setNewFloor(e.target.value)} placeholder={newFloorKind==='agency'?'Agency name':'Business name'}
              className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <button className="px-4 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold" onClick={()=>{
              const name=newFloor.trim(); if(!name)return
              if(!canAddOffice){setToast('Starter plan is 1 office. Unlimited or Higher lets you add offices, floors, and buildings.');setTimeout(()=>setToast(''),5000);return}
              let building=currentBuilding,n=Math.max(0,...buildingFloors.map(f=>f.n))+1
              if(buildingFloors.length>=MAX_FLOORS_PER_BUILDING){building=Math.max(...buildings.map(b=>b.n))+1;saveBuildings([...buildings,{n:building,name:'Building '+building}]);setCurrentBuilding(building);n=1
                setToast(`🏙️ Building ${currentBuilding} is full at 40 floors — started Building ${building}.`);setTimeout(()=>setToast(''),5000)}
              const nf:FloorT={n,building,id:'floor-'+Date.now().toString(36),name,kind:newFloorKind,
                logo:name.toUpperCase(),accent:'#38bdf8',wall:'#dfe6ee',url:'https://yourfriendjamesreynolds.com'}
              const next=[nf,...customFloors];setCustomFloors(next);localStorage.setItem('customFloors',JSON.stringify(next));setNewFloor('')
              goFloor(nf)
            }}>Add office</button>
          </div>
        </div>
        <div className="mt-3 bg-slate-900 border border-emerald-800 rounded-xl p-3">
          <div className="text-sm font-bold text-emerald-300">🔑 Lease it out — co-working</div>
          <p className="text-xs text-slate-400 mt-0.5">Lease this floor ({floor.n} · {floor.name}) or the whole building. Higher plan access. Tenants can use the office with your API keys and/or the knowledge base proprietary to that office — only what you switch on.{!canLease&&' Switch to Higher in Settings → Plan & access to lease.'}</p>
          {([['floor',floor.id,`Lease Floor ${floor.n} — ${floor.name}`],['building','building-'+currentBuilding,`Lease Building ${currentBuilding} (whole building)`]] as const).map(([kind,key,label])=>{const L=leases[key]||{on:false,tenant:'',shareKeys:false,shareKnowledge:false,coworking:false};return <div key={key} className="mt-2.5 border border-slate-700 rounded-xl p-2.5">
            <label className="flex items-center gap-2 font-bold text-sm"><input type="checkbox" disabled={!canLease} checked={L.on} onChange={e=>setLease(key,{on:e.target.checked,coworking:e.target.checked||L.coworking})}/>{label}</label>
            {L.on&&<><input value={L.tenant} onChange={e=>setLease(key,{tenant:e.target.value})} placeholder="Tenant / company name" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2 outline-none text-sm"/>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 mt-2 text-xs font-semibold">
              <label className="flex gap-1.5 items-center"><input type="checkbox" checked={L.coworking} onChange={e=>setLease(key,{coworking:e.target.checked})}/>Co-working space</label>
              <label className="flex gap-1.5 items-center"><input type="checkbox" checked={L.shareKeys} onChange={e=>setLease(key,{shareKeys:e.target.checked})}/>Use my API keys</label>
              <label className="flex gap-1.5 items-center"><input type="checkbox" checked={L.shareKnowledge} onChange={e=>setLease(key,{shareKnowledge:e.target.checked})}/>Use office knowledge base</label>
            </div></>}
          </div>})}
        </div>
      </div></div>}
    {recruitOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(460px,96vw)]">
        <div className="flex items-start justify-between"><div><h2 className="text-lg font-extrabold">🧑 Recruit a new agent</h2>
        <p className="text-sm text-slate-400">Appoint them to a team office. They get a desk in the team office and can take real jobs right away. <b className="text-amber-300">{agentSeatLabel}.</b> Starter includes up to 4 agents, Unlimited up to 12. Extra agents are $2.99/agent/month up to 24 total; more than 24 needs Custom.</p></div>
        <button className={btn} onClick={()=>setRecruitOpen(false)}>✕</button></div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">NAME</label>
        <input value={recruit.name} onChange={e=>setRecruit({...recruit,name:e.target.value})} placeholder="e.g. Vega" className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
        <label className="block text-xs mt-3 text-slate-400 font-bold">ROLE</label>
        <input value={recruit.role} onChange={e=>setRecruit({...recruit,role:e.target.value})} placeholder="e.g. SEO hunter" className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
        <label className="block text-xs mt-3 text-slate-400 font-bold">TEAM OFFICE</label>
        <select value={recruit.team} onChange={e=>setRecruit({...recruit,team:e.target.value})} className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5">
          {TEAMS.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select>
        <label className="block text-xs mt-3 text-slate-400 font-bold">PERSONALITY</label>
        <input value={recruit.personality} onChange={e=>setRecruit({...recruit,personality:e.target.value})} placeholder="e.g. Relentless. Finds every ranking gap." className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
        {agents.length>=agentLimit&&<div className="mt-4 bg-amber-950/70 border border-amber-500 rounded-xl p-3 text-sm"><b className="text-amber-300">🔒 All agent seats are full</b> <span className="text-slate-300">({agentSeatLabel}). Add a slot to recruit another agent.</span>
          <button className="block w-full mt-2 py-2.5 rounded-xl bg-amber-500 text-black font-extrabold" disabled={agentLimit>=24} onClick={()=>{saveExtraAgents(effectiveExtraAgents+1);setToast('➕ Agent added at $2.99/mo — recruit away.');setTimeout(()=>setToast(''),5000)}}>{agentLimit>=24?'24-agent max — Custom plan for more':'➕ Add an agent — $2.99/mo'}</button></div>}
        <button disabled={agents.length>=agentLimit} className="w-full mt-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold disabled:opacity-50" onClick={()=>{
          if(!recruit.name.trim()||agents.length>=agentLimit)return
          const team=TEAMS.find(t=>t.name===recruit.team)!;const pos=(LAYOUTS[settings.layout]||LAYOUTS.classic).pos[recruit.team];const sizeScale=(OFFICE_SIZES[settings.size]||OFFICE_SIZES.standard).scale
          const mates=agents.filter(a=>a.team===recruit.team).length
          const agent:Agent={id:'custom-'+Date.now().toString(36),name:recruit.name.trim(),team:recruit.team,role:recruit.role.trim()||'Specialist',
            task:'Idle — no task yet',standing:'Ask the Captain what to work on, then do it for real and report with evidence.',
            personality:recruit.personality.trim()||'Eager new recruit. Ready to prove it.',trait:'New recruit',bot:agents.length%12,
            status:'idle',progress:0,color:team.color,x:pos[0]+((mates%3)-1)*4.2,z:pos[1]+(mates>=3?2.6:0),
            url:'https://barcrawling.app',app:'Browser'}
          const next=[...agents,agent];setAgents(next)
          try{const custom=JSON.parse(localStorage.getItem('customAgents')||'[]');localStorage.setItem('customAgents',JSON.stringify([...custom,agent]))}catch{}
          setRecruitOpen(false);setToast(`🧑 ${agent.name} recruited to the ${agent.team} office. Click them to appoint work.`);setTimeout(()=>setToast(''),5000)
        }}>Recruit {recruit.name||'agent'} → {recruit.team} office</button>
      </div></div>}
    {helpOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(520px,96vw)] max-h-[92vh] overflow-auto">
        <div className="flex items-start justify-between"><h2 className="text-lg font-extrabold">❓ How your office works</h2>
        <button className={btn} onClick={()=>setHelpOpen(false)}>✕</button></div>
        <div className="text-sm space-y-3 mt-3 text-slate-200">
          <p><b className="text-sky-300">Move every way:</b> Overview (drag/scroll/click floor), Third person (follow cam), First person (click to grab mouse, Esc releases). WASD/arrows, Shift sprint, Space jump, joystick on phone.</p>
          <p><b className="text-sky-300">Real work:</b> {isCustomer?'Pair your Muse once (or hook up Claude/ChatGPT keys)':'Authorize Muse once'}, then Launch team. Muse claims the jobs, runs agents in parallel for real, and pushes each agent's actual browser screen to their desk and your captain terminal. Watch everybody at once, or walk up and click a computer.</p>
          <p><b className="text-sky-300">Appoint work:</b> click any agent, type a job, send via Muse. Or recruit new agents into a team office.</p>
          <p><b className="text-sky-300">Meetings:</b> Invite by name + email; they jump straight to the table, talk by mic, walk or sit, and watch the shared screen. Whoever starts the meeting is admin and decides who presents / controls the screen.</p>
          <p><b className="text-sky-300">Your space:</b> Starter renames the office and agents, standard look. Unlimited ($14.99/mo) customizes everything — floor plans, wall paint, floors, desks, furniture, logo and branding in Customize. Starter $4.99/mo is 1 office with up to 4 agents. Unlimited $14.99/mo is unlimited offices with up to 12 agents. Extra agents are $2.99/agent/month up to 24 total; more than 24 is Custom. Click any agent to rename, retrain, upload documents/research databases, or evaluate them. Bring your own keys for any AI.</p>
          <p><b className="text-sky-300">Fun:</b> gym workout, coffee, snacks — bottom buttons walk you there.</p>
        </div>
      </div></div>}
    {inviteOpen&&<div className="absolute inset-0 z-[80] bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(620px,97vw)] max-h-[94vh] overflow-y-auto select-text">
        <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-extrabold">✉️ Invite people to a real meeting</h2>
        <p className="text-sm text-slate-400">Add their name and email. They get a private link that drops them straight into this office at the meeting table — mic talk, walk around, sit down, shared screen. {meeting?'You started this meeting, so you are the meeting admin.':'You start it, so you are the meeting admin: you decide who presents and who controls the screen.'}</p></div>
        <button className={btn} onClick={()=>setInviteOpen(false)}>✕</button></div>
        {!meeting&&<div className="grid sm:grid-cols-2 gap-3 mt-4">
          <div><label className="block text-xs text-slate-400 font-bold">MEETING TITLE</label>
          <input value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/></div>
          <div><label className="block text-xs text-slate-400 font-bold">YOUR NAME (MEETING ADMIN)</label>
          <input value={hostName} onChange={e=>setHostName(e.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/></div>
        </div>}
        {meeting&&<div className="mt-4 bg-sky-950/60 border border-sky-700 rounded-xl p-3 text-sm">
          <b>{meeting.title}</b> · {meeting.floorName} · {meetingPeopleOnline.length} here now
          <div className="text-slate-400 text-xs mt-0.5">Admin: {meeting.adminName}. Invite more people below, or open the meeting to talk and present.</div>
        </div>}
        <div className="space-y-2 mt-4">
          {inviteRows.map((row,i)=><div key={i} className="grid grid-cols-[1fr_1.4fr_auto] gap-2">
            <input value={row.name} onChange={e=>setInviteRows(inviteRows.map((r,k)=>k===i?{...r,name:e.target.value}:r))}
              placeholder="Guest name" aria-label="Guest name" className="min-w-0 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <input value={row.email} onChange={e=>setInviteRows(inviteRows.map((r,k)=>k===i?{...r,email:e.target.value}:r))}
              placeholder="guest@email.com" aria-label="Guest email" type="email" className="min-w-0 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <button className={btn} title="Remove guest" onClick={()=>setInviteRows(inviteRows.length>1?inviteRows.filter((_,k)=>k!==i):[{name:'',email:''}])}>✕</button>
          </div>)}
        </div>
        <button className="mt-2 text-sm font-bold text-sky-300 hover:text-sky-200" onClick={()=>setInviteRows([...inviteRows,{name:'',email:''}])}>+ Add another person</button>
        {meetingError&&<div className="mt-3 bg-amber-950/70 border border-amber-600 text-amber-200 rounded-xl p-3 text-sm font-semibold">{meetingError}</div>}
        {!svcKeys.resend&&!meeting?.emailConfigured&&<div className="mt-3 bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-slate-300">
          {isOwner?<>Email sends through Resend from <b>support@barcrawling.app</b>.</>:'Email sends through your Resend account.'} Hook your Resend key once in <button className="text-sky-300 font-bold underline" onClick={()=>{setInviteOpen(false);setKeysOpen(true)}}>Keys &amp; software</button> and invites email automatically. Until then, each invite below gives you the private join link plus an “Open email draft” button — nothing is faked as sent.
        </div>}
        <button disabled={meetingBusy} onClick={createOrInviteMeeting}
          className="w-full mt-4 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold text-base disabled:opacity-50">
          {meetingBusy?'Sending…':meeting?'✉️ Email invite + keep meeting open':'✉️ Start meeting + email invites'}
        </button>
        {meeting&&<button className="w-full mt-2 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold" onClick={()=>{setInviteOpen(false);setMeetingOpen(true);sitAtMeeting()}}>🤝 Open meeting — mic + shared screen</button>}
        {inviteResults.length>0&&<div className="mt-4 space-y-2">
          <div className="text-sm font-extrabold">Invites</div>
          {inviteResults.map((inv:any)=><div key={inv.id} className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b>{inv.name}</b><span className="text-slate-400">{inv.email}</span>
              <span className={`ml-auto text-[11px] font-black px-2 py-1 rounded-full ${inv.emailStatus==='sent'?'bg-emerald-600 text-white':inv.emailStatus==='failed'?'bg-red-600 text-white':'bg-amber-500 text-black'}`}>
                {inv.emailStatus==='sent'?'✉️ EMAILED':inv.emailStatus==='failed'?'EMAIL FAILED':'LINK READY'}</span></div>
            {inv.emailError&&<div className="text-amber-300 text-xs mt-1">{inv.emailError}</div>}
            <div className="flex flex-wrap gap-2 mt-2">
              <button className={btn} onClick={async()=>{try{await navigator.clipboard.writeText(inv.joinUrl)}catch{}setToast('🔗 Private meeting link copied for '+inv.name+'.');setTimeout(()=>setToast(''),4500)}}>Copy join link</button>
              <a className={btn} href={`mailto:${encodeURIComponent(inv.email)}?subject=${encodeURIComponent('Join my Agent Office meeting')}&body=${encodeURIComponent(`Hi ${inv.name},\n\nJump straight into my Agent Office meeting:\n${inv.joinUrl}\n\nYou will land at the meeting table. Allow your microphone so we can talk, walk around, sit down, and watch the shared screen.`)}`}>Open email draft</a>
            </div>
          </div>)}
        </div>}
        {(meeting?.invites||[]).length>0&&<div className="mt-4 text-sm text-slate-400">
          Invited: {(meeting.invites||[]).map((i:any)=>`${i.name} (${i.joinedAt?'joined':i.emailStatus})`).join(' · ')}
        </div>}
      </div></div>}
    {meeting&&!meetingOpen&&<button onClick={()=>setMeetingOpen(true)}
      className="absolute bottom-4 right-4 z-[70] px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 font-extrabold shadow-2xl border border-emerald-300">
      🤝 Meeting · {meetingPeopleOnline.length} here{micOn&&!micMuted?' · 🎤 live':''}
    </button>}
    {meeting&&meetingOpen&&<div className="absolute right-0 inset-y-0 z-[65] w-full sm:w-[560px] flex flex-col bg-[#081120]/98 backdrop-blur border-l border-slate-600 shadow-2xl select-text">
      <div className="px-4 pt-3 pb-3 border-b border-slate-700">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><div className="text-lg font-extrabold truncate">🤝 {meeting.title}</div>
          <div className="text-xs text-slate-400">{meeting.floorName} · Admin: {meeting.adminName} · {meetingPeopleOnline.length} here · You are {meetingSession?.name} ({meetingAdmin?'meeting admin':'guest'})</div></div>
          <button className={btn} onClick={()=>setMeetingOpen(false)} title="Close panel — meeting keeps running">✕</button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button onClick={toggleMic} className={`flex-1 min-w-[150px] py-3 rounded-xl font-extrabold border ${micOn&&!micMuted?'bg-red-600 border-red-300 animate-pulse':micOn?'bg-amber-600 border-amber-300':'bg-emerald-600 border-emerald-300'}`}>
            {micOn?(micMuted?'🔇 Unmute mic':'🎤 Mute mic'):'🎤 Turn mic on + talk'}</button>
          <button onClick={meetingSeated?standAndWalk:sitAtMeeting} className="flex-1 min-w-[130px] py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold">
            {meetingSeated?'🚶 Stand + walk around':'🪑 Sit at table'}</button>
          <button onClick={()=>setInviteOpen(true)} className="py-3 px-4 rounded-xl bg-slate-800 border border-slate-500 font-extrabold">✉️ Invite</button>
        </div>
        {meetingError&&<div className="mt-2 bg-amber-950/70 border border-amber-600 text-amber-200 rounded-xl p-2.5 text-sm font-semibold">{meetingError}</div>}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="rounded-2xl overflow-hidden border border-slate-500 bg-black shadow-xl">
          <div className="flex flex-wrap items-center gap-2 bg-[#1f2937] px-3 py-2 text-sm">
            <b className="truncate">🖥️ {meeting.shared?.title||'Shared screen'}</b>
            <span className="text-slate-400 text-xs">{meeting.shared?.type==='none'?'Nothing presenting yet':`${meeting.shared.type} · presenter ${meeting.participants.find((p:any)=>p.id===meeting.shared.presenterId)?.name||'—'} · control ${meeting.participants.find((p:any)=>p.id===meeting.shared.controllerId)?.name||'—'}`}</span>
            <span className="flex-1"/>
            {!canDriveShared&&<button className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-extrabold text-xs" onClick={requestOrTakeControl}>✋ Request control</button>}
            {canDriveShared&&meeting.shared?.controllerId!==meetingSession?.participantId&&<button className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-extrabold text-xs" onClick={requestOrTakeControl}>🕹️ Take control</button>}
          </div>
          {meeting.shared?.type==='screen'&&meeting.shared.presenterId===meetingSession?.participantId
            ? <video ref={localScreenVideoRef} autoPlay muted playsInline className="w-full aspect-video bg-black object-contain"/>
            : meeting.shared?.type==='screen'
              ? <video ref={remoteScreenVideoRef} autoPlay playsInline className="w-full aspect-video bg-black object-contain"/>
              : meeting.shared?.type==='url'
                ? <iframe src={meeting.shared.url} title="Meeting shared screen" className="w-full h-[46vh] bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/>
                : meeting.shared?.type==='agent'&&live[meeting.shared.agentId]?.screenshot
                  ? <img src={live[meeting.shared.agentId].screenshot} alt="Agent actual screen" className="w-full aspect-video object-contain bg-black"/>
                  : meeting.shared?.type==='whiteboard'
                    ? <div className="relative bg-white">
                        <svg viewBox="0 0 1000 560" className="w-full aspect-video">
                          {(board.strokes||[]).map((st:any,i:number)=><polyline key={i} points={(st.points||[]).map((pt:any)=>`${pt.x},${pt.y}`).join(' ')} fill="none" stroke={st.color} strokeWidth={st.width} strokeLinecap="round" strokeLinejoin="round"/>)}
                        </svg>
                        {(board.notes||[]).map((n:any,i:number)=><div key={i} className="absolute max-w-36 rounded-lg p-1.5 text-xs font-bold text-slate-900 shadow" style={{left:`${n.x/10}%`,top:`${n.y/5.6}%`,background:n.color||'#fde68a'}}>{n.text}</div>)}
                        {!(board.strokes||[]).length&&!(board.notes||[]).length&&<div className="absolute inset-0 grid place-items-center text-slate-500 font-extrabold">🧑‍🤝‍🧑 Team whiteboard — draw together</div>}
                        <button className="absolute bottom-2 right-2 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-extrabold shadow" onClick={()=>setStation('whiteboard')}>✏️ Draw on whiteboard</button>
                      </div>
                  : meeting.shared?.type==='report'||meeting.shared?.type==='document'
                    ? <div className="max-h-[52vh] overflow-y-auto bg-[#0d1830] p-4 text-sm whitespace-pre-wrap leading-relaxed">{meeting.shared.body||'No report text yet.'}</div>
                    : <div className="aspect-video bg-[#0b1220] flex flex-col items-center justify-center gap-2 p-6 text-center">
                        <div className="text-4xl">🖥️</div><div className="font-extrabold">Shared screen is ready</div>
                        <div className="text-sm text-slate-400 max-w-sm">Walk around, look around, come back and sit down — then click here to watch a report. The admin decides who presents and who controls it.</div>
                      </div>}
          <div className="bg-slate-900 text-slate-400 text-[11px] px-3 py-2">
            {canPresentShared?'You can present. ':'You can watch and talk. Ask the admin to let you present. '}
            {meeting.allowAnyoneControl?'Admin allowed anyone to take control.':'Only people the admin allows can take control.'}
            {' '}Browser security means control drives this shared report/URL/screen stage — nobody can remote-control another person’s whole computer from a web page.
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-700 rounded-2xl p-3">
          <div className="font-extrabold">Present to everybody</div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button disabled={!canPresentShared} onClick={sharingScreen?stopSharingScreen:shareMyScreen} className="py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 font-extrabold disabled:opacity-40">{sharingScreen?'⏹ Stop my screen':'🖥️ Share my screen'}</button>
            <button disabled={!canPresentShared} onClick={()=>presentReport()} className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold disabled:opacity-40">📊 Present report</button>
          </div>
          <button disabled={!canPresentShared} onClick={presentWhiteboard} className="w-full mt-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-extrabold disabled:opacity-40">🧑‍🤝‍🧑 Team whiteboard — share it on the meeting screen</button>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {REPORT_PERIODS.map(x=><button key={x.id} disabled={!canPresentShared} onClick={()=>presentReport(x.id)}
              className={`px-2.5 py-1.5 rounded-full text-xs font-extrabold border disabled:opacity-40 ${reportPeriod===x.id?'bg-violet-600 border-violet-300':'bg-slate-800 border-slate-600'}`}>{x.label}</button>)}
          </div>
          <div className="flex gap-2 mt-3">
            <input value={sharedUrl} onChange={e=>setSharedUrl(e.target.value)} placeholder="Paste a website/report URL to put on the shared screen"
              className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none text-sm"/>
            <button disabled={!canPresentShared||!sharedUrl.trim()} onClick={presentUrl} className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold disabled:opacity-40">Present</button>
          </div>
          <div className="flex gap-2 mt-2">
            <select value={sharedDocId} onChange={e=>setSharedDocId(e.target.value)} className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-xl p-2.5 text-sm">
              <option value="">Filed document…</option>
              {(shared.documents||[]).map((d:any)=><option key={d.id} value={d.id}>{d.title} · {d.folder}</option>)}
            </select>
            <button disabled={!canPresentShared||!(shared.documents||[]).length} onClick={presentDocument} className="px-4 rounded-xl bg-slate-700 hover:bg-slate-600 font-extrabold disabled:opacity-40">Present doc</button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {agents.filter(a=>live[a.id]?.screenshot).map(a=><button key={a.id} disabled={!canPresentShared}
              onClick={async()=>{try{await setSharedContent({type:'agent',title:`${a.name}'s actual screen`,agentId:a.id,presenterId:meetingSession?.participantId,controllerId:meetingSession?.participantId})}catch(e){setMeetingError((e as Error).message)}}}
              className="text-[11px] font-bold px-2.5 py-1.5 rounded-full bg-slate-800 border border-slate-600 disabled:opacity-40">🖥️ {a.name} screen</button>)}
          </div>
          {canDriveShared&&meeting.shared?.type!=='none'&&<button className="w-full mt-3 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold" onClick={async()=>{try{await setSharedContent({type:'none',title:'Shared screen'})}catch(e){setMeetingError((e as Error).message)}}}>Clear shared screen</button>}
        </div>

        <div className="bg-slate-900/80 border border-slate-700 rounded-2xl p-3">
          <div className="flex items-center justify-between gap-2"><div className="font-extrabold">People in the meeting</div>
          <span className="text-xs text-slate-400">{meetingPeopleOnline.length} here</span></div>
          <div className="space-y-2 mt-2">
            {(meeting.participants||[]).map((p:any)=><div key={p.id} className="border border-slate-700 rounded-xl p-2.5 bg-slate-950/60">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-3 h-3 rounded-full shrink-0" style={{background:p.color}}/>
                <b>{p.name}{p.id===meetingSession?.participantId?' (you)':''}</b>
                {p.role==='admin'&&<span className="text-[10px] font-black bg-amber-500 text-black px-2 py-0.5 rounded-full">👑 ADMIN</span>}
                <span className="text-xs text-slate-400">{p.online?(p.seated?'🪑 seated':'🚶 walking'):'away'} · {p.muted?'🔇 muted':'🎤 mic live'}{p.sharing?' · 🖥️ sharing':''}</span>
                {meeting.shared?.presenterId===p.id&&<span className="text-[10px] font-black bg-violet-600 px-2 py-0.5 rounded-full">PRESENTER</span>}
                {meeting.shared?.controllerId===p.id&&<span className="text-[10px] font-black bg-sky-600 px-2 py-0.5 rounded-full">CONTROL</span>}
                {p.controlRequestedAt&&<span className="text-[10px] font-black bg-amber-500 text-black px-2 py-0.5 rounded-full">✋ WANTS CONTROL</span>}
              </div>
              {meetingAdmin&&p.id!==meetingSession?.participantId&&<div className="flex flex-wrap gap-1.5 mt-2">
                <button className="text-[11px] font-extrabold px-2.5 py-1.5 rounded-full bg-violet-700 hover:bg-violet-600" onClick={()=>meetingControl('make-presenter',p.id)}>Make presenter</button>
                <button className="text-[11px] font-extrabold px-2.5 py-1.5 rounded-full bg-sky-700 hover:bg-sky-600" onClick={()=>meetingControl(p.canControl?'revoke-control':'grant-control',p.id)}>{p.canControl?'Revoke control':'Allow control'}</button>
                <button className="text-[11px] font-extrabold px-2.5 py-1.5 rounded-full bg-slate-700 hover:bg-slate-600" onClick={()=>meetingControl(p.canPresent?'revoke-present':'grant-present',p.id)}>{p.canPresent?'Revoke present':'Allow present'}</button>
              </div>}
            </div>)}
          </div>
          {meetingAdmin&&<div className="grid sm:grid-cols-2 gap-2 mt-3 text-sm font-semibold">
            <label className="flex items-center gap-2 bg-slate-950/60 border border-slate-700 rounded-xl p-2.5">
              <input type="checkbox" checked={Boolean(meeting.allowAnyoneControl)} onChange={e=>meetingControl('allow-anyone-control',undefined,e.target.checked)}/>
              Anyone can take control
            </label>
            <label className="flex items-center gap-2 bg-slate-950/60 border border-slate-700 rounded-xl p-2.5">
              <input type="checkbox" checked={Boolean(meeting.allowAnyonePresent)} onChange={e=>meetingControl('allow-anyone-present',undefined,e.target.checked)}/>
              Anyone can present
            </label>
            <button className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 font-extrabold" onClick={()=>meetingControl('take-back')}>↩️ Take screen back</button>
            <button className="py-2.5 rounded-xl bg-red-700 hover:bg-red-600 font-extrabold" onClick={()=>leaveMeeting(true)}>End meeting for everybody</button>
          </div>}
          {!meetingAdmin&&<button className="w-full mt-3 py-2.5 rounded-xl bg-slate-800 border border-slate-600 font-extrabold" onClick={()=>leaveMeeting(false)}>Leave meeting</button>}
          <div className="text-[11px] text-slate-500 mt-2">Talk is browser-to-browser WebRTC. Most home/office networks connect direct; a strict corporate firewall can block peer audio/screen without a TURN relay, which is the next hardening step if a guest cannot connect.</div>
        </div>
      </div>
    </div>}
    {customOpen&&<div className="absolute inset-y-0 right-0 z-40 w-[min(460px,96vw)] bg-[#0a1626]/95 backdrop-blur border-l border-slate-600 shadow-2xl overflow-y-auto p-5">
        <div className="flex items-start justify-between"><div><h2 className="text-lg font-extrabold">{canFullCustomize?'🎨 Make it your office':'✏️ Rename your office'}</h2>
        <p className="text-sm text-slate-400">{canFullCustomize?'Watch the office change as you tap — every control applies live, right behind this panel. Saves on this device.':'Starter renames the office and agents. Full customization is Unlimited.'}</p></div>
        <button className={btn} onClick={()=>setCustomOpen(false)}>✕</button></div>
        {!canFullCustomize&&<div className="mt-4 bg-slate-900 border border-slate-700 rounded-xl p-4">
          <div className="text-xs font-bold text-amber-300">STARTER — RENAME ONLY</div>
          <label className="block text-xs mt-3 text-slate-400 font-bold">OFFICE NAME</label>
          <input value={floorCustom[floor.id]?.name||floor.name} onChange={e=>{const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:settings.wall,accent:settings.accent,image:floorLogoImage,name:e.target.value}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}} className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none font-bold"/>
          <p className="text-sm text-slate-300 mt-3">Starter ($4.99/mo) renames your office and agents, with the standard look. <b className="text-amber-300">Unlimited ($14.99/mo) customizes everything</b> — floor plan, paint, furniture, logo, branding, characters and decor.</p>
          <button className="w-full mt-3 py-2.5 rounded-xl bg-amber-500 text-black font-extrabold" onClick={()=>{setCustomOpen(false);setPricingOpen(true)}}>👑 See Unlimited — customize everything</button>
        </div>}
        {canFullCustomize&&<>
        <div className="mt-4 bg-slate-900 border border-slate-700 rounded-xl p-3">
          <div className="text-xs font-bold text-amber-300">THIS OFFICE — Floor {floor.n} · {floorCustom[floor.id]?.name||floor.name}</div>
          <label className="block text-xs mt-2 text-slate-400 font-bold">OFFICE NAME</label>
          <input value={floorCustom[floor.id]?.name||floor.name} onChange={e=>{const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:settings.wall,accent:settings.accent,image:floorLogoImage,name:e.target.value}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}} className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none font-bold"/>
          <label className="block text-xs mt-2 text-slate-400 font-bold">FLOOR LOGO / SIGN</label>
          <input value={floorLogo} onChange={e=>{const next={...floorCustom,[floor.id]:{logo:e.target.value,wall:settings.wall,accent:settings.accent,image:floorLogoImage,name:floorCustom[floor.id]?.name}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}}
            className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none font-bold"/>
          <label className="block text-xs mt-3 text-slate-400 font-bold">🖼️ THIS OFFICE'S LOGO — HANGS ON ITS WALL</label>
          {floorLogoImage?<div className="mt-1 rounded-xl border border-slate-600 bg-slate-950 p-2"><img src={floorLogoImage} alt="Your floor logo" className="max-h-20 mx-auto object-contain"/>
            <button className="w-full mt-2 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-sm font-bold" onClick={()=>{const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:settings.wall,accent:settings.accent,image:'',name:floorCustom[floor.id]?.name}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}}>Remove logo image</button></div>
          :<div className="text-xs text-slate-400 mt-1">No logo image yet — upload one for this office and it hangs in the framed display on its wall — every office gets its own logo (and over the street entrance).</div>}
          <input type="file" accept="image/*" aria-label="Upload your logo" className="w-full mt-2 text-sm file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-sky-600 file:text-white file:font-bold"
            onChange={e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:settings.wall,accent:settings.accent,image:String(reader.result||''),name:floorCustom[floor.id]?.name}};setFloorCustom(next);try{localStorage.setItem('floorCustom',JSON.stringify(next))}catch{setToast('Logo too big to save on this device — try a smaller file.');setTimeout(()=>setToast(''),5000)}};reader.readAsDataURL(file)}}/>
          <div className="text-xs text-slate-400 mt-1">Wall paint and accent below save to this floor only. <a className="text-sky-300 underline" href={floor.url} target="_blank" rel="noreferrer">Open {floor.name} ↗</a></div>
        </div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">FLOOR PLAN</label>
        <div className="grid grid-cols-2 gap-2 mt-1">{Object.entries(LAYOUTS).map(([k,v])=>
          <button key={k} onClick={()=>setSettings({...settings,layout:k})} className={`p-2.5 rounded-xl border text-left ${settings.layout===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}><span className="block text-sm font-bold">{v.label}</span><span className="block text-[11px] text-slate-400 mt-0.5">{v.desc}</span></button>)}</div>
        <button className="w-full mt-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold" onClick={()=>setSettings({...DEFAULT_SETTINGS,autonomous:settings.autonomous,autoMinutes:settings.autoMinutes})}>✦ Reference look — night OTTO office</button>
        <label className="block text-xs mt-4 text-slate-400 font-bold">OFFICE SIZE</label>
        <div className="grid grid-cols-4 gap-2 mt-1">{Object.entries(OFFICE_SIZES).map(([k,v])=>
          <button key={k} title={v.desc} onClick={()=>setSettings({...settings,size:k})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.size===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{v.label}</button>)}</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">WHO WORKS HERE?</label>
        <div className="grid grid-cols-4 gap-2 mt-1">{([['cube','🤖 OTTO robots'],['robots','🤖 OTTO robots'],['humans','🧑 Humans'],['mixed','✦ Mixed']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,characters:k})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.characters===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <div className="text-[11px] text-slate-400 mt-1">{isOwner?'Captain stays James.':'You are the Captain.'} OTTO robots match the landing page; humans are one tap away.</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">DAY / NIGHT</label>
        <div className="grid grid-cols-4 gap-2 mt-1">{([['auto','🕐 Auto'],['day','☀️ Day'],['sunset','🌇 Sunset'],['night','🌙 Night']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,timeOfDay:k})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.timeOfDay===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">WEATHER OUTSIDE</label>
        <div className="grid grid-cols-4 gap-2 mt-1">{([['clear','✨ Clear'],['cloudy','☁️ Cloudy'],['rain','🌧️ Rain'],['snow','❄️ Snow']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,weather:k})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.weather===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">PLANT SHAPE</label>
        <div className="grid grid-cols-3 gap-2 mt-1">{([['tropical','🌿 Tropical'],['palm','🌴 Palm'],['topiary','🌳 Topiary'],['succulent','🪴 Succulent'],['bonsai','🎍 Bonsai']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,plantStyle:k,plants:true})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.plantStyle===k&&settings.plants?'border-emerald-400 bg-emerald-900/40':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div><label className="block text-xs text-slate-400 font-bold">PLANT COLOR</label>
            <input type="color" value={settings.plantColor} onChange={e=>setSettings({...settings,plantColor:e.target.value,plants:true})} className="w-full h-10 rounded-lg bg-transparent cursor-pointer"/></div>
          <div><label className="block text-xs text-slate-400 font-bold">PLANT SIZE</label>
            <select value={settings.plantSize} onChange={e=>setSettings({...settings,plantSize:e.target.value,plants:true})} className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5">
              <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></div>
        </div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">DESK SHAPE</label>
        <div className="grid grid-cols-3 gap-2 mt-1">{([['rect','▭ Rectangle'],['round','● Round'],['hex','⬡ Hexagon']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,deskShape:k})} className={`p-2.5 rounded-xl border text-sm font-bold ${settings.deskShape===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <div className="mt-4 bg-slate-900 border border-slate-700 rounded-xl p-3">
          <div className="flex items-center justify-between gap-3"><div><div className="font-extrabold">⏱️ OTTO keep-active</div>
          <div className="text-xs text-slate-400">OTTO keeps every agent working for 1, 2, 4 or 8 hours — up to 24 hours on Unlimited: research → review → your approval → build → verify. Timer and queue are durable; browser can close.</div></div>
          <button onClick={()=>{setCustomOpen(false);setOttoOpen(true)}} className={`px-4 py-2 rounded-xl font-extrabold ${ottoSession?.on?'bg-emerald-600':'bg-slate-700'}`}>{ottoSession?.on?'ON · '+fmtDur(ottoRemainingMs):'Set timer'}</button></div>
          <label className="block text-xs mt-3 text-slate-400 font-bold">RUN STANDING WORK EVERY</label>
          <select value={settings.autoMinutes} onChange={e=>setSettings({...settings,autoMinutes:Number(e.target.value)})} className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5">
            <option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>1 hour</option><option value={240}>4 hours</option><option value={1440}>Daily</option></select>
          <div className="text-[11px] text-slate-400 mt-1">Brain: {byok.provider==='muse'?(museOn?(isCustomer?'✦ Your Muse paired':'✦ Muse authorized'):(isCustomer?'Muse — pair yours first':'Muse — authorize first')):byok.apiKey?byok.provider+' key hooked up':byok.provider+' — add your key in Keys & software'}.</div>
        </div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">WALL PAINT</label>
        <div className="flex flex-wrap gap-2 mt-1">{WALL_PAINTS.map(([name,c])=>
          <button key={c} title={name} onClick={()=>{setSettings({...settings,wall:c});const next={...floorCustom,[floor.id]:{logo:floorLogo,wall:c,accent:settings.accent,image:floorLogoImage,name:floorCustom[floor.id]?.name}};setFloorCustom(next);localStorage.setItem('floorCustom',JSON.stringify(next))}} className={`w-11 h-11 rounded-lg border-2 ${settings.wall===c?'border-sky-400 ring-2 ring-sky-400/50':'border-slate-600'}`} style={{background:c}}/>)}
          <input type="color" value={settings.wall} onChange={e=>setSettings({...settings,wall:e.target.value})} className="w-10 h-10 rounded-lg bg-transparent cursor-pointer" title="Any color"/></div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">FLOOR</label>
        <div className="flex flex-wrap gap-2 mt-1">{Object.entries(FLOORS).map(([k,v])=>
          <button key={k} onClick={()=>setSettings({...settings,floor:k})} className={`px-3 py-2 rounded-xl border text-sm font-semibold ${settings.floor===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{v.label}</button>)}</div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div><label className="block text-xs text-slate-400 font-bold">DESK COLOR</label>
            <input type="color" value={settings.desk} onChange={e=>setSettings({...settings,desk:e.target.value})} className="w-full h-10 rounded-lg bg-transparent cursor-pointer"/></div>
          <div><label className="block text-xs text-slate-400 font-bold">ACCENT COLOR</label>
            <input type="color" value={settings.accent} onChange={e=>setSettings({...settings,accent:e.target.value})} className="w-full h-10 rounded-lg bg-transparent cursor-pointer"/></div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div><label className="block text-xs text-slate-400 font-bold">CHAIR COLOR</label>
            <input type="color" value={settings.chair} onChange={e=>setSettings({...settings,chair:e.target.value})} className="w-full h-10 rounded-lg bg-transparent cursor-pointer"/></div>
          <div><label className="block text-xs text-slate-400 font-bold">OFFICE NAME</label>
            <input value={officeName} onChange={e=>{setOfficeName(e.target.value);localStorage.setItem('officeName',e.target.value)}} className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2 outline-none font-bold"/></div>
        </div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">WALL PICTURES</label>
        <div className="grid grid-cols-3 gap-2 mt-1">{([['city','🏙️ City'],['abstract','🎨 Abstract'],['botanical','🌿 Botanical']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,artStyle:k,art:true})} className={`p-2.5 rounded-xl border text-sm font-semibold ${settings.artStyle===k&&settings.art?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">LOGO SIGN STYLE</label>
        <div className="grid grid-cols-3 gap-2 mt-1">{([['dark','Dark sign'],['light','Light sign'],['accent','Accent sign']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,signStyle:k})} className={`p-2.5 rounded-xl border text-sm font-semibold ${settings.signStyle===k?'border-sky-400 bg-sky-900/50':'border-slate-600 bg-slate-900'}`}>{label}</button>)}</div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">FURNITURE & DECOR</label>
        <div className="grid grid-cols-2 gap-2 mt-1">{([['plants','🪴 Plants'],['lamps','💡 Ceiling lights'],['rugs','🧶 Pod carpets'],['lounge','🛋️ Lounge corner'],['town','🚪 Street entrance'],['art','🖼️ Wall pictures'],['stations','🗄️ Team stations']] as const).map(([k,label])=>
          <button key={k} onClick={()=>setSettings({...settings,[k]:!settings[k]})} className={`p-2.5 rounded-xl border text-left text-sm font-semibold ${settings[k]?'border-emerald-400 bg-emerald-900/40':'border-slate-600 bg-slate-900 text-slate-400'}`}>{label} {settings[k]?'✓':''}</button>)}</div>
        <div className="flex gap-2 mt-5">
          <button className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold" onClick={()=>setCustomOpen(false)}>Done — this is my office</button>
          <button className={btn} onClick={()=>setSettings(DEFAULT_SETTINGS)}>Reset</button></div>
        </>}
      </div>}
    {station&&<div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm p-3 md:p-5 overflow-auto">
      <div className="max-w-6xl mx-auto bg-[#0a1626]/97 border border-slate-600 rounded-3xl shadow-2xl p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-extrabold">{station==='access'?'🧭 Access all things':station==='tv'?'📺 TV — Ads & Ad Managers':station==='analytics'?'📈 Analytics board — Google Analytics':station==='mcp'?'🔌 MCP hub':station==='files'?'🗄️ Filing cabinets — documents':station==='spotify'?'🎵 Music — Spotify · YouTube · SoundCloud · yours':station==='blog'?(isOwner?'✍️ BarCrawling.app blog — read, write, assign':'✍️ Your blog — read, write, assign'):'🧑‍🤝‍🧑 Collaborative whiteboard'}</h2>
          <div className="flex-1"/>
          {([['access','🧭 Access'],['tv','📺 TV/Ads'],['analytics','📈 Analytics'],['mcp','🔌 MCP'],['files','🗄️ Files'],['whiteboard','🧑‍🤝‍🧑 Board'],['spotify','🎵 Music'],['blog','✍️ Blog']] as const).map(([k,label])=>
            <button key={k} onClick={()=>setStation(k)} className={`px-2.5 py-1.5 rounded-lg text-[13px] font-bold border ${station===k?'bg-sky-600 border-sky-400':'bg-slate-800 border-slate-600'}`}>{label}</button>)}
          <button className={btn} onClick={()=>setStation(null)}>✕ Back to floor</button>
        </div>

        {station==='access'&&<div className="mt-4">
          <p className="text-slate-300">Every system in the office, one spot. Walk up and click the TV, analytics board, MCP rack, filing cabinets, whiteboard, or this kiosk — or use these doors.</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            {([['tv','📺','TV / Ads Manager',isOwner?'BarCrawling.app real Ads Manager, Blaze':'Your real Ads Manager'],['analytics','📈','Analytics board','Google Analytics live report'],['mcp','🔌','MCP hub','Tool servers + team access'],['files','🗄️','Filing cabinets','Documents by folder/owner'],['whiteboard','🧑‍🤝‍🧑','Whiteboard','Draw together, save versions'],['spotify','🎵','Music','Spotify · YouTube · SoundCloud · yours'],['blog','✍️',isOwner?'BarCrawling blog':'Your blog',isOwner?'barcrawling.app/blog — this office only':'Your posts — this office only']] as const).map(([k,icon,title,sub])=>
              <button key={k} onClick={()=>setStation(k)} className="text-left bg-slate-900 border border-slate-700 hover:border-sky-400 rounded-2xl p-4"><div className="text-3xl">{icon}</div><div className="font-extrabold mt-1">{title}</div><div className="text-sm text-slate-400">{sub}</div></button>)}
            <button onClick={()=>{setStation(null);setWall(true)}} className="text-left bg-slate-900 border border-slate-700 hover:border-sky-400 rounded-2xl p-4"><div className="text-3xl">🖥️</div><div className="font-extrabold mt-1">All computers</div><div className="text-sm text-slate-400">Every agent's own browser/screen</div></button>
            <button onClick={()=>{setStation(null);setKeysOpen(true)}} className="text-left bg-slate-900 border border-slate-700 hover:border-sky-400 rounded-2xl p-4"><div className="text-3xl">🔑</div><div className="font-extrabold mt-1">Keys & software</div><div className="text-sm text-slate-400">{Object.keys(svcKeys).length}/{SERVICES.length} hooked up + Muse</div></button>
            <button onClick={()=>{setStation(null);setElevatorOpen(true)}} className="text-left bg-slate-900 border border-slate-700 hover:border-sky-400 rounded-2xl p-4"><div className="text-3xl">🛗</div><div className="font-extrabold mt-1">Floors / businesses</div><div className="text-sm text-slate-400">Floor {floor.n} · {floor.name}</div></button>
          </div>
          <div className="grid md:grid-cols-2 gap-3 mt-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="font-extrabold">🤖 Hooked agents</div>
              <div className="mt-2 space-y-1">{agents.map(a=>{const p=permsFor(a.id);return <button key={a.id} onClick={()=>{setStation(null);apiRef.current?.goAgent(a)}} className="w-full text-left text-sm py-1 hover:text-sky-300"><b style={{color:a.color}}>{a.name}</b> · {a.team} · {a.status} <span className="text-slate-500">{p.browser?'🌐':''}{p.documents?'🗄️':''}{p.mcp?'🔌':''}{p.ads?'📺':''}{p.autonomous?'🤖':''}</span></button>})}</div></div>
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="font-extrabold">🔌 MCP servers</div>
              {(shared.mcpServers||[]).length?(shared.mcpServers||[]).map((m:any)=><div key={m.id} className="text-sm mt-2"><b>{m.name}</b> <span className="text-emerald-300">{m.status}</span><div className="text-slate-400 break-all">{m.url} · teams: {(m.teams||[]).join(', ')}</div></div>)
              :<p className="text-sm text-slate-400 mt-2">None hooked yet — open the MCP hub and add one.</p>}
              <div className="font-extrabold mt-4">📈 Analytics</div><p className="text-sm text-slate-400">{gaData?`● Connected${ga.property?` · property ${ga.property}`:''} · live report loaded`:'○ Not connected — tap Connect Google Analytics in Back office → Dashboard & connectors.'}</p>
              <div className="font-extrabold mt-4">🗄️ Documents</div><p className="text-sm text-slate-400">{(shared.documents||[]).length} filed · {(shared.whiteboard?.versions||[]).length} saved whiteboard versions</p></div>
          </div>
        </div>}

        {station==='tv'&&<div className="mt-4">
          <div className="flex flex-wrap gap-2">{([['ads','📣 Meta Ads Manager'],['creative','🎨 Campaign creative'],['screens','🖥️ Team screens'],['sites','🌐 Business sites']] as const).map(([k,label])=>
            <button key={k} onClick={()=>setTvChannel(k)} className={`px-3 py-2 rounded-xl font-bold border ${tvChannel===k?'bg-amber-600 border-amber-400':'bg-slate-800 border-slate-600'}`}>{label}</button>)}
            <span className="text-sm text-slate-400 self-center">Spend stays approval-gated. Blaze runs ads; Captain approves money.</span></div>
          <div className="mt-3 rounded-2xl overflow-hidden border-4 border-slate-800 bg-black shadow-2xl">
            {tvChannel==='ads'&&<><div className="bg-[#1f2937] px-3 py-2 flex gap-2 items-center text-sm"><b>{isOwner?'BarCrawling.app Ads Manager':'Your Ads Manager'} — real account only</b><span className="text-slate-400 truncate">facebook.com/ads/manager</span><a className="ml-auto px-3 py-1.5 rounded-lg bg-pink-600 text-white font-extrabold whitespace-nowrap" href={BARCRAWLING_ADS_URL} target="_blank" rel="noreferrer">Open {isOwner?'BarCrawling ':''}Ads Manager ↗</a></div>
              {live['blaze']?.screenshot
                ? <><img src={live['blaze'].screenshot} alt="Blaze actual Ads Manager screen from Muse" className="w-full h-[52vh] object-contain bg-black"/>
                  <div className="bg-slate-900 text-emerald-300 text-xs px-3 py-2">● LIVE — Blaze's actual Ads Manager screen from Muse.</div></>
                : <div className="h-[52vh] bg-[#0b1220] flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="text-lg font-extrabold">No fake Ads Manager screen here.</div>
                    <p className="text-sm text-slate-400 max-w-md">Meta blocks Ads Manager from embedding inside other sites, so this wall will not fake it. Open your real Ads Manager, or run Blaze and his actual screen shows here live.</p>
                    <a href={BARCRAWLING_ADS_URL} target="_blank" rel="noreferrer" className="px-5 py-3 rounded-xl bg-pink-600 hover:bg-pink-500 font-extrabold">📣 Open {isOwner?'BarCrawling.app ':''}Ads Manager ↗</a>
                  </div>}
              <div className="bg-slate-900 text-slate-400 text-xs px-3 py-2">{isOwner?'Floor 1 is BarCrawling.app — this TV pulls up its real Ads Manager.':'This TV pulls up your real Ads Manager — sign in with your own account.'} Verify account/payment before any spend; Captain approves money.</div></>}
            {tvChannel==='creative'&&<div className="p-4 grid md:grid-cols-3 gap-3 bg-[#071426]">
              {agents.filter(a=>(a.team==='Marketing'||a.team==='Studio')&&(live[a.id]?.screenshot||a.result)).map(a=><button key={a.id} onClick={()=>{setStation(null);apiRef.current?.goAgent(a)}} className="text-left rounded-2xl p-3 bg-slate-900 border border-slate-700">
                {live[a.id]?.screenshot&&<img src={live[a.id].screenshot} alt={`${a.name} actual screen`} className="w-full h-32 object-cover object-top rounded-lg"/>}
                <div className="text-xs font-bold mt-2" style={{color:a.color}}>{a.name} · {a.team} · {a.status} {a.progress}%</div>
                <div className="text-sm mt-1">{a.task}</div>
                {a.result&&<div className="text-xs text-slate-300 mt-1 whitespace-pre-wrap">{a.result.slice(0,300)}</div>}</button>)}
              {!agents.some(a=>(a.team==='Marketing'||a.team==='Studio')&&(live[a.id]?.screenshot||a.result))&&
                <div className="md:col-span-3 rounded-2xl p-6 bg-slate-900 border border-slate-700 text-center">
                  <div className="font-extrabold text-lg">No real creative yet</div>
                  <p className="text-sm text-slate-400 mt-1">Nothing fake on this wall. Assign Blaze/Echo/Reel and their actual screens and finished creative land here.</p>
                  <button className="mt-3 px-3 py-2 rounded-xl bg-amber-600 font-bold" onClick={()=>launchTeam('Marketing')}>▶ Launch Marketing team</button></div>}
            </div>}
            {tvChannel==='screens'&&<div className="p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 bg-[#071426]">{agents.map(a=>
              <button key={a.id} onClick={()=>{setStation(null);apiRef.current?.goAgent(a)}} className="text-left bg-slate-900 border border-slate-700 rounded-xl p-2">
                {live[a.id]?.screenshot?<img src={live[a.id].screenshot} alt={`${a.name} screen`} className="w-full h-24 object-cover object-top rounded-lg"/>:<div className="h-24 rounded-lg flex flex-col items-center justify-center gap-1 bg-[#0b1526] p-2 text-center"><div className="font-bold text-sm text-slate-200">No live screen yet</div><div className="text-[11px] text-slate-400">{a.app}</div></div>}
                <div className="text-sm font-bold mt-1" style={{color:a.color}}>{a.name}</div><div className="text-xs text-slate-400">{a.status} · {a.progress}%</div></button>)}</div>}
            {tvChannel==='sites'&&<div className="p-4 grid md:grid-cols-3 gap-3 bg-[#071426]">{allFloors.slice(0,9).map(f=>
              <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="rounded-2xl p-4 bg-slate-900 border border-slate-700 hover:border-sky-400"><div className="text-3xl">{f.logo}</div><div className="font-extrabold mt-1">{f.name}</div><div className="text-sm text-sky-300 break-all">{f.url}</div></a>)}</div>}
          </div>
        </div>}

        {station==='analytics'&&<div className="mt-4 grid lg:grid-cols-[360px,1fr] gap-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold text-lg">📈 Google Analytics{isOwner?' — BarCrawling.app':''}</div>{isOwner&&<div className="mt-2 rounded-xl bg-emerald-950 border border-emerald-700 p-3 text-sm"><b>● Your GA4 is wired in</b><br/>Measurement ID <b>G-L7NL1SZQ20</b><br/>Tag Manager <b>GTM-N44JJHVC</b></div>}
            <p className="text-sm text-slate-300 mt-3">One click. Sign in with the Google account that owns {isOwner?'BarCrawling.app':'your'} Analytics — we find the property and load the live numbers ourselves. <b>No token to paste. No property ID to hunt down.</b></p>
            <button disabled={gaBusy} onClick={connectGA} className="w-full mt-3 py-3.5 rounded-xl bg-white text-slate-900 hover:bg-emerald-100 font-black text-base disabled:opacity-50 flex items-center justify-center gap-2"><span className="text-xl font-black"><span className="text-[#4285f4]">G</span><span className="text-[#ea4335]">o</span><span className="text-[#fbbc05]">o</span><span className="text-[#4285f4]">g</span><span className="text-[#34a853]">l</span><span className="text-[#ea4335]">e</span></span>{gaBusy?'Connecting…':gaData?'Reconnect Google Analytics':'Connect Google Analytics'}</button>
            {gaStatus&&<div className="mt-3 text-sm text-emerald-200 bg-emerald-950/60 border border-emerald-700 rounded-xl p-3">{gaStatus}</div>}
            {gaError&&<div className="mt-3 text-sm text-rose-300 bg-rose-950/60 border border-rose-700 rounded-xl p-3">{gaError}</div>}
            {gaProps.length>1&&<div className="mt-3"><label className="block text-xs font-bold text-slate-400">PROPERTY (FOUND FOR YOU — SWITCH IF NEEDED)</label>
            <select value={ga.property} onChange={async e=>{const next={...ga,property:e.target.value};setGa(next);localStorage.setItem('gaHookup',JSON.stringify(next));if(gaToken){setGaBusy(true);try{setGaData(await gaReport(gaToken,e.target.value));setGaStatus('● Connected — live report loaded')}catch(err){setGaError((err as Error).message)}setGaBusy(false)}}} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none">
              {gaProps.map(x=><option key={x.property} value={x.property}>{x.name} · {x.property}{x.account?` · ${x.account}`:''}</option>)}</select></div>}
{!gaClientId&&(plan==='higher'
              ?<details className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
                <summary className="text-sm font-bold text-slate-300 cursor-pointer">Workspace setup</summary>
                <input value={gaClientId} onChange={e=>{setGaClientId(e.target.value);localStorage.setItem('gaClientId',e.target.value.trim())}} placeholder="Google client ID" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none text-sm"/>
                <a className="inline-block mt-2 text-sky-300 font-bold text-sm" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud credentials ↗</a>
              </details>
              :<div className="mt-3 text-sm text-slate-400">Google sign-in is not set up for this workspace yet.</div>)}
            <div className="flex gap-2 mt-3"><a className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold text-sm" href="https://analytics.google.com" target="_blank" rel="noreferrer">Open Google Analytics ↗</a>
            <button className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold text-sm" onClick={()=>launchTeam('Marketing')}>▶ Scout/Blaze check</button></div>
          </div>
          <div className="bg-[#071426] border-4 border-slate-800 rounded-2xl p-4 min-h-[52vh]">
            {ga.embed&&!gaData?<iframe title="Looker Studio analytics" src={ga.embed} className="w-full h-[56vh] bg-white rounded-xl" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/>
            :gaData?<>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Sessions',gaTotals[0]],['Users',gaTotals[1]],['Page views',gaTotals[2]],['Conversions',gaTotals[3]]].map(([label,v])=>
                <div key={label as string} className="bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="text-xs font-bold text-slate-400">{label} · 28 DAYS</div><div className="text-3xl font-extrabold text-emerald-300">{Number(v).toLocaleString()}</div></div>)}</div>
              <div className="mt-4 bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="font-extrabold">Sessions by day</div>
                <div className="flex items-end gap-1 h-36 mt-3">{gaByDay.map(([d,v])=>{const max=Math.max(...gaByDay.map(x=>x[1]),1);return <div key={d} title={`${d}: ${v} sessions`} className="flex-1 bg-emerald-500/80 rounded-t" style={{height:`${Math.max(4,v/max*100)}%`}}/>})}</div>
                <div className="flex justify-between text-[11px] text-slate-500 mt-1"><span>{gaByDay[0]?.[0]}</span><span>{gaByDay[gaByDay.length-1]?.[0]}</span></div></div>
              <div className="mt-4 bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="font-extrabold">Channels</div>
                {gaByChannel.map(([c,v])=><div key={c} className="flex items-center gap-3 mt-2 text-sm"><span className="w-36 truncate">{c}</span><div className="flex-1 h-3 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-sky-500" style={{width:`${v/Math.max(gaTotals[0],1)*100}%`}}/></div><b>{v.toLocaleString()}</b></div>)}</div>
            </>:<div className="h-full min-h-[48vh] flex flex-col items-center justify-center text-center gap-2"><div className="text-6xl">📈</div><div className="text-xl font-extrabold">Analytics board ready</div><p className="text-slate-400 max-w-md">Connect Google Analytics to load live sessions, users, page views and channels.</p></div>}
          </div>
        </div>}

        {station==='mcp'&&<div className="mt-4 grid lg:grid-cols-[380px,1fr] gap-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold">🔌 Add an MCP server</div>
            <p className="text-sm text-slate-400 mt-1">The rack by your captain chair. Add a public https MCP endpoint; we test it with a real MCP initialize call. Tokens stay in this tab only.</p>
            <input value={mcpForm.name} onChange={e=>setMcpForm({...mcpForm,name:e.target.value})} placeholder="Server name — e.g. GitHub MCP" className="w-full mt-3 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <input value={mcpForm.url} onChange={e=>setMcpForm({...mcpForm,url:e.target.value})} placeholder="https://…/mcp" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <input type="password" value={mcpForm.token} onChange={e=>setMcpForm({...mcpForm,token:e.target.value})} placeholder="Bearer token (optional, tab only)" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <div className="text-xs font-bold text-slate-400 mt-3">TEAMS THAT CAN USE IT</div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">{TEAMS.map(t=>{const on=mcpForm.teams.includes(t.name);return <button key={t.name} onClick={()=>setMcpForm({...mcpForm,teams:on?mcpForm.teams.filter(x=>x!==t.name):[...mcpForm.teams,t.name]})}
              className={`px-2.5 py-1.5 rounded-lg text-sm font-bold border ${on?'bg-cyan-700 border-cyan-400':'bg-slate-800 border-slate-600 text-slate-400'}`}>{on?'✓ ':''}{t.name}</button>})}</div>
            <button onClick={testMcp} className="w-full mt-3 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 font-extrabold">Test + hook up MCP</button>
            {mcpBusy&&<div className="mt-3 text-sm text-cyan-200 bg-cyan-950/60 border border-cyan-700 rounded-xl p-3">{mcpBusy}</div>}
          </div>
          <div className="space-y-3">
            {(shared.mcpServers||[]).length?(shared.mcpServers||[]).map((m:any)=><div key={m.id} className="bg-slate-900 border border-slate-700 rounded-2xl p-4 flex gap-3">
              <div className="text-3xl">🔌</div><div className="flex-1 min-w-0"><div className="font-extrabold">{m.name} <span className="text-emerald-300 text-sm">{m.status}</span></div>
              <div className="text-sm text-slate-400 break-all">{m.url}</div><div className="text-sm text-slate-300">Teams: {(m.teams||[]).join(', ')||'none'} · agents also need 🔌 MCP permission on</div></div>
              <button className={btn} onClick={async()=>{await postShared({type:'mcp-delete',id:m.id});setShared((prev:any)=>({...prev,mcpServers:(prev.mcpServers||[]).filter((x:any)=>x.id!==m.id)}))}}>Remove</button></div>)
            :<div className="bg-slate-900 border border-dashed border-slate-600 rounded-2xl p-6 text-center text-slate-400">No MCP servers hooked yet. Add GitHub, database, browser, ads, analytics — any MCP endpoint your teams should use.</div>}
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4"><div className="font-extrabold">Already hooked in this office</div>
              <div className="grid sm:grid-cols-2 gap-2 mt-2 text-sm">{SERVICES.filter(sv=>svcKeys[sv.id]||(museConnected.has(sv.id)&&museOn)).map(sv=><div key={sv.id}>{sv.icon} {sv.name} <span className="text-emerald-300">● {museConnected.has(sv.id)&&museOn?'connected through Muse':'key hooked'}</span></div>)}
              {museOn?<div>✦ Muse <span className="text-emerald-300">● authorized</span></div>:null}
              {!Object.keys(svcKeys).length&&!museOn&&<div className="text-slate-400">{isCustomer?'Pair your Muse or paste your keys in Keys & software.':'Authorize Muse or paste keys in Keys & software.'}</div>}</div></div>
          </div>
        </div>}

        {station==='files'&&<div className="mt-4 grid lg:grid-cols-[380px,1fr] gap-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold">🗄️ File a document</div>
            <input value={docForm.title} onChange={e=>setDocForm({...docForm,title:e.target.value})} placeholder="Title" className="w-full mt-3 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <select value={docForm.folder} onChange={e=>setDocForm({...docForm,folder:e.target.value})} className="bg-slate-950 border border-slate-600 rounded-xl p-2.5">{['General','Research database','Development','Marketing','Sales','Studio','Ads','Analytics','Legal','Finance'].map(f=><option key={f}>{f}</option>)}</select>
              <select value={docForm.owner} onChange={e=>setDocForm({...docForm,owner:e.target.value})} className="bg-slate-950 border border-slate-600 rounded-xl p-2.5"><option>Captain</option>{agents.map(a=><option key={a.id}>{a.name}</option>)}</select></div>
            <textarea value={docForm.body} onChange={e=>setDocForm({...docForm,body:e.target.value})} rows={9} placeholder="Document, brief, SOP, campaign notes, result…" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <input type="file" multiple accept=".txt,.md,.csv,.json,.tsv,.log,.xml,.html" className="w-full mt-2 text-sm" onChange={async e=>{const fs=e.target.files;if(!fs?.length)return
              if(fs.length===1){const f=fs[0];setDocForm({...docForm,title:docForm.title||f.name,body:(await f.text()).slice(0,60000),folder:docForm.folder==='General'?'Research database':docForm.folder,kind:'uploaded document / research paper',agentId:agents.find(a=>a.name===docForm.owner)?.id||''})}
              else await uploadKnowledge(fs,agents.find(a=>a.name===docForm.owner));e.target.value=''}}/>
            <p className="text-xs text-slate-400 mt-1">📚 Upload documents, research papers or a whole research database — pick several files at once. Owner = the agent who pulls from them; Captain = shared, everybody pulls from it.</p>
            <button onClick={saveDocument} className="w-full mt-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 font-extrabold">{docForm.id?'Save changes':'File in cabinet'}</button>
            {docForm.id&&<button onClick={()=>setDocForm({id:'',title:'',body:'',folder:'General',owner:'Captain',agentId:'',kind:''})} className="w-full mt-2 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold">Cancel edit</button>}
          </div>
          <div>
            <input value={docSearch} onChange={e=>setDocSearch(e.target.value)} placeholder="Search cabinets…" className="w-full bg-slate-900 border border-slate-600 rounded-xl p-3 outline-none"/>
            <div className="grid md:grid-cols-2 gap-3 mt-3">
              {(shared.documents||[]).filter((d:any)=>JSON.stringify(d).toLowerCase().includes(docSearch.toLowerCase())).slice().reverse().map((d:any)=>
                <div key={d.id} className="bg-[#f8f3e3] text-slate-900 rounded-xl p-4 shadow"><div className="flex gap-2"><div className="text-2xl">📄</div><div className="flex-1 min-w-0"><div className="font-extrabold truncate">{d.title}</div>
                <div className="text-xs text-slate-500">{d.folder} · {d.owner} · {d.updatedAt?new Date(d.updatedAt).toLocaleString():''}</div></div></div>
                <p className="text-sm mt-2 whitespace-pre-wrap max-h-32 overflow-auto">{d.body}</p>
                <div className="flex gap-2 mt-3"><button className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-sm font-bold" onClick={()=>setDocForm(d)}>Open / edit</button>
                <button className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-sm font-bold" onClick={()=>{const blob=new Blob([d.body],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=d.title+'.txt';a.click()}}>Download</button>
                <button className="px-2.5 py-1.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-700 text-sm font-bold" onClick={async()=>{await postShared({type:'document-delete',id:d.id});setShared((prev:any)=>({...prev,documents:(prev.documents||[]).filter((x:any)=>x.id!==d.id)}))}}>Delete</button></div></div>)}
              {!(shared.documents||[]).length&&<div className="md:col-span-2 bg-slate-900 border border-dashed border-slate-600 rounded-2xl p-6 text-center text-slate-400">Cabinets are empty. File briefs, SOPs, ad copy, analytics notes — agents with 🗄️ permission can use them.</div>}
            </div>
          </div>
        </div>}

        {station==='whiteboard'&&<div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-emerald-300">● Live together: {(shared.presence||[]).map((p:any)=>p.name).join(', ')||'Captain'}</span>
            {['#0f172a','#2563eb','#dc2626','#16a34a','#9333ea','#f59e0b'].map(c=><button key={c} aria-label={`Pen ${c}`} onClick={()=>setBoardTool({...boardTool,color:c,erase:false})} className={`w-8 h-8 rounded-full border-4 ${boardTool.color===c&&!boardTool.erase?'border-sky-300':'border-slate-600'}`} style={{background:c}}/>)}
            {[2,4,8].map(w=><button key={w} onClick={()=>setBoardTool({...boardTool,width:w,erase:false})} className={`px-2.5 py-1.5 rounded-lg font-bold border ${boardTool.width===w?'bg-sky-600 border-sky-400':'bg-slate-800 border-slate-600'}`}>{w}px</button>)}
            <button onClick={()=>setBoardTool({...boardTool,erase:!boardTool.erase})} className={`px-3 py-1.5 rounded-lg font-bold border ${boardTool.erase?'bg-rose-600 border-rose-400':'bg-slate-800 border-slate-600'}`}>Eraser</button>
            <button className={btn} onClick={()=>saveBoard({strokes:[],notes:[]})}>Clear board</button>
            <button className="px-3 py-1.5 rounded-lg bg-emerald-600 font-extrabold" onClick={async()=>{const name=prompt('Name this saved whiteboard version','Board '+new Date().toLocaleString());if(!name)return;await saveBoard(board);await postShared({type:'whiteboard-version',name});setToast('🧑‍🤝‍🧑 Whiteboard version saved — previous boards stay below.');setTimeout(()=>setToast(''),4500)}}>💾 Save version</button>
          </div>
          <div className="relative mt-3 bg-white rounded-2xl overflow-hidden border-4 border-slate-700 shadow-2xl">
            <svg viewBox="0 0 1000 560" className="w-full h-[54vh] touch-none cursor-crosshair"
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const pt=boardPoint(e);drawingRef.current={color:boardTool.erase?'#ffffff':boardTool.color,width:boardTool.erase?22:boardTool.width,points:[pt]};presencePing(pt.x,pt.y)}}
              onPointerMove={e=>{const pt=boardPoint(e);if(drawingRef.current){drawingRef.current.points.push(pt);setBoard((b:any)=>({...b,strokes:[...(b.strokes||[]).filter((x:any)=>x!==drawingRef.current),drawingRef.current]}))}}}
              onPointerUp={async()=>{if(drawingRef.current){const next={...boardRef.current,strokes:[...(boardRef.current.strokes||[])]};drawingRef.current=null;await saveBoard(next)}}}>
              {(board.strokes||[]).map((st:any,i:number)=><polyline key={i} points={(st.points||[]).map((pt:any)=>`${pt.x},${pt.y}`).join(' ')} fill="none" stroke={st.color} strokeWidth={st.width} strokeLinecap="round" strokeLinejoin="round"/>)}
              {(shared.presence||[]).filter((p:any)=>p.x!=null).map((p:any)=><g key={p.clientId}><circle cx={p.x} cy={p.y} r="9" fill={p.color}/><text x={p.x+13} y={p.y+4} fontSize="17" fontWeight="700" fill="#0f172a">{p.name}</text></g>)}
            </svg>
            {(board.notes||[]).map((n:any,i:number)=><div key={i} className="absolute max-w-44 rounded-lg p-2 text-sm font-bold text-slate-900 shadow" style={{left:`${n.x/10}%`,top:`${n.y/5.6}%`,background:n.color||'#fde68a'}}>{n.text}<div className="text-[10px] opacity-60">{n.by}</div></div>)}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <input value={boardTool.note} onChange={e=>setBoardTool({...boardTool,note:e.target.value})} placeholder="Sticky note for the team…" className="flex-1 min-w-56 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <button className="px-4 py-2.5 rounded-xl bg-amber-500 text-black font-extrabold" onClick={()=>{if(!boardTool.note.trim())return;const notes=[...(board.notes||[]),{text:boardTool.note,x:60+Math.random()*700,y:50+Math.random()*360,color:['#fde68a','#bfdbfe','#fecdd3','#bbf7d0'][Math.floor(Math.random()*4)],by:'Captain'}];saveBoard({...board,notes});setBoardTool({...boardTool,note:''})}}>Add sticky</button>
            <button className={btn} onClick={()=>launchTeam('Development')}>▶ Ask a team to work from this board</button>
          </div>
          <div className="mt-4"><div className="font-extrabold">Previous saved boards</div>
            <div className="flex flex-wrap gap-2 mt-2">{(shared.whiteboard?.versions||[]).slice().reverse().map((v:any)=>
              <button key={v.id} className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold text-sm" onClick={()=>saveBoard({strokes:v.strokes||[],notes:v.notes||[]})}>↩ {v.name} <span className="text-slate-400 font-normal">{new Date(v.createdAt).toLocaleString()}</span></button>)}
              {!(shared.whiteboard?.versions||[]).length&&<span className="text-sm text-slate-400">No saved versions yet — draw, then Save version.</span>}</div></div>
        </div>}

        {station==='spotify'&&<div className="mt-4 bg-slate-900 border border-slate-700 rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            {([['spotify','🎵 Spotify'],['youtube','▶️ YouTube Premium'],['soundcloud','☁️ SoundCloud'],['mine','🎧 My music'],['atmosphere','🌧️ Atmosphere']] as const).map(([k,label])=>
              <button key={k} onClick={()=>saveMusic({...music,provider:k})} className={`px-3 py-2 rounded-xl font-extrabold border ${music.provider===k?'bg-emerald-600 border-emerald-400':'bg-slate-800 border-slate-600'}`}>{label}</button>)}
            <button onClick={()=>randomMusic()} className="ml-auto px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 font-extrabold border border-fuchsia-300">🎲 Random — surprise me</button>
          </div>
          {MUSIC_CATALOG[music.provider]&&<div className="mt-4">
            <div className="flex flex-wrap items-center gap-3">
              <a href={MUSIC_LOGIN[music.provider].url} target="_blank" rel="noopener noreferrer" className={`px-4 py-2.5 rounded-xl font-extrabold ${MUSIC_LOGIN[music.provider].color}`}>🔐 {MUSIC_LOGIN[music.provider].label} ↗</a>
              <p className="text-sm text-slate-400 max-w-xl">Opens {music.provider==='spotify'?'Spotify':music.provider==='youtube'?'YouTube Music':'SoundCloud'} in a new tab — log in there once, come back to this tab, and the player below runs on your own account{ music.provider==='spotify'?' (Premium = full songs, no previews)':music.provider==='youtube'?' (Premium = no ads)':''}. Pick a playlist or song and it keeps playing in the corner while you work. Close this panel, music stays on.</p>
            </div>
            <div className="text-xs font-bold text-slate-400 mt-4">PLAYLISTS & SONGS — TAP TO PLAY</div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-2">
              {MUSIC_CATALOG[music.provider].map(item=>
                <button key={item.src} onClick={()=>playMusic(music.provider,item)} className={`text-left px-3 py-3 rounded-xl border font-bold ${nowPlaying?.src===item.src?'bg-emerald-700 border-emerald-300':'bg-slate-950 border-slate-700 hover:border-emerald-400'}`}>▶ {item.title}</button>)}
              <button onClick={()=>randomMusic(music.provider)} className="text-left px-3 py-3 rounded-xl border border-fuchsia-700 bg-fuchsia-950/60 hover:border-fuchsia-300 font-extrabold">🎲 Random {music.provider} pick</button>
            </div>
            {nowPlaying&&<p className="mt-3 text-sm text-emerald-200">🎵 Now playing in the corner: <b>{nowPlaying.title}</b> ({nowPlaying.provider}) — it keeps going while you work anywhere in the office.</p>}
            <details className="mt-4"><summary className="text-sm text-slate-400 cursor-pointer font-bold">Or play a specific link (optional)</summary>
              <div className="flex gap-2 mt-2">
                <input id="music-link" placeholder={music.provider==='spotify'?'https://open.spotify.com/playlist/…':music.provider==='youtube'?'https://music.youtube.com/playlist?list=…':'https://soundcloud.com/artist/track-or-set'} className="flex-1 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
                <button className="px-4 py-2.5 rounded-xl bg-emerald-600 font-extrabold" onClick={()=>{const v=(document.getElementById('music-link') as HTMLInputElement)?.value||'';
                  const src=music.provider==='spotify'?spotifyEmbed(v):music.provider==='youtube'?youtubeEmbed(v):soundcloudEmbed(v);
                  if(src)playMusic(music.provider,{title:'Your link',src})}}>Play link</button>
              </div>
            </details>
          </div>}
          {music.provider==='mine'&&<div className="mt-3"><p className="text-sm text-slate-400">Your own music files — they stay on this device, nothing uploads. Pick a folder's worth and run the office playlist.</p>
            <input type="file" accept="audio/*" multiple className="mt-2 text-sm" onChange={e=>{const files=[...(e.target.files||[])];setMyTracks(files.map(f=>({name:f.name,url:URL.createObjectURL(f)})));setMyTrack(0)}}/>
            {myTracks.length>0&&<><div className="mt-3 space-y-1 max-h-44 overflow-auto">{myTracks.map((t,i)=>
              <button key={i} onClick={()=>setMyTrack(i)} className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold ${i===myTrack?'bg-emerald-700':'bg-slate-800'}`}>{i===myTrack?'▶ ':'🎵 '}{t.name}</button>)}</div>
              <audio key={myTracks[myTrack]?.url} src={myTracks[myTrack]?.url} controls autoPlay className="w-full mt-3" onEnded={()=>setMyTrack((myTrack+1)%myTracks.length)}/></>}</div>}
          {music.provider==='atmosphere'&&<div className="mt-3"><p className="text-sm text-slate-400">Generated office atmosphere — rain, ocean, fireplace, café murmur. Layer it under any provider.</p>
            <div className="flex flex-wrap gap-2 mt-2">{['Rain','Ocean','Fireplace','Cafe'].map(k=>
              <button key={k} onClick={()=>toggleAtmosphere(k)} className={`px-4 py-2.5 rounded-xl font-extrabold border ${atmoOn&&music.atmosphere===k?'bg-sky-600 border-sky-400':'bg-slate-800 border-slate-600'}`}>{k==='Rain'?'🌧️':k==='Ocean'?'🌊':k==='Fireplace'?'🔥':'☕'} {k}{atmoOn&&music.atmosphere===k?' · ON':''}</button>)}</div></div>}
        </div>}

        {station==='blog'&&<div className="mt-4 grid lg:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold">✍️ Write a{isOwner?' BarCrawling':''} post</div>
            <p className="text-sm text-slate-400 mt-1">{isOwner?'Draft BarCrawling.app posts here, file them to the cabinets, hand them to a copywriter. This office is BarCrawling.app only.':'Draft your posts here, file them to the cabinets, hand them to a copywriter. Connect your blog to publish — nothing goes out without you.'}</p>
            <input value={docForm.folder==='Blog'?docForm.title:''} onChange={e=>setDocForm({...docForm,title:e.target.value,folder:'Blog',owner:docForm.owner||'Quill'})} placeholder="Post headline" className="w-full mt-3 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <textarea value={docForm.folder==='Blog'?docForm.body:''} onChange={e=>setDocForm({...docForm,body:e.target.value,folder:'Blog'})} rows={8} placeholder="Write the post… or assign it below and let Quill draft it." className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-xl p-2.5 outline-none"/>
            <button onClick={saveDocument} className="w-full mt-2 py-2.5 rounded-xl bg-pink-600 font-extrabold">File blog post</button>
            <div className="mt-3 space-y-2 max-h-56 overflow-auto">{(shared.documents||[]).filter((d:any)=>d.folder==='Blog').slice().reverse().map((d:any)=>
              <button key={d.id} onClick={()=>setDocForm(d)} className="w-full text-left bg-slate-950 border border-slate-700 rounded-xl p-2.5"><b className="text-sm">{d.title}</b><span className="block text-xs text-slate-400">{d.owner} · {new Date(d.updatedAt).toLocaleString()}</span></button>)}
              {!(shared.documents||[]).some((d:any)=>d.folder==='Blog')&&<p className="text-sm text-slate-500">No blog posts filed yet.</p>}</div>
          </div>
          <div className="bg-slate-900 border border-pink-800 rounded-2xl p-4">
            <div className="font-extrabold">{isOwner?'🍸 BarCrawling.app blog':'✍️ Your blog'}</div>
            <p className="text-sm text-slate-400 mt-1">{isOwner?'The real blog for this office — barcrawling.app/blog. Nothing from any other project belongs in here.':'Your blog for this office. Nothing from any other workspace belongs in here.'}</p>
            <div className="flex flex-wrap gap-2 mt-3">{isOwner&&BARCRAWLING_BLOG_CATS.map(([label,url])=>
              <a key={url} href={url} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-full bg-slate-950 border border-pink-800 hover:border-pink-400 text-sm font-bold">{label} ↗</a>)}</div>
            <div className="space-y-2 mt-3 max-h-[52vh] overflow-auto pr-1">{isOwner?BARCRAWLING_BLOG_POSTS.map(post=>
              <a key={post.url} href={post.url} target="_blank" rel="noreferrer" className="block bg-slate-950 border border-slate-700 hover:border-pink-400 rounded-xl p-3">
                <span className="text-[11px] font-extrabold tracking-wide text-pink-300">{post.cat.toUpperCase()} · {post.date}</span>
                <b className="block mt-0.5 leading-snug">{post.title}</b>
                <span className="block text-sm text-slate-400 mt-1">{post.blurb}</span>
                <span className="block text-xs text-sky-300 mt-1">Read the article ↗</span>
              </a>):null}</div>
            {!isOwner&&<div className="text-sm text-slate-400 rounded-xl border border-slate-700 bg-slate-900 p-3">No posts yet — this office started blank. Draft your first post with your copywriter, or connect your blog in Keys & software.</div>}{isOwner&&<a href={BARCRAWLING_BLOG_URL} target="_blank" rel="noreferrer" className="block text-center w-full mt-3 py-2.5 rounded-xl bg-pink-600 font-extrabold">🍸 Open barcrawling.app/blog ↗</a>}
            <button className="w-full mt-2 py-2.5 rounded-xl bg-slate-800 border border-slate-600 font-extrabold" onClick={()=>{setStation(null);setAssignOpen(true)}}>📋 Assign a{isOwner?' BarCrawling':''} blog job</button>
          </div>
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4">
            <div className="font-extrabold">🖥️ Copywriter screens</div>
            <p className="text-sm text-slate-400 mt-1">Your writers and designers, live. Click one to walk to their desk.</p>
            <div className="space-y-2 mt-3">{agents.filter(a=>['quill','echo','canvas','muse2','pixel','reel'].includes(a.id)||['Quill','Echo','Canvas','Pixel','Reel'].includes(a.name)).map(a=>
              <button key={a.id} onClick={()=>{setStation(null);apiRef.current?.goAgent(a)}} className="w-full text-left bg-slate-950 border border-slate-700 hover:border-pink-400 rounded-xl p-3">
                {live[a.id]?.screenshot?<img src={live[a.id].screenshot} alt={`${a.name}'s actual screen`} className="w-full h-28 object-cover object-top rounded-lg mb-2"/>:<span className="block text-xs text-slate-500 mb-1">No live screen yet — real screen only, nothing fake.</span>}
                <b style={{color:a.color}}>{a.name}</b> <span className="text-xs text-slate-400">{a.role}</span>
                <span className="block text-xs text-slate-500">{a.status} · {a.progress}%</span></button>)}</div>
            <button className="w-full mt-3 py-2.5 rounded-xl bg-slate-800 border border-slate-600 font-extrabold" onClick={()=>launchTeam('Studio')}>▶ Launch Studio team</button>
            <button className="w-full mt-2 py-2.5 rounded-xl bg-slate-800 border border-slate-600 font-extrabold" onClick={()=>{setStation(null);setAssignOpen(true)}}>📋 Assign a{isOwner?' BarCrawling':''} blog job</button>
          </div>
        </div>}

      </div>
    </div>}
    {pricingOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-2xl w-[min(980px,96vw)] shadow-2xl overflow-hidden max-h-[94vh] overflow-y-auto">
        <div className="bg-[#0d1a2b] text-white px-6 py-5">
          <img src="/my-agent-office-logo-v2.webp" alt="My Agent Office — Your AI workforce. One virtual office." className="h-16 w-auto mb-2"/><div className="text-xs font-bold tracking-widest text-amber-300">MY AGENT OFFICE — YOUR FULL AGENCY, GAMIFIED</div>
          <div className="text-2xl font-black mt-1">Run a whole agency from one office floor.</div>
          <div className="text-sm text-slate-300">Real people at real desks, real tasks on real screens. Bring your own keys — any AI. We never mark up tokens. <b className="text-amber-300">7-day free trial on Starter and Unlimited. More than 24 agents is Custom.</b></div></div>
        <div className="grid md:grid-cols-3 gap-3 p-5">
          <div className="border-2 border-slate-300 rounded-2xl p-5">
            <div className="font-extrabold text-slate-500 text-sm tracking-wide">STARTER — ONE OFFICE</div>
            <div className="flex items-end gap-1.5 mt-1"><span className="text-5xl font-black">$4.99</span><span className="text-slate-500 font-semibold pb-1.5">/month</span></div>
            <ul className="space-y-2 text-sm mt-3">
              <li>✓ &nbsp;<b>1 office total</b>, 4 team departments</li>
              <li>✓ &nbsp;<b>Up to 4 agents included</b></li>
              <li>✓ &nbsp;Extra agents <b>$2.99/agent/month</b>, up to 24 total</li>
              <li>✓ &nbsp;Rename + retrain agents; upload documents, research papers + research databases they pull from</li>
              <li>✓ &nbsp;Bring your own keys — <b>all AIs</b>: Muse, OpenAI, Claude, Gemini, OpenRouter, Groq, xAI, Mistral, custom</li>
              <li>✓ &nbsp;Assign tasks by model, team, or single agent</li>
              <li>✓ &nbsp;Captain's office — every computer, real time</li>
              <li>✓ &nbsp;Rename your office and agents — standard look</li>
              <li>✓ &nbsp;⏱️ OTTO keep-active up to <b>8 hours</b> at a time</li>
              <li>✓ &nbsp;Agency XP, levels, meetings, gym, coffee</li>
            </ul>
            <button className="w-full mt-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold" onClick={()=>{choosePlan('starter');setPricingOpen(false);setKeysOpen(true)}}>Start 7-day free trial — Starter{plan==='starter'?' · current':''}</button>
          </div>
          <div className="border-2 border-amber-400 rounded-2xl p-5 relative bg-amber-50/60">
            <div className="absolute -top-3 right-4 bg-amber-400 text-black text-xs font-black px-2.5 py-1 rounded-full">FULL AGENCY</div>
            <div className="font-extrabold text-amber-700 text-sm tracking-wide">UNLIMITED OFFICES</div>
            <div className="flex items-end gap-1.5 mt-1"><span className="text-5xl font-black">$14.99</span><span className="text-slate-500 font-semibold pb-1.5">/month</span></div>
            <ul className="space-y-2 text-sm mt-3">
              <li>✓ &nbsp;<b>Unlimited offices</b> — as many as you want, a floor per business</li>
              <li>✓ &nbsp;<b>Up to 12 agents included</b></li>
              <li>✓ &nbsp;Add up to 12 more at <b>$2.99/agent/month</b> — <b>24 total max</b></li>
              <li>✓ &nbsp;Rename + retrain agents; upload documents, research papers + research databases they pull from</li>
              <li>✓ &nbsp;<b>40 floors per building</b> — then start another building, unlimited buildings</li>
                            <li>✓ &nbsp;Everything in Starter</li>
              <li>✓ &nbsp;<b>Customize everything</b> — floor plan, paint, furniture, logo, branding and teams for every office</li>
              <li>✓ &nbsp;⏱️ OTTO keep-active up to <b>24 hours</b> at a time — agents work while you sleep</li>
              <li>✓ &nbsp;Granular assignment across every office</li>
              <li>✓ &nbsp;Invite people to meetings in your building</li>
              <li>✓ &nbsp;Flat rate for the office, no token markup — extra agents are a simple add-on</li>
            </ul>
            <button className="w-full mt-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold" onClick={()=>{choosePlan('unlimited');setPricingOpen(false);setElevatorOpen(true)}}>Start 7-day free trial — Unlimited{plan==='unlimited'?' · current':''}</button>
          </div>
          <div className="border-2 border-violet-500 rounded-2xl p-5 relative bg-violet-50/70">
            <div className="absolute -top-3 right-4 bg-violet-600 text-white text-xs font-black px-2.5 py-1 rounded-full">ABOVE UNLIMITED</div>
            <div className="font-extrabold text-violet-700 text-sm tracking-wide">CUSTOM — MORE THAN 24 AGENTS</div>
            <div className="flex items-end gap-1.5 mt-1"><span className="text-5xl font-black">Custom</span></div>
            <ul className="space-y-2 text-sm mt-3">
              <li>✓ &nbsp;<b>Everything in Unlimited</b> — unlimited offices/buildings, 40 floors each</li>
              <li>✓ &nbsp;<b>More than 24 agents</b>, shared research databases</li>
              <li>✓ &nbsp;<b>Lease offices/buildings</b> as co-working</li>
              <li>✓ &nbsp;Tenants use your API keys / office knowledge only if you switch it on</li>
              <li>✓ &nbsp;<b>Custom + private plugins</b></li>
              <li>✓ &nbsp;Multi-building super-admin control</li>
            </ul>
            <button className="w-full mt-4 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-extrabold" onClick={()=>{choosePlan('higher');setPricingOpen(false);setSettingsTab('plan');setSettingsOpen(true)}}>Custom access{plan==='higher'?' · current (Super Admin)':''}</button>
          </div>
        </div>
        <div className="px-5 pb-5">
          <button className="w-full py-2.5 rounded-xl border border-slate-300 font-semibold" onClick={()=>{setPricingOpen(false);setCustomOpen(true)}}>{canFullCustomize?'Customize my office first':'Rename my office first'}</button>
          <div className="text-xs text-slate-400 mt-3 text-center">👑 This account is Super Admin on Custom by default — as many offices/buildings as you want. No gates right now — the demo building is fully open. At launch: pick Starter or Unlimited first, get 7 days free, then it auto-bills monthly unless you cancel before the trial ends. Extra agents are $2.99/agent/month up to 24 total; more than 24 is Custom. Your keys, your AI bills, paid direct to your provider.</div>
        </div>
      </div></div>}
    {planChange&&(()=>{const target=planChange.target?PLANS.find(p=>p.id===planChange.target)||null:null
      const targetLimit=!target?0:target.agentCap===Infinity?Infinity:Math.min(24,target.agentCap+Math.min(extraAgents,Math.max(0,24-target.agentCap)))
      const benched=targetLimit===Infinity?0:Math.max(0,agents.length-targetLimit)
      const officesClosing=Math.max(0,allFloors.length-1)
      const lose:string[]=[],gain:string[]=[]
      if(planChange.kind==='cancel'){
        lose.push(`🏢 Your ${allFloors.length} office${allFloors.length===1?'':'s'} close${allFloors.length===1?'s':''} — the space goes back on the market and gets leased to somebody else`)
        lose.push(`🤖 All ${agents.length} agents stop working — no research, no building, no deep-work rounds while you sleep`)
        lose.push('⏱️ OTTO stops keeping everybody active — the queue, stages and progress tracking end')
        lose.push(`💵 The savings stop: ${fmtHrs(savingsAllTime.hours)} staff-hours / ${fmtMoney(savingsAllTime.money)} saved so far is where it freezes${savingsToday.accruingPerHour?`, and the ${fmtMoney(savingsToday.accruingPerHour)}/hour accruing right now goes to $0`:''}`)
        lose.push('📚 Agent training, uploaded documents and research databases lock with the office')
        lose.push('🔌 Connectors, keys, meetings, reports history and live screens all disconnect')
        lose.push('🧱 All the hard work and time invested stops compounding — every day off is a day your competitors\' agents keep working')
      }
      if(planChange.kind==='downgrade'&&target){
        if(target.id==='starter'){
          lose.push(`🏢 Unlimited offices → 1 office${officesClosing?` — ${officesClosing} of your ${allFloors.length} offices close and the space gets leased to somebody else`:''}. Bringing other projects here stops`)
          lose.push(`🤖 12 agents included → 4 included${benched?` — ${benched} agent${benched===1?'':'s'} bench${benched===1?'es':''} and stop${benched===1?'s':''} taking jobs`:''} (extra agents stay $2.99/agent/mo, 24 max)`)
          lose.push('🎨 Customize everything → rename only — layout, paint, furniture, logo and branding lock to the standard look')
          lose.push('⏱️ OTTO keep-active 24 hours → 8 hours max — no more agents working through the night')
          lose.push('🧩 All plugins + MCP tools → core plugins only')
          lose.push('🏙️ Agency floors, extra floors and buildings lock')
        }
        if(plan==='higher'&&target.id==='unlimited'){
          lose.push('🤖 More than 24 agents → 24 total max')
          lose.push('🔑 Leasing offices/buildings as co-working ends — tenants lose access')
          lose.push('🤝 Sharing API keys / office knowledge with tenants ends')
          lose.push('🧩 Custom + private plugins lock')
          lose.push('👑 Multi-building super-admin control ends')
        }
        if(plan==='higher'&&target.id==='starter'){
          lose.push('🤖 Unlimited agents → 4 included (extras $2.99/agent/mo, 24 max); leasing, tenant sharing, custom plugins and multi-building control all end')
        }
        lose.push(`💵 Fewer agents working = slower savings. You're at ${fmtMoney(savingsToday.money)} saved today${savingsToday.accruingPerHour?` and accruing ${fmtMoney(savingsToday.accruingPerHour)}/hour right now`:''} — downgrading cuts that pace`)
      }
      if(planChange.kind==='upgrade'&&target){
        if(plan==='starter'&&target.id==='unlimited'){
          gain.push('🏢 1 office → unlimited offices and buildings — bring every other project here, a floor per business')
          gain.push('🤖 4 agents included → 12 included (add up to 12 more at $2.99/agent/mo, 24 max)')
          gain.push('🎨 Customize everything — layout, paint, furniture, logo, branding and teams for every office')
          gain.push('⏱️ OTTO keep-active 8 hours → 24 hours — agents research, review and build while you sleep')
          gain.push('🧩 All plugins + MCP tools, agency floors for client businesses')
          gain.push(`💵 More agents on more projects = more saved. You're already at ${fmtHrs(savingsAllTime.hours)}h / ${fmtMoney(savingsAllTime.money)} saved — this is how that number grows faster`)
        }
        if(target.id==='higher'){
          gain.push('🤖 More than 24 agents — no ceiling on the team')
          gain.push('🔑 Lease offices/buildings as co-working; tenants use your keys/knowledge only if you switch it on')
          gain.push('🧩 Custom + private plugins, shared research databases')
          gain.push('👑 Multi-building super-admin control, custom OTTO schedules')
        }
      }
      const title=planChange.kind==='cancel'?'Before you cancel — look what stops':planChange.kind==='downgrade'?`Downgrade to ${target?.name}? Here's everything you lose`:`Upgrade to ${target?.name} — here's everything you gain`
      return <div className="absolute inset-0 z-[90] bg-[#0d1a2b] overflow-y-auto" role="dialog" aria-label={title}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <button className="text-sm font-bold text-sky-300" onClick={()=>setPlanChange(null)}>← Back to Plan &amp; access</button>
        <h2 className="text-2xl sm:text-3xl font-black mt-3">{planChange.kind==='cancel'?'🚪 ':planChange.kind==='downgrade'?'⬇️ ':'🚀 '}{title}</h2>
        <p className="text-slate-300 mt-2">{planChange.kind==='cancel'
          ?<>You're on <b className="text-amber-300">{planInfo.name} ({planInfo.price})</b>. Keep the plan and you keep saving all this time and money. Cancel and the office closes, the space gets leased to somebody else, and all the hard work and time invested stops.</>
          :planChange.kind==='downgrade'
          ?<>You're on <b className="text-amber-300">{planInfo.name} ({planInfo.price})</b> → <b>{target?.name} ({target?.price})</b>. Same office, less of everything that makes it pay for itself.</>
          :<>You're on <b className="text-amber-300">{planInfo.name} ({planInfo.price})</b> → <b className="text-emerald-300">{target?.name} ({target?.price})</b>{plan==='starter'&&target?.id==='unlimited'?' — $10/month more for the whole building.':'.'}</>}</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-5">
          {[[fmtHrs(savingsAllTime.hours)+'h','⏱️ staff-hours saved, all time'],[fmtMoney(savingsAllTime.money),'💵 money saved vs staff, all time'],[fmtMoney(savingsToday.money),'💵 saved today'+(savingsToday.accruingPerHour?' · accruing '+fmtMoney(savingsToday.accruingPerHour)+'/hr live':'')],[fmtMoney(savingsAllTime.pipeline),'◐ queued pipeline value'],[doneCount+' jobs','✓ finished by your agents'],[agents.length+' agents','🤖 on your floor right now'],[allFloors.length+' offices','🏢 · '+buildings.length+' building'+(buildings.length===1?'':'s')],[planMonthly&&savingsAllTime.money?Math.round(savingsAllTime.money/planMonthly)+'×':'—','📈 return on plan cost']].map(([v,l])=>
            <div key={l} className="rounded-2xl border border-emerald-700 bg-emerald-950/50 px-3 py-3"><div className="font-black text-lg truncate">{v}</div><div className="text-[11px] text-emerald-200/80 font-bold">{l}</div></div>)}
        </div>
        <p className="text-xs text-slate-400 mt-2">Real numbers from your agents' finished and in-progress jobs, at the staff rates in Reports — the same savings engine as the metrics bar. {savingsAllTime.money>0?'Keep the plan and this keeps growing every hour they work.':'Launch a team and these start counting from real work.'}</p>
        {lose.length>0&&<div className="mt-5 rounded-2xl border-2 border-rose-700 bg-rose-950/40 p-4">
          <div className="font-black text-rose-200">{planChange.kind==='cancel'?'What you lose access to':'Everything you lose by downgrading'}</div>
          <ul className="mt-2 space-y-2 text-sm text-rose-100">{lose.map(l=><li key={l}>{l}</li>)}</ul></div>}
        {gain.length>0&&<div className="mt-5 rounded-2xl border-2 border-emerald-600 bg-emerald-950/40 p-4">
          <div className="font-black text-emerald-200">Everything you gain</div>
          <ul className="mt-2 space-y-2 text-sm text-emerald-100">{gain.map(g=><li key={g}>{g}</li>)}</ul></div>}
        {planChange.kind==='cancel'&&<div className="mt-5">
          <div className="text-sm font-bold text-slate-300">What's pushing you out? (optional)</div>
          <div className="flex flex-wrap gap-2 mt-2">{['Too expensive','Not using it enough','Missing a feature','Taking a break','Something else'].map(r=>
            <button key={r} onClick={()=>setCancelReason(cancelReason===r?'':r)} className={`px-3 py-2 rounded-full text-sm font-bold border ${cancelReason===r?'bg-amber-500 text-black border-amber-300':'bg-slate-900 border-slate-600'}`}>{r}</button>)}</div>
          {cancelReason==='Too expensive'&&plan!=='starter'&&<button className="mt-3 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold" onClick={()=>requestPlanChange(plan==='higher'?'unlimited':'starter')}>💡 Keep the office for less — downgrade instead of cancelling</button>}
          {cancelReason==='Taking a break'&&<div className="mt-3 rounded-xl border border-sky-600 bg-sky-950/50 p-3 text-sm text-sky-100">Your agents don't take breaks — OTTO can keep them researching and building while you're away, and everything is right where you left it when you pop back in.</div>}
        </div>}
        <div className="mt-6 space-y-2.5">
          {planChange.kind!=='upgrade'&&<button className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-lg font-black" onClick={()=>setPlanChange(null)}>✅ Keep my {planInfo.name} plan — keep saving {fmtMoney(savingsToday.money)} today and counting</button>}
          {planChange.kind==='upgrade'&&<button className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-lg font-black" onClick={confirmPlanChange}>🚀 Upgrade to {target?.name} — {target?.price}</button>}
          {planChange.kind==='cancel'&&plan!=='starter'&&<button className="w-full py-3 rounded-2xl bg-slate-800 border border-slate-500 font-extrabold" onClick={()=>requestPlanChange(plan==='higher'?'unlimited':'starter')}>⬇️ Downgrade instead — keep the office, pay less</button>}
          {planChange.kind==='downgrade'&&<button className="w-full py-3 rounded-2xl bg-slate-800 border border-rose-700 text-rose-200 font-extrabold" onClick={confirmPlanChange}>Downgrade to {target?.name} anyway — I understand what locks</button>}
          {planChange.kind==='cancel'&&<button className="w-full py-3 rounded-2xl bg-transparent border border-rose-800 text-rose-300 font-bold" onClick={confirmPlanChange}>Cancel anyway — close my office at period end</button>}
          {planChange.kind==='upgrade'&&<button className="w-full py-3 rounded-2xl bg-slate-800 border border-slate-500 font-extrabold" onClick={()=>setPlanChange(null)}>Not now — stay on {planInfo.name}</button>}
        </div>
        <p className="text-xs text-slate-500 mt-4 text-center">Demo access switch — no card is charged or refunded here. At launch this is the real billing page: cancel any time, office stays open until the period you paid for ends, then it closes and goes back up for lease.</p>
      </div></div>})()}
    {settingsOpen&&<div className="absolute inset-0 z-[70] bg-[#0d1a2b]" role="main" aria-label="Back office dashboard">
      <div className="relative bg-[#0d1a2b] w-full h-full overflow-hidden flex flex-col sm:pl-16 lg:pl-[17rem]">
        <div className="hidden lg:flex absolute left-16 top-0 bottom-0 w-52 flex-col bg-[#11173a] border-r border-indigo-500/30 z-10 p-3 overflow-y-auto">
          <button onClick={()=>{setSettingsOpen(false);setChatOpen(true)}} className="text-left px-3 py-2.5 rounded-xl hover:bg-indigo-800 font-bold text-sm">✎&nbsp; New chat</button>
          <button onClick={()=>setSettingsTab('plugins')} className={`text-left px-3 py-2.5 rounded-xl font-bold text-sm ${settingsTab==='plugins'?'bg-indigo-700':'hover:bg-indigo-800'}`}>🧩&nbsp; Plugins</button>
          <button onClick={()=>setSettingsTab('plan')} className="text-left px-3 py-2.5 rounded-xl hover:bg-indigo-800 font-bold text-sm">⋯&nbsp; More</button>
          <div className="text-[11px] font-black tracking-widest text-slate-400 mt-4 mb-1 px-3">PINNED</div>
          <button onClick={()=>{setSettingsOpen(false);setChatOpen(true)}} className="text-left px-3 py-2 rounded-lg hover:bg-indigo-800 text-sm">🤖 OTTO — Office Team Task Operator</button>
          <button onClick={()=>{setSettingsOpen(false);setDashOpen(false);setWall(true)}} className="text-left px-3 py-2 rounded-lg hover:bg-indigo-800 text-sm">🖥️ Captain terminal</button>
          <button onClick={()=>{setSettingsOpen(false);setReportsOpen(true)}} className="text-left px-3 py-2 rounded-lg hover:bg-indigo-800 text-sm">📊 Reports</button>
          <div className="text-[11px] font-black tracking-widest text-slate-400 mt-4 mb-1 px-3">PROJECTS · OFFICES</div>
          {allFloors.map(f=><button key={f.id} onClick={()=>{setSettingsOpen(false);goFloor(f)}} className="text-left px-3 py-2 rounded-lg hover:bg-indigo-800 text-sm truncate"><span className="inline-block w-2 h-2 rounded-full mr-2" style={{background:f.accent}}/>{floorCustom[f.id]?.name||f.name}<span className="block text-[11px] text-slate-400 pl-4">Floor {f.n} · Building {f.building||1}</span></button>)}
          <button onClick={()=>setSettingsTab('offices')} className="text-left px-3 py-2.5 mt-2 rounded-xl border border-dashed border-indigo-400 text-indigo-200 font-bold text-sm">＋ Add office / floor</button>
          <div className="flex-1"/>
          <div className="px-3 py-2 text-xs text-slate-400 border-t border-slate-700">👑 {planInfo.name} · {allFloors.length} offices · {buildings.length} building{buildings.length===1?'':'s'}</div>
        </div>
        <div className="hidden sm:flex absolute left-0 top-0 bottom-0 w-16 flex-col items-center gap-1.5 py-3 bg-[#171c42] border-r border-indigo-500/40 z-10">
          {[['🏢','Office floor',()=>{setSettingsOpen(false);setDashOpen(false);setWall(false);setStation(null)}],['💬','Chat',()=>{setSettingsOpen(false);setChatOpen(true)}],['✉️','Meetings / email invites',()=>{setSettingsOpen(false);setInviteOpen(true)}],['🤖','Agents',()=>{setSettingsOpen(false);setDashOpen(false);setWall(true)}],['📊','Reports',()=>{setSettingsOpen(false);setReportsOpen(true)}],['🧩','Plugins',()=>setSettingsTab('plugins')],['🏢','Offices',()=>setSettingsTab('offices')],['👑','Plan & access',()=>setSettingsTab('plan')]].map(([icon,label,fn]:any)=>
            <button key={label} title={label} aria-label={label} onClick={fn} className="w-11 h-11 rounded-xl hover:bg-indigo-800 text-lg flex items-center justify-center">{icon}</button>)}
          <button title="Settings" aria-label="Settings" onClick={()=>setSettingsTab('profile')} className="w-11 h-11 rounded-xl bg-violet-600 text-lg flex items-center justify-center shadow-lg">⚙️</button>
          <div className="flex-1"/>
          <button title={`${profile.name} profile`} onClick={()=>setSettingsTab('profile')}><img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt="" className="w-11 h-11 rounded-full object-cover border-2 border-amber-300"/></button>
        </div>
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-700 bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900">
          <button onClick={()=>setBackMenuOpen(true)} aria-label="Open back office menu" aria-expanded={backMenuOpen} className="sm:hidden shrink-0 w-11 h-11 rounded-xl bg-slate-900 border border-slate-500 text-xl font-black flex items-center justify-center">☰</button>
          <img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt="" className="hidden sm:block w-12 h-12 rounded-full object-cover border-2 border-amber-300"/>
          <img src="/my-agent-office-logo-v2.webp" alt="My Agent Office — Your AI workforce. One virtual office." className="hidden lg:block h-12 w-auto shrink-0"/><img src="/my-agent-office-icon-v2.png" alt="My Agent Office" className="lg:hidden w-10 h-10 object-contain shrink-0"/><div className="min-w-0 flex-1"><h2 className="text-lg sm:text-2xl font-black truncate">🗂️ Back office<span className="hidden sm:inline"> dashboard — central hub</span></h2>
          <p className="text-sm text-slate-300 truncate">{profile.name} · {profile.role} · <b className="text-amber-300">{planInfo.name} plan</b> · {allFloors.length} offices · {buildings.length} building{buildings.length===1?'':'s'} · central hub for everything</p></div>
          <button className="shrink-0 px-3 sm:px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold text-sm" onClick={()=>setSettingsOpen(false)}>←<span className="hidden sm:inline"> Back to</span> office</button>
        </div>
        <div className="hidden sm:flex gap-1.5 px-4 pt-3 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([['profile','👤 Profile'],['plan','👑 Plan & access'],['offices','🏢 Offices · floors · buildings'],['plugins','🧩 Dashboard & connectors']] as const).map(([id,label])=>
            <button key={id} onClick={()=>setSettingsTab(id)} className={`px-4 py-2.5 rounded-full font-extrabold text-sm border ${settingsTab===id?'bg-indigo-600 border-indigo-300 text-white':'bg-slate-900 border-slate-600 text-slate-200 hover:bg-slate-800'}`}>{label}</button>)}
          <button onClick={()=>setKeysOpen(true)} className="px-4 py-2.5 rounded-full font-bold text-sm border bg-slate-900 border-slate-600">🔑 Keys & software</button>
          <button onClick={()=>setAuthOpen(true)} className="px-4 py-2.5 rounded-full font-bold text-sm border bg-slate-900 border-slate-600">✦ {isCustomer?(museOn?'My Muse paired ●':'Connect my Muse'):(museOn?'Muse authorized ●':'Authorize Muse')}</button>
        </div>
        <div className="px-4 sm:px-6 pt-4 hidden sm:grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2">
          {[[agents.length+' agents','🤖 total'],[workingCount+' working','● live now'],[queuedCount+' queued','◐ waiting'],[idleCount+' idle','○ ready'],[doneCount+' done','✓ finished'],[Object.keys(live).length+' live screens','🖥️ real screens'],[fmtHrs(savingsToday.hours)+'h saved','⏱️ today'],[fmtMoney(savingsToday.money)+' saved','💵 vs staff today']].map(([v,l])=><div key={l} className="rounded-2xl border border-slate-700 bg-slate-900/80 px-3 py-2.5"><div className="font-black truncate">{v}</div><div className="text-[11px] text-slate-400 font-bold">{l}</div></div>)}
        </div>
        <div className="px-4 sm:px-6 pt-3 hidden sm:block"><div className="rounded-2xl border border-indigo-500/50 bg-indigo-950/50 px-4 py-3 text-sm text-indigo-100">🗂️ <b>This dashboard is the central hub</b> — it runs every office and every building you have, it isn't tied to any one project. Connectors, keys, plan and profile live here once for everything. <b>Starter renames the office; Unlimited customizes everything (logo, paint, furniture, layout) inside that office</b> — open the office, then {canFullCustomize?'🎨 Customize office':'✏️ Rename office'}.</div></div>
        {!cancelled&&plan==='starter'&&settingsTab!=='plan'&&<div className="px-4 sm:px-6 pt-3"><button onClick={()=>setSettingsTab('plan')} className="w-full text-left rounded-2xl border border-amber-500/60 bg-amber-950/40 hover:bg-amber-950/70 px-4 py-3 text-sm text-amber-100">🚀 <b>Starter → Unlimited:</b> unlimited offices for every project, 12 agents, customize everything, OTTO up to 24 hours. You're saving {fmtMoney(savingsToday.money)} today — see what you'd gain →</button></div>}
        {cancelled&&<div className="px-4 sm:px-6 pt-3"><button onClick={()=>setSettingsTab('plan')} className="w-full text-left rounded-2xl border border-rose-600 bg-rose-950/50 hover:bg-rose-950/80 px-4 py-3 text-sm text-rose-100">🚪 <b>Plan cancelled</b> — your office closes at period end and the space gets leased to somebody else. Reactivate in Plan &amp; access to keep your {fmtMoney(savingsAllTime.money)} in savings growing →</button></div>}

        {backMenuOpen&&<div className="absolute inset-0 z-[90] sm:hidden" role="dialog" aria-label="Back office menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={()=>setBackMenuOpen(false)}/>
          <aside className="absolute left-0 inset-y-0 w-[86vw] max-w-sm bg-[#0d1230]/98 backdrop-blur border-r border-indigo-500/40 shadow-2xl overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-700 sticky top-0 bg-[#0d1230] z-10">
              <img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt="" className="w-11 h-11 rounded-full object-cover border-2 border-amber-300"/>
              <div className="flex-1 min-w-0"><div className="font-black truncate">{profile.name}</div>
              <div className="text-xs text-slate-400 truncate">{planInfo.name} plan · {allFloors.length} offices · {buildings.length} building{buildings.length===1?'':'s'}</div></div>
              <button className={btn} onClick={()=>setBackMenuOpen(false)} aria-label="Close menu">✕</button>
            </div>
            <div className="px-3 py-3 space-y-4">
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[[workingCount,'working'],[queuedCount,'queued'],[doneCount,'done'],[Object.keys(live).length,'screens']].map(([v,l]:any)=>
                  <div key={l} className="rounded-xl bg-slate-900 border border-slate-700 py-2"><span className="block font-black">{v}</span><span className="block text-[10px] font-bold text-slate-400">{l}</span></div>)}
              </div>
              <nav aria-label="Back office">
                <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">BACK OFFICE</div>
                {([['plugins','🧩 Dashboard & connectors'],['profile','👤 Profile'],['plan','👑 Plan & access'],['offices','🏢 Offices · floors · buildings']] as const).map(([id,label])=>
                  <button key={id} onClick={()=>{setSettingsTab(id);setBackMenuOpen(false)}} className={`w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl font-bold text-[15px] ${settingsTab===id?'bg-indigo-700':'hover:bg-slate-800'}`}>{label}</button>)}
                <button onClick={()=>{setBackMenuOpen(false);setKeysOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🔑 Keys & software</button>
                <button onClick={()=>{setBackMenuOpen(false);setAuthOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">✦ {isCustomer?(museOn?'My Muse paired ●':'Connect my Muse'):(museOn?'Muse authorized ●':'Authorize Muse')}</button>
              </nav>
              <nav aria-label="Office">
                <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">OFFICE</div>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setDashOpen(false);setWall(false);setStation(null)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🏢 Office floor</button>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setChatOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">💬 Talk to OTTO</button>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setDashOpen(false);setWall(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🖥️ Captain terminal — agents</button>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setReportsOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">📊 Reports</button>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setInviteOpen(true)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">✉️ Meetings / email invites</button>
                <button onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);setStation('spotify')}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 font-bold text-[15px]">🎵 Music</button>
              </nav>
              <nav aria-label="Offices">
                <div className="text-[11px] font-black tracking-widest text-slate-400 px-1 mb-1">PROJECTS · OFFICES</div>
                {allFloors.map(f=><button key={f.id} onClick={()=>{setBackMenuOpen(false);setSettingsOpen(false);goFloor(f)}} className="w-full min-h-[48px] text-left px-3 py-2.5 rounded-xl hover:bg-slate-800 text-[15px] font-bold truncate"><span className="inline-block w-2 h-2 rounded-full mr-2" style={{background:f.accent}}/>{floorCustom[f.id]?.name||f.name}<span className="block text-[11px] text-slate-400 pl-4 font-semibold">Floor {f.n} · Building {f.building||1}</span></button>)}
                <button onClick={()=>{setSettingsTab('offices');setBackMenuOpen(false)}} className="w-full min-h-[48px] text-left px-3 py-2.5 mt-1 rounded-xl border border-dashed border-indigo-400 text-indigo-200 font-bold text-[15px]">＋ Add office / floor</button>
              </nav>
            </div>
          </aside>
        </div>}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 w-full max-w-[1600px] mx-auto">
          {settingsTab==='profile'&&<div className="grid md:grid-cols-[240px_1fr] gap-5">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4 text-center">
              <img src={profile.photo||(isOwner?'/james-captain.jpg':'')} alt={`${profile.name} profile`} className="w-32 h-32 mx-auto rounded-full object-cover border-4 border-amber-300"/>
              <div className="font-black text-lg mt-3">{profile.name||'Your name'}</div>
              <div className="text-sm text-slate-400">{profile.role}</div>
              <div className="inline-block mt-2 text-xs font-black px-3 py-1 rounded-full bg-amber-900/60 border border-amber-500 text-amber-200">👑 {planInfo.name} · {planInfo.offices}</div>
              <label className="block mt-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-extrabold cursor-pointer text-sm">Upload profile photo
                <input type="file" accept="image/*" className="hidden" onChange={e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>saveProfile({...profile,photo:String(reader.result||'')});reader.readAsDataURL(file)}}/></label>
              {profile.photo&&profile.photo!=='/james-captain.jpg'&&<button className="w-full mt-2 py-2 rounded-xl bg-slate-800 border border-slate-600 text-sm font-bold" onClick={()=>saveProfile({...profile,photo:'/james-captain.jpg'})}>Use captain photo</button>}
            </div>
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><label className="block text-xs text-slate-400 font-bold">NAME</label><input value={profile.name} onChange={e=>saveProfile({...profile,name:e.target.value})} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></div>
                <div><label className="block text-xs text-slate-400 font-bold">EMAIL</label><input type="email" value={profile.email} onChange={e=>saveProfile({...profile,email:e.target.value})} placeholder="you@company.com" className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3 outline-none"/></div>
                <div><label className="block text-xs text-slate-400 font-bold">ROLE</label><input value={profile.role} onChange={e=>saveProfile({...profile,role:e.target.value})} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3 outline-none"/></div>
                <div><label className="block text-xs text-slate-400 font-bold">COMPANY / AGENCY</label><input value={profile.company} onChange={e=>saveProfile({...profile,company:e.target.value})} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3 outline-none"/></div>
                <div><label className="block text-xs text-slate-400 font-bold">TIMEZONE</label>
                  <select value={profile.timezone} onChange={e=>saveProfile({...profile,timezone:e.target.value})} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3">
                    {['America/Chicago','America/New_York','America/Denver','America/Los_Angeles','America/Phoenix','Pacific/Honolulu','Europe/London','UTC'].map(z=><option key={z}>{z}</option>)}
                  </select></div>
                <div><label className="block text-xs text-slate-400 font-bold">OFFICE NAME</label><input value={officeName} onChange={e=>{setOfficeName(e.target.value);localStorage.setItem('officeName',e.target.value)}} className="w-full mt-1 bg-slate-950 border border-slate-600 rounded-xl p-3 outline-none font-bold"/></div>
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4 text-sm text-slate-300">
                Built-in profile — saved on this device and used in the header, office, captain chair, and as your meeting admin name. Login + encrypted server profile comes before this sells; nothing here pretends to be an account yet.
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="px-4 py-2.5 rounded-xl bg-emerald-600 font-extrabold" onClick={()=>{setHostName(profile.name||'James');setSettingsOpen(false);setInviteOpen(true)}}>🤝 Start meeting as {profile.name||'me'}</button>
                <button className={btn} onClick={()=>setSettingsTab('plan')}>👑 Plan & access</button>
                <button className={btn} onClick={()=>setSettingsTab('plugins')}>🧩 Plugins</button>
              </div>
            </div>
          </div>}
          {settingsTab==='plan'&&<div>
            <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-lg font-black">Plan & access</h3>
            <p className="text-sm text-slate-400">Current: <b className="text-amber-300">{planInfo.name}</b> · {planInfo.price} · {planInfo.offices}. Max <b className="text-slate-100">40 floors per building</b> on Unlimited/Higher — floor 41 starts another building.</p></div>
            <button className={btn} onClick={()=>{setSettingsOpen(false);setPricingOpen(true)}}>💲 See pricing</button></div>
            {cancelled&&<div className="mt-4 rounded-2xl border-2 border-rose-600 bg-rose-950/50 p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]"><div className="font-black text-rose-200">🚪 Plan cancelled — your office closes at the end of the period</div>
              <p className="text-sm text-rose-100 mt-1">Then the space goes back up for lease and somebody else moves in. Your agents have saved you {fmtHrs(savingsAllTime.hours)} staff-hours / {fmtMoney(savingsAllTime.money)} so far — reactivate and that keeps growing instead of freezing.</p></div>
              <button className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black" onClick={reactivatePlan}>✅ Reactivate — keep my office</button></div>}
            {!cancelled&&plan==='starter'&&<div className="mt-4 rounded-2xl border border-amber-500/70 bg-gradient-to-r from-amber-950/70 to-slate-900 p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]"><div className="font-black text-amber-200">🚀 You're on Starter — Unlimited opens the whole building</div>
              <p className="text-sm text-slate-200 mt-1">Unlimited offices for every other project, 12 agents included, customize everything, OTTO keep-active up to 24 hours, all plugins. You're already saving {fmtMoney(savingsToday.money)} today with 4 agents — imagine the floor at 12. $10/month more.</p></div>
              <button className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black" onClick={()=>requestPlanChange('unlimited')}>See what I'd gain →</button></div>}
            {!cancelled&&plan==='unlimited'&&<div className="mt-4 rounded-2xl border border-violet-500/60 bg-gradient-to-r from-violet-950/60 to-slate-900 p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]"><div className="font-black text-violet-200">👑 Outgrowing 24 agents? Custom removes the ceiling</div>
              <p className="text-sm text-slate-200 mt-1">More than 24 agents, lease offices/buildings as co-working, custom plugins, multi-building control. Your floor has saved {fmtHrs(savingsAllTime.hours)}h / {fmtMoney(savingsAllTime.money)} so far.</p></div>
              <button className="px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 font-black" onClick={()=>requestPlanChange('higher')}>See Custom →</button></div>}
            <div className="grid md:grid-cols-3 gap-3 mt-4">{PLANS.map(p=>
              <div key={p.id} className={`rounded-2xl border-2 p-4 ${plan===p.id?'border-amber-300 bg-amber-950/30':'border-slate-700 bg-slate-900'}`}>
                <div className="flex items-center justify-between"><b className="text-lg">{p.id==='higher'?'👑 ':''}{p.name}</b>{plan===p.id&&<span className="text-xs font-black bg-amber-400 text-black px-2 py-1 rounded-full">CURRENT</span>}</div>
                <div className="text-3xl font-black mt-1">{p.price}</div><div className="text-sm text-slate-400 font-bold">{p.offices}</div>
                <ul className="mt-3 space-y-1.5 text-sm">{p.access.map(a=><li key={a}>✓ {a}</li>)}</ul>
                <button disabled={plan===p.id} onClick={()=>requestPlanChange(p.id)} className={`w-full mt-4 py-2.5 rounded-xl disabled:bg-slate-700 font-extrabold ${PLAN_RANK[p.id]<PLAN_RANK[plan]?'bg-slate-800 border border-rose-700 text-rose-200 hover:bg-slate-700':'bg-indigo-600 hover:bg-indigo-500'}`}>{plan===p.id?'Current access':PLAN_RANK[p.id]<PLAN_RANK[plan]?'⬇️ Downgrade to '+p.name:'🚀 Upgrade to '+p.name}</button>
              </div>)}</div>
            <div className="mt-4 rounded-2xl border-2 border-emerald-600 bg-emerald-950/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><div className="font-black text-lg">🤖 Agent seats — {agentSeatLabel}</div>
                <p className="text-sm text-slate-300">Starter ($4.99/mo) is <b>1 office</b> with up to <b>4 agents included</b>. Unlimited ($14.99/mo) is <b>unlimited offices</b> with up to <b>12 agents included</b>. Need more? Add agents for <b>$2.99 per agent, per month</b> — up to <b>24 agents total</b>. More than 24 is the <b>Custom plan</b>. Agents over your seats stay on the floor but can't take jobs until you add a slot or upgrade.</p>
                <p className="text-sm text-slate-400 mt-1">Every agent can be renamed and retrained by clicking them, and you can upload documents, research papers and research databases they pull from on every job.</p></div>
                <div className="flex items-center gap-2 shrink-0">
                  <button disabled={!effectiveExtraAgents} onClick={()=>saveExtraAgents(effectiveExtraAgents-1)} className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-500 font-black text-xl disabled:opacity-40">−</button>
                  <div className="text-center min-w-[92px]"><div className="text-2xl font-black">{effectiveExtraAgents}</div><div className="text-[11px] text-slate-400 font-bold">EXTRA AGENTS · ${(effectiveExtraAgents*2.99).toFixed(2)}/MO</div></div>
                  <button disabled={planInfo.agentCap===Infinity||agentLimit>=24} title={agentLimit>=24?'24-agent maximum — Custom plan for more':'Add an agent for $2.99/month'} onClick={()=>saveExtraAgents(effectiveExtraAgents+1)} className="w-11 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xl disabled:opacity-40">+</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <button className={btn} onClick={()=>{setSettingsOpen(false);setRecruitOpen(true)}}>🧑 Recruit agent</button>
                <button className={btn} onClick={()=>{setSettingsOpen(false);setWall(true)}}>✏️ Click an agent to rename / retrain / upload</button>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-4 text-sm">
              {[['Add office / floor',canAddOffice],['Add building',canAddOffice],['Agency floors',canAddOffice],['Lease + tenant sharing',canLease],['All plugins',plan!=='starter'],['Custom/private plugins',plan==='higher'],['Meetings + shared screen',true],['Reports daily→annual',true],['Rename + retrain agents',true],['Upload docs / research databases',true]].map(([label,on]:any)=>
                <div key={label} className={`rounded-xl border p-3 font-bold ${on?'border-emerald-600 bg-emerald-950/40 text-emerald-200':'border-slate-700 bg-slate-900 text-slate-500'}`}>{on?'✓':'🔒'} {label}</div>)}
            </div>
            {!cancelled&&<div className="mt-5 rounded-2xl border border-slate-700 bg-slate-900 p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]"><div className="font-black">Keep saving, or close up shop?</div>
              <p className="text-sm text-slate-400 mt-1">Your agents have saved you {fmtHrs(savingsAllTime.hours)} staff-hours / {fmtMoney(savingsAllTime.money)} all time ({fmtMoney(savingsToday.money)} today). Cancelling closes your office at period end — the space gets leased to somebody else and the work stops.</p></div>
              <button className="px-4 py-2.5 rounded-xl border border-rose-700 text-rose-300 hover:bg-rose-950 font-extrabold text-sm" onClick={()=>setPlanChange({kind:'cancel'})}>Cancel plan…</button></div>}
            <p className="text-xs text-slate-500 mt-3">Demo access switch — no card is charged here. At launch: pick plan, 7-day trial on Starter/Unlimited, auto-bill unless cancelled. Custom is priced for the team.</p>
          </div>}
          {settingsTab==='offices'&&<div>
            <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-lg font-black">Offices · floors · buildings</h3>
            <p className="text-sm text-slate-400">{allFloors.length} offices total · Building {currentBuilding}: {buildingFloors.length}/40 floors · {buildings.length} building{buildings.length===1?'':'s'} · {planInfo.name} access</p></div>
            <div className="flex gap-2"><button className="px-4 py-2.5 rounded-xl bg-sky-600 font-extrabold" onClick={()=>{setSettingsOpen(false);setDashOpen(false);setElevatorOpen(true)}}>➕ Add office / floor</button>
            <button disabled={!canAddOffice} className="px-4 py-2.5 rounded-xl bg-indigo-600 font-extrabold disabled:opacity-40" onClick={()=>{const n=Math.max(...buildings.map(b=>b.n))+1;saveBuildings([...buildings,{n,name:'Building '+n}]);setCurrentBuilding(n);setToast(`🏙️ Building ${n} started — 40 more floors.`);setTimeout(()=>setToast(''),4000)}}>🏙️ Add building</button></div></div>
            {!canAddOffice&&<div className="mt-3 rounded-xl border border-amber-600 bg-amber-950/40 p-3 text-sm">Starter is 1 office. Switch to Unlimited or Higher in Plan & access to add offices, floors, and buildings.</div>}
            <div className="flex flex-wrap gap-2 mt-4">{buildings.map(b=><button key={b.n} onClick={()=>setCurrentBuilding(b.n)} className={`px-3 py-2 rounded-xl font-bold border ${currentBuilding===b.n?'bg-amber-600 border-amber-300':'bg-slate-900 border-slate-600'}`}>🏙️ {b.name} · {allFloors.filter(f=>(f.building||1)===b.n).length}/40</button>)}</div>
            <div className="grid sm:grid-cols-2 gap-2 mt-3">{buildingFloors.map(f=>
              <button key={f.id} onClick={()=>{setSettingsOpen(false);goFloor(f)}} className={`text-left rounded-xl border p-3 flex items-center gap-3 ${floor.id===f.id?'border-amber-300 bg-amber-950/30':'border-slate-700 bg-slate-900 hover:border-sky-500'}`}>
                {floorCustom[f.id]?.image?<img src={floorCustom[f.id].image} alt="" className="w-11 h-11 object-contain rounded-lg bg-white/90 p-0.5"/>:<span className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-black shrink-0" style={{background:f.accent}}>{f.n}</span>}
                <span className="min-w-0"><b className="block truncate">Floor {f.n} · {floorCustom[f.id]?.name||f.name}</b>
                <span className="block text-xs text-slate-400">{f.kind==='agency'?'Agency floor — multiple businesses':f.kind==='shared'?'Shared floor':'One business · own office'}{leases[f.id]?.on?' · 🔑 leased':''}{floor.id===f.id?' · ● you are here':''}</span></span>
                <span role="button" tabIndex={0} title={canFullCustomize?`Customize the ${floorCustom[f.id]?.name||f.name} office`:`Rename the ${floorCustom[f.id]?.name||f.name} office — Starter`} onClick={e=>{e.stopPropagation();setSettingsOpen(false);if(floor.id!==f.id)goFloor(f);setTimeout(()=>setCustomOpen(true),floor.id!==f.id?1000:0)}} className="ml-auto shrink-0 px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-xs font-extrabold hover:bg-slate-700">{canFullCustomize?'🎨 Customize this office':'✏️ Rename this office'}</span>
              </button>)}</div>
          </div>}
          {settingsTab==='plugins'&&<div>
            <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-lg font-black">🧩 Dashboard & connectors</h3>
            <p className="text-sm text-slate-400">{isOwner?'Anything Muse already has access to — your Supabase, GitHub, Vercel and the rest — is already connected here through Muse, for every office. No re-hooking up, no key to paste. Only tools Muse doesn\'t have yet need a key in Keys & software.':'This workspace starts blank — nothing is connected until you hook it up. Pair your Muse, then add your Claude / ChatGPT / Gemini keys, your Stripe restricted key, and the rest of your stack here. Your keys stay in your workspace.'}</p></div>
            <div className="flex gap-2"><button className={btn} onClick={()=>setKeysOpen(true)}>🔑 Keys & software</button>
            <button className={btn} onClick={()=>{setSettingsOpen(false);setDashOpen(false);setStation('mcp')}}>🔌 MCP tools</button></div></div>
            <div className="w-full mt-4 rounded-2xl border-2 border-emerald-400 bg-emerald-950/50 p-4">
              <div className="flex items-center gap-4 flex-wrap">
              <span className="text-4xl">📈</span><span className="flex-1 min-w-[220px]"><b className="block text-lg">Google Analytics{isOwner?' — BarCrawling.app':''}</b>
              <span className="block text-sm text-emerald-200">{gaData?`● Connected — live numbers on the analytics board${ga.property?` · property ${ga.property}`:''}`:gaStatus||'○ Not connected yet — one click, sign in with Google, we find the property and load the numbers. No token, no property ID.'}</span>
              {isOwner&&<span className="block text-xs text-emerald-200/70 mt-0.5">Measurement G-L7NL1SZQ20 · Tag Manager GTM-N44JJHVC</span>}</span>
              <button disabled={gaBusy} onClick={connectGA} className="shrink-0 px-5 py-3 rounded-xl bg-white text-slate-900 hover:bg-emerald-100 font-black disabled:opacity-50">{gaBusy?'Connecting…':gaData?'Reconnect with Google':'Connect Google Analytics'}</button>
              <button className="shrink-0 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold" onClick={()=>{setSettingsOpen(false);setDashOpen(false);setStation('analytics')}}>View board →</button></div>
              {gaError&&<div className="mt-3 text-sm text-rose-300 bg-rose-950/60 border border-rose-700 rounded-xl p-3">{gaError} <button className="underline font-bold" onClick={()=>{setSettingsOpen(false);setDashOpen(false);setStation('analytics')}}>Open analytics board →</button></div>}
            </div>
            <div className="mt-4 space-y-4">
              <div><h4 className="font-black text-indigo-100">Agent engines</h4>
                <div className="divide-y divide-slate-700 border-y border-slate-700 mt-1">
                  <button className="w-full flex items-center gap-3 py-3 text-left" onClick={()=>setAuthOpen(true)}><span className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center font-black">✦</span><span className="flex-1"><b className="block">Muse</b><span className="text-sm text-slate-400">{isCustomer?(museOn?'● Your Muse is paired to this office':'○ Pair your Muse with a one-time code'):(museOn?'● Authorized — stays on until you turn it off':'○ Not authorized yet')}</span></span><span className="text-slate-400">›</span></button>
                  <button className="w-full flex items-center gap-3 py-3 text-left" onClick={()=>setKeysOpen(true)}><span className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center font-black">◎</span><span className="flex-1"><b className="block">Your own AI keys</b><span className="text-sm text-slate-400">{Object.keys(svcKeys).length?`● ${Object.keys(svcKeys).length} key${Object.keys(svcKeys).length===1?'':'s'} saved on this device`:'○ No BYOK keys saved yet — OpenAI, Claude, Gemini, OpenRouter…'}</span></span><span className="text-slate-400">›</span></button>
                </div></div>
              <div><h4 className="font-black text-indigo-100">Use Agent Office in your tools</h4>
                <div className="divide-y divide-slate-700 border-y border-slate-700 mt-1">
                  {[['✦','Muse',museOn?(isCustomer?'Paired · your Muse · this workspace':'Connected · this workspace'):(isCustomer?'Not paired · connect your Muse':'Not connected · this workspace')],['✳','Claude',svcKeys.anthropic?'Key saved · this workspace':'No key saved'],['◎','OpenAI',svcKeys.openai?'Key saved · your account':'No key saved'],['◆','Gemini',svcKeys.gemini?'Key saved · your account':'No key saved'],['✉️','Verify agent mail',isCustomer?'Check meeting invites with a real reply — hook up your Resend key':'Check meeting invites with a real reply — Resend '+(museOn?'connected through Muse':'authorize Muse to connect')],['＋','Add a tool','Any other software or MCP server']].map(([icon,name,sub])=>
                    <button key={name} className="w-full flex items-center gap-3 py-3 text-left" onClick={()=>{setSettingsOpen(false);if(name==='Muse')setAuthOpen(true);else if(name==='Add a tool'&&plan==='higher'){setDashOpen(false);setStation('mcp')}else setKeysOpen(true)}}>
                      <span className="w-10 h-10 rounded-xl bg-[#7c8cf8] text-white flex items-center justify-center font-black shrink-0">{icon}</span>
                      <span className="flex-1 min-w-0"><b className="block">{name}</b><span className="block text-sm text-slate-400 truncate">{sub}</span></span><span className="text-slate-400">›</span></button>)}
                </div></div>
              <div><h4 className="font-black text-indigo-100">Email</h4>
                <button className="w-full flex items-center gap-3 py-3 text-left border-y border-slate-700 mt-1" onClick={()=>{setSvcSearch('Resend');setKeysOpen(true)}}>
                  <span className="w-10 h-10 rounded-xl bg-[#7c8cf8] flex items-center justify-center">✉️</span>
                  <span className="flex-1"><b className="block">Email and domains</b><span className="text-sm text-slate-400">{isOwner?'Mailboxes your agents send from, and your domains · Resend is connected through Muse — meeting invites send from support@barcrawling.app':'Mailboxes your agents send from, and your domains · hook up your Resend key to send invites'}</span></span><span className="text-slate-400">›</span></button></div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4">
              {SERVICES.map(svc=>{const on=pluginsOn[svc.id]!==false;const viaMuse=museConnected.has(svc.id)&&Boolean(museOn);const connected=svc.id==='muse'?Boolean(museOn):viaMuse||Boolean(svcKeys[svc.id]);const locked=plan==='starter'&&!['muse','openai','anthropic','gemini','openrouter','groq','github','vercel','resend','spotify','stripe','supabase','cloudflare','google-cal','google-docs'].includes(svc.id)
                return <div key={svc.id} className={`rounded-2xl border p-3 ${on&&!locked?'border-slate-600 bg-slate-900':'border-slate-800 bg-slate-950 opacity-70'}`}>
                  <div className="flex items-start gap-2"><span className="text-xl">{svc.icon}</span><div className="min-w-0 flex-1"><b className="block truncate">{svc.name}</b>
                  <span className="block text-[11px] text-slate-400">{svc.cat} · {svc.team}</span></div>
                  <button disabled={locked} onClick={()=>togglePlugin(svc.id)} className={`px-2.5 py-1 rounded-full text-xs font-black ${locked?'bg-slate-800 text-slate-500':on?'bg-emerald-600':'bg-slate-700'}`}>{locked?'🔒 Unlimited+':on?'ON':'OFF'}</button></div>
                  <p className="text-xs text-slate-400 mt-2 line-clamp-2">{svc.does}</p>
                  <div className="flex items-center justify-between mt-2 text-xs"><span className={connected?'text-emerald-300 font-bold':'text-slate-500'}>{viaMuse?'● connected through Muse — no key needed':connected?'● connected':svc.auth==='manual'?'○ manual / your click':'○ key not added'}</span>
                  {viaMuse?<span className="text-emerald-300 font-bold">Already connected ✓</span>:<button className="text-sky-300 font-bold" onClick={()=>{if(svc.id==='muse')setAuthOpen(true);else{setSvcSearch(svc.name);setKeysOpen(true)}}}>Set up →</button>}</div>
                </div>})}
              <div className="rounded-2xl border border-dashed border-violet-500 bg-violet-950/30 p-3">
                <b>🧩 Custom / private plugin</b><p className="text-xs text-slate-300 mt-1">Higher access. Add any other software or an MCP server and assign it by team/agent.</p>
                <div className="flex gap-2 mt-3"><button disabled={plan!=='higher'} className="px-3 py-2 rounded-xl bg-violet-600 font-bold text-sm disabled:opacity-40" onClick={()=>setKeysOpen(true)}>+ Add software</button>
                <button disabled={plan!=='higher'} className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 font-bold text-sm disabled:opacity-40" onClick={()=>{setSettingsOpen(false);setDashOpen(false);setStation('mcp')}}>+ MCP server</button></div>
                {plan!=='higher'&&<div className="text-xs text-violet-300 mt-2">🔒 Switch to Higher for custom/private plugins.</div>}
              </div>
            </div>
          </div>}
        </div>
      </div>
    </div>}
    {assignOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(560px,96vw)] max-h-[94vh] overflow-auto">
        <div className="flex items-start justify-between"><div><h2 className="text-lg font-extrabold">📋 Assign a task — granular</h2>
        <p className="text-sm text-slate-400">Pick the model, the team, and exactly which agents. No agents ticked = the whole team.</p></div>
        <button className={btn} onClick={()=>setAssignOpen(false)}>✕</button></div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">TASK</label>
        <textarea value={assign.task} onChange={e=>setAssign({...assign,task:e.target.value})} rows={3}
          placeholder="What needs doing? Be specific — they work it for real and push their screens here."
          className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div><label className="block text-xs text-slate-400 font-bold">TEAM</label>
            <select value={assign.team} onChange={e=>setAssign({...assign,team:e.target.value,agents:[]})} className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5">
              <option>All teams</option>{TEAMS.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select></div>
          <div><label className="block text-xs text-slate-400 font-bold">PRIORITY</label>
            <select value={assign.priority} onChange={e=>setAssign({...assign,priority:e.target.value})} className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5">
              <option>Low</option><option>Normal</option><option>High</option><option>🚨 Drop everything</option></select></div>
        </div>
        <label className="block text-xs mt-4 text-slate-400 font-bold">AGENTS (tick specific people, or leave all unticked for the whole team)</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-1">
          {(assign.team==='All teams'?agents:agents.filter(a=>a.team===assign.team)).map(a=>{
            const on=assign.agents.includes(a.id)
            return <button key={a.id} onClick={()=>setAssign({...assign,agents:on?assign.agents.filter(id=>id!==a.id):[...assign.agents,a.id]})}
              className={`p-2 rounded-xl border text-left text-sm font-semibold ${on?'border-emerald-400 bg-emerald-900/40':'border-slate-600 bg-slate-900'}`}>
              <span style={{color:a.color}}>●</span> {a.name} <span className="block text-[11px] text-slate-400 font-normal">{a.team} · {a.role} · {a.status}</span></button>})}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div><label className="block text-xs text-slate-400 font-bold">MODEL / AI</label>
            <select value={assign.provider} onChange={e=>setAssign({...assign,provider:e.target.value})} className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5">
              <option value="muse">✦ Muse (authorized, no key)</option>
              <option value="openai">OpenAI</option><option value="anthropic">Anthropic (Claude)</option>
              <option value="gemini">Google Gemini</option><option value="openrouter">OpenRouter</option>
              <option value="groq">Groq</option><option value="xai">xAI (Grok)</option>
              <option value="mistral">Mistral</option><option value="together">Together</option>
              <option value="custom">Custom OpenAI-compatible</option></select></div>
          <div><label className="block text-xs text-slate-400 font-bold">MODEL NAME (optional)</label>
            <input value={assign.model} onChange={e=>setAssign({...assign,model:e.target.value})}
              placeholder={assign.provider==='muse'?'Muse picks the right brain':'e.g. gpt-4o / claude-sonnet-4-5'}
              className="w-full bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/></div>
        </div>
        {assign.provider!=='muse'&&!byok.apiKey&&<div className="mt-3 text-sm bg-amber-900/40 border border-amber-700 rounded-xl px-3 py-2">No key hooked up yet — this queues to Muse instead. <button className="underline font-bold" onClick={()=>{setAssignOpen(false);setKeysOpen(true)}}>Hook up your key</button></div>}
        <button disabled={busy||!assign.task.trim()} onClick={assignTask}
          className="w-full mt-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold disabled:opacity-50">
          {busy?'Assigning…':`Assign to ${assign.agents.length||(assign.team==='All teams'?agents.length:agents.filter(a=>a.team===assign.team).length)} agent(s) → watch them work`}</button>
      </div></div>}
    {keysOpen&&<div className="absolute inset-y-0 right-0 z-[80] w-[min(560px,97vw)] bg-[#0a1626]/97 backdrop-blur border-l border-slate-600 shadow-2xl flex flex-col">
      <div className="p-5 pb-3 border-b border-slate-700">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-xl font-extrabold">🔑 Keys & software — bring it all in</h2>
          <p className="text-sm text-slate-400 mt-1">Every tool you own, one spot for every office. Anything Muse already has access to (Supabase, GitHub, Vercel…) is already hooked up through Muse — nothing to paste. For the rest, paste a key and that software is hooked up for your teams. Keys stay in <b>this browser</b> — never stored on the server, never shown again. They stay hooked up until you disconnect or clear them.</p></div>
          <button className={btn} onClick={()=>setKeysOpen(false)}>✕</button></div>
        <div className="flex items-center gap-2 mt-3">
          <span className="text-sm font-bold text-emerald-300">{SERVICES.filter(sv=>svcKeys[sv.id]||(museOn&&(sv.id==='muse'||museConnected.has(sv.id)))).length+customSvc.length} of {SERVICES.length+customSvc.length} hooked up</span>
          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 transition-all" style={{width:(SERVICES.filter(sv=>svcKeys[sv.id]||(museOn&&(sv.id==='muse'||museConnected.has(sv.id)))).length/(SERVICES.length+customSvc.length)*100)+'%'}}/></div>
          <button className="text-xs font-bold text-red-300 hover:text-red-200" onClick={()=>{setSvcKeys({});localStorage.removeItem('svcKeys');setCustomSvc([]);localStorage.removeItem('customSvc')}}>Clear all keys</button>
        </div>
        <input value={svcSearch} onChange={e=>setSvcSearch(e.target.value)} placeholder="Search your software… (GitHub, Stripe, Meta…)"
          className="w-full mt-3 bg-slate-900 border border-slate-600 rounded-xl p-2.5 outline-none"/>
        <div className="flex flex-wrap gap-1.5 mt-2">{SERVICE_CATS.map(c=>
          <button key={c} onClick={()=>setSvcCat(c)} className={`px-2.5 py-1 rounded-full text-xs font-bold border ${svcCat===c?'bg-sky-600 border-sky-400':'bg-slate-900 border-slate-600 hover:border-sky-500'}`}>{c}</button>)}</div>
        <div className="mt-3 bg-slate-900 border border-slate-700 rounded-xl p-3">
          <div className="text-xs font-bold text-sky-300">AI BRAIN FOR JOBS (which model runs a task)</div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <select value={byok.provider} onChange={e=>setByok({...byok,provider:e.target.value})} className="bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm">
              <option value="muse">✦ Muse (Authorize, no key)</option><option value="openai">OpenAI</option><option value="anthropic">Anthropic (Claude)</option><option value="gemini">Google Gemini</option><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="xai">xAI (Grok)</option><option value="mistral">Mistral</option><option value="together">Together</option><option value="custom">Custom OpenAI-compatible</option></select>
            <input value={byok.model} onChange={e=>setByok({...byok,model:e.target.value})} placeholder="Model e.g. gpt-4o-mini" className="bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>
          </div>
          {byok.provider==='custom'&&<input value={byok.baseUrl} onChange={e=>setByok({...byok,baseUrl:e.target.value})} placeholder="Base URL https://…" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>}
          {byok.provider!=='muse'&&<input type="password" autoComplete="off" value={byok.apiKey} onChange={e=>setByok({...byok,apiKey:e.target.value})} placeholder="AI API key for running jobs" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>}
          <button className="w-full mt-2 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-sm" onClick={()=>{localStorage.setItem('byok',JSON.stringify(byok));setToast('🔑 AI brain hooked up — stays on until you change it.');setTimeout(()=>setToast(''),3500)}}>Save AI brain</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {SERVICES.filter(sv=>(svcCat==='All'||sv.cat===svcCat)&&(sv.name+' '+sv.does+' '+sv.cat).toLowerCase().includes(svcSearch.toLowerCase())).map(sv=>{
          const viaMuse=museConnected.has(sv.id)&&!!museOn;const connected=sv.id==='muse'?!!museOn:viaMuse||!!svcKeys[sv.id]
          return <div key={sv.id} className={`rounded-2xl border p-3.5 ${connected?'border-emerald-500 bg-emerald-950/30':'border-slate-700 bg-slate-900/80'}`}>
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 shrink-0 rounded-xl bg-slate-800 border border-slate-600 flex items-center justify-center text-lg">{sv.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap"><span className="font-extrabold">{sv.name}</span>
                  <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${connected?'bg-emerald-500 text-black':sv.auth==='manual'?'bg-slate-700 text-slate-300':'bg-slate-800 text-slate-400 border border-slate-600'}`}>{viaMuse?'● HOOKED UP THROUGH MUSE':connected?'● HOOKED UP':sv.auth==='manual'?'MANUAL — NO KEY':'NOT HOOKED UP'}</span>
                  <span className="text-[11px] text-sky-300 font-bold">{sv.team}</span></div>
                <div className="text-sm text-slate-300 mt-0.5">{sv.does}</div>
                {sv.note&&<div className="text-xs text-amber-300/90 mt-0.5">{sv.note}</div>}
                {viaMuse&&!svcKeys[sv.id]&&<div className="text-xs text-emerald-300 mt-1.5 font-bold">✓ Muse already has access — your teams use it through Muse. Nothing to paste, nothing to re-authorize.</div>}
                {sv.auth==='key'&&!(viaMuse&&!svcKeys[sv.id])&&<div className="flex gap-2 mt-2">
                  <input type="password" autoComplete="off" value={svcKeys[sv.id]||''} onChange={e=>saveSvc(sv.id,e.target.value)}
                    placeholder={connected?'•••••••• hooked up — paste to replace':'Paste '+sv.name+' key / token'}
                    className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none focus:border-emerald-400"/>
                  {svcKeys[sv.id]&&<button className="px-3 rounded-lg border border-red-700 text-red-300 text-sm font-bold" onClick={()=>saveSvc(sv.id,'')}>Disconnect</button>}
                </div>}
                {sv.auth==='authorize'&&<button className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm" onClick={()=>{setKeysOpen(false);setAuthOpen(true)}}>{isCustomer?(connected?'✓ My Muse paired — manage':'✦ Pair my Muse'):(connected?'✓ Muse authorized — manage':'✦ Authorize Muse')}</button>}
                {sv.auth==='manual'&&!viaMuse&&<div className="text-xs text-slate-400 mt-1.5">No fake key field — this one is honest manual. Agents prep everything, your click finishes it.</div>}
              </div></div></div>})}
        {customSvc.map((cs,i)=><div key={i} className="rounded-2xl border border-emerald-500 bg-emerald-950/30 p-3.5 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-600 flex items-center justify-center">🧩</span>
          <div className="flex-1 min-w-0"><div className="font-extrabold">{cs.name} <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-emerald-500 text-black">● HOOKED UP</span></div>
          <div className="text-xs text-slate-400 truncate">{cs.url}</div></div>
          <button className="text-red-300 font-bold text-sm" onClick={()=>{const next=customSvc.filter((_,k)=>k!==i);setCustomSvc(next);localStorage.setItem('customSvc',JSON.stringify(next))}}>✕</button></div>)}
        <div className="rounded-2xl border border-dashed border-sky-700 bg-slate-900/60 p-3.5">
          <div className="font-extrabold text-sky-300">➕ Add any other software</div>
          <div className="text-xs text-slate-400">Anything with an API key — name it, drop the key, your teams can use it.</div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input value={newSvc.name} onChange={e=>setNewSvc({...newSvc,name:e.target.value})} placeholder="Software name" className="bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>
            <input value={newSvc.url} onChange={e=>setNewSvc({...newSvc,url:e.target.value})} placeholder="Base URL (optional)" className="bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>
          </div>
          <input type="password" autoComplete="off" value={newSvc.key} onChange={e=>setNewSvc({...newSvc,key:e.target.value})} placeholder="API key" className="w-full mt-2 bg-slate-950 border border-slate-600 rounded-lg p-2 text-sm outline-none"/>
          <button className="w-full mt-2 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-sm disabled:opacity-50" disabled={!newSvc.name.trim()||!newSvc.key.trim()}
            onClick={()=>{const next=[...customSvc,newSvc];setCustomSvc(next);localStorage.setItem('customSvc',JSON.stringify(next));setNewSvc({name:'',url:'',key:''})}}>Hook up {newSvc.name||'software'}</button>
        </div>
        <div className="text-xs text-slate-500 text-center pb-2">Real money / sending / publishing still needs your approval card, every time. Login + encrypted server vault comes before this sells — demo keys live in this tab only.</div>
      </div>
    </div>}
  </div>
}
function Joystick(){
  const ref=useRef<HTMLDivElement>(null)
  const handle=(e:React.PointerEvent)=>{const r=ref.current!.getBoundingClientRect();const x=((e.clientX-r.left)/r.width)*2-1,y=((e.clientY-r.top)/r.height)*2-1
    ;(window as any).__joy?.(Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y)))}
  return <div ref={ref} onPointerDown={handle} onPointerMove={e=>e.buttons&&handle(e)} onPointerUp={()=>(window as any).__joy?.(0,0)} onPointerLeave={()=>(window as any).__joy?.(0,0)}
    className="absolute bottom-14 left-4 z-20 w-28 h-28 rounded-full bg-white/10 border border-white/30 md:hidden touch-none flex items-center justify-center text-2xl">🕹️</div>
}
