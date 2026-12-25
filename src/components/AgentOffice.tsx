'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

type Agent = { id:string; name:string; cluster:string; role:string; task:string; color:string; progress:number; log:string[]; x:number; z:number }
const CLUSTERS = [
  { name:'Development', color:'#38bdf8', x:-13, z:-2 },
  { name:'Marketing', color:'#f472b6', x:13, z:-2 },
  { name:'Sales', color:'#fbbf24', x:-13, z:8.5 },
  { name:'Studio', color:'#a78bfa', x:13, z:8.5 },
]
const SEED: Omit<Agent,'x'|'z'>[] = [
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
function placeAgents(): Agent[] {
  return SEED.map((a,i)=>{
    const c = CLUSTERS.find(k=>k.name===a.cluster)!; const slot = i%3
    return { ...a, x:c.x + (slot-1)*4.2, z:c.z }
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
  const [byok,setByok] = useState({provider:'openai',model:'',apiKey:'',baseUrl:''})
  const apiRef = useRef<{goAgent:(a:Agent)=>void; goCaptain:()=>void; rename:(n:string)=>void}|null>(null)

  useEffect(()=>{ const n=localStorage.getItem('officeName'); if(n) setOfficeName(n)
    const k=sessionStorage.getItem('byok'); if(k) try{setByok(JSON.parse(k))}catch{} },[])
  useEffect(()=>{ apiRef.current?.rename(officeName) },[officeName])
  // agents keep working
  useEffect(()=>{ const t=setInterval(()=>setAgents(prev=>prev.map(a=>({...a,progress:a.progress>=97?20:a.progress+Math.ceil(Math.random()*3)}))),4000); return ()=>clearInterval(t) },[])

  useEffect(()=>{
    const mount=mountRef.current!; const scene=new THREE.Scene(); scene.background=new THREE.Color('#0b1220'); scene.fog=new THREE.Fog('#0b1220',55,110)
    const camera=new THREE.PerspectiveCamera(50,mount.clientWidth/mount.clientHeight,.1,200)
    const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setSize(mount.clientWidth,mount.clientHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xdbeafe,0x1e293b,1.15))
    const sun=new THREE.DirectionalLight(0xffffff,2.2); sun.position.set(18,30,14); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-30;sun.shadow.camera.right=30;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30; scene.add(sun)
    const mat=(c:string,r=.85)=>new THREE.MeshStandardMaterial({color:c,roughness:r})
    const box=(w:number,h:number,d:number,c:string,x=0,y=0,z=0,parent:THREE.Object3D=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
    // floor + rugs
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(46,32),mat('#16202e',.95)); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; floor.name='floor'; scene.add(floor)
    const grid=new THREE.GridHelper(46,46,0x24344a,0x1b293c); grid.position.y=.02; scene.add(grid)
    CLUSTERS.forEach(c=>{ const rug=new THREE.Mesh(new THREE.PlaneGeometry(14,7),new THREE.MeshStandardMaterial({color:c.color,transparent:true,opacity:.13,roughness:1})); rug.rotation.x=-Math.PI/2; rug.position.set(c.x,.03,c.z+.4); rug.receiveShadow=true; scene.add(rug) })
    // walls: north full (captain office back), sides low, glass front of captain office
    box(46,7,.4,'#1c2a3d',0,3.5,-16); box(.4,3,32,'#1c2a3d',-23,1.5,0); box(.4,3,32,'#1c2a3d',23,1.5,0); box(46,1.2,.4,'#1c2a3d',0,.6,16)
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
      const g=s.cv.getContext('2d')!; g.fillStyle='#07131f';g.fillRect(0,0,512,320); g.fillStyle=a.color;g.fillRect(0,0,512,44)
      g.fillStyle='#04121f';g.font='bold 24px system-ui';g.fillText(`${a.name} · ${a.cluster}`,16,30)
      g.fillStyle='#e2e8f0';g.font='20px system-ui'; wrap(g,a.task,16,78,480,26)
      g.font='18px monospace';g.fillStyle='#7dd3fc'; a.log.slice(-4).forEach((l,i)=>g.fillText(l.slice(0,46),16,168+i*28))
      g.fillStyle='#1e293b';g.fillRect(16,284,480,18);g.fillStyle=a.color;g.fillRect(16,284,480*a.progress/100,18)
      g.fillStyle='#e2e8f0';g.font='bold 17px system-ui';g.fillText(a.progress+'%',462,268)
      if(tick%2===0){g.fillStyle='#f8fafc';g.fillRect(16,250,10,18)} s.tex.needsUpdate=true; return s.tex}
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
  async function sendJob(){
    if(!sel||!job.trim())return; setBusy(true); const text=job.trim(); setJob('')
    setAgents(p=>p.map(a=>a.id===sel.id?{...a,task:text,progress:8,log:[...a.log,'> job received: '+text.slice(0,38)]}:a))
    let reply=''
    if(byok.apiKey&&byok.model){
      try{const r=await fetch('/api/agent-office',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:`You are ${sel.name}, ${sel.role} in the ${sel.cluster} cluster. Do this job and report back short and plain:\n${text}`,...byok})})
        const d=await r.json(); reply=d.report||d.error||'No reply.'}catch(e){reply='Key call failed: '+(e as Error).message}
    } else reply='On it, Captain. (Demo mode — add your key in Keys and I run on your AI for real.)'
    setAgents(p=>p.map(a=>a.id===sel.id?{...a,progress:64,log:[...a.log,'> '+reply.slice(0,44),'> working…']}:a)); setBusy(false)
  }
  const btn='px-3 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-sm font-semibold border border-slate-600'
  return <div className="fixed inset-0 bg-[#0b1220] text-slate-100 overflow-hidden select-none">
    <div ref={mountRef} className="absolute inset-0"/>
    <div className="absolute top-0 inset-x-0 z-20 flex flex-wrap items-center gap-2 px-3 py-2 bg-gradient-to-b from-black/70 to-transparent">
      <input value={officeName} onChange={e=>{setOfficeName(e.target.value);localStorage.setItem('officeName',e.target.value)}} title="Rename your office"
        className="bg-transparent text-lg font-extrabold tracking-wide outline-none border-b border-dashed border-sky-500/60 w-52"/>
      <span className="text-xs text-emerald-300 font-semibold">● {agents.length} agents working</span>
      <div className="flex-1"/>
      <button className={btn} onClick={()=>apiRef.current?.goCaptain()}>👑 Sit in my office — all screens</button>
      <button className={btn} onClick={()=>setWall(true)}>🖥️ All computers</button>
      <button className={btn} onClick={()=>setKeysOpen(true)}>🔑 Keys {byok.apiKey?'●':''}</button>
    </div>
    <div className="absolute left-3 top-16 z-20 hidden md:block space-y-2">
      {CLUSTERS.map(c=><div key={c.name} className="bg-black/55 rounded-xl p-2 border border-slate-700 w-44">
        <div className="text-xs font-bold" style={{color:c.color}}>{c.name.toUpperCase()} CLUSTER</div>
        {agents.filter(a=>a.cluster===c.name).map(a=><button key={a.id} onClick={()=>apiRef.current?.goAgent(a)} className="block w-full text-left text-sm py-0.5 hover:text-sky-300">{a.name} <span className="text-slate-400 text-xs">{a.progress}%</span></button>)}
      </div>)}
    </div>
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-black/60 rounded-full px-4 py-1.5 text-xs md:text-sm whitespace-nowrap">Walk: <b>W A S D</b> or click the floor · Click any agent to look in on their computer · Drag to look around · Scroll to zoom</div>
    <Joystick/>
    {sel&&<div className="absolute right-3 top-16 z-30 w-[min(380px,92vw)] bg-[#0d1a2b]/95 border border-slate-600 rounded-2xl p-4 shadow-2xl">
      <div className="flex items-start justify-between"><div><div className="text-xl font-extrabold" style={{color:sel.color}}>{sel.name}</div>
      <div className="text-xs text-slate-400">{sel.cluster} cluster · {sel.role}</div></div>
      <button className={btn} onClick={()=>setSelected(null)}>✕</button></div>
      <div className="mt-3 bg-black rounded-xl p-3 font-mono text-[13px] leading-6 text-sky-200 min-h-36">
        <div className="text-slate-100 font-sans font-semibold">{sel.task}</div>
        {sel.log.slice(-5).map((l,i)=><div key={i}>{l}</div>)}
      </div>
      <div className="mt-2 h-2.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full transition-all" style={{width:sel.progress+'%',background:sel.color}}/></div>
      <div className="text-right text-xs text-slate-400">{sel.progress}%</div>
      <textarea value={job} onChange={e=>setJob(e.target.value)} rows={2} placeholder={`Give ${sel.name} a job…`} className="w-full mt-1 bg-slate-900 border border-slate-600 rounded-xl p-2 outline-none"/>
      <button disabled={busy} onClick={sendJob} className="w-full mt-2 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold disabled:opacity-50">{busy?'Working…':byok.apiKey?`Send to ${sel.name} (your key)`:`Send to ${sel.name}`}</button>
    </div>}
    {wall&&<div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm p-4 overflow-auto">
      <div className="flex items-center justify-between max-w-6xl mx-auto"><h2 className="text-xl font-extrabold">👑 Captain's office — everybody's computers</h2>
      <button className={btn} onClick={()=>setWall(false)}>✕ Back to the floor</button></div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 max-w-6xl mx-auto mt-3">
        {agents.map(a=><button key={a.id} onClick={()=>{setWall(false);apiRef.current?.goAgent(a)}} className="text-left bg-[#07131f] border rounded-xl p-3 hover:border-sky-400" style={{borderColor:a.color}}>
          <div className="font-bold" style={{color:a.color}}>{a.name} · {a.cluster}</div>
          <div className="text-sm text-slate-200 mt-1">{a.task}</div>
          <div className="font-mono text-xs text-sky-300 mt-2">{a.log[a.log.length-1]}</div>
          <div className="mt-2 h-2 bg-slate-800 rounded-full overflow-hidden"><div className="h-full" style={{width:a.progress+'%',background:a.color}}/></div>
          <div className="text-right text-xs text-slate-400">{a.progress}% — click to walk over</div></button>)}
      </div></div>}
    {keysOpen&&<div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#0d1a2b] border border-slate-600 rounded-2xl p-5 w-[min(430px,94vw)]">
        <h2 className="text-lg font-extrabold">🔑 Hook up your AI</h2>
        <p className="text-sm text-slate-400 mt-1">Bring your own key. It stays in this browser tab and is sent only to run your agent's job — never stored on the server.</p>
        <label className="block text-xs mt-3 text-slate-400">Provider</label>
        <select value={byok.provider} onChange={e=>setByok({...byok,provider:e.target.value})} className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2">
          <option value="openai">OpenAI</option><option value="anthropic">Anthropic (Claude)</option><option value="openrouter">OpenRouter</option><option value="custom">Custom OpenAI-compatible</option></select>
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
