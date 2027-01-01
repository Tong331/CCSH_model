import * as T from 'three'
import {createInstructor} from './instructor.js'

// Night escape rules: the play area, the story beat at the school gate, the
// trail of clues to the key, the locked side gate and the instructors.
// main.js owns the walker; this module is told where the player is each frame
// and answers with what happened.
//
// Story: the player wakes up and only wants to go home. The main gate is
// chained, and a tag on the lock says the duty instructor keeps the spare
// side-gate key. An instructor appears, a broadcast says no instructor is on
// duty tonight, and the chase begins. The tag leads to the duty roster on the
// court, the roster to the logbook upstairs, the logbook to the key box.

export const startView='信義樓 · 二樓教室門口'
// Key box at the north end of the 教資中心 top corridor.
export const keySpot={deck:3,x:12.9,z:-51.2}
// Sliding side gate in the south-west corner (src/environment/west-gate.js).
export const sideGate={x:-46.1,z:54.2,half:2.3}
// Where the clues are read. The board stands on the north edge of the court, the logbook
// in the 信義樓 third-floor corridor.
export const clues={board:{deck:0,x:30,z:-24},book:{deck:2,x:-6,z:-27.9}}
// One instructor per zone. `loop` routes go round; the others walk to the end
// and back. `hear` is how far running carries, `pace` scales his patrol speed,
// `home` is the point he is sent to after catching the player.
export const routes=[
 {name:'court',deck:0,loop:true,hear:34,pace:1,home:2,points:[[-20,-2],[34,-2],[34,22],[-20,22]]},
 {name:'hall',deck:2,loop:false,hear:18,pace:.6,home:1,points:[[-22,-27.9],[44,-27.9]]},
 {name:'guard',deck:0,loop:false,hear:22,pace:1,home:0,points:[[-46.5,51],[-46.5,32],[-14,32]]}
]
export const patrol=routes[0].points
// see/cone: he can see that far ahead, inside a cone whose half-angle has this
// cosine, unless something solid is in the way. Inside chaseAt he gives chase
// at once; farther off he only grows wary, and chases after `doubt` seconds of
// watching. `forget` is how long he stays wary after losing sight.
// near: he notices anyone this close, whichever way he faces.
// alert: speed-up once the key has been taken.
// headStart: seconds he stays rooted after the gate scene.
export const rules={patrolSpeed:3.2,chaseSpeed:6.4,alert:1.15,see:25,chaseAt:12,doubt:2,forget:2.5,cone:.5,near:4,lose:48,catch:1.25,headStart:1.5,reach:1.7}
export const story={
 home:'時間很晚了。去校門口，回家。',
 locked:'校門鎖住了。',
 tag:'鎖上掛著一張牌子：\n「側門備用鑰匙由值星教官保管。\n　值星表公告於操場北側公佈欄。」',
 teacher:'同學，這麼晚了，怎麼還在學校？',
 broadcast:'請注意，本校今日並未安排任何教官值勤。',
 threat:'……於走廊奔跑者，格殺勿論。',
 run:'快跑！',
 flee:'甩開教官，去操場北側的公佈欄看值星表',
 board:'值星表\n本週值星教官：■■■（名字被塗黑了）\n值星簿置於信義樓三樓走廊值星台。',
 toBook:'到信義樓三樓走廊找值星簿',
 book:'值星簿\n22:40　巡查完畢。側門鑰匙放回教資中心四樓鑰匙箱，密碼 1218。\n往後每一行都只寫著同一句話：\n不准奔跑。不准奔跑。不准奔跑。',
 toBox:'到教資中心四樓走廊盡頭開鑰匙箱（密碼 1218）',
 boxLocked:'鑰匙箱上有密碼鎖。不知道密碼。',
 boxOpen:'輸入 1218，鑰匙箱開了。裡面是一把生鏽的鑰匙，吊牌寫著「側門」。',
 alarm:'各值勤教官請注意：有學生尚未離校。',
 carry:'帶著鑰匙，到操場西南角的側門'
}
// Seconds into the gate scene at which each beat happens.
export const scene={turn:5,teacher:6.4,chime:9.8,broadcast:11,threat:15.2,flee:18}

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
#story{position:fixed;z-index:8;left:50%;bottom:calc(26px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(720px,90vw);display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
#story>*{position:static!important;transform:none;max-width:100%;box-sizing:border-box}
#notice{padding:9px 16px;background:#050d0ce0;border-radius:10px;color:#ffe4a0;white-space:nowrap}
#notice:not(.show),#note:not(.show){display:none}
@media(pointer:coarse),(max-width:650px){#story{bottom:calc(170px + env(safe-area-inset-bottom))}#notice{white-space:normal;text-align:center}}
body #subtitle.teacher:before{content:"教官　"}
#danger{position:fixed;inset:0;z-index:5;pointer-events:none;box-shadow:inset 0 0 160px 40px #b3160f;opacity:0;transition:opacity .3s}
#danger.wary{opacity:.5;box-shadow:inset 0 0 150px 30px #c9951a}
#danger.chase{opacity:.75}
#danger.caught{opacity:1;background:#3a0503e6;transition:none}
#note{padding:16px 22px;background:#e9e2cc;color:#2b2a24;border-radius:3px;box-shadow:0 8px 30px #000a;font:15px/1.8 "Noto Serif TC",serif;white-space:pre-line;rotate:-.6deg}
#note.show{opacity:1}
#gameEnd{position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:#030807f2;color:#dfeee9;text-align:center}
#gameEnd h1{font:600 28px system-ui;letter-spacing:6px;margin:0 0 12px}
#gameEnd p{color:#9fbab3;margin:0 0 26px;line-height:1.8}
#gameEnd button{background:#c6efbc;color:#163d34;padding:12px 26px;font-size:16px;min-height:44px}
`

export function createEscape({scene:world,height,respawn,lock,gate,canWalk,canStand,getYaw,setLook,audio,sound}){
 const allowed=playArea(gate)
 document.head.append(Object.assign(document.createElement('style'),{textContent:style}))
 const el=(id)=>{const e=document.createElement('div');e.id=id;document.body.append(e);return e}
 const danger=el('danger'),stack=el('story'),notice=el('notice'),paper=el('note')
 // Short remarks, then the sheet being read, then spoken lines at the very bottom.
 stack.append(notice,paper);const bar=document.querySelector('#subtitle');if(bar)stack.append(bar)
 // phase: sleep (opening still running) → home → scene (at the gate) → flee.
 // clue: 0 nothing, 1 tag on the lock, 2 duty roster, 3 logbook (knows the code).
 const zombies=routes.map((route,i)=>({name:route.name,deck:route.deck,x:route.points[0][0],z:route.points[0][1],mode:'hidden',target:1,dir:1,heading:0,blocked:0,doubt:0,lost:0}))
 zombies[0].x=gate-7.6;zombies[0].z=49.5
 const quiet={zombie:null,chase:false,static:false}
 const state={phase:'sleep',started:false,clue:0,hasKey:false,alert:false,escaped:false,caught:0,seconds:0,sceneTime:0,objective:'',note:'',
  zombies,ghost:zombies[0],audio:quiet}
 let faded=false,noticeTimer=0,noteTimer=0,lineTimer=0,gateTold=-9,boxTold=-9,beat=0,turnFrom=0,turnTo=0,rooted=0,hissing=false

 function say(text,seconds=3.5){notice.textContent=text;notice.classList.add('show');noticeTimer=seconds}
 // A sheet of paper the player reads while the game keeps running.
 function note(text,seconds=9){state.note=text;paper.textContent=text;paper.classList.add('show');noteTimer=seconds;sound?.event('paper')}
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

 // Props for the clues. Unlit materials, so they read in the dark.
 const flat=color=>new T.MeshBasicMaterial({color})
 const box=(parent,w,h,d,x,y,z,color)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),flat(color));m.position.set(x,y,z);parent.add(m);return m}
 function prop(spot,turn,build){
  const g=new T.Group();build(g)
  g.position.set(spot.x,height(spot.deck,spot.x,spot.z),spot.z);g.rotation.y=turn;world.add(g);g.updateMatrixWorld(true);return g
 }
 // Notice board: two posts, a green panel under a small roof, one pale sheet.
 prop({...clues.board,z:clues.board.z-1.1},0,g=>{
  box(g,.1,2.3,.1,-1.05,1.15,0,0x4a4f55);box(g,.1,2.3,.1,1.05,1.15,0,0x4a4f55)
  box(g,2.3,.1,.5,0,2.32,.1,0x3a3f45);box(g,2.1,1.25,.06,0,1.45,0,0x1f4a3c)
  box(g,.62,.84,.02,-.2,1.45,.04,0xe9e2cc);box(g,.4,.3,.02,.62,1.66,.04,0xc9c2a8);box(g,.4,.3,.02,.62,1.2,.04,0xb8c4c0)
  for(let i=0;i<6;i++)box(g,.46,.025,.02,-.2,1.72-i*.1,.055,0x55524a)
 })
 // Duty desk: a lectern with the logbook lying open and a dim red lamp.
 prop({...clues.book,z:clues.book.z-.75},0,g=>{
  box(g,.7,.95,.45,0,.475,0,0x5b4632);box(g,.8,.05,.55,0,.98,0,0x6d5540)
  box(g,.27,.03,.38,-.14,1.02,0,0xe9e2cc);box(g,.27,.03,.38,.14,1.02,0,0xddd5bd);box(g,.015,.035,.38,0,1.022,0,0x6b2a22)
  box(g,.06,.06,.06,.32,1.04,-.2,0xd8453a)
 })
 // Key box: a grey cabinet on the end wall with a keypad.
 const led=prop({...keySpot,z:keySpot.z-.85},0,g=>{
  box(g,.5,.62,.16,0,1.4,0,0x6e757a);box(g,.42,.54,.02,0,1.4,.085,0x8a9197)
  box(g,.13,.17,.02,.1,1.36,.1,0x22272b);g.userData.led=box(g,.03,.03,.02,.1,1.5,.1,0xd8453a)
 }).userData.led

 // The zombie instructors (src/game/instructor.js), a little larger than life.
 const bodies=zombies.map((zb,i)=>{const made=createInstructor();made.figure.scale.setScalar([1.15,1.08,1.22][i]);made.figure.visible=false;world.add(made.figure);return made})
 function place(i){const zb=zombies[i],f=bodies[i].figure;f.visible=zb.mode!=='hidden';f.rotation.y=zb.heading;f.position.set(zb.x,height(zb.deck,zb.x,zb.z),zb.z);f.updateMatrixWorld(true)}
 zombies.forEach((zb,i)=>place(i))
 function deploy(i,point){
  const zb=zombies[i],route=routes[i]
  zb.mode='patrol';zb.x=route.points[point][0];zb.z=route.points[point][1];zb.blocked=0
  zb.dir=point===route.points.length-1&&!route.loop?-1:1;zb.target=route.loop?(point+1)%route.points.length:point+zb.dir
  place(i)
 }

 function begin(){
  state.started=true;state.phase='home'
  objective(story.home)
 }
 function startFlee(){
  state.phase='flee';subtitle('');hissing=false;state.clue=Math.max(state.clue,1)
  zombies[0].mode='chase';zombies[0].blocked=0;rooted=rules.headStart
  // The corridor instructor starts mid-corridor, walking east.
  deploy(1,0);zombies[1].x=16;place(1)
  objective(story.flee);say(story.run,3);sound?.event('sting')
  lock(false)
 }
 // Jumps past the gate scene with the instructors on patrol. For tests.
 function skipStory(){
  startFlee();rooted=0;deploy(0,0)
 }
 function finish(way){
  state.escaped=way;state.audio=quiet;lock(true);sound?.event('escape')
  danger.className=''
  const end=el('gameEnd'),t=Math.round(state.seconds)
  end.innerHTML=`<div><h1>逃出校園</h1><p>側門在身後關上，街燈還亮著。<br>用時 ${Math.floor(t/60)} 分 ${t%60} 秒　·　被抓到 ${state.caught} 次</p><button id="gameAgain">再玩一次</button></div>`
  end.querySelector('button').onclick=()=>location.reload()
 }
 // Moves an instructor toward a point. With `solid` he obeys walls and
 // slides along them; returns 'arrived', 'moved' or 'blocked'.
 function moveZombie(zb,dt,tx,tz,speed,solid){
  const dx=tx-zb.x,dz=tz-zb.z,far=Math.hypot(dx,dz),stride=Math.min(far,speed*dt)
  if(far<1e-6)return 'arrived'
  zb.heading=Math.atan2(dx,dz)
  const ux=zb.x+dx/far*stride,uz=zb.z+dz/far*stride,free=(u,v)=>canWalk(zb.deck,zb.x,zb.z,u,v)
  if(!solid||free(ux,uz)){zb.x=ux;zb.z=uz}
  else if(Math.abs(dx)>.05&&free(zb.x+Math.sign(dx)*stride,zb.z))zb.x+=Math.sign(dx)*stride
  else if(Math.abs(dz)>.05&&free(zb.x,zb.z+Math.sign(dz)*stride))zb.z+=Math.sign(dz)*stride
  else return 'blocked'
  return far<=stride?'arrived':'moved'
 }
 // Whether he has a clear line to the player. Points along the line are
 // tested for standing room: a pillar or a railing does not hide anyone, two
 // metres of wall or building does. It does not matter where he stands.
 function inSight(zb,x,z,far){
  const n=Math.ceil(far/.5);let solid=0
  for(let i=1;i<n;i++){if(canStand(zb.deck,zb.x+(x-zb.x)*i/n,zb.z+(z-zb.z)*i/n))solid=0;else if(++solid>3)return false}
  return true
 }
 // One patrol step along route i. Works on any object shaped like a zombie,
 // so a planner can run copies of them forward in time.
 function stroll(i,zb,dt,fast=1){
  const [tx,tz]=routes[i].points[zb.target],n=routes[i].points.length
  if(moveZombie(zb,dt,tx,tz,rules.patrolSpeed*routes[i].pace*fast,false)!=='arrived')return
  if(routes[i].loop)zb.target=(zb.target+1)%n
  else{if(zb.target+zb.dir<0||zb.target+zb.dir>=n)zb.dir=-zb.dir;zb.target+=zb.dir}
 }
 // Whether instructor i, standing as zb does, notices someone at (x,z):
 // 'hear' or 'see' (he chases), 'glimpse' (too far to be sure: he grows wary)
 // or false. `wider` adds metres to his senses, for planning with a margin.
 function notices(i,zb,x,z,deck,running,wider=0){
  const far=Math.hypot(x-zb.x,z-zb.z)
  if(deck!==zb.deck)return false
  if(running&&far<routes[i].hear+wider)return 'hear'
  if(far<rules.near+wider)return 'see'
  if(far>=rules.see+wider)return false
  const ahead=(Math.sin(zb.heading)*(x-zb.x)+Math.cos(zb.heading)*(z-zb.z))/far
  if(ahead<=rules.cone-wider*.05||!inSight(zb,x,z,far))return false
  return far<rules.chaseAt+wider?'see':'glimpse'
 }

 // The scene at the main gate, driven by game time so it can be stepped.
 function playScene(dt,x,z,time){
  const t=state.sceneTime+=dt,g=zombies[0]
  const once=(n,at,run)=>{if(beat===n&&t>=at){beat++;run()}}
  once(0,0,()=>{
   lock(true);say(story.locked,3);sound?.event('lock');note(story.tag,scene.turn-.4);state.clue=1
   g.mode='stand';g.heading=Math.atan2(x-g.x,z-g.z)
   turnFrom=getYaw();turnTo=Math.atan2(x-g.x,z-g.z)
  })
  // Turn around: someone is standing in the yard.
  if(t>=scene.turn){
   const k=Math.min(1,(t-scene.turn)/1.2),ease=k*k*(3-2*k),diff=Math.atan2(Math.sin(turnTo-turnFrom),Math.cos(turnTo-turnFrom))
   setLook(turnFrom+diff*ease,.03)
  }
  once(1,scene.teacher,()=>{subtitle(story.teacher,'teacher');audio?.speak(story.teacher,{who:'teacher',pitch:.7,rate:.85})})
  once(2,scene.chime,()=>{subtitle('');sound?.event('chime')})
  once(3,scene.broadcast,()=>{subtitle(story.broadcast,'broadcast');audio?.speak(story.broadcast,{who:'pa',pitch:1.1,rate:1})})
  once(4,scene.threat,()=>{subtitle(story.threat,'threat');hissing=true;sound?.event('sting');audio?.speak(story.threat,{who:'teacher',pitch:.2,rate:.7})})
  once(5,scene.flee,startFlee)
  // He sways on the spot, then leans in as the threat is spoken.
  bodies[0].animate(dt,t>=scene.threat?1.4:.35,t>=scene.threat,time)
  place(0)
 }
 // What the sound engine needs: the nearest instructor and where he is.
 function listen(x,z,deck){
  let best=null
  zombies.forEach(zb=>{
   if(zb.mode==='hidden'||t0(zb))return
   const dist=Math.hypot(x-zb.x,z-zb.z)+Math.abs(deck-zb.deck)*14
   if(!best||dist<best.dist){const yaw=getYaw();best={dist,pan:((zb.x-x)*Math.cos(yaw)-(zb.z-z)*Math.sin(yaw))/Math.max(1,Math.hypot(x-zb.x,z-zb.z)),chasing:zb.mode==='chase'}}
  })
  state.audio={zombie:best,chase:zombies.some(zb=>zb.mode==='chase'),static:hissing}
 }
 // He is silent until he has spoken.
 const t0=zb=>zb.mode==='stand'&&state.sceneTime<scene.turn
 function caughtBy(i){
  state.caught++
  zombies.forEach(zb=>{if(zb.mode==='chase'||zb.mode==='wary')zb.mode='patrol'})
  deploy(i,routes[i].home)
  danger.className='caught';setTimeout(()=>{danger.className=''},900);sound?.event('caught')
  respawn();say('你在教室裡醒來。剛才那是夢嗎？',5)
 }

 // Called once per frame while the game is running.
 function update(dt,{x,z,deck,running,time}){
  if(noticeTimer>0&&(noticeTimer-=dt)<=0)notice.classList.remove('show')
  if(noteTimer>0&&(noteTimer-=dt)<=0)paper.classList.remove('show')
  if(lineTimer>0&&(lineTimer-=dt)<=0)subtitle('')
  if(!state.started||state.escaped)return
  state.seconds+=dt
  const atMainGate=deck===0&&z>55.6&&Math.abs(x-gate)<3.6
  const atSideGate=deck===0&&z>52.2&&Math.abs(x-sideGate.x)<sideGate.half+.4
  const at=spot=>deck===spot.deck&&Math.hypot(x-spot.x,z-spot.z)<rules.reach

  if(state.phase==='home'){
   if(atMainGate){state.phase='scene';state.sceneTime=0;beat=0;playScene(0,x,z,time)}
   else if(atSideGate&&state.seconds-gateTold>4){gateTold=state.seconds;say('側門也鎖著。');sound?.event('lock')}
   return
  }
  if(state.phase==='scene'){playScene(dt,x,z,time);listen(x,z,deck);return}

  const fast=state.alert?rules.alert:1
  for(let i=0;i<zombies.length;i++){
   const zb=zombies[i];if(zb.mode==='hidden')continue
   const far=Math.hypot(x-zb.x,z-zb.z)
   if(zb.mode==='patrol'||zb.mode==='wary'){
    if(zb.mode==='patrol')stroll(i,zb,dt,fast)
    const how=notices(i,zb,x,z,deck,running)
    if(how==='glimpse'&&zb.mode==='wary'&&(zb.doubt+=dt)>rules.doubt||how==='see'||how==='hear'){
     zb.mode='chase';zb.blocked=0;say(how==='hear'?'他聽見你的腳步聲了。':'他看見你了。');sound?.event('sting')
    }else if(how==='glimpse'){
     // Not sure yet: he stops, turns to look, then comes closer.
     if(zb.mode==='patrol'){zb.mode='wary';zb.doubt=0;say('他好像注意到你了。離開他的視線。',3);sound?.event('wary')}
     zb.lost=0;zb.heading=Math.atan2(x-zb.x,z-zb.z)
     if(zb.doubt>.7)moveZombie(zb,dt,x,z,rules.patrolSpeed*routes[i].pace*fast,true)
    }else if(zb.mode==='wary'){
     zb.doubt=Math.max(0,zb.doubt-dt*.5)
     if((zb.lost+=dt)>rules.forget){zb.mode='patrol';say('他移開了視線。')}
    }
   }else{
    if(deck!==zb.deck){zb.mode='patrol';say('他沒有跟過來。')}
    else if(far>rules.lose){zb.mode='patrol';say('他跟丟了。')}
    else if(i===0&&rooted>0){rooted-=dt;zb.heading=Math.atan2(x-zb.x,z-zb.z)}
    else{
     zb.blocked=moveZombie(zb,dt,x,z,rules.chaseSpeed*fast,true)==='blocked'?zb.blocked+dt:0
     if(zb.blocked>1.5){zb.mode='patrol';say('他被擋住了。')}
     if(Math.hypot(x-zb.x,z-zb.z)<rules.catch){caughtBy(i);state.audio=quiet;return}
    }
   }
   bodies[i].animate(dt,i===0&&rooted>0?1.4:zb.mode==='chase'?rules.chaseSpeed:zb.mode==='wary'?zb.doubt>.7?2:.4:rules.patrolSpeed*routes[i].pace,zb.mode==='chase',time+i*1.7)
   place(i)
  }
  danger.className=zombies.some(zb=>zb.mode==='chase')?'chase':zombies.some(zb=>zb.mode==='wary')?'wary':''
  // The key hints fade once the player has been moving for a while; H brings them back.
  if(!faded&&state.seconds>25){faded=true;document.body.classList.add('quiet')}
  listen(x,z,deck)

  if(state.clue<2&&at(clues.board)){state.clue=2;note(story.board);objective(story.toBook)}
  if(state.clue<3&&at(clues.book)){state.clue=3;note(story.book,11);if(!state.hasKey)objective(story.toBox)}
  if(!state.hasKey&&at(keySpot)){
   if(state.clue<3){if(state.seconds-boxTold>4){boxTold=state.seconds;say(story.boxLocked,4);sound?.event('lock')}}
   else{
    // Taking the key wakes the whole school: a guard walks the way to the side gate.
    state.hasKey=true;state.alert=true;led.material.color.set(0x5fe07a)
    objective(story.carry);say(story.boxOpen,6);sound?.event('pickup');sound?.event('chime')
    subtitle(story.alarm,'broadcast');lineTimer=6;audio?.speak(story.alarm,{who:'pa',pitch:1.1,rate:.95})
    deploy(2,0)
   }
  }
  if(atSideGate&&state.hasKey)finish('side')
  else if((atSideGate||atMainGate)&&state.seconds-gateTold>4){gateTold=state.seconds;say(atSideGate?'側門鎖著。需要鑰匙。':story.locked);sound?.event('lock')}
 }
 return {state,allowed,update,begin,skipStory,rules,routes,stroll,notices}
}
