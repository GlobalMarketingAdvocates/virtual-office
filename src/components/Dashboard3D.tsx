'use client'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type DashAgent={id:string;name:string;team:string;status:string;progress:number;color:string}
type Props={agents:DashAgent[];selected:string|null;onSelect:(d:string|null)=>void;onOtto:()=>void}

// Department floor — a real 3D scene, not flat tiles: raised department
// plates with orange desks, glowing monitors, seated OTTO-style robots,
// plants, glass partitions, a glass back wall with the city behind it,
// and the circular HQ hub in the middle. Click a department to fly in.
const DEPTS=[
  {name:'Design',icon:'◆',x:-12.4,z:-9.4,screen:'design',agents:['Canvas'],extra:1},
  {name:'Development',icon:'</>',x:0,z:-9.4,screen:'code',agents:['Nova','Forge'],extra:1},
  {name:'Marketing',icon:'◎',x:12.4,z:-9.4,screen:'chart',agents:['Blaze','Echo','Scout'],extra:0},
  {name:'Sales',icon:'⬡',x:-12.4,z:0,screen:'chart',agents:['Closer','Envoy'],extra:1},
  {name:'HQ',icon:'⬢',x:0,z:0,screen:'hub',agents:[],extra:0},
  {name:'Studio',icon:'▣',x:12.4,z:0,screen:'video',agents:['Reel','Quill'],extra:1},
  {name:'Library',icon:'▤',x:-12.4,z:9.4,screen:'books',agents:[],extra:2},
  {name:'Product',icon:'⬣',x:0,z:9.4,screen:'design',agents:['Pixel'],extra:2},
  {name:'Finance',icon:'◈',x:12.4,z:9.4,screen:'finance',agents:['Ledger'],extra:2},
]
const PW=11.4,PD=8.4 // plate width/depth

function canvasTex(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  draw(cv.getContext('2d')!)
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t
}
function screenTex(kind:string,seed:number){
  return canvasTex(256,160,c=>{
    const hues:Record<string,string[]>={code:['#0b1226','#38bdf8','#a78bfa','#34d399','#f472b6'],chart:['#0d1026','#f472b6','#38bdf8','#fbbf24','#34d399'],design:['#120e2a','#c084fc','#22d3ee','#fb923c','#f472b6'],video:['#0c0a24','#a78bfa','#f472b6','#38bdf8','#fbbf24'],finance:['#0a1420','#34d399','#38bdf8','#fbbf24','#f87171'],books:['#141126','#fbbf24','#38bdf8','#f472b6','#34d399'],hub:['#0a1230','#22d3ee','#a78bfa','#fb923c','#34d399']}
    const [bg,...cols]=hues[kind]||hues.code
    c.fillStyle=bg;c.fillRect(0,0,256,160)
    c.fillStyle='rgba(255,255,255,.08)';c.fillRect(0,0,256,18)
    cols.forEach((col,i)=>{c.fillStyle=col;c.beginPath();c.arc(12+i*14,9,3.5,0,7);c.fill()})
    let s=seed*997+13;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647}
    if(kind==='code'){for(let r=0;r<11;r++){let x=12+rnd()*36;const y=32+r*11;while(x<225){const w=14+rnd()*52;c.fillStyle=cols[Math.floor(rnd()*cols.length)];c.globalAlpha=.55+rnd()*.45;c.fillRect(x,y,w,5);x+=w+9}}c.globalAlpha=1}
    else if(kind==='chart'||kind==='finance'){c.strokeStyle='rgba(255,255,255,.14)';for(let i=0;i<4;i++){c.beginPath();c.moveTo(14,40+i*30);c.lineTo(242,40+i*30);c.stroke()}
      for(let i=0;i<7;i++){const bh=26+rnd()*78;c.fillStyle=cols[i%cols.length];c.globalAlpha=.85;c.fillRect(24+i*31,146-bh,19,bh)}c.globalAlpha=1
      c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();for(let i=0;i<8;i++){const x=20+i*31,y=118-rnd()*72;i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
    else if(kind==='video'){const g=c.createLinearGradient(0,18,256,112);g.addColorStop(0,'#312e81');g.addColorStop(.55,'#7c3aed');g.addColorStop(1,'#0ea5e9');c.fillStyle=g;c.fillRect(10,24,236,86)
      c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.moveTo(118,50);c.lineTo(118,84);c.lineTo(148,67);c.fill()
      for(let i=0;i<4;i++){c.fillStyle=cols[i%cols.length];c.fillRect(10,118+i*10,236*(0.35+rnd()*0.6),6)}}
    else if(kind==='books'){for(let r=0;r<3;r++)for(let i=0;i<12;i++){c.fillStyle=cols[Math.floor(rnd()*cols.length)];c.globalAlpha=.75+rnd()*.25;c.fillRect(14+i*20,30+r*42,13,32)}c.globalAlpha=1}
    else{const g=c.createRadialGradient(128,84,8,128,84,110);g.addColorStop(0,'rgba(34,211,238,.85)');g.addColorStop(.5,'rgba(124,58,237,.55)');g.addColorStop(1,'rgba(2,6,23,0)');c.fillStyle=g;c.fillRect(0,18,256,142)
      c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=2;c.beginPath();c.arc(128,84,34,0,7);c.stroke();c.beginPath();c.arc(128,84,52,0,7);c.globalAlpha=.4;c.stroke();c.globalAlpha=1
      for(let i=0;i<5;i++){c.fillStyle=cols[i%cols.length];c.beginPath();c.arc(34+rnd()*188,34+rnd()*104,4+rnd()*5,0,7);c.fill()}}
  })
}

export default function Dashboard3D({agents,selected,onSelect,onOtto}:Props){
  const mountRef=useRef<HTMLDivElement>(null)
  const stateRef=useRef({selected,onSelect,onOtto,agents})
  stateRef.current={selected,onSelect,onOtto,agents}
  const dotsRef=useRef<Map<string,THREE.Mesh>>(new Map())

  // live status dots without rebuilding the scene
  useEffect(()=>{
    const col=(s:string)=>s==='working'?'#34d399':s==='queued'?'#fbbf24':s==='done'?'#38bdf8':'#94a3b8'
    agents.forEach(a=>{const d=dotsRef.current.get(a.name);if(d)(d.material as THREE.MeshBasicMaterial).color.set(col(a.status))})
  },[agents])

  useEffect(()=>{
    const mount=mountRef.current;if(!mount)return
    let renderer:THREE.WebGLRenderer
    try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}
    catch{mount.innerHTML='<div style="color:#cbd5e1;padding:24px;font-weight:700">3D dashboard needs WebGL — enable hardware acceleration, then refresh.</div>';return}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12
    renderer.outputColorSpace=THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:grab'
    const scene=new THREE.Scene();scene.background=new THREE.Color('#0a1030')
    scene.fog=new THREE.Fog('#0a1030',70,150)
    const camera=new THREE.PerspectiveCamera(42,1,.1,300)
    const pmrem=new THREE.PMREMGenerator(renderer)
    scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.5

    scene.add(new THREE.HemisphereLight(0xdbeafe,0x2a2150,.85))
    const sun=new THREE.DirectionalLight(0xfff1dd,2.1);sun.position.set(18,34,20);sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=.03
    Object.assign(sun.shadow.camera,{left:-30,right:30,top:26,bottom:-26,far:90});scene.add(sun)
    const glow=new THREE.PointLight(0x7c6cff,900,90,1.9);glow.position.set(0,16,6);scene.add(glow)
    const warm=new THREE.PointLight(0xffb36b,420,70,1.9);warm.position.set(-16,10,14);scene.add(warm)

    const M={
      white:new THREE.MeshPhysicalMaterial({color:'#f4f7fb',roughness:.2,clearcoat:.85,clearcoatRoughness:.18,envMapIntensity:1}),
      teal:new THREE.MeshPhysicalMaterial({color:'#0e9db5',roughness:.3,clearcoat:.7,envMapIntensity:.9}),
      orange:new THREE.MeshPhysicalMaterial({color:'#f97316',roughness:.34,clearcoat:.55,envMapIntensity:.85}),
      dark:new THREE.MeshPhysicalMaterial({color:'#050b16',roughness:.12,clearcoat:1,envMapIntensity:1.15}),
      deskTop:new THREE.MeshPhysicalMaterial({color:'#e8710a',roughness:.38,clearcoat:.5,envMapIntensity:.8}),
      deskSide:new THREE.MeshStandardMaterial({color:'#7c3a10',roughness:.7}),
      chair:new THREE.MeshStandardMaterial({color:'#c2410c',roughness:.65}),
      metal:new THREE.MeshStandardMaterial({color:'#1e293b',roughness:.4,metalness:.6}),
      glass:new THREE.MeshPhysicalMaterial({color:'#7dd3fc',transparent:true,opacity:.14,roughness:.06,metalness:0,envMapIntensity:1.2,side:THREE.DoubleSide,depthWrite:false}),
      leaf:new THREE.MeshStandardMaterial({color:'#2f9e5f',roughness:.85}),
      leaf2:new THREE.MeshStandardMaterial({color:'#57c785',roughness:.85}),
      pot:new THREE.MeshStandardMaterial({color:'#e8e2d6',roughness:.6}),
    }
    const box=(w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0,parent:THREE.Object3D=scene)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
    const rbox=(w:number,h:number,d:number,r:number,m:THREE.Material,x=0,y=0,z=0,parent:THREE.Object3D=scene)=>{
      const mesh=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,4,r),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}

    // ---- sky, city, glass back wall ----
    const sky=new THREE.Mesh(new THREE.PlaneGeometry(260,90),new THREE.ShaderMaterial({depthWrite:false,fog:false,
      uniforms:{},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 vUv;void main(){vec3 top=vec3(.02,.05,.22);vec3 mid=vec3(.10,.16,.48);vec3 low=vec3(.36,.22,.62);vec3 c=vUv.y>.55?mix(mid,top,(vUv.y-.55)/.45):mix(low,mid,vUv.y/.55);gl_FragColor=vec4(c,1.);}'}))
    sky.position.set(0,26,-58);scene.add(sky)
    const winTex=canvasTex(128,256,c=>{c.fillStyle='#0d1533';c.fillRect(0,0,128,256)
      for(let y=8;y<248;y+=14)for(let x=8;x<120;x+=13){if(Math.random()>.42){c.fillStyle=Math.random()>.3?'rgba(255,196,110,.95)':'rgba(150,220,255,.95)';c.fillRect(x,y,7,9)}}})
    const cityM=new THREE.MeshBasicMaterial({map:winTex})
    for(let i=0;i<46;i++){const w=3+Math.random()*5,h=7+Math.random()*22
      const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),cityM)
      b.position.set(-62+i*2.75+(Math.random()-.5)*1.6,h/2-2,-34-Math.random()*14);scene.add(b)}
    // stars
    {const n=420,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*180;pos[i*3+1]=16+Math.random()*44;pos[i*3+2]=-52}
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3))
     scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:'#cfe8ff',size:.16,fog:false})))}
    // building floor + glass walls
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,64),new THREE.MeshStandardMaterial({color:'#171d4d',roughness:.32,metalness:.25,envMapIntensity:.7}))
    ground.rotation.x=-Math.PI/2;ground.position.y=-.56;ground.receiveShadow=true;scene.add(ground)
    const glassWall=(w:number,h:number,x:number,y:number,z:number,ry=0)=>{
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g)
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),M.glass);g.add(pane)
      const mull=new THREE.MeshStandardMaterial({color:'#0f1c3f',roughness:.35,metalness:.7})
      for(let i=0;i<=Math.round(w/4.6);i++)box(.16,h,.16,mull,-w/2+i*4.6,0,0,g)
      box(w,.22,.22,mull,0,h/2,0,g);box(w,.3,.3,mull,0,-h/2,0,g)
      const strip=new THREE.Mesh(new THREE.BoxGeometry(w,.07,.07),new THREE.MeshBasicMaterial({color:'#22d3ee'}));strip.position.y=h/2-.35;g.add(strip)
      return g}
    glassWall(46,13,0,5.9,-15.6)
    glassWall(34,13,-21.5,5.9,0,Math.PI/2)
    glassWall(34,13,21.5,5.9,0,-Math.PI/2)

    // ---- robot (same OTTO robot as the landing page) ----
    const anims:{g:THREE.Group;head:THREE.Group;arms:THREE.Group[];phase:number;seated:boolean}[]=[]
    const robot=(seated:boolean,accent='#22d3ee')=>{
      const g=new THREE.Group();const hipY=seated?.92:.98
      rbox(.66,.72,.52,.17,M.teal,0,hipY+.36,0,g)
      rbox(.46,.42,.07,.1,M.white,0,hipY+.44,.27,g)
      const light=new THREE.Mesh(new THREE.BoxGeometry(.17,.05,.03),new THREE.MeshBasicMaterial({color:'#22d3ee'}));light.position.set(0,hipY+.52,.32);g.add(light)
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.04,10,8),new THREE.MeshBasicMaterial({color:accent}));dot.position.set(0,hipY+.3,.32);g.add(dot)
      const headG=new THREE.Group();headG.position.y=hipY+1.08;g.add(headG)
      rbox(.86,.76,.72,.21,M.white,0,0,0,headG)
      rbox(.66,.5,.06,.15,M.dark,0,.01,.36,headG)
      ;[-1,1].forEach(sd=>{
        const eye=new THREE.Mesh(new THREE.TorusGeometry(.078,.028,8,20,Math.PI*1.45),new THREE.MeshBasicMaterial({color:'#22e6ee'}))
        eye.position.set(.165*sd,.04,.4);eye.rotation.z=sd>0?2.5:2.9;headG.add(eye)
        const pupil=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),new THREE.MeshBasicMaterial({color:'#d9fbff'}));pupil.position.set(.165*sd+.02,.07,.41);headG.add(pupil)
        const cheek=new THREE.Mesh(new THREE.TorusGeometry(.052,.015,6,14,Math.PI),new THREE.MeshBasicMaterial({color:'#22e6ee'}))
        cheek.position.set(.175*sd,-.15,.4);cheek.rotation.z=Math.PI;headG.add(cheek)
        const ear=new THREE.Mesh(new THREE.CylinderGeometry(.145,.145,.1,20),M.orange);ear.rotation.z=Math.PI/2;ear.position.set(.47*sd,0,0);ear.castShadow=true;headG.add(ear)
        const ring=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.12,20),M.white);ring.rotation.z=Math.PI/2;ring.position.set(.47*sd,0,0);headG.add(ring)})
      const stem=new THREE.Mesh(new THREE.CylinderGeometry(.03,.045,.16,10),M.orange);stem.position.set(.14,.44,0);headG.add(stem)
      const tip=new THREE.Mesh(new THREE.SphereGeometry(.078,14,12),M.orange);tip.position.set(.14,.58,0);tip.castShadow=true;headG.add(tip)
      const arms:THREE.Group[]=[]
      ;[-1,1].forEach(sd=>{
        const sh=new THREE.Mesh(new THREE.SphereGeometry(.155,16,12),M.white);sh.position.set(.41*sd,hipY+.62,0);g.add(sh)
        const armG=new THREE.Group();armG.position.set(.43*sd,hipY+.6,0);g.add(armG);arms.push(armG)
        const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.28,5,12),M.white);upper.position.y=-.2;upper.castShadow=true;armG.add(upper)
        const foreG=new THREE.Group();foreG.position.y=-.42;armG.add(foreG);arms.push(foreG)
        const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.24,5,12),M.white);fore.position.y=-.16;fore.castShadow=true;foreG.add(fore)
        const hand=new THREE.Mesh(new THREE.SphereGeometry(.11,14,12),M.orange);hand.scale.set(1,1.15,1);hand.position.set(0,-.4,.03);hand.castShadow=true;foreG.add(hand)
        if(seated){armG.rotation.x=-.62;foreG.rotation.x=-.72}else{armG.rotation.z=sd*.16;foreG.rotation.x=-.18}
        const legG=new THREE.Group();legG.position.set(.19*sd,hipY-.02,0);g.add(legG)
        const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.3,5,12),M.teal);thigh.position.y=-.24;thigh.castShadow=true;legG.add(thigh)
        const shinG=new THREE.Group();shinG.position.y=-.5;legG.add(shinG)
        const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.28,5,12),M.teal);shin.position.y=-.22;shin.castShadow=true;shinG.add(shin)
        rbox(.22,.13,.38,.06,M.white,0,-.46,.07,shinG)
        if(seated){legG.rotation.x=-1.42;shinG.rotation.x=1.38}
      })
      anims.push({g,head:headG,arms,phase:Math.random()*6.28,seated})
      return g
    }
    const plant=(x:number,z:number,parent:THREE.Object3D,s=1)=>{
      const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);parent.add(g)
      const pot=new THREE.Mesh(new THREE.CylinderGeometry(.3,.23,.5,14),M.pot);pot.position.y=.25;pot.castShadow=true;g.add(pot)
      for(let i=0;i<7;i++){const a=i/7*Math.PI*2
        const leaf=new THREE.Mesh(new THREE.ConeGeometry(.13,1.05,7),i%2?M.leaf2:M.leaf)
        leaf.position.set(Math.cos(a)*.22,.95,Math.sin(a)*.22);leaf.rotation.set(Math.sin(a)*.55,0,-Math.cos(a)*.55);leaf.castShadow=true;g.add(leaf)}
      const top=new THREE.Mesh(new THREE.SphereGeometry(.34,14,12),M.leaf2);top.position.y=1.28;top.scale.y=.85;top.castShadow=true;g.add(top)
    }
    const screenMats:Record<string,THREE.MeshBasicMaterial[]>={}
    const monitor=(parent:THREE.Object3D,x:number,y:number,z:number,kind:string,seed:number,ry=0,w=1.55)=>{
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g)
      rbox(w,w*.62,.07,.03,M.dark,0,0,0,g)
      const mat=new THREE.MeshBasicMaterial({map:screenTex(kind,seed)})
      ;(screenMats[kind]??=[]).push(mat)
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(w-.12,w*.62-.12),mat);scr.position.z=.045;g.add(scr)
      box(.09,.5,.09,M.metal,0,-w*.31-.22,-.04,g);box(.55,.05,.34,M.metal,0,-w*.31-.46,0,g)
      return g
    }
    // one workstation: orange desk, monitor(s), keyboard, chair, seated robot
    const workstation=(parent:THREE.Object3D,x:number,z:number,kind:string,seed:number,agentName:string|null,accent:string)=>{
      const g=new THREE.Group();g.position.set(x,0,z);parent.add(g)
      rbox(2.7,.16,1.35,.05,M.deskTop,0,1.06,0,g)
      box(.14,1.0,1.15,M.deskSide,-1.22,.52,0,g);box(.14,1.0,1.15,M.deskSide,1.22,.52,0,g)
      box(2.3,.5,.08,M.deskSide,0,.72,-.56,g)
      monitor(g,-.28,1.78,-.34,kind,seed,.1)
      if(seed%2===0)monitor(g,.92,1.7,-.3,kind,seed+40,-.42,1.05)
      rbox(1.05,.05,.36,.02,M.metal,-.15,1.17,.28,g) // keyboard
      const mug=new THREE.Mesh(new THREE.CylinderGeometry(.09,.08,.2,12),M.orange);mug.position.set(1.05,1.24,.32);mug.castShadow=true;g.add(mug)
      // chair behind the robot
      const ch=new THREE.Group();ch.position.set(0,0,-1.72);g.add(ch)
      rbox(.95,.14,.9,.06,M.chair,0,.78,0,ch);rbox(.95,1.15,.13,.06,M.chair,0,1.45,-.42,ch)
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.72,10),M.metal);post.position.y=.4;ch.add(post)
      for(let i=0;i<5;i++){const a=i/5*Math.PI*2;box(.5,.06,.1,M.metal,Math.cos(a)*.3,.06,Math.sin(a)*.3,ch).rotation.y=-a}
      const bot=robot(true,accent);bot.position.set(0,.06,-1.18);bot.scale.setScalar(.92);g.add(bot)
      if(agentName){
        const a=stateRef.current.agents.find(x=>x.name===agentName)
        const col=a?.status==='working'?'#34d399':a?.status==='queued'?'#fbbf24':'#94a3b8'
        const d=new THREE.Mesh(new THREE.SphereGeometry(.11,12,10),new THREE.MeshBasicMaterial({color:col}))
        d.position.set(0,3.15,-1.18);g.add(d);dotsRef.current.set(agentName,d)
        const plate=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(256,64,c=>{
          c.fillStyle='rgba(6,10,28,.88)';c.beginPath();c.roundRect(28,8,200,48,24);c.fill()
          c.strokeStyle=accent;c.lineWidth=3;c.stroke()
          c.fillStyle='#fff';c.font='800 27px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(agentName,128,33)}),transparent:true,depthWrite:false}))
        plate.scale.set(1.7,.43,1);plate.position.set(0,3.62,-1.18);g.add(plate)
      }
      g.traverse(o=>{o.userData.dept=parent.userData.dept})
      return g
    }

    const plateTex=canvasTex(256,256,c=>{
      c.fillStyle='#3a3578';c.fillRect(0,0,256,256)
      for(let i=0;i<8;i++){c.fillStyle=i%2?'rgba(255,255,255,.045)':'rgba(0,0,0,.07)';c.fillRect(0,i*32,256,32)}
      c.strokeStyle='rgba(140,150,255,.20)';c.lineWidth=2
      for(let i=0;i<=4;i++){c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64,256);c.stroke();c.beginPath();c.moveTo(0,i*64);c.lineTo(256,i*64);c.stroke()}})
    plateTex.wrapS=plateTex.wrapT=THREE.RepeatWrapping;plateTex.repeat.set(2,1.5)
    const edgeMats=new Map<string,THREE.MeshBasicMaterial>()
    const clickables:THREE.Object3D[]=[]

    const spinners:THREE.Object3D[]=[]
    let ottoGroup:THREE.Group|null=null
    DEPTS.forEach((d,di)=>{
      const g=new THREE.Group();g.position.set(d.x,0,d.z);g.userData.dept=d.name;scene.add(g)
      const slab=new THREE.Mesh(new RoundedBoxGeometry(PW,.55,PD,3,.12),
        [new THREE.MeshStandardMaterial({color:'#241f5c',roughness:.5}),new THREE.MeshStandardMaterial({color:'#241f5c',roughness:.5}),
         new THREE.MeshStandardMaterial({map:plateTex,roughness:.42,metalness:.12,envMapIntensity:.55}),
         new THREE.MeshStandardMaterial({color:'#171243',roughness:.6}),
         new THREE.MeshStandardMaterial({color:'#241f5c',roughness:.5}),new THREE.MeshStandardMaterial({color:'#241f5c',roughness:.5})])
      slab.position.y=-.28;slab.receiveShadow=true;slab.castShadow=true;g.add(slab)
      // glowing edge trim
      const edgeM=new THREE.MeshBasicMaterial({color:'#6366f1'});edgeMats.set(d.name,edgeM)
      ;[[PW,.09,0,PD/2],[PW,.09,0,-PD/2]].forEach(([w,dep,x,z])=>{const e=new THREE.Mesh(new THREE.BoxGeometry(w,.09,dep),edgeM);e.position.set(x,.02,z);g.add(e)})
      ;[[-PW/2],[PW/2]].forEach(([x])=>{const e=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,PD),edgeM);e.position.set(x,.02,0);g.add(e)})
      // glass partition along the back of the plate
      const gp=new THREE.Mesh(new THREE.PlaneGeometry(PW-.6,1.7),M.glass);gp.position.set(0,.85,-PD/2+.25);g.add(gp)
      const rail=new THREE.Mesh(new THREE.BoxGeometry(PW-.6,.07,.07),new THREE.MeshBasicMaterial({color:'#38bdf8'}));rail.position.set(0,1.72,-PD/2+.25);g.add(rail)
      for(let i=0;i<5;i++)box(.09,1.7,.09,M.metal,-PW/2+.8+i*(PW-1.6)/4,.85,-PD/2+.25,g)

      if(d.name==='HQ'){
        const disc=new THREE.Mesh(new THREE.CylinderGeometry(4.35,4.6,.5,48),new THREE.MeshStandardMaterial({color:'#2b2770',roughness:.35,metalness:.3,envMapIntensity:.7}))
        disc.position.y=.25;disc.receiveShadow=true;disc.castShadow=true;g.add(disc)
        ;[4.35,3.5,2.6].forEach((r,i)=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.055,10,72),
          new THREE.MeshBasicMaterial({color:i?'#38bdf8':'#22d3ee'}));ring.rotation.x=Math.PI/2;ring.position.y=.53;g.add(ring);ring.userData.spin=i===1?.25:-.16;spinners.push(ring)})
        const otto=robot(false,'#fbbf24');otto.position.set(0,.5,0);otto.scale.setScalar(1.18);g.add(otto);ottoGroup=otto
        const crown=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,c=>{c.font='86px system-ui';c.textAlign='center';c.fillText('👑',64,96)}),transparent:true,depthWrite:false}))
        crown.scale.set(1.15,1.15,1);crown.position.set(0,3.85,0);g.add(crown)
        ;[-3.1,3.1].forEach((x,i)=>workstation(g,x,2.6,'hub',90+i,null,'#22d3ee'))
        plant(-4.7,-3.2,g,1.05);plant(4.7,-3.2,g,1.05)
      }else if(d.name==='Library'){
        // bookshelves along the back, long reading table, two robots
        for(let sIdx=0;sIdx<3;sIdx++){const sx=-3.6+sIdx*3.6
          box(3.2,3.1,.55,new THREE.MeshStandardMaterial({color:'#4a3220',roughness:.7}),sx,1.55,-3.35,g)
          for(let r=0;r<3;r++)for(let i=0;i<9;i++){
            const cols=['#f472b6','#38bdf8','#fbbf24','#34d399','#a78bfa','#fb923c']
            box(.24,.72,.4,new THREE.MeshStandardMaterial({color:cols[(i+r*3+sIdx)%6],roughness:.6}),sx-1.28+i*.32,.62+r*.95,-3.02,g)}}
        rbox(6.4,.16,1.7,.05,M.deskTop,0,1.06,.9,g)
        box(.16,1.0,1.4,M.deskSide,-2.9,.52,.9,g);box(.16,1.0,1.4,M.deskSide,2.9,.52,.9,g)
        ;[-2,0,2].forEach((x,i)=>{monitor(g,x,1.78,.55,'books',60+i,.06,1.25)
          const bot=robot(true,'#fbbf24');bot.position.set(x,.06,-.35);bot.scale.setScalar(.92);g.add(bot)})
        plant(-4.9,3.1,g);plant(4.9,3.1,g)
      }else{
        const names=[...d.agents,...Array(d.extra).fill(null)]
        const spots:[number,number][]=[[-3.35,-.7],[0,-.7],[3.35,-.7],[-1.7,2.55],[1.7,2.55]]
        names.slice(0,5).forEach((nm,i)=>{
          const a=nm?stateRef.current.agents.find(x=>x.name===nm):null
          workstation(g,spots[i][0],spots[i][1],d.screen,di*10+i,nm,a?.color||'#22d3ee')})
        // wall board with live-looking chart at the back
        const board=new THREE.Group();board.position.set(0,2.5,-3.85);g.add(board)
        rbox(4.6,1.9,.09,.04,M.dark,0,0,0,board)
        const bs=new THREE.Mesh(new THREE.PlaneGeometry(4.35,1.65),new THREE.MeshBasicMaterial({map:screenTex(d.screen,di*7+3)}));bs.position.z=.06;board.add(bs)
        plant(-5,-3.1,g,.95);plant(5,-3.1,g,.95);plant(5.05,3.25,g,.85)
      }
      // department name plate, front-left like the reference
      const live=d.agents.filter(nm=>stateRef.current.agents.find(a=>a.name===nm)?.status==='working').length
      const plate=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(512,112,c=>{
        c.fillStyle='rgba(5,8,26,.92)';c.beginPath();c.roundRect(6,14,500,84,42);c.fill()
        c.strokeStyle='rgba(129,140,248,.9)';c.lineWidth=4;c.stroke()
        c.fillStyle='#7dd3fc';c.font='900 44px system-ui';c.textAlign='left';c.textBaseline='middle';c.fillText(d.icon,34,58)
        c.fillStyle='#fff';c.font='800 46px system-ui';c.fillText(d.name,118,58)
        if(live){c.fillStyle='#34d399';c.font='800 34px system-ui';c.textAlign='right';c.fillText('● '+live+' live',478,58)}
      }),transparent:true,depthWrite:false}))
      plate.scale.set(4.6,1.0,1);plate.position.set(-PW/2+2.5,.78,PD/2+.55);g.add(plate)
      g.traverse(o=>{o.userData.dept=d.name;if((o as THREE.Mesh).isMesh)clickables.push(o)})
    })

    // ---- camera rig: overview <-> department fly-in, drag orbit, wheel zoom ----
    const cam={az:0,pol:.92,dist:47,tx:0,ty:0,tz:0,
               gAz:0,gPol:.92,gDist:47,gTx:0,gTy:0,gTz:0}
    const applySelection=(sel:string|null)=>{
      const d=DEPTS.find(x=>x.name===sel)
      if(d){cam.gTx=d.x;cam.gTz=d.z;cam.gTy=.6;cam.gDist=19.5;cam.gPol=1.02;cam.gAz=0}
      else{cam.gTx=0;cam.gTz=0;cam.gTy=0;cam.gDist=47;cam.gPol=.92;cam.gAz=0}
    }
    let lastSel: string|null|undefined
    let dragging=false,moved=0,lx=0,ly=0
    const el=renderer.domElement
    const onDown=(e:PointerEvent)=>{dragging=true;moved=0;lx=e.clientX;ly=e.clientY;el.setPointerCapture(e.pointerId);el.style.cursor='grabbing'}
    const onMove=(e:PointerEvent)=>{if(!dragging)return
      const dx=e.clientX-lx,dy=e.clientY-ly;lx=e.clientX;ly=e.clientY;moved+=Math.abs(dx)+Math.abs(dy)
      cam.gAz=THREE.MathUtils.clamp(cam.gAz-dx*.004,-.65,.65)
      cam.gPol=THREE.MathUtils.clamp(cam.gPol-dy*.003,.55,1.25)}
    const onUp=(e:PointerEvent)=>{dragging=false;el.style.cursor='grab'
      if(moved>6)return
      const r=el.getBoundingClientRect()
      const nd=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1)
      const rc=new THREE.Raycaster();rc.setFromCamera(nd,camera)
      const hit=rc.intersectObjects(clickables,false)[0]
      const dept=hit?.object.userData.dept as string|undefined
      if(dept==='HQ'){stateRef.current.onSelect('HQ');stateRef.current.onOtto()}
      else if(dept)stateRef.current.onSelect(stateRef.current.selected===dept?null:dept)
      else stateRef.current.onSelect(null)}
    const onWheel=(e:WheelEvent)=>{e.preventDefault()
      cam.gDist=THREE.MathUtils.clamp(cam.gDist+e.deltaY*.03,15,58)}
    el.addEventListener('pointerdown',onDown);el.addEventListener('pointermove',onMove)
    el.addEventListener('pointerup',onUp);el.addEventListener('wheel',onWheel,{passive:false})

    const resize=()=>{const w=mount.clientWidth||1,h=mount.clientHeight||1
      renderer.setSize(w,h);camera.aspect=w/h
      // keep the whole floor in frame on narrow screens
      if(!stateRef.current.selected)cam.gDist=w/h<1?62:w/h<1.5?54:47
      camera.updateProjectionMatrix()}
    resize();const ro=new ResizeObserver(resize);ro.observe(mount)

    const clock=new THREE.Clock();let raf=0
    const tick=()=>{
      raf=requestAnimationFrame(tick)
      const t=clock.getElapsedTime()
      if(stateRef.current.selected!==lastSel){lastSel=stateRef.current.selected;applySelection(lastSel);resize()}
      const k=.055
      cam.az+=(cam.gAz-cam.az)*k;cam.pol+=(cam.gPol-cam.pol)*k;cam.dist+=(cam.gDist-cam.dist)*k
      cam.tx+=(cam.gTx-cam.tx)*k;cam.ty+=(cam.gTy-cam.ty)*k;cam.tz+=(cam.gTz-cam.tz)*k
      camera.position.set(
        cam.tx+cam.dist*Math.sin(cam.pol)*Math.sin(cam.az),
        cam.ty+cam.dist*Math.cos(cam.pol),
        cam.tz+cam.dist*Math.sin(cam.pol)*Math.cos(cam.az))
      camera.lookAt(cam.tx,cam.ty,cam.tz)
      anims.forEach(a=>{
        a.g.position.y=(a.seated?.06:.5)+Math.sin(t*1.7+a.phase)*.022
        a.head.rotation.y=Math.sin(t*.55+a.phase)*.24
        a.head.rotation.x=Math.sin(t*.8+a.phase*2)*.05
        if(a.seated){a.arms[1].rotation.x=-.72+Math.sin(t*7+a.phase)*.14;a.arms[3].rotation.x=-.72+Math.cos(t*7.6+a.phase)*.14}
      })
      if(ottoGroup)ottoGroup.rotation.y=Math.sin(t*.4)*.5
      spinners.forEach(s=>{s.rotation.z+=((s.userData.spin as number)||.2)*.008})
      edgeMats.forEach((m,name)=>{m.color.set(name===stateRef.current.selected?'#22d3ee':'#6366f1')})
      dotsRef.current.forEach((d,name)=>{
        const a=stateRef.current.agents.find(x=>x.name===name)
        const s=a?.status==='working'?1+Math.sin(t*5)*.35:1;d.scale.setScalar(s)})
      renderer.render(scene,camera)
    }
    tick()
    return ()=>{
      cancelAnimationFrame(raf);ro.disconnect()
      el.removeEventListener('pointerdown',onDown);el.removeEventListener('pointermove',onMove)
      el.removeEventListener('pointerup',onUp);el.removeEventListener('wheel',onWheel)
      scene.traverse(o=>{const m=o as THREE.Mesh
        if(m.geometry)m.geometry.dispose()
        const mat=(m as any).material as THREE.Material|THREE.Material[]|undefined
        ;(Array.isArray(mat)?mat:mat?[mat]:[]).forEach(x=>{(x as any).map?.dispose?.();x.dispose()})})
      dotsRef.current.clear();pmrem.dispose();renderer.dispose()
      mount.removeChild(el)
    }
  },[])

  return <div ref={mountRef} className="absolute inset-0" aria-label="3D department dashboard — click a department to fly in, drag to look around, scroll to zoom"/>
}
