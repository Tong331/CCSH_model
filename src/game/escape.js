import * as T from 'three'
import {createInstructor} from './instructor.js'

// Night escape rules: the play area, the story beat at the school gate, the
// key, the locked side gate and the instructor. main.js owns the walker; this
// module is told where the player is each frame and answers with what happened.
//
// Story: the player wakes up and only wants to go home. At the main gate they
// find it chained. The instructor appears behind them, a broadcast says no
// instructor is on duty tonight, and the chase begins. From then on the key
// upstairs and the side gate are the way out.

export const startView='信義樓 · 二樓教室門口'
// 教資中心 upper corridor, north end.
export const keySpot={deck:3,x:12.9,z:-51.2}
// Sliding side gate in the south-west corner (src/environment/west-gate.js).
export const sideGate={x:-46.1,z:54.2,half:2.3}
// The instructor walks this loop on the sports court once the chase is lost.
export const patrol=[[-22,-10],[34,-10],[34,20],[-22,20]]
// headStart: seconds he stays rooted after the gate scene, so the player can get past him.
export const rules={patrolSpeed:3.2,chaseSpeed:6.4,hearRun:36,see:9,lose:48,catch:1.25,headStart:1.5}
export const story={
 home:'時間很晚了。去校門口，回家。',
 locked:'校門鎖住了。',
 teacher:'同學，這麼晚了，怎麼還在學校？',
 broadcast:'請注意，本校今日並未安排任何教官值勤。',
 threat:'……於走廊奔跑者，格殺勿論。',
 run:'快跑！',
 flee:'甩開教官，找到鑰匙，從側門離開',
 hint:'鑰匙應該收在教資中心樓上。側門在操場西南角。',
 carry:'帶著鑰匙，到操場西南角的側門'
}
// Seconds into the gate scene at which each beat happens.
export const scene={turn:1.6,teacher:3,chime:6.4,broadcast:7.6,threat:11.8,flee:14.6}

// The play area: 信義樓 and 教資中心 upstairs, the court, the arcade along its
// south edge, the entrance hall out to the main gate and the passage to the
// side gate. Everything else is closed. `gate` is the main gate's x.
export function playArea(gate){
 return function allowed(deck,u,v){
  if(deck<0)return false
  if(deck>=1)return v<-15.5&&u>-50&&u<44
  if(u<=-49.5||v<=-29.5)return false
  if(v<=30.5)return u<48.5
  if(u<-43.5)return v<54.4
  if(v<34.7)return u<33
  // Hall and the yard in front of it, up to the main gate.
  return u>0.5&&u<15.4&&v<46||u>-9.4&&u<15.4&&v>=46&&v<57.6
 }
}

const style=`
#notice{position:fixed;z-index:7;left:50%;top:64px;transform:translateX(-50%);padding:9px 16px;background:#050d0ce0;border-radius:10px;color:#ffe4a0;pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .25s}
#notice.show{opacity:1}
body #subtitle.teacher:before{content:"教官　"}
#danger{position:fixed;inset:0;z-index:5;pointer-events:none;box-shadow:inset 0 0 160px 40px #b3160f;opacity:0;transition:opacity .3s}
#danger.chase{opacity:.75}
#danger.caught{opacity:1;background:#3a0503e6;transition:none}
#gameEnd{position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:#030807f2;color:#dfeee9;text-align:center}
#gameEnd h1{font:600 28px system-ui;letter-spacing:6px;margin:0 0 12px}
#gameEnd p{color:#9fbab3;margin:0 0 26px;line-height:1.8}
#gameEnd button{background:#c6efbc;color:#163d34;padding:12px 26px;font-size:16px;min-height:44px}
`

export function createEscape({scene:world,height,respawn,lock,gate,canWalk,getYaw,setLook,audio}){
 const allowed=playArea(gate)
 document.head.append(Object.assign(document.createElement('style'),{textContent:style}))
 const el=(id)=>{const e=document.createElement('div');e.id=id;document.body.append(e);return e}
 const notice=el('notice'),danger=el('danger')
 // phase: sleep (opening still running) → home → scene (at the gate) → flee.
 const state={phase:'sleep',started:false,hasKey:false,escaped:false,caught:0,seconds:0,sceneTime:0,objective:'',
  ghost:{x:gate-7.6,z:49.5,mode:'hidden',target:0}}
 let noticeTimer=0,gateTold=-9,beat=0,turnFrom=0,turnTo=0,blocked=0,hintAt=0,stopNoise=null,rooted=0

 function say(text,seconds=3.5){notice.textContent=text;notice.classList.add('show');noticeTimer=seconds}
 function objective(text){
  state.objective=text
  let o=document.querySelector('#objective')
  if(!o){o=document.createElement('div');o.id='objective';document.body.append(o)}
  o.textContent=text
 }
 // Spoken lines share the broadcast's subtitle bar.
 function subtitle(text,speaker){
  const bar=document.querySelector('#subtitle');if(!bar)return
  bar.textContent=text||'';bar.hidden=!text
  bar.classList.toggle('teacher',speaker==='teacher'||speaker==='threat')
  bar.classList.toggle('distorted',speaker==='threat')
 }

 // Walls that were not there during the day.
 const wallMaterial=new T.MeshLambertMaterial({color:0x34383c})
 function wall(x,y,z,w,h,d){const m=new T.Mesh(new T.BoxGeometry(w,h,d),wallMaterial);m.position.set(x,y+h/2,z);world.add(m);m.updateMatrixWorld(true)}
 wall(-4.4,-.4,35.1,9.8,4.4,.4)   // central stair beside the entrance hall
 wall(-9.6,-.4,51.6,.4,4.4,11.6) // yard either side of the main gate path
 wall(15.6,-.4,51.6,.4,4.4,11.6)
 wall(33,-.4,33,.4,4.4,5.2)      // east arcade
 wall(37.2,-1.4,30.7,8.8,5.4,.4)
 wall(-49.75,-.4,49.6,.4,4.4,10) // yard west of the side gate
 wall(-43.25,-.4,53.3,.4,4.4,2.6)
 for(const deck of [1,2,3])wall(44.35,height(deck,43.5,-27.8)-.1,-27.6,.4,3.2,5)
 wall(-46.5,height(1,-46.5,-16.5)-.1,-15.25,4,3.2,.4)

 // The key: a ring and a shaft, slowly turning inside a faint glow.
 const key=new T.Group(),gold=new T.MeshBasicMaterial({color:0xffd56a})
 const ring=new T.Mesh(new T.TorusGeometry(.09,.025,8,20),gold);ring.position.y=.12
 const shaft=new T.Mesh(new T.BoxGeometry(.035,.24,.03),gold);shaft.position.y=-.08
 const tooth=new T.Mesh(new T.BoxGeometry(.09,.035,.03),gold);tooth.position.set(.045,-.17,0)
 const glow=new T.Mesh(new T.SphereGeometry(.2,16,12),new T.MeshBasicMaterial({color:0xffd56a,transparent:true,opacity:.28,depthWrite:false}))
 // Large enough to read from the far end of the corridor, with a lamp so the
 // walls around it catch the light. It only appears once the chase has begun.
 const lamp=new T.PointLight(0xffc860,0,9,1.6)
 key.add(ring,shaft,tooth,glow,lamp);key.scale.setScalar(2.2)
 const keyY=height(keySpot.deck,keySpot.x,keySpot.z)+1.05
 key.position.set(keySpot.x,keyY,keySpot.z);key.visible=false;world.add(key);key.updateMatrixWorld(true)

 // The zombie instructor (src/game/instructor.js), a little larger than life.
 const instructor=createInstructor(),figure=instructor.figure
 figure.scale.setScalar(1.15);figure.visible=false;world.add(figure)
 function placeFigure(){const g=state.ghost;figure.position.set(g.x,height(0,g.x,g.z),g.z);figure.updateMatrixWorld(true)}
 placeFigure()

 function begin(){
  state.started=true;state.phase='home'
  objective(story.home)
 }
 function startFlee(){
  state.phase='flee';subtitle('');stopNoise?.();stopNoise=null
  key.visible=true;lamp.intensity=6
  figure.visible=true;state.ghost.mode='chase';blocked=0;rooted=rules.headStart
  objective(story.flee);say(story.run,3);hintAt=state.seconds+12
  lock(false)
 }
 // Jumps past the gate scene with the instructor on patrol. For tests.
 function skipStory(){
  startFlee();rooted=0;const g=state.ghost;g.mode='patrol';g.x=patrol[0][0];g.z=patrol[0][1];g.target=1;placeFigure()
 }
 function finish(way){
  state.escaped=way;lock(true)
  danger.className=''
  const end=el('gameEnd'),t=Math.round(state.seconds)
  end.innerHTML=`<div><h1>逃出校園</h1><p>側門在身後關上，街燈還亮著。<br>用時 ${Math.floor(t/60)} 分 ${t%60} 秒　·　被抓到 ${state.caught} 次</p><button id="gameAgain">再玩一次</button></div>`
  end.querySelector('button').onclick=()=>location.reload()
 }
 // Moves the instructor toward a point. With `solid` he obeys walls and
 // slides along them; returns 'arrived', 'moved' or 'blocked'.
 function moveGhost(dt,tx,tz,speed,solid){
  const g=state.ghost,dx=tx-g.x,dz=tz-g.z,far=Math.hypot(dx,dz),stride=Math.min(far,speed*dt)
  if(far<1e-6)return 'arrived'
  figure.rotation.y=Math.atan2(dx,dz)
  const ux=g.x+dx/far*stride,uz=g.z+dz/far*stride
  if(!solid||canWalk(g.x,g.z,ux,uz)){g.x=ux;g.z=uz}
  else if(Math.abs(dx)>.05&&canWalk(g.x,g.z,g.x+Math.sign(dx)*stride,g.z))g.x+=Math.sign(dx)*stride
  else if(Math.abs(dz)>.05&&canWalk(g.x,g.z,g.x,g.z+Math.sign(dz)*stride))g.z+=Math.sign(dz)*stride
  else return 'blocked'
  return far<=stride?'arrived':'moved'
 }

 // The scene at the main gate, driven by game time so it can be stepped.
 function playScene(dt,x,z,time){
  const t=state.sceneTime+=dt,g=state.ghost
  const once=(n,at,run)=>{if(beat===n&&t>=at){beat++;run()}}
  once(0,0,()=>{
   lock(true);say(story.locked,3)
   g.mode='stand';figure.visible=true;figure.rotation.y=Math.atan2(x-g.x,z-g.z)
   turnFrom=getYaw();turnTo=Math.atan2(x-g.x,z-g.z)
  })
  // Turn around: something is standing in the hall.
  if(t>=scene.turn){
   const k=Math.min(1,(t-scene.turn)/1.2),ease=k*k*(3-2*k),diff=Math.atan2(Math.sin(turnTo-turnFrom),Math.cos(turnTo-turnFrom))
   setLook(turnFrom+diff*ease,.03)
  }
  once(1,scene.teacher,()=>{subtitle(story.teacher,'teacher');audio?.speak(story.teacher,{pitch:.6,rate:.85})})
  once(2,scene.chime,()=>{subtitle('');audio?.chime()})
  once(3,scene.broadcast,()=>{subtitle(story.broadcast,'broadcast');audio?.speak(story.broadcast,{pitch:1,rate:1})})
  once(4,scene.threat,()=>{subtitle(story.threat,'threat');stopNoise=audio?.noise(.09)||null;audio?.speak(story.threat,{pitch:.2,rate:.7})})
  once(5,scene.flee,startFlee)
  // He sways on the spot, then leans in as the threat is spoken.
  instructor.animate(dt,t>=scene.threat?1.4:.35,t>=scene.threat,time)
  placeFigure()
 }

 // Called once per frame while the game is running.
 function update(dt,{x,z,deck,running,time}){
  if(noticeTimer>0&&(noticeTimer-=dt)<=0)notice.classList.remove('show')
  if(!state.started||state.escaped)return
  state.seconds+=dt
  const atMainGate=deck===0&&z>55.6&&Math.abs(x-gate)<3.6
  const atSideGate=deck===0&&z>52.2&&Math.abs(x-sideGate.x)<sideGate.half+.4

  if(state.phase==='home'){
   if(atMainGate){state.phase='scene';state.sceneTime=0;beat=0;playScene(0,x,z,time)}
   else if(atSideGate&&state.seconds-gateTold>4){gateTold=state.seconds;say('側門也鎖著。')}
   return
  }
  if(state.phase==='scene'){playScene(dt,x,z,time);return}

  // The scene does not refresh matrices on its own, so moving objects do it here.
  key.rotation.y+=dt*1.6;key.position.y=keyY+Math.sin(time*2)*.05;key.updateMatrixWorld(true)
  const g=state.ghost,far=Math.hypot(x-g.x,z-g.z)
  if(g.mode==='patrol'){
   const [tx,tz]=patrol[g.target]
   if(moveGhost(dt,tx,tz,rules.patrolSpeed,false)==='arrived')g.target=(g.target+1)%patrol.length
   if(deck===0&&(far<rules.see||running&&far<rules.hearRun)){g.mode='chase';blocked=0;say(running?'他聽見你的腳步聲了。':'他看見你了。')}
  }else{
   if(deck!==0){g.mode='patrol';say('他沒有跟上樓。')}
   else if(far>rules.lose){g.mode='patrol';say('他跟丟了。')}
   else if(rooted>0){rooted-=dt;figure.rotation.y=Math.atan2(x-g.x,z-g.z)}
   else{
    blocked=moveGhost(dt,x,z,rules.chaseSpeed,true)==='blocked'?blocked+dt:0
    if(blocked>1.5){g.mode='patrol';say('他被擋住了。')}
    if(Math.hypot(x-g.x,z-g.z)<rules.catch){
     state.caught++;g.mode='patrol';g.x=patrol[2][0];g.z=patrol[2][1];g.target=3
     danger.className='caught';setTimeout(()=>{danger.className=''},900)
     placeFigure();respawn();say('你在教室裡醒來。剛才那是夢嗎？',5)
     return
    }
   }
  }
  danger.className=g.mode==='chase'?'chase':''
  instructor.animate(dt,rooted>0?1.4:g.mode==='chase'?rules.chaseSpeed:rules.patrolSpeed,g.mode==='chase',time)
  placeFigure()
  if(hintAt&&state.seconds>hintAt&&g.mode!=='chase'){hintAt=0;if(!state.hasKey)say(story.hint,7)}

  if(!state.hasKey&&deck===keySpot.deck&&Math.hypot(x-keySpot.x,z-keySpot.z)<1.3){
   state.hasKey=true;key.visible=false;lamp.intensity=0
   objective(story.carry)
   say('撿到一把生鏽的鑰匙，吊牌上寫著「側門」。',5)
  }
  if(atSideGate&&state.hasKey)finish('side')
  else if((atSideGate||atMainGate)&&state.seconds-gateTold>4){gateTold=state.seconds;say(atSideGate?'側門鎖著。需要鑰匙。':story.locked)}
 }
 return {state,allowed,update,begin,skipStory,rules}
}
