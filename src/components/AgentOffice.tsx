'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

type Agent = { id:string; name:string; cluster:string; role:string; task:string; color:string; progress:number; log:string[]; x:number; z:number; url:string; app:string }
type LiveScreen={agentId:string;name?:string;task?:string;url?:string;screenshot?:string;status?:string;progress?:number;updatedAt:number}
const CLUSTERS = [
  { name:'Development', color:'#38bdf8', x:-13, z:-2 },
  { name:'Marketing', color:'#f472b6', x:13, z:-2 },
  { name:'Sales', color:'#fbbf24', x:-13, z:8.5 },
  { name:'Studio', color:'#a78bfa', x:13, z:8.5 },
]
const SEED: Omit<Agent,'x'|'z'|'url'|'app'>[] = [
  {id:'nova',name:'Nova',cluster:'Development',role:'Lead builder',task:'Shipping the ticket checkout fix',color:'#38bdf8',progress:72,log:['> running tests… 41 passed','> checkout flow verified','> pushing preview build']},
  {id:'forge',name:'Forge',cluster:'Development',role:'Backend',task:'Wiring the agent screens API',color:'#60a5fa',progress:54,log:['> API routes responding 200','> adding screen feed endpoint','> checking error handling']},
  {id:'pixel',name:'Pixel',cluster:'Development',role:'Frontend',task:'Polishing the office controls',color:'#22d3ee',progress:38,log:['> WASD walk tuned','> click-to-walk added','> testing on phone size']},
  {id:'blaze',name:'Blaze',cluster:'Marketing',role:'Ads',task:'Building the New Year ad set',color:'#f472b6',progress:66,log:['> 3 ad variants drafted','> audience checked','> budget paced $65/day']},
  {id:'echo',name:'Echo',cluster:'Marketing',role:'Content',task:'Writing this week’s posts',color:'#fb7185',progress:47,log:['> hook options written','> captions ready for review','> nothing posts without approval']},
  {id:'scout',name:'Scout',cluster:'Marketing',role:'Research',task:'Scouting competitor offers',color:'#e879f9',progress:81,log:['> 12 competitors scanned','> price table updated','> summary ready']},
  {id:'closer',name:'Closer',cluster:'Sales',role:'Outreach',task:'Following up warm leads',color:'#fbbf24',progress:59,log:['> 8 follow-ups drafted','> replies sorted by heat','> waiting on your approval']},
  {id:'ledger',name:'Ledger',cluster:'Sales',role:'Pipeline',task:'Cleaning the pipeline board',color:'#f59e0b',progress:33,log:['> duplicates merged','> stale deals flagged','> forecast updated']},
  {id:'envoy',name:'Envoy',cluster:'Sales',role:'Partners',task:'Prepping partner one-pager',color:'#facc15',progress:77,log:['> one-pager drafted','> numbers double-checked','> ready to send on your word']},
  {id:'reel',name:'Reel',cluster:'Studio',role:'Video',task:'Cutting the trailer hook',color:'#a78bfa',progress:44,log:['> best-parts cut assembled','> captions burned in','> export queued']},
  {id:'muse2',name:'Canvas',cluster:'Studio',role:'Design',task:'Designing the new logo round',color:'#c084fc',progress:62,log:['> 4 directions explored','> transparent exports done','> awaiting your pick']},
  {id:'quill',name:'Quill',cluster:'Studio',role:'Scripts',task:'Writing the explainer script',color:'#818cf8',progress:88,log:['> script tightened to 60s','> voice lines marked','> final read-through']},
]
const SCREENS:Record<string,{url:string;app:string}>={nova:{url:'https://github.com/GlobalMarketingAdvocates/virtual-office',app:'GitHub — building'},forge:{url:'https://barcrawling.app',app:'BarCrawling.app'},pixel:{url:'https://bingo.barcrawling.app',app:'Boozy Bingo'},blaze:{url:'https://www.facebook.com/ads/manager',app:'Meta Ads Manager'},echo:{url:'https://barcrawling.app',app:'BarCrawling.app content'},scout:{url:'https://www.google.com/search?q=spokane+bar+crawl+competitors',app:'Competitor research'},closer:{url:'https://encoreevents.live',app:'Encore — leads'},ledger:{url:'https://farmtotable.app',app:'FarmToTable pipeline'},envoy:{url:'https://yourfriendjamesreynolds.com',app:'Your Friend James Reynolds'},reel:{url:'https://higgsfield.ai/@encoreeventslive/projects/arena-zero-2463dbfc6d5f45f683e455c73218fccb',app:'Arena Zero — Higgsfield'},muse2:{url:'https://www.canva.com',app:'Canva — design'},quill:{url:'https://mindtrotter.yourfriendjamesreynolds.com',app:'Mindtrotter — scripts'}}
function placeAgents(): Agent[] {
  return SEED.map((a,i)=>{
    const c = CLUSTERS.find(k=>k.name===a.cluster)!; const slot = i%3
    return { ...a, ...(SCREENS[a.id]||{url:'https://barcrawling.app',app:'Browser'}), x:c.x + (slot-1)*4.2, z:c.z }
  })
}

export default function AgentOffice(){
  const mountRef = useRef<HTMLDivElement>(null)
  const [agents,setAgents] = useState<Agent[]>(placeAgents)
  const agentsRef = useRef(agents); agentsRef.current = agents
  const [selected,setSelected] = useState<Agent|null>(null)
  const [wall,setWall] = useState(false)
  const [keysOpen,setKeysOpen] = useState(false)
  const [officeName,setOfficeName] = useState('Agent Office')
  const [job,setJob] = useState('')
  const [busy,setBusy] = useState(false)
  const [byok,setByok] = useState({provider:'muse',model:'',apiKey:'',baseUrl:''})
  const [live,setLive] = useState<Record<string,LiveScreen>>({})
  const [bridge,setBridge] = useState<{configured:boolean;lastPush:number}>({configured:false,lastPush:0})
  const [authOpen,setAuthOpen] = useState(false)
  const [copied,setCopied] = useState('')
  const [screenUrl,setScreenUrl] = useState('')
  const [frameKey,setFrameKey] = useState(0)
  const [viewMode,setViewMode] = useState<'browser'|'muse'>('browser')
  const apiRef = useRef<{goAgent:(a:Agent)=>void; goCaptain:()=>void; rename:(n:string)=>void}|null>(null)

  useEffect(()=>{ const n=localStorage.getItem('officeName'); if(n) setOfficeName(n)
    const k=sessionStorage.getItem('byok'); if(k) try{setByok(JSON.parse(k))}catch{} },[])
  useEffect(()=>{ apiRef.current?.rename(officeName) },[officeName])
  useEffect(()=>{ const poll=async()=>{try{const r=await fetch('/api/agent-office/bridge');const d=await r.json();setBridge({configured:!!d.configured,lastPush:d.lastPush||0});const m:Record<string,LiveScreen>={};(d.screens||[]).forEach((x:LiveScreen)=>m[x.agentId]=x);setLive(m);
    if(Object.keys(m).length) setAgents(prev=>prev.map(a=>m[a.id]?{...a,task:m[a.id].task||a.task,url:m[a.id].url||a.url,progress:m[a.id].progress??a.progress}:a))}catch{}};poll();const t=setInterval(poll,4000);return ()=>clearInterval(t)},[])
  useEffect(()=>{ (window as any).__liveScreens=live },[live])
  useEffect(()=>{ if(selected){setScreenUrl(live[selected.id]?.url||selected.url);setViewMode(live[selected.id]?.screenshot?'muse':'browser')} },[selected?.id])
  // agents keep working
  useEffect(()=>{ const t=setInterval(()=>setAgents(prev=>prev.map(a=>({...a,progress:a.progress>=97?20:a.progress+Math.ceil(Math.random()*3)}))),4000); return ()=>clearInterval(t) },[])

  useEffect(()=>{
    const mount=mountRef.current!; const scene=new THREE.Scene(); scene.background=new THREE.Color('#87b5d9'); scene.fog=new THREE.Fog('#a8c8e4',70,140)
    const camera=new THREE.PerspectiveCamera(50,mount.clientWidth/mount.clientHeight,.1,200)
    const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setSize(mount.clientWidth,mount.clientHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff,0x8a6a4a,1.5)); const warm=new THREE.PointLight(0xffe0b3,180,60); warm.position.set(0,9,2); scene.add(warm)
    const sun=new THREE.DirectionalLight(0xffffff,2.2); sun.position.set(18,30,14); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-30;sun.shadow.camera.right=30;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30; scene.add(sun)
    const mat=(c:string,r=.85)=>new THREE.MeshStandardMaterial({color:c,roughness:r})
    const box=(w:number,h:number,d:number,c:string,x=0,y=0,z=0,parent:THREE.Object3D=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
    // floor + rugs
    const woodCv=document.createElement('canvas');woodCv.width=512;woodCv.height=512;{const g=woodCv.getContext('2d')!;for(let i=0;i<8;i++){g.fillStyle=i%2?'#9a6b3f':'#a97a4b';g.fillRect(0,i*64,512,64);g.strokeStyle='rgba(60,35,15,.55)';g.strokeRect(-2,i*64,516,64);for(let k=0;k<26;k++){g.strokeStyle=`rgba(70,42,18,${.08+Math.random()*.12})`;g.beginPath();const y=i*64+Math.random()*64;g.moveTo(0,y);g.bezierCurveTo(150,y+4,340,y-4,512,y+2);g.stroke()}}}
    const woodTex=new THREE.CanvasTexture(woodCv);woodTex.wrapS=woodTex.wrapT=THREE.RepeatWrapping;woodTex.repeat.set(6,4);woodTex.colorSpace=THREE.SRGBColorSpace
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(46,32),new THREE.MeshStandardMaterial({map:woodTex,roughness:.65})); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; floor.name='floor'; scene.add(floor)
    // skyline + windows on captain back wall, ceiling track lights
    const skyCv=document.createElement('canvas');skyCv.width=1024;skyCv.height=256;{const g=skyCv.getContext('2d')!;const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#7ec3ee');gr.addColorStop(.7,'#cfe9f7');gr.addColorStop(1,'#f6d9a8');g.fillStyle=gr;g.fillRect(0,0,1024,256);g.fillStyle='#fff3c4';g.beginPath();g.arc(880,52,30,0,7);g.fill();for(let i=0;i<46;i++){const w=26+Math.random()*46,h=60+Math.random()*150,x=Math.random()*1024;g.fillStyle=`rgba(${40+Math.random()*40},${70+Math.random()*50},${110+Math.random()*60},.9)`;g.fillRect(x,256-h,w,h);g.fillStyle='rgba(255,240,180,.85)';for(let wy=256-h+8;wy<246;wy+=14)for(let wx=x+5;wx<x+w-6;wx+=11)if(Math.random()>.45)g.fillRect(wx,wy,5,7)}}
    const sky=new THREE.Mesh(new THREE.PlaneGeometry(45,7),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(skyCv)}));sky.position.set(0,4.4,-16.35);scene.add(sky)
    for(let i=-4;i<=4;i++){box(.14,5.4,.14,'#22344a',i*5.2,4.2,-15.85)}
    for(let i=-3;i<=3;i++){const lamp=box(3.2,.09,.32,'#fff7e0',i*6,7.6,1);(lamp.material as THREE.MeshStandardMaterial).emissive=new THREE.Color('#ffedb8');(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity=1.6;box(.05,1.1,.05,'#334155',i*6-1.2,8.2,1);box(.05,1.1,.05,'#334155',i*6+1.2,8.2,1)}
    CLUSTERS.forEach(c=>{ const rug=new THREE.Mesh(new THREE.PlaneGeometry(14,7),new THREE.MeshStandardMaterial({color:c.color,transparent:true,opacity:.13,roughness:1})); rug.rotation.x=-Math.PI/2; rug.position.set(c.x,.03,c.z+.4); rug.receiveShadow=true; scene.add(rug) })
    // walls: north full (captain office back), sides low, glass front of captain office
    box(46,1.5,.4,'#e8e2d6',0,.75,-16); box(.4,3,32,'#e8e2d6',-23,1.5,0); box(.4,3,32,'#e8e2d6',23,1.5,0); box(46,1.2,.4,'#e8e2d6',0,.6,16)
    const glass=new THREE.MeshStandardMaterial({color:'#7dd3fc',transparent:true,opacity:.18,roughness:.1,metalness:.1})
    ;[[-12.25,19.5],[12.25,19.5]].forEach(([x,w])=>{const g=new THREE.Mesh(new THREE.BoxGeometry(w,4.6,.12),glass);g.position.set(x,2.3,-9.5);scene.add(g)})
    box(46,.25,.3,'#38bdf8',0,4.7,-9.5)
    // office sign (renameable)
    const signCanvas=document.createElement('canvas'); signCanvas.width=1024; signCanvas.height=128
    const signTex=new THREE.CanvasTexture(signCanvas)
    const drawSign=(name:string)=>{const g=signCanvas.getContext('2d')!;g.fillStyle='#0f1c2e';g.fillRect(0,0,1024,128);g.strokeStyle='#38bdf8';g.lineWidth=6;g.strokeRect(6,6,1012,116);g.fillStyle='#e0f2fe';g.font='bold 58px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(name.toUpperCase(),512,66);signTex.needsUpdate=true}
    drawSign(localStorage.getItem('officeName')||'Agent Office')
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(13,1.6),new THREE.MeshBasicMaterial({map:signTex})); sign.position.set(0,5.9,-9.3); scene.add(sign)
    // cluster signs
    const label=(text:string,color:string,scale=1)=>{const cv=document.createElement('canvas');cv.width=512;cv.height=96;const g=cv.getContext('2d')!;g.fillStyle='rgba(8,15,26,.88)';g.beginPath();g.roundRect(4,4,504,88,18);g.fill();g.strokeStyle=color;g.lineWidth=4;g.stroke();g.fillStyle='#f1f5f9';g.font='bold 40px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true}));s.scale.set(4.6*scale,.86*scale,1);return s}
    CLUSTERS.forEach(c=>{const s=label(c.name.toUpperCase()+' CLUSTER',c.color,1.15);s.position.set(c.x,4.6,c.z-2.2);scene.add(s)})
    const capSign=label("CAPTAIN'S OFFICE",'#fbbf24',1.1); capSign.position.set(0,4.1,-12.5); scene.add(capSign)

    // screen textures per agent
    const screens=new Map<string,{cv:HTMLCanvasElement;tex:THREE.CanvasTexture}>()
    const drawScreen=(a:Agent,tick:number)=>{let s=screens.get(a.id); if(!s){const cv=document.createElement('canvas');cv.width=512;cv.height=320;s={cv,tex:new THREE.CanvasTexture(cv)};screens.set(a.id,s)}
      const g=s.cv.getContext('2d')!; const liveScr=(window as any).__liveScreens?.[a.id]
      g.fillStyle='#f8fafc';g.fillRect(0,0,512,320)
      g.fillStyle='#1f2937';g.fillRect(0,0,512,42); ['#ef4444','#f59e0b','#22c55e'].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(22+i*24,21,7,0,7);g.fill()})
      g.fillStyle='#374151';g.beginPath();g.roundRect(92,8,330,26,13);g.fill();g.fillStyle='#e5e7eb';g.font='15px system-ui';g.fillText('🔒 '+((liveScr?.url||a.url).replace('https://','').slice(0,38)),104,26)
      g.fillStyle=a.color;g.fillRect(0,42,512,5)
      // page body: sidebar + hero + cards (looks like a real site/app, updates live)
      g.fillStyle='#0f2a44';g.fillRect(0,47,104,273);g.fillStyle='#fff';g.font='bold 15px system-ui';wrap(g,a.app,12,76,88,19)
      g.font='13px system-ui';g.fillStyle='#bcd7f2';['Overview','Live work','Tasks','Files','Settings'].forEach((m,i)=>{if(i===1){g.fillStyle=a.color;g.beginPath();g.roundRect(8,128+i*34,88,26,7);g.fill();g.fillStyle='#08131f'}g.fillText(m,16,146+i*34);g.fillStyle='#bcd7f2'})
      const gr=g.createLinearGradient(104,47,512,150);gr.addColorStop(0,a.color);gr.addColorStop(1,'#1d4ed8');g.fillStyle=gr;g.fillRect(104,47,408,96)
      g.fillStyle='#fff';g.font='bold 21px system-ui';wrap(g,a.task,124,82,370,26)
      g.font='14px system-ui';g.fillText(liveScr?'● LIVE from Muse':'● '+a.name+' · '+a.cluster,124,132)
      for(let i=0;i<3;i++){g.fillStyle='#fff';g.shadowColor='rgba(15,42,68,.18)';g.shadowBlur=10;g.beginPath();g.roundRect(122+i*128,160,116,86,10);g.fill();g.shadowBlur=0;g.fillStyle=a.color;g.fillRect(134+i*128,174,44,8);g.fillStyle='#cbd5e1';[0,1,2].forEach(k=>g.fillRect(134+i*128,194+k*15,92-k*16,7))}
      g.fillStyle='#e2e8f0';g.fillRect(122,266,372,16);g.fillStyle=a.color;g.fillRect(122,266,372*a.progress/100,16)
      g.fillStyle='#0f2a44';g.font='bold 15px system-ui';g.fillText(a.progress+'% working',122,306)
      if(tick%2===0){g.fillStyle='#0f2a44';g.beginPath();const cx=300+Math.sin(tick)*90,cy=205+Math.cos(tick*1.3)*26;g.moveTo(cx,cy);g.lineTo(cx+14,cy+16);g.lineTo(cx+5,cy+17);g.lineTo(cx+8,cy+26);g.lineTo(cx+3,cy+28);g.lineTo(cx,cy+19);g.lineTo(cx-5,cy+25);g.closePath();g.fill()}
      s.tex.needsUpdate=true; return s.tex}
    function wrap(g:CanvasRenderingContext2D,text:string,x:number,y:number,max:number,lh:number){const words=text.split(' ');let line='';for(const w of words){if(g.measureText(line+w).width>max){g.fillText(line,x,y);y+=lh;line=''}line+=w+' '}g.fillText(line,x,y)}

    const hitMeshes:THREE.Object3D[]=[]; const arms:THREE.Object3D[]=[]
    const person=(color:string,seated:boolean)=>{const p=new THREE.Group()
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.55,4,10),mat(color,.7)); torso.position.y=seated?1.25:1.15; torso.castShadow=true; p.add(torso)
      const head=new THREE.Mesh(new THREE.SphereGeometry(.3,18,14),mat('#f2c49b',.6)); head.position.y=seated?2.05:1.95; head.castShadow=true; p.add(head)
      const hair=new THREE.Mesh(new THREE.SphereGeometry(.31,18,10,0,Math.PI*2,0,1.25),mat('#2b2118',.9)); hair.position.y=head.position.y+.03; p.add(hair)
      ;[-1,1].forEach(s=>{const arm=new THREE.Group();arm.position.set(.42*s,1.5,0);const a=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.5,3,8),mat(color,.7));a.position.y=-.35;a.castShadow=true;arm.add(a);arm.rotation.x=seated?-1.05:-.15;p.add(arm);arms.push(arm)})
      if(seated){[-1,1].forEach(s=>{const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.45,3,8),mat('#1f2937'));leg.position.set(.2*s,.62,-.38);leg.rotation.x=1.35;p.add(leg)})}
      else{[-1,1].forEach(s=>{const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.55,3,8),mat('#1f2937'));leg.position.set(.18*s,.45,0);p.add(leg);arms.push(leg)})}
      return p}
    // agent desks
    agentsRef.current.forEach(a=>{
      box(3,.14,1.5,'#8a5a33',a.x,1.02,a.z); box(.12,1,1.3,'#5b3a20',a.x-1.35,.5,a.z); box(.12,1,1.3,'#5b3a20',a.x+1.35,.5,a.z)
      box(1.9,1.15,.09,'#0f172a',a.x,1.85,a.z-.35)
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.76,1.02),new THREE.MeshBasicMaterial({map:drawScreen(a,0)})); scr.position.set(a.x,1.85,a.z-.29); scene.add(scr)
      box(.5,.5,.5,'#334155',a.x,.82,a.z+1.15) // chair seat block
      const body=person(a.color,true); body.position.set(a.x,.25,a.z+1.15); body.rotation.y=Math.PI; scene.add(body)
      const tag=label(a.name,a.color,.62); tag.position.set(a.x,3.15,a.z+.6); scene.add(tag)
      const hit=new THREE.Mesh(new THREE.BoxGeometry(3.4,3,3),new THREE.MeshBasicMaterial({visible:false})); hit.position.set(a.x,1.5,a.z+.4); hit.userData.agentId=a.id; scene.add(hit); hitMeshes.push(hit)
    })
    // captain desk + chair + wall of all screens
    box(5.4,.16,1.8,'#6d4525',0,1.05,-12.6); box(.14,1,1.6,'#4a2e18',-2.5,.5,-12.6); box(.14,1,1.6,'#4a2e18',2.5,.5,-12.6)
    box(1.1,1.5,1.1,'#7c2d12',0,.75,-11.2); box(1.1,1.6,.22,'#991b1b',0,1.9,-10.75)
    agentsRef.current.forEach((a,i)=>{const col=i%6,row=Math.floor(i/6);const x=(col-2.5)*4.4,y=4.9-row*2.5
      box(3.9,2.3,.1,'#0f172a',x,y,-15.75)
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(3.7,2.12),new THREE.MeshBasicMaterial({map:drawScreen(a,0)})); scr.position.set(x,y,-15.68); scene.add(scr)})
    // plants + town door
    ;[[-20,-7],[20,-7],[-20,13],[20,13],[0,14.6]].forEach(([x,z])=>{box(.7,.7,.7,'#7c4a21',x,.35,z);const bush=new THREE.Mesh(new THREE.SphereGeometry(.75,10,8),mat('#22c55e'));bush.position.set(x,1.35,z);bush.castShadow=true;scene.add(bush)})
    const door=label('TOWN DOOR','#34d399',.9); door.position.set(0,3.2,15.4); scene.add(door); box(3,3,.25,'#065f46',0,1.5,15.8)

    // player (James)
    const player=person('#dc2626',false); player.position.set(0,0,4); scene.add(player)
    const ring=new THREE.Mesh(new THREE.RingGeometry(.62,.8,32),new THREE.MeshBasicMaterial({color:'#fbbf24',side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2; ring.position.y=.05; scene.add(ring)
    const youTag=label('YOU · CAPTAIN','#fbbf24',.7); scene.add(youTag)

    let yaw=0, pitch=.92, dist=27, target:THREE.Vector3|null=null, pending:Agent|null=null, sitting=false
    const keys=new Set<string>(); const joy={x:0,y:0}
    const onKey=(down:boolean)=>(e:KeyboardEvent)=>{const k=e.key.toLowerCase(); if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){down?keys.add(k):keys.delete(k); if(down){target=null;sitting=false}}}
    const kd=onKey(true),ku=onKey(false); addEventListener('keydown',kd); addEventListener('keyup',ku)
    ;(window as any).__joy=(x:number,y:number)=>{joy.x=x;joy.y=y;if(x||y){target=null;sitting=false}}
    apiRef.current={
      goAgent:(a)=>{pending=a;target=new THREE.Vector3(a.x,0,a.z+3.1);sitting=false},
      goCaptain:()=>{pending=null;target=new THREE.Vector3(0,0,-11.2);sitting=true},
      rename:(n)=>drawSign(n||'Agent Office'),
    }
    // pointer: drag orbit vs click walk/select
    const ray=new THREE.Raycaster(); let downAt=0,downXY=[0,0],dragging=false
    const el=renderer.domElement; el.style.touchAction='none'
    el.addEventListener('pointerdown',e=>{downAt=Date.now();downXY=[e.clientX,e.clientY];dragging=false})
    el.addEventListener('pointermove',e=>{if(e.buttons&&Math.hypot(e.clientX-downXY[0],e.clientY-downXY[1])>7){dragging=true;yaw-=(e.movementX||0)*.005;pitch=THREE.MathUtils.clamp(pitch-(e.movementY||0)*.004,.35,1.35)}})
    el.addEventListener('wheel',e=>{dist=THREE.MathUtils.clamp(dist+Math.sign(e.deltaY)*2.4,13,42)},{passive:true})
    el.addEventListener('pointerup',e=>{ if(dragging||Date.now()-downAt>450) return
      const r=el.getBoundingClientRect(); const nd=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1); ray.setFromCamera(nd,camera)
      const hitA=ray.intersectObjects(hitMeshes)[0]
      if(hitA){const a=agentsRef.current.find(x=>x.id===hitA.object.userData.agentId)!; apiRef.current?.goAgent(a); return}
      const hitF=ray.intersectObject(floor)[0]; if(hitF){target=new THREE.Vector3(THREE.MathUtils.clamp(hitF.point.x,-21,21),0,THREE.MathUtils.clamp(hitF.point.z,-14.5,14.5));pending=null;sitting=false}
    })
    const collide=(p:THREE.Vector3)=>{p.x=THREE.MathUtils.clamp(p.x,-21.5,21.5);p.z=THREE.MathUtils.clamp(p.z,-14.6,14.8)
      if(Math.abs(p.z+9.5)<.55&&Math.abs(p.x)>1.7) p.z=p.z>-9.5?-8.95:-10.05 // glass wall, door gap in middle
      agentsRef.current.forEach(a=>{if(Math.abs(p.x-a.x)<1.8&&Math.abs(p.z-a.z)<1.2) p.z=a.z+1.25})}
    let raf=0,tick=0; const clock=new THREE.Clock()
    const loop=()=>{raf=requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);const t=clock.elapsedTime;tick++
      arms.forEach((a,i)=>{a.rotation.x+=(Math.sin(t*7+i*1.7)*.16-(a.rotation.x+1.05))*.12})
      const move=new THREE.Vector3()
      if(keys.has('w')||keys.has('arrowup'))move.z-=1; if(keys.has('s')||keys.has('arrowdown'))move.z+=1
      if(keys.has('a')||keys.has('arrowleft'))move.x-=1; if(keys.has('d')||keys.has('arrowright'))move.x+=1
      move.x+=joy.x; move.z+=joy.y
      if(move.lengthSq()>0){move.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);player.position.addScaledVector(move,dt*7);player.rotation.y=Math.atan2(move.x,move.z)+Math.PI}
      else if(target){const d=target.clone().sub(player.position);d.y=0;const len=d.length()
        if(len<.25){const arrived=pending;target=null;pending=null;if(arrived)setSelected(agentsRef.current.find(a=>a.id===arrived.id)||arrived);if(sitting)setWall(true)}
        else{d.normalize();player.position.addScaledVector(d,Math.min(dt*7.5,len));player.rotation.y=Math.atan2(d.x,d.z)+Math.PI}}
      collide(player.position)
      player.position.y=sitting&&!target?.48:Math.abs(Math.sin(t*9))*(move.lengthSq()>0||target?.09:0)
      if(sitting&&!target)player.rotation.y=Math.PI
      ring.position.set(player.position.x,.05,player.position.z); youTag.position.set(player.position.x,3.1,player.position.z)
      if(tick%45===0)agentsRef.current.forEach(a=>drawScreen(a,tick/45))
      const focus=sitting&&!target?new THREE.Vector3(0,2.6,-13.4):player.position.clone().add(new THREE.Vector3(0,1.2,0))
      const camDist=sitting&&!target?13:dist, camPitch=sitting&&!target?.62:pitch, camYaw=sitting&&!target?0:yaw
      camera.position.set(focus.x+Math.sin(camYaw)*Math.cos(camPitch)*camDist,focus.y+Math.sin(camPitch)*camDist,focus.z+Math.cos(camYaw)*Math.cos(camPitch)*camDist)
      camera.lookAt(focus); renderer.render(scene,camera)}
    loop()
    const onResize=()=>{camera.aspect=mount.clientWidth/mount.clientHeight;camera.updateProjectionMatrix();renderer.setSize(mount.clientWidth,mount.clientHeight)}
    addEventListener('resize',onResize)
    return ()=>{cancelAnimationFrame(raf);removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('resize',onResize);renderer.dispose();mount.removeChild(el)}
  },[])

  const sel = selected ? agents.find(a=>a.id===selected.id)||selected : null
  async function queueForMuse(agent:Agent,text:string){
    try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'job',agentId:agent.id,agentName:agent.name,cluster:agent.cluster,job:text})})}catch{}
    const cmd=`Agent Office — run my ${agent.cluster} cluster. ${agent.name} (${agent.role}): ${text} — Use everything you know about my businesses. Work it for real with your agents/browser, and push ${agent.name}'s live screen (url + screenshot + progress) to my Agent Office bridge as you go so I can watch everybody in real time, not wait for a report.`
    try{await navigator.clipboard.writeText(cmd);setCopied(cmd)}catch{setCopied(cmd)}
    return cmd
  }
  async function launchCluster(cluster:string){
    const crew=agents.filter(a=>a.cluster===cluster)
    setAgents(prev=>prev.map(a=>a.cluster===cluster?{...a,progress:12,log:[...a.log,'> cluster launched — Muse running it live']}:a))
    const cmd=`Agent Office — LAUNCH my ${cluster} cluster now. Agents: ${crew.map(a=>`${a.name} (${a.role}: ${a.task})`).join('; ')}. Run them in parallel for real with your subagents/browser and everything you know about my businesses (BarCrawling.app, Encore, Icon ads, FarmToTable, Mindtrotter). Push each agent's live screen (url + screenshot + progress) to my Agent Office bridge every step so I watch them doing it in real time from my captain's chair — do not just send me a report at the end.`
    for(const a of crew){try{await fetch('/api/agent-office/bridge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'job',agentId:a.id,agentName:a.name,cluster,job:a.task})})}catch{}}
    try{await navigator.clipboard.writeText(cmd)}catch{} setCopied(cmd); setAuthOpen(true)
  }
  async function sendJob(){
    if(!sel||!job.trim())return; setBusy(true); const text=job.trim(); setJob('')
    setAgents(p=>p.map(a=>a.id===sel.id?{...a,task:text,progress:8,log:[...a.log,'> job received: '+text.slice(0,38)]}:a))
    let reply=''
    if(byok.provider==='muse'){ await queueForMuse(sel,text); setAuthOpen(true); reply='Sent to Muse — approve in your Muse chat and watch my screen here live.' }
    else if(byok.apiKey&&byok.model){
      try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:`You are ${sel.name}, ${sel.role} in the ${sel.cluster} cluster. Do this job and report back short and plain:\n${text}`,...byok})})
        const d=await r.json(); reply=d.report||d.error||'No reply.'}catch(e){reply='Key call failed: '+(e as Error).message}
    } else reply='On it, Captain. (Demo mode — hook up Muse or add a key and I run for real.)'
    setAgents(p=>p.map(a=>a.id===sel.id?{...a,progress:64,log:[...a.log,'> '+reply.slice(0,44),'> working…']}:a)); setBusy(false)
  }
  const btn='px-3 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-sm font-semibold border border-slate-600'
  return <div className="fixed inset-0 bg-[#0b1220] text-slate-100 overflow-hidden select-none">
    <div ref={mountRef} className="absolute inset-0"/>
    <div className="absolute top-0 inset-x-0 z-20 flex flex-wrap items-center gap-2 px-3 py-2 bg-gradient-to-b from-black/70 to-transparent">
      <input value={officeName} onChange={e=>{setOfficeName(e.target.value);localStorage.setItem('officeName',e.target.value)}} title="Rename your office"
        className="bg-transparent text-lg font-extrabold tracking-wide outline-none border-b border-dashed border-sky-500/60 w-52"/>
      <span className="text-xs text-emerald-300 font-semibold">● {agents.length} agents · {Object.keys(live).length} live Muse screens</span>
      <div className="flex-1"/>
      <button className={btn} onClick={()=>apiRef.current?.goCaptain()}>👑 Sit in my office — all screens</button>
      <button className={btn} onClick={()=>setWall(true)}>🖥️ All computers</button>
      <button className={btn} onClick={()=>setAuthOpen(true)}>✦ {bridge.lastPush?'Muse connected ●':'Authorize Muse'}</button>
      <button className={btn} onClick={()=>setKeysOpen(true)}>🔑 Keys {byok.apiKey?'●':''}</button>
    </div>
    <div className="absolute left-3 top-16 z-20 hidden md:block space-y-2">
      {CLUSTERS.map(c=><div key={c.name} className="bg-black/55 rounded-xl p-2 border border-slate-700 w-44">
        <div className="flex items-center justify-between"><div className="text-xs font-bold" style={{color:c.color}}>{c.name.toUpperCase()}</div>
        <button onClick={()=>launchCluster(c.name)} className="text-[11px] font-bold px-2 py-0.5 rounded-full text-black" style={{background:c.color}}>▶ Launch cluster</button></div>
        {agents.filter(a=>a.cluster===c.name).map(a=><button key={a.id} onClick={()=>apiRef.current?.goAgent(a)} className="block w-full text-left text-sm py-0.5 hover:text-sky-300">{a.name} <span className="text-slate-400 text-xs">{a.progress}%</span></button>)}
      </div>)}
    </div>
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-black/60 rounded-full px-4 py-1.5 text-xs md:text-sm whitespace-nowrap">Walk: <b>W A S D</b> or click the floor · Click any agent to look in on their computer · Drag to look around · Scroll to zoom</div>
    <Joystick/>
    {sel&&<div className="absolute right-3 top-16 z-30 w-[min(640px,96vw)] bg-[#0d1a2b]/95 border border-slate-600 rounded-2xl p-4 shadow-2xl">
      <div className="flex items-start justify-between"><div><div className="text-xl font-extrabold" style={{color:sel.color}}>{sel.name}</div>
      <div className="text-xs text-slate-400">{sel.cluster} cluster · {sel.role}</div></div>
      <button className={btn} onClick={()=>setSelected(null)}>✕</button></div>
      <div className="mt-3 rounded-xl overflow-hidden border border-slate-500 bg-white shadow-xl">
        <div className="flex items-center gap-2 bg-[#1f2937] px-3 py-2">
          <span className="flex gap-1.5"><i className="w-3 h-3 rounded-full bg-red-500 inline-block"/><i className="w-3 h-3 rounded-full bg-amber-500 inline-block"/><i className="w-3 h-3 rounded-full bg-green-500 inline-block"/></span>
          <button className="text-slate-300 px-1" title="Reload screen" onClick={()=>setFrameKey(k=>k+1)}>↻</button>
          <form className="flex-1 flex" onSubmit={e=>{e.preventDefault();let u=screenUrl.trim();if(u&&!/^https?:\/\//.test(u))u='https://'+u;setScreenUrl(u);setAgents(prev=>prev.map(a=>a.id===sel.id?{...a,url:u}:a));setFrameKey(k=>k+1);setViewMode('browser')}}>
            <input value={screenUrl} onChange={e=>setScreenUrl(e.target.value)} className="flex-1 bg-[#374151] text-slate-100 text-sm rounded-full px-3 py-1 outline-none" aria-label="Agent browser address"/></form>
          <a href={screenUrl} target="_blank" rel="noreferrer" className="text-sky-300 text-sm font-semibold whitespace-nowrap">Open ↗</a>
        </div>
        <div className="flex gap-1 bg-slate-200 px-2 pt-1.5 text-xs font-semibold">
          <button onClick={()=>setViewMode('browser')} className={`px-3 py-1.5 rounded-t-lg ${viewMode==='browser'?'bg-white text-slate-900':'text-slate-600'}`}>🌐 {sel.app}</button>
          <button onClick={()=>setViewMode('muse')} className={`px-3 py-1.5 rounded-t-lg ${viewMode==='muse'?'bg-white text-slate-900':'text-slate-600'}`}>✦ Muse live screen {live[sel.id]?'●':'○'}</button>
          <span className="ml-auto py-1.5 text-slate-500">{sel.task}</span>
        </div>
        {viewMode==='muse'
          ? (live[sel.id]?.screenshot
            ? <img src={live[sel.id].screenshot} alt={`${sel.name}'s actual screen from Muse`} className="w-full h-[46vh] object-contain bg-black"/>
            : <div className="h-[46vh] bg-[#0b1220] text-slate-200 flex flex-col items-center justify-center gap-2 p-6 text-center"><div className="text-4xl">✦</div><div className="font-bold">No live Muse screen yet for {sel.name}</div><div className="text-sm text-slate-400">Launch the {sel.cluster} cluster or send {sel.name} a job via Muse — Muse pushes the actual browser screenshot here as it works. Not a text log.</div><button className="mt-1 px-4 py-2 rounded-xl bg-sky-600 font-bold" onClick={()=>launchCluster(sel.cluster)}>▶ Launch {sel.cluster} cluster</button></div>)
          : <iframe key={frameKey+screenUrl} src={screenUrl} title={`${sel.name}'s browser — ${sel.app}`} className="w-full h-[46vh] bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"/>}
        <div className="bg-slate-100 text-slate-500 text-[11px] px-3 py-1">Actual browser screen. Some sites (Meta, GitHub login pages) block embedding — use Open ↗ for those; Muse live screen shows the real screenshot when Muse is running {sel.name}.</div>
      </div>
      <div className="mt-2 h-2.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full transition-all" style={{width:sel.progress+'%',background:sel.color}}/></div>
      <div className="text-right text-xs text-slate-400">{sel.progress}%</div>
      <textarea value={job} onChange={e=>setJob(e.target.value)} rows={2} placeholder={`Give ${sel.name} a job…`} className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-2 outline-none"/>
      <button disabled={busy} onClick={sendJob} className="w-full mt-2 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold disabled:opacity-50">{busy?'Working…':byok.provider==='muse'?`Send to ${sel.name} via Muse`:byok.apiKey?`Send to ${sel.name} (your key)`:`Send to ${sel.name}`}</button>
    </div>}
    {wall&&<div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm p-4 overflow-auto">
      <div className="flex items-center justify-between max-w-6xl mx-auto"><h2 className="text-xl font-extrabold">👑 Captain's office — everybody's computers, real time</h2>
      <button className={btn} onClick={()=>setWall(false)}>✕ Back to the floor</button></div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 max-w-6xl mx-auto mt-3">
        {agents.map(a=><button key={a.id} onClick={()=>{setWall(false);apiRef.current?.goAgent(a)}} className="text-left bg-[#07131f] border rounded-xl p-3 hover:border-sky-400" style={{borderColor:a.color}}>
          <div className="font-bold" style={{color:a.color}}>{a.name} · {a.cluster}</div>
          <div className="text-sm text-slate-200 mt-1">{a.task}</div>
          {live[a.id]?.screenshot?<img src={live[a.id].screenshot} alt={`${a.name} live screen`} className="w-full h-28 object-cover object-top rounded-lg mt-2 border border-slate-600"/>
          :<div className="mt-2 rounded-lg overflow-hidden border border-slate-600"><div className="bg-[#1f2937] px-2 py-1 text-[11px] text-slate-300 truncate">🔒 {(live[a.id]?.url||a.url).replace('https://','')}</div><div className="h-20 flex items-center justify-center text-sm font-bold" style={{background:`linear-gradient(135deg,${a.color},#1d4ed8)`}}>{a.app}</div></div>}
          <div className="text-xs mt-1.5" style={{color:live[a.id]?'#34d399':'#94a3b8'}}>{live[a.id]?'● LIVE from Muse — watching in real time':'○ waiting for Muse — launch cluster'}</div>
          <div className="mt-2 h-2 bg-slate-800 rounded-full overflow-hidden"><div className="h-full" style={{width:a.progress+'%',background:a.color}}/></div>
          <div className="text-right text-xs text-slate-400">{a.progress}% — click to walk over</div></button>)}
      </div></div>}
    {authOpen&&<div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-2xl w-[min(480px,96vw)] shadow-2xl overflow-hidden">
        <div className="bg-[#0d1a2b] text-white px-6 py-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-violet-600 flex items-center justify-center text-xl font-black">✦</div>
          <div><div className="font-extrabold text-lg leading-tight">Authorize Muse</div><div className="text-xs text-slate-300">{officeName} wants to connect to your Muse</div></div></div>
        <div className="p-6">
          <div className="text-sm text-slate-600">Like authorizing GitHub — one approval, then Muse powers every agent with everything it knows about you and your businesses. Muse has <b>no API key</b> to paste, so this is the real hookup, not a fake key field.</div>
          <ul className="mt-4 space-y-2 text-sm">
            <li>✓ &nbsp;Run your Development, Marketing, Sales & Studio clusters</li>
            <li>✓ &nbsp;Use your Muse memory — BarCrawling.app, Encore, Icon, all of it</li>
            <li>✓ &nbsp;Push each agent's <b>actual screen</b> here live, in real time</li>
            <li>✓ &nbsp;You watch from your captain's chair — no waiting for reports</li>
          </ul>
          <div className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${bridge.lastPush?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-800'}`}>{bridge.lastPush?'● Muse is connected — live screens are flowing.':'○ Not connected yet — approve once below.'} {bridge.configured?'Bridge ready.':'Bridge token missing on server.'}</div>
          {copied&&<div className="mt-3"><div className="text-xs font-bold text-slate-500">COPIED — PASTE THIS IN YOUR MUSE CHAT TO APPROVE:</div>
            <textarea readOnly value={copied} rows={4} className="w-full mt-1 bg-slate-100 border border-slate-300 rounded-xl p-2 text-sm" onFocus={e=>e.target.select()}/></div>}
          <div className="flex gap-2 mt-5">
            <button className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold" onClick={async()=>{const cmd=copied||`Agent Office — I authorize Muse to power my office. Run my clusters (Development, Marketing, Sales, Studio) for real with your agents/browser and everything you know about my businesses, and push each agent's live screen (url + screenshot + progress) to my Agent Office bridge as you work so I can watch everybody in real time from my captain's chair.`;try{await navigator.clipboard.writeText(cmd)}catch{}setCopied(cmd)}}>Authorize Muse — copy approval</button>
            <button className="px-4 py-3 rounded-xl border border-slate-300 font-semibold" onClick={()=>setAuthOpen(false)}>Cancel</button>
          </div>
          <div className="text-xs text-slate-400 mt-3 text-center">Paste the approval in your Muse chat. That's the authorize click — Muse does the rest and screens go live here.</div>
        </div>
      </div></div>}
    {keysOpen&&<div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(430px,94vw)]">
        <h2 className="text-lg font-extrabold">🔑 Hook up your AI</h2>
        <p className="text-sm text-slate-400 mt-1">{byok.provider==='muse'?'Muse has no API key to paste — anybody selling you that field is faking it. Authorize Muse like GitHub: approve in your Muse chat, Muse runs your clusters with everything it knows about your businesses and pushes live screens back here.':'Bring your own key. It stays in this browser tab and is sent only to run your agent\'s job — never stored on the server.'}</p>
        {byok.provider==='muse'&&<button className="w-full mt-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold" onClick={()=>{setKeysOpen(false);setAuthOpen(true)}}>✦ Authorize Muse</button>}
        <label className="block text-xs mt-3 text-slate-400">Provider</label>
        <select value={byok.provider} onChange={e=>setByok({...byok,provider:e.target.value})} className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2">
          <option value="muse">✦ Muse — your Muse (Authorize, no key)</option><option value="openai">OpenAI</option><option value="anthropic">Anthropic (Claude)</option><option value="openrouter">OpenRouter</option><option value="custom">Custom OpenAI-compatible</option></select>
        <label className="block text-xs mt-3 text-slate-400">Model</label>
        <input value={byok.model} onChange={e=>setByok({...byok,model:e.target.value})} placeholder="e.g. gpt-4o-mini / claude-sonnet-4-5" className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2"/>
        {byok.provider==='custom'&&<><label className="block text-xs mt-3 text-slate-400">Base URL</label>
        <input value={byok.baseUrl} onChange={e=>setByok({...byok,baseUrl:e.target.value})} placeholder="https://…" className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2"/></>}
        <label className="block text-xs mt-3 text-slate-400">API key</label>
        <input type="password" value={byok.apiKey} onChange={e=>setByok({...byok,apiKey:e.target.value})} placeholder="sk-…" className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2"/>
        <div className="flex gap-2 mt-4">
          <button className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold" onClick={()=>{sessionStorage.setItem('byok',JSON.stringify(byok));setKeysOpen(false)}}>Save & hook up</button>
          <button className={btn} onClick={()=>setKeysOpen(false)}>Close</button></div>
      </div></div>}
  </div>
}
function Joystick(){
  const ref=useRef<HTMLDivElement>(null)
  const handle=(e:React.PointerEvent)=>{const r=ref.current!.getBoundingClientRect();const x=((e.clientX-r.left)/r.width)*2-1,y=((e.clientY-r.top)/r.height)*2-1
    ;(window as any).__joy?.(Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y)))}
  return <div ref={ref} onPointerDown={handle} onPointerMove={e=>e.buttons&&handle(e)} onPointerUp={()=>(window as any).__joy?.(0,0)} onPointerLeave={()=>(window as any).__joy?.(0,0)}
    className="absolute bottom-14 left-4 z-20 w-28 h-28 rounded-full bg-white/10 border border-white/30 md:hidden touch-none flex items-center justify-center text-2xl">🕹️</div>
}
