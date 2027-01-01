import * as T from 'three'

// Night escape rules: the play area, the key, the locked side gate and the
// patrolling instructor. main.js owns the walker; this module is told where
// the player is each frame and answers with what happened.

export const startView='信義樓 · 二樓教室門口'
// 教資中心 upper corridor, north end.
export const keySpot={deck:3,x:12.9,z:-51.2}
// Sliding side gate in the south-west corner (src/environment/west-gate.js).
export const sideGate={x:-46.1,z:54.2,half:2.3}
// The instructor walks this loop on the sports court.
export const patrol=[[-22,-10],[34,-10],[34,20],[-22,20]]
export const rules={patrolSpeed:3.2,chaseSpeed:6.4,hearRun:36,see:9,lose:48,catch:1.25}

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
  // Hall, the yard in front of it, and a few steps past the main gate.
  return u>0.5&&u<15.4&&v<46||u>-9.4&&u<15.4&&v>=46&&v<57.4||Math.abs(u-gate)<2.2&&v<61
 }
}

const style=`
#notice{position:fixed;z-index:7;left:50%;top:64px;transform:translateX(-50%);padding:9px 16px;background:#050d0ce0;border-radius:10px;color:#ffe4a0;pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .25s}
#notice.show{opacity:1}
#danger{position:fixed;inset:0;z-index:5;pointer-events:none;box-shadow:inset 0 0 160px 40px #b3160f;opacity:0;transition:opacity .3s}
#danger.chase{opacity:.75}
#danger.caught{opacity:1;background:#3a0503e6;transition:none}
#gameEnd{position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:#030807f2;color:#dfeee9;text-align:center}
#gameEnd h1{font:600 28px system-ui;letter-spacing:6px;margin:0 0 12px}
#gameEnd p{color:#9fbab3;margin:0 0 26px;line-height:1.8}
#gameEnd button{background:#c6efbc;color:#163d34;padding:12px 26px;font-size:16px;min-height:44px}
`

export function createEscape({scene,height,respawn,lock,gate,gateSealed}){
 const allowed=playArea(gate)
 document.head.append(Object.assign(document.createElement('style'),{textContent:style}))
 const el=(id)=>{const e=document.createElement('div');e.id=id;document.body.append(e);return e}
 const notice=el('notice'),danger=el('danger')
 const state={started:false,hasKey:false,escaped:false,caught:0,seconds:0,objective:'',
  ghost:{x:patrol[0][0],z:patrol[0][1],mode:'patrol',target:1}}
 let noticeTimer=0,gateTold=0,sealTold=false

 function say(text,seconds=3.5){notice.textContent=text;notice.classList.add('show');noticeTimer=seconds}
 function objective(text){
  state.objective=text
  const o=document.querySelector('#objective');if(o)o.textContent=text
 }

 // Walls that were not there during the day.
 const wallMaterial=new T.MeshLambertMaterial({color:0x34383c})
 function wall(x,y,z,w,h,d){const m=new T.Mesh(new T.BoxGeometry(w,h,d),wallMaterial);m.position.set(x,y+h/2,z);scene.add(m);m.updateMatrixWorld(true)}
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
 // walls around it catch the light.
 key.add(ring,shaft,tooth,glow,new T.PointLight(0xffc860,6,9,1.6));key.scale.setScalar(2.2)
 const keyY=height(keySpot.deck,keySpot.x,keySpot.z)+1.05
 key.position.set(keySpot.x,keyY,keySpot.z);scene.add(key)

 // The instructor: a dark figure with a cap and two red eyes.
 // A pale figure that stands out against the night, with a dark cap.
 const ghost=new T.Group(),dark=new T.MeshBasicMaterial({color:0x07090a}),red=new T.MeshBasicMaterial({color:0xff2a1c})
 const pale=new T.MeshBasicMaterial({color:0xd5deea,transparent:true,opacity:.72})
 const body=new T.Mesh(new T.CylinderGeometry(.16,.42,1.55,12),pale);body.position.y=.9
 const head=new T.Mesh(new T.SphereGeometry(.19,14,10),pale);head.position.y=1.82
 const cap=new T.Mesh(new T.CylinderGeometry(.24,.26,.1,14),dark);cap.position.y=2
 const brim=new T.Mesh(new T.BoxGeometry(.3,.025,.2),dark);brim.position.set(0,1.96,.24)
 ghost.add(body,head,cap,brim)
 for(const side of [-1,1]){const eye=new T.Mesh(new T.SphereGeometry(.03,8,6),red);eye.position.set(side*.07,1.84,.175);ghost.add(eye)}
 ghost.scale.setScalar(1.3);ghost.position.set(patrol[0][0],height(0,patrol[0][0],patrol[0][1]),patrol[0][1]);scene.add(ghost);ghost.updateMatrixWorld(true)

 function begin(){
  state.started=true
  say('教官在操場巡查。用走的，不要跑。',6)
 }
 function finish(way){
  state.escaped=way;lock(true)
  danger.className=''
  const end=el('gameEnd'),t=Math.round(state.seconds)
  end.innerHTML=`<div><h1>逃出校園</h1><p>${way==='main'?'你在校門消失之前衝了出去。':'側門在身後關上，街燈還亮著。'}<br>用時 ${Math.floor(t/60)} 分 ${t%60} 秒　·　被抓到 ${state.caught} 次</p><button id="gameAgain">再玩一次</button></div>`
  end.querySelector('button').onclick=()=>location.reload()
 }
 function moveGhost(dt,tx,tz,speed){
  const g=state.ghost,dx=tx-g.x,dz=tz-g.z,far=Math.hypot(dx,dz),stride=speed*dt
  if(far<=stride){g.x=tx;g.z=tz;return true}
  g.x+=dx/far*stride;g.z+=dz/far*stride
  ghost.rotation.y=Math.atan2(dx,dz)
  return false
 }

 // Called once per frame while the game is running.
 function update(dt,{x,z,deck,running,time}){
  if(noticeTimer>0&&(noticeTimer-=dt)<=0)notice.classList.remove('show')
  // The scene does not refresh matrices on its own, so moving objects do it here.
  key.rotation.y+=dt*1.6;key.position.y=keyY+Math.sin(time*2)*.05;key.updateMatrixWorld(true)
  if(!state.started||state.escaped)return
  state.seconds+=dt
  // The opening script owns the objective line until the key is found.
  const line=document.querySelector('#objective')
  if(state.hasKey&&line&&line.textContent!==state.objective)line.textContent=state.objective
  if(!sealTold&&gateSealed()){sealTold=true;if(!state.hasKey)say('也許側門還出得去。鑰匙應該收在樓上。',7)}
  if(deck===0&&z>58.8&&Math.abs(x-gate)<2.4){finish('main');return}
  const g=state.ghost,onCourt=deck===0&&z<=30.5,far=Math.hypot(x-g.x,z-g.z)

  if(g.mode==='patrol'){
   const [tx,tz]=patrol[g.target]
   if(moveGhost(dt,tx,tz,rules.patrolSpeed))g.target=(g.target+1)%patrol.length
   if(onCourt&&(far<rules.see||running&&far<rules.hearRun)){g.mode='chase';say(running?'他聽見你的腳步聲了。':'他看見你了。')}
  }else{
   if(!onCourt||far>rules.lose){g.mode='patrol';say('他跟丟了。')}
   else{
    moveGhost(dt,x,z,rules.chaseSpeed)
    if(Math.hypot(x-g.x,z-g.z)<rules.catch){
     state.caught++;g.mode='patrol';g.x=patrol[2][0];g.z=patrol[2][1];g.target=3
     danger.className='caught';setTimeout(()=>{danger.className=''},900)
     respawn();say('你在教室裡醒來。剛才那是夢嗎？',5)
     return
    }
   }
  }
  danger.className=g.mode==='chase'?'chase':''
  ghost.position.set(g.x,height(0,g.x,g.z)+Math.sin(time*3)*.04,g.z);ghost.updateMatrixWorld(true)

  if(!state.hasKey&&deck===keySpot.deck&&Math.hypot(x-keySpot.x,z-keySpot.z)<1.3){
   state.hasKey=true;key.visible=false
   objective('帶著鑰匙，到操場西南角的側門')
   say('撿到一把生鏽的鑰匙，吊牌上寫著「側門」。',5)
  }
  const atGate=deck===0&&z>52.2&&Math.abs(x-sideGate.x)<sideGate.half+.4
  if(atGate&&state.hasKey)finish('side')
  else if(atGate&&state.seconds-gateTold>4){gateTold=state.seconds;say('側門鎖著。需要鑰匙。')}
 }
 return {state,allowed,update,begin,rules}
}
