import * as T from 'three'
import {createInstructor} from './instructor.js'
import {createSenior} from './senior.js'
import {rooms,room,doorstep,stepInside,buildRooms} from './rooms.js'
import {createKeypad,createLog} from './panels.js'
import {createDance,sheetText,song as danceRules} from './dance.js'

// Night escape rules: the play area, the scene at the school gate, the rooms
// behind the doors, the senior's unfinished exhibition, the instructors'
// office and the locked side gate. main.js owns the walker; this module is
// told where the player is each frame and answers with what happened.
//
// Story: the player wakes up and only wants to go home. The main gate is
// chained, an instructor appears, a broadcast says no instructor is on duty
// tonight, and the chase begins. Hiding in the toilets, the player meets a
// senior from 2008 whose graduation exhibition was never finished. Bringing
// back its three pieces lets her rest; she says where the side-gate key is:
// behind the calendar whiteboard in the instructors' office, whose door code
// is written in the duty logbook. Taking the key wakes every instructor.

export const startView='信義樓 · 二樓教室門口'
// Sliding side gate in the south-west corner (src/environment/west-gate.js).
export const sideGate={x:-46.1,z:54.2,half:2.3}
// The office door code, and the logbook it is written in (信義樓 third floor).
export const code='1218'
export const bookSpot={deck:2,x:24,z:-27.9}
// The three rooms that each hold one piece of the exhibition.
export const exhibits=['dye','banquet','dance']
// One instructor per zone. `loop` routes go round; the others walk to the end
// and back. `hear` is how far running carries, `pace` scales his patrol speed,
// `home` is the point he is sent to after catching the player.
export const routes=[
 {name:'court',deck:0,loop:true,hear:34,pace:1,home:2,points:[[-20,-2],[34,-2],[34,22],[-20,22]]},
 {name:'hall',deck:2,loop:false,hear:18,pace:.6,home:1,points:[[-14,-27.9],[43.5,-27.9],[46.8,-24],[46.8,28]]},
 {name:'guard',deck:0,loop:false,hear:22,pace:1,home:1,points:[[-46.5,30],[-46.5,-16]]}
]
export const patrol=routes[0].points
// see/cone: he can see that far ahead, inside a cone whose half-angle has this
// cosine, unless something solid is in the way. Inside chaseAt he gives chase
// at once; farther off he only grows wary, and chases after `doubt` seconds of
// watching. `forget` is how long he stays wary after losing sight.
// near: he notices anyone this close, whichever way he faces.
// search: seconds he looks around where he last saw the player, having
// walked there at searchSpeed.
// grab: a door does not save anyone he is this close behind.
// headStart: seconds he stays rooted after the gate scene.
export const rules={patrolSpeed:3.2,chaseSpeed:6.4,see:25,chaseAt:12,doubt:2,forget:2.5,cone:.5,near:4,lose:48,catch:1.25,headStart:1.5,reach:1.7,search:4,searchSpeed:4,grab:6,hear:1}
// Once the key is taken every instructor is faster and sharper: each rule is
// multiplied by its entry here. They still cannot see through walls.
export const boost={patrolSpeed:1.15,searchSpeed:1.2,chaseSpeed:1.3,see:1.2,chaseAt:1.2,hear:1.2,doubt:.75,forget:.7,search:1.75}
export const story={
 home:'時間很晚了。去校門口，回家。',
 locked:'校門鎖住了。',
 tag:'鎖上掛著一張牌子：\n「夜間門禁中。\n　側門備用鑰匙由值星教官保管。」',
 teacher:'同學，這麼晚了，怎麼還在學校？',
 broadcast:'請注意，本校今日並未安排任何教官值勤。',
 threat:'……於走廊奔跑者，格殺勿論。',
 run:'快跑！',
 flee:'甩開教官，躲進操場北側的廁所',
 stall:'躲進隔間',
 hush:'你屏住呼吸。',
 outside:'門外有拖行的腳步聲……停了一下，走遠了。',
 jeers:['「就憑妳也想上台？」','「撕掉啦，反正也沒人要看。」','（布料被撕開的聲音。笑聲漸漸遠去。）'],
 quiet:'外面安靜了。',
 corner:'角落裡好像有人',
 ask:'「同學，妳還好嗎？」',
 gone:'她不見了。地上留著一些紙。',
 papers:'看看她留在地上的東西',
 sheet:'2008 畢業展　工作單\n□ 服裝組：印花作品（印染教室，信義樓三樓）\n□ 宴席展示組：菜單（餐飲教室，仁愛樓三樓）\n□ 舞蹈組：排練表（舞蹈教室，教資中心四樓）\n三個格子都沒有打勾。紙的邊緣被撕破了。',
 diary:'（背面是她的筆記）\n2008 年 12 月 17 日　畢業展前一天\n衣服又被撕了。菜單少了最後一頁，排練表也不見了。\n教官說：展覽沒辦完，誰都不准離開學校。\n側門的鑰匙，他收走了。\n明天就要點名了。我還沒有做完。',
 thoughts:['2008 年……她被困在這裡，這麼多年了。','校門鎖死，教官還在外面。把她的展覽辦完，也許門才會開。'],
 memories:{dye:'那件衣服……我染了三個禮拜。',banquet:'最後一道菜……本來是要請全班吃的。',dance:'那支舞……我一個人練到天黑。'},
 danceSheet:'2008 畢業展｜舞蹈組　排練表\n'+sheetText+'\n每兩拍一步。・是停拍，一動也不能動。\n旁邊有人用鉛筆寫著：「跟著她跳。最後一段，她不會帶你。」',
 recorderFirst:'錄音機裡有一卷排練用的帶子。先找到排練表。',
 sheetName:'舞蹈排練表',
 play:'按下錄音機的播放鍵',
 danceStart:'帶子開始轉了。她轉過身，面向鏡子。',
 danceFail:{wrong:'跳錯了。',miss:'錯過了一拍。',early:'不在拍子上。'},
 danceReset:'她回到了教室中央。整首要從頭再來。',
 danceAssist:'這一次，你看得見拍子了。',
 danceDone:'音樂停了。她不再動了。',
 exhibition:n=>`完成學姊的畢業展：找回三件展品（${n}/3）`,
 items:{
  dye:'2008 畢業展｜服裝組\n作品 08-17：印花衣片，被撕成了四片，還有一張設計草圖。\n草圖角落寫著：「宴席組的菜單還沒交。」',
  banquet:'2008 畢業展｜宴席展示組　菜單\n前菜、湯品、主菜……最後一道的欄位被撕掉了。\n背面寫著：「舞蹈組最後排練：教資中心四樓。」',
  dance:'2008 畢業展｜舞蹈組\n整支舞跳完了。排練表最後一格，不知道是誰用紅筆打了勾。\n背面寫著：「服裝還在印染教室，別忘了。」'
 },
 itemNames:{dye:'印花衣片與草圖',banquet:'宴席菜單',dance:'舞蹈組的演出'},
 thanks:['謝謝你。……我的畢業展，終於辦完了。','教官收走的那把側門鑰匙，藏在教官室行事曆白板的後面。','教官室的門有密碼鎖。密碼，值星教官都寫在三樓走廊的值星簿上。'],
 toOffice:'到一樓穿堂的教官室，拿白板後面的側門鑰匙',
 book:'值星簿\n22:40　巡查完畢。教官室上鎖，門鎖密碼 1218。\n往後每一行都只寫著同一句話：\n不准奔跑。不准奔跑。不准奔跑。',
 padTitle:'教官室　門鎖',
 wrong:'密碼錯誤。',
 tamper:'警報：教官室門鎖遭人嘗試開啟。',
 opened:'門鎖開了。',
 board:'行事曆白板。每一格都寫著同樣的兩個字：巡查。',
 key:'白板後面用膠帶黏著一把生鏽的鑰匙，吊牌寫著「側門」。',
 alarm:'各值勤教官請注意：有學生尚未離校。',
 carry:'帶著鑰匙，到操場西南角的側門',
 dragged:'他把你從門裡拖了出來。',
 fiction:'本遊戲的學姊、霸凌、畢業展與靈異事件皆為虛構，教官亦為虛構角色。'
}
// Seconds into the gate scene at which each beat happens.
export const scene={turn:5,teacher:6.4,chime:9.8,broadcast:11,threat:15.2,flee:18}
// Seconds into hiding in the stall, and into the senior's farewell.
export const stall={outside:1.5,jeers:[5,8.5,12],end:16}
// Reading her papers: the back of the sheet, then what the player makes of it.
export const reading={diary:8,thoughts:[13,17.5],end:22.5}
// After an exhibit is picked up she remembers it aloud.
export const memory={at:1.2,end:5.2}
export const farewell={lines:[6.2,12,17.5],end:24}

// The play area: the court and the arcades around it, the entrance hall out
// to the main gate, the passage to the side gate, and upstairs the ring of
// corridors on the second to fourth floors with the stairs that join them.
// The west wing, the basement, the fifth floor and the streets are closed.
// `gate` is the main gate's x.
export function playArea(gate){
 return function allowed(deck,u,v){
  if(deck<0||deck>3)return false
  if(deck>=1)return u>-55&&u<52&&v<48&&!(v>27&&u<-48.6)
  if(u<=-49.5||v<=-29.5)return false
  if(v<=30.5)return u<48.5
  if(u<-43.5)return v<54.4
  // The arcade, and the foot of the south-east stair.
  if(v<34.7)return u<33||u>39.2&&u<41.4&&v<33
  // Hall, central stair and the yard in front, up to the main gate.
  return u>-9.4&&u<15.4&&v<57.6
 }
}
// Everything that closes the play area where the model would let the player
// walk on: [kind, deck, x, z, width, axis it runs along]. Each is something
// the player can see, and says why when walked into.
export const barriers=[
 ['wall',0,-9.6,50.15,14.5,'z'],['wall',0,15.6,51.15,12.5,'z'],   // yard either side of the main gate path
 ['shutter',0,15.6,40.6,2.4,'z'],                                 // hall, east door
 ['wall',0,33,33,5.2,'z'],['wall',0,36,30.7,6.4,'x'],              // east arcade
 ['wall',0,-49.75,49.6,10,'z'],['wall',0,-43.25,53.3,2.6,'z'],     // yard west of the side gate
 ['shutter',0,-.7,34.95,2.2,'x'],                                 // central stair, down to the basement
 ['desks',1,-50.4,26.9,2.4,'x'],['shutter',1,-48.7,33.8,5.6,'z'],  // second floor, west wing
 ['shutter',2,-48.7,33.4,2.6,'z'],['desks',2,52,33.6,2.6,'z'],
 ['shutter',3,-48.7,33.4,2.6,'z'],['desks',3,52,33.6,2.6,'z'],
 ['shutter',3,-6.2,34.95,2.2,'x'],['shutter',3,40.3,32.4,2.2,'x']  // stairs up to the fifth floor
]
const blocked={shutter:'鐵捲門拉下來了。',gate:'柵門鎖著。',desks:'課桌椅堆到天花板，過不去。'}

const style=`
#story{position:fixed;z-index:8;left:50%;bottom:calc(26px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(720px,90vw);display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
#story>*{position:static!important;transform:none;max-width:100%;box-sizing:border-box}
#notice{padding:9px 16px;background:#050d0ce0;border-radius:10px;color:#ffe4a0;white-space:nowrap}
#notice:not(.show),#note:not(.show),#prompt:empty{display:none}
#prompt{padding:8px 16px;background:#0d2a24e8;border:1px solid #c6efbc;border-radius:10px;color:#eafbe6;pointer-events:auto;cursor:pointer;white-space:nowrap}
#prompt:before{content:"E";display:inline-block;margin-right:10px;padding:0 7px;border-radius:5px;background:#c6efbc;color:#163d34;font-weight:700}
@media(pointer:coarse),(max-width:650px){#story{bottom:calc(170px + env(safe-area-inset-bottom))}#notice{white-space:normal;text-align:center}#prompt:before{content:"點"}}
body #subtitle.teacher:before{content:"教官　"}
body #subtitle.voices:before{content:"門外　"}
body #subtitle.senior:before{content:"學姊　"}
body #subtitle.senior{border-left-color:#e7b7c4}
body #subtitle.self:before{content:"（心想）"}
body #subtitle.self{font-style:italic;border-left-color:#ffe4a0}
#danger{position:fixed;inset:0;z-index:5;pointer-events:none;box-shadow:inset 0 0 160px 40px #b3160f;opacity:0;transition:opacity .3s}
#danger.wary{opacity:.5;box-shadow:inset 0 0 150px 30px #c9951a}
#danger.chase{opacity:.75}
#danger.caught{opacity:1;background:#3a0503e6;transition:none}
#danger.scare{opacity:1;box-shadow:inset 0 0 220px 90px #000;transition:none}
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
 const danger=el('danger'),stack=el('story'),notice=el('notice'),paper=el('note'),prompt=el('prompt')
 // Short remarks, the sheet being read, what E would do, then spoken lines at the very bottom.
 stack.append(notice,paper,prompt);const bar=document.querySelector('#subtitle');if(bar)stack.append(bar)
 // phase: sleep (opening still running) → home → scene (at the gate) → flee.
 // After that the flags say how far the story has got.
 const zombies=routes.map((route,i)=>({name:route.name,deck:route.deck,x:route.points[0][0],z:route.points[0][1],mode:'hidden',target:1,dir:1,heading:0,blocked:0,doubt:0,lost:0,wait:-1,seek:null,last:null}))
 zombies[0].x=gate-7.6;zombies[0].z=49.5
 const quiet={zombie:null,chase:false,static:false,indoor:false}
 const flags={restroom_encounter_started:false,senior_jumpscare_played:false,senior_2008_documents_found:false,exhibition_task_started:false,
  garment_collected:false,banquet_menu_collected:false,dance_sheet_collected:false,dance_completed:false,senior_restored:false,office_unlocked:false,
  side_gate_key_found:false,side_gate_unlocked:false,final_escape_completed:false}
 const itemFlag={dye:'garment_collected',banquet:'banquet_menu_collected',dance:'dance_completed'}
 const state={phase:'sleep',started:false,flags,items:0,hasKey:false,alert:false,escaped:false,caught:0,seconds:0,sceneTime:0,objective:'',note:'',
  room:null,inside:{x:0,z:0},hiding:false,dancing:false,dance:null,prompt:'',wrong:0,shake:0,zombies,ghost:zombies[0],audio:quiet}
 let faded=false,noticeTimer=0,noteTimer=0,lineTimer=0,told=-9,beat=0,turnFrom=0,turnTo=0,rooted=0,hissing=false,doing=null,scare=0,cues=[]
 const rule=k=>rules[k]*(state.alert&&boost[k]||1)

 function say(text,seconds=3.5){notice.textContent=text;notice.classList.add('show');noticeTimer=seconds}
 // A sheet of paper the player reads while the game keeps running. Named
 // sheets are kept in the notebook.
 const log=createLog()
 function note(text,seconds=9,name){state.note=text;paper.textContent=text;paper.classList.add('show');noteTimer=seconds;sound?.event('paper');if(name)log.add(name,text)}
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
  bar.classList.toggle('voices',speaker==='voices');bar.classList.toggle('senior',speaker==='senior');bar.classList.toggle('self',speaker==='self')
 }
 // Things that happen a while from now, in game time.
 const cue=(after,run)=>cues.push([state.seconds+after,run])

 // What closes the play area (see `barriers`).
 const mat=color=>new T.MeshLambertMaterial({color}),grey=mat(0x34383c),steel=mat(0x6f777c),dark=mat(0x2a2e31),wood=mat(0x7a5f42),iron=mat(0x4a4f55)
 const floorAt=(deck,x,z)=>{const h=height(deck,x,z);return Number.isFinite(h)?h:deck*3.7}
 for(const [kind,deck,x,z,w,axis] of barriers){
  const g=new T.Group(),part=(m,bw,bh,bd,bx,by,bz)=>{const b=new T.Mesh(new T.BoxGeometry(bw,bh,bd),m);b.position.set(bx,by,bz);g.add(b);return b}
  if(kind==='wall')part(grey,w,4.4,.4,0,2.2,0)
  else if(kind==='shutter'){
   part(steel,w,2.9,.1,0,1.45,0);part(dark,w,.14,.16,0,.07,0);part(dark,w+.2,.3,.3,0,3.05,0)
   for(let y=.3;y<2.9;y+=.22)part(dark,w,.02,.12,0,y,0)
   part(mat(0xd9b44c),.12,.16,.14,0,.28,0)
  }else if(kind==='gate'){
   for(let u=-w/2;u<=w/2;u+=.16)part(iron,.03,2.6,.04,u,1.3,0)
   for(const y of [.15,1.3,2.55])part(dark,w,.06,.08,0,y,0)
  }else{
   // Desks and chairs stacked to the ceiling.
   const n=Math.ceil(w/.7)
   for(let i=0;i<n;i++)for(let k=0;k<4;k++){
    const u=-w/2+(i+.5)*w/n,tilt=((i*7+k*3)%5-2)*.05
    const top=part(wood,.66,.05,.5,u,.74+k*.62,((i+k)%2-.5)*.12);top.rotation.z=tilt
    for(const a of [-1,1])for(const b of [-1,1])part(iron,.04,.58,.04,u+a*.28,.43+k*.62,b*.2+((i+k)%2-.5)*.12)
   }
  }
  g.position.set(x,kind==='wall'?floorAt(deck,x,z)-.4:floorAt(deck,x,z),z);if(axis==='z')g.rotation.y=Math.PI/2
  world.add(g);g.updateMatrixWorld(true)
 }

 // Rooms behind doors, the senior, and the duty desk with the logbook.
 const built=buildRooms(world,height)
 built.restroom.parts.papers.visible=false
 const senior=createSenior();senior.figure.visible=false;world.add(senior.figure)
 function placeSenior(id,x,z,turn,pose,lift=0){
  const o=built[id].origin,f=senior.figure
  senior.pose(pose);f.visible=true;f.position.set(o.x+x,o.y+lift,o.z+z);f.rotation.y=turn;f.scale.setScalar(pose==='scare'?1.25:1);f.updateMatrixWorld(true)
 }
 const refresh=o=>o.updateMatrixWorld(true)
 {
  const flat=color=>new T.MeshBasicMaterial({color}),g=new T.Group()
  const box=(w,h,d,x,y,z,color)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),flat(color));m.position.set(x,y,z);g.add(m)}
  box(.7,.95,.45,0,.475,0,0x5b4632);box(.8,.05,.55,0,.98,0,0x6d5540)
  box(.27,.03,.38,-.14,1.02,0,0xe9e2cc);box(.27,.03,.38,.14,1.02,0,0xddd5bd);box(.015,.035,.38,0,1.022,0,0x6b2a22)
  box(.06,.06,.06,.32,1.04,-.2,0xd8453a)
  g.position.set(bookSpot.x,height(bookSpot.deck,bookSpot.x,bookSpot.z),bookSpot.z-.75);world.add(g);refresh(g)
 }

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
  state.phase='flee';subtitle('');hissing=false
  zombies[0].mode='chase';zombies[0].blocked=0;rooted=rules.headStart
  // The corridor instructor starts his rounds upstairs.
  deploy(1,0)
  objective(story.flee);say(story.run,3);sound?.event('sting')
  lock(false)
 }
 // The objective that fits the flags.
 function aim(){
  objective(state.hasKey?story.carry:flags.senior_restored?story.toOffice:flags.exhibition_task_started?story.exhibition(state.items):
   flags.senior_jumpscare_played?story.papers:doing==='hidden'?story.corner:flags.restroom_encounter_started?story.stall:story.flee)
 }
 // Jumps ahead in the story, for tests: 'flee' is just past the gate scene
 // with the instructors on patrol, 'exhibition' has met the senior,
 // 'office' has finished her exhibition, 'key' has taken the key.
 function skipStory(to='flee'){
  startFlee();rooted=0;deploy(0,0)
  if(to==='flee')return
  Object.assign(flags,{restroom_encounter_started:true,senior_jumpscare_played:true,senior_2008_documents_found:true,exhibition_task_started:true})
  doing='hidden';zombies[0].mode='hidden';place(0);built.restroom.parts.papers.visible=true
  if(to!=='exhibition'){
   for(const id of exhibits){flags[itemFlag[id]]=true;built[id].parts.item.visible=false}
   flags.dance_sheet_collected=true
   state.items=3;flags.senior_restored=true
  }
  if(to==='key'){flags.office_unlocked=true;takeKey()}
  aim()
 }
 function finish(way){
  state.escaped=way;flags.side_gate_unlocked=flags.final_escape_completed=true;state.audio=quiet;lock(true);sound?.event('escape')
  danger.className='';prompt.textContent=''
  const end=el('gameEnd'),t=Math.round(state.seconds)
  end.innerHTML=`<div><h1>逃出校園</h1><p>側門在身後關上，街燈還亮著。<br>用時 ${Math.floor(t/60)} 分 ${t%60} 秒　·　被抓到 ${state.caught} 次</p><button id="gameAgain">再玩一次</button></div>`
  end.querySelector('button').onclick=()=>location.reload()
 }
 // Moves an instructor toward a point. With `solid` he obeys walls and
 // slides along them or steps round a pillar; returns 'arrived', 'moved' or 'blocked'.
 function moveZombie(zb,dt,tx,tz,speed,solid){
  const dx=tx-zb.x,dz=tz-zb.z,far=Math.hypot(dx,dz),stride=Math.min(far,speed*dt)
  if(far<1e-6)return 'arrived'
  zb.heading=Math.atan2(dx,dz)
  const ux=zb.x+dx/far*stride,uz=zb.z+dz/far*stride,free=(u,v)=>canWalk(zb.deck,zb.x,zb.z,u,v)
  if(!solid||free(ux,uz)){zb.x=ux;zb.z=uz;zb.dodge=0;zb.dodged=0}
  else if(Math.abs(dx)>.05&&free(zb.x+Math.sign(dx)*stride,zb.z))zb.x+=Math.sign(dx)*stride
  else if(Math.abs(dz)>.05&&free(zb.x,zb.z+Math.sign(dz)*stride))zb.z+=Math.sign(dz)*stride
  else{
   // Square against a pillar: step sideways round it, keeping to one side, but not for ever.
   const px=-dz/far*stride,pz=dx/far*stride,side=(zb.dodge?[zb.dodge]:[1,-1]).find(s=>free(zb.x+px*s,zb.z+pz*s))
   if(!side||(zb.dodged=(zb.dodged||0)+dt)>2.5)return 'blocked'
   zb.dodge=side;zb.x+=px*side;zb.z+=pz*side
  }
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
 function stroll(i,zb,dt){
  const [tx,tz]=routes[i].points[zb.target],n=routes[i].points.length
  if(moveZombie(zb,dt,tx,tz,rule('patrolSpeed')*routes[i].pace,false)!=='arrived')return
  if(routes[i].loop)zb.target=(zb.target+1)%n
  else{if(zb.target+zb.dir<0||zb.target+zb.dir>=n)zb.dir=-zb.dir;zb.target+=zb.dir}
 }
 // Whether instructor i, standing as zb does, notices someone at (x,z):
 // 'hear' or 'see' (he chases), 'glimpse' (too far to be sure: he grows wary)
 // or false. `wider` adds metres to his senses, for planning with a margin.
 function notices(i,zb,x,z,deck,running,wider=0){
  const far=Math.hypot(x-zb.x,z-zb.z)
  if(deck!==zb.deck)return false
  if(running&&far<routes[i].hear*rule('hear')+wider)return 'hear'
  if(far<rules.near+wider)return 'see'
  if(far>=rule('see')+wider)return false
  const ahead=(Math.sin(zb.heading)*(x-zb.x)+Math.cos(zb.heading)*(z-zb.z))/far
  if(ahead<=rules.cone-wider*.05||!inSight(zb,x,z,far))return false
  return far<rule('chaseAt')+wider?'see':'glimpse'
 }
 // He has lost the player: he goes to where he last saw them and looks around.
 function lose(zb,text,spot=zb.last){
  zb.mode='search';zb.seek=spot||{x:zb.x,z:zb.z};zb.wait=-1;zb.blocked=0;zb.doubt=0
  if(text)say(text)
 }

 // The scene at the main gate, driven by game time so it can be stepped.
 function playScene(dt,x,z,time){
  const t=state.sceneTime+=dt,g=zombies[0]
  const once=(n,at,run)=>{if(beat===n&&t>=at){beat++;run()}}
  once(0,0,()=>{
   lock(true);say(story.locked,3);sound?.event('lock');note(story.tag,scene.turn-.4,'校門鎖上的牌子')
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
   const dist=Math.hypot(x-zb.x,z-zb.z)+Math.abs(deck-zb.deck)*14+(state.room?6:0)
   if(!best||dist<best.dist){const yaw=getYaw();best={dist,pan:((zb.x-x)*Math.cos(yaw)-(zb.z-z)*Math.sin(yaw))/Math.max(1,Math.hypot(x-zb.x,z-zb.z)),chasing:zb.mode==='chase'}}
  })
  state.audio={zombie:best,chase:zombies.some(zb=>zb.mode==='chase'),static:hissing,indoor:!!state.room}
 }
 // He is silent until he has spoken.
 const t0=zb=>zb.mode==='stand'&&state.sceneTime<scene.turn
 function caughtBy(i,text='你在教室裡醒來。剛才那是夢嗎？'){
  state.caught++
  zombies.forEach(zb=>{if(zb.mode!=='hidden'&&zb.mode!=='stand')zb.mode='patrol'})
  deploy(i,routes[i].home)
  state.room=null;keypad.close()
  danger.className='caught';setTimeout(()=>{danger.className=''},900);sound?.event('caught')
  respawn();say(text,5)
 }

 // Going through a door. Anyone close behind pulls the player back out;
 // anyone farther off loses them and comes to look.
 function enter(id,x,z,deck){
  const r=room(id),step=doorstep(r)
  for(let i=0;i<zombies.length;i++){
   const zb=zombies[i];if(zb.mode!=='chase'||zb.deck!==deck)continue
   if(Math.hypot(x-zb.x,z-zb.z)<rules.grab){caughtBy(i,story.dragged);return}
   lose(zb,'',{x:step.x,z:step.z})
  }
  state.room=id;state.inside={x:0,z:r.d/2-.9};setLook(0,0);sound?.event('door')
  if(id==='restroom'&&!flags.restroom_encounter_started){flags.restroom_encounter_started=true;aim()}
 }
 function leave(){
  const step=doorstep(room(state.room))
  state.room=null;setLook(step.yaw,0);sound?.event('door')
 }
 // Hiding in the stall: the instructor passes, then voices from another year.
 function hide(){
  const r=room('restroom'),parts=built.restroom.parts,[hx,hz]=r.things.hide
  state.hiding=true;doing='hiding';lock(true);state.inside={x:hx,z:hz};setLook(-Math.PI/2,0)
  parts.stallDoor.position.set(-1.5,1.1,-1.7);parts.stallDoor.rotation.y=0;refresh(parts.stallDoor)
  say(story.hush,3);aim();sound?.event('door')
  cue(stall.outside,()=>{say(story.outside,3.2);sound?.event('steps')
   // Whoever was after the player gives up and goes back to his rounds, out of sight.
   if(zombies[0].mode!=='hidden'){zombies[0].mode='hidden';place(0)}})
  story.jeers.forEach((line,i)=>cue(stall.jeers[i],()=>{subtitle(line,'voices');sound?.event(i<2?'jeer':'rip');if(i)sound?.event('rip');if(i<2)audio?.speak(line.slice(1,-1),{who:'pa',pitch:1.6,rate:1.2})}))
  cue(stall.end,()=>{
   subtitle('');state.hiding=false;doing='hidden';lock(false);state.inside={x:r.things.stall[0],z:r.things.stall[1]}
   parts.stallDoor.position.set(-1.05,1.1,-2.3);parts.stallDoor.rotation.y=Math.PI/2;refresh(parts.stallDoor)
   const [sx,sz]=r.things.senior;placeSenior('restroom',sx,sz,Math.atan2(-sx,-sz),'crouch');parts.papers.visible=true
   // Out of the stall, facing the corner she is huddled in.
   setLook(Math.atan2(state.inside.x-sx,state.inside.z-sz),-.12)
   say(story.quiet,3);aim()
  })
 }
 // She looks up, and is in the player's face for a moment.
 function startle(){
  flags.senior_jumpscare_played=true;scare=.9;doing='scare'
  const yaw=getYaw(),{x,z}=state.inside
  placeSenior('restroom',x-Math.sin(yaw)*.62,z-Math.cos(yaw)*.62,yaw,'scare',-.2)
  danger.className='scare';sound?.event('scare')
 }
 function take(id){
  flags[itemFlag[id]]=true;state.items++;built[id].parts.item.visible=false
  note(story.items[id],10,story.itemNames[id]);sound?.event('pickup')
  // Her voice, from nowhere in particular: what this piece was to her.
  const line=story.memories[id],last=state.items===3
  cue(memory.at,()=>{subtitle(line,'senior');sound?.event('chime');audio?.speak(line,{who:'senior',pitch:1.2,rate:.85})})
  if(!last){cue(memory.end,()=>subtitle(''));aim();return}
  // The exhibition is complete: she comes back as she was, and says where the key is.
  const r=room(id),[gx,gz]=r.things.ghost
  objective('……')
  cue(farewell.lines[0]-.6,()=>{
   const {x,z}=state.inside;placeSenior(id,gx,gz,Math.atan2(x-gx,z-gz),'calm');sound?.event('chime')
   if(state.room===id)setLook(Math.atan2(x-gx,z-gz),0)      // the player turns to her
  })
  story.thanks.forEach((line,i)=>cue(farewell.lines[i],()=>{subtitle(line,'senior');audio?.speak(line,{who:'senior',pitch:1.2,rate:.9})}))
  cue(farewell.lines[1],()=>{flags.senior_restored=true})
  cue(farewell.end,()=>{subtitle('');senior.figure.visible=false;log.add('學姊說的話',story.thanks.slice(1).join('\n'));aim()})
 }
 // The dance room (src/game/dance.js): the sheet, the tape, and one whole song.
 const studio=room('dance'),stage=built.dance.parts
 const dance=createDance({figures:stage,at:{centre:studio.things.dancer,ghosts:studio.things.mirrored},sound,
  player:()=>({x:state.inside.x,z:state.inside.z,yaw:getYaw()}),
  onFail(reason){danger.className='scare';say(story.danceFail[reason],2)},
  onReset(){
   state.dancing=false;danger.className='';[state.inside.x,state.inside.z]=studio.things.spot;setLook(0,0)
   say(dance.state.fails===danceRules.assistAfter?story.danceAssist:story.danceReset,4)
  },
  onDone(){state.dancing=false;say(story.danceDone,4);take('dance')}
 })
 state.dance=dance.state
 function takeSheet(){flags.dance_sheet_collected=true;stage.item.visible=false;note(story.danceSheet,14,story.sheetName);sound?.event('pickup')}
 function startDance(){
  state.dancing=true;[state.inside.x,state.inside.z]=studio.things.spot;setLook(0,0)
  paper.classList.remove('show');noteTimer=0;say(story.danceStart,3.5);dance.start()
 }
 // Every instructor is out, and sharper than before.
 function takeKey(){
  const parts=built.office.parts
  parts.board.rotation.y=-1.9;refresh(parts.board);parts.key.visible=false
  state.hasKey=state.alert=flags.side_gate_key_found=true
  aim();say(story.key,6);sound?.event('pickup');sound?.event('chime')
  subtitle(story.alarm,'broadcast');lineTimer=6;audio?.speak(story.alarm,{who:'pa',pitch:1.1,rate:.95})
  if(zombies[0].mode==='hidden')deploy(0,1)
  if(zombies[2].mode==='hidden')deploy(2,0)
 }
 // Three wrong codes bring someone to the door.
 function tamper(){
  const step=doorstep(room('office')),zb=zombies[0]
  subtitle(story.tamper,'broadcast');lineTimer=5;sound?.event('chime');audio?.speak(story.tamper,{who:'pa',pitch:1.1,rate:1})
  if(zb.mode==='hidden')deploy(0,3)
  if(zb.mode!=='chase')lose(zb,'',{x:step.x,z:step.z})
 }
 const keypad=createKeypad({
  onKey:()=>sound?.event('key'),
  onEnter(entered){
   if(entered===code){
    flags.office_unlocked=true;sound?.event('unlock');say(story.opened,3)
    const led=built.office.door.userData.led;if(led)led.material.color.set(0x5fe07a)
    return true
   }
   sound?.event('deny');say(story.wrong,2.5)
   if(++state.wrong%3===0)tamper()
   return false
  },
  onClose(){lock(false);if(flags.office_unlocked&&!state.room&&pending)enter('office',pending.x,pending.z,pending.deck)
   pending=null}
 })
 let pending=null

 // What pressing E would do where the player stands: [label, action], or null.
 function reachable(x,z,deck){
  const near=(px,pz,r=rules.reach)=>Math.hypot(state.inside.x-px,state.inside.z-pz)<r
  if(state.hiding||scare>0||keypad.shown)return null
  if(state.room){
   const r=room(state.room),parts=built[r.id].parts,spot=name=>near(...r.things[name])
   if(r.id==='restroom'){
    if(!doing&&spot('stall'))return [story.stall,hide]
    if(doing==='hidden'&&!flags.senior_jumpscare_played&&near(...r.things.senior,2.3))return [story.ask,startle]
    if(flags.senior_jumpscare_played&&spot('papers'))return ['查看地上的文件',()=>{
     const first=!flags.exhibition_task_started
     flags.senior_2008_documents_found=flags.exhibition_task_started=true;note(story.sheet,reading.diary+.5,'2008 畢業展工作單')
     // The back of the sheet says why nobody was let out; the first time, the player thinks it over.
     cue(reading.diary,()=>note(story.diary,first?reading.end-reading.diary:11,'學姊的筆記'))
     if(!first)return
     aim();story.thoughts.forEach((line,i)=>cue(reading.thoughts[i],()=>subtitle(line,'self')));cue(reading.end,()=>subtitle(''))}]
   }
   if(r.id==='dance'&&flags.exhibition_task_started&&!flags.dance_completed){
    if(state.dancing)return null
    if(!flags.dance_sheet_collected&&spot('item'))return ['拿起'+story.sheetName,takeSheet]
    if(spot('recorder'))return flags.dance_sheet_collected?[story.play,startDance]:['查看錄音機',()=>say(story.recorderFirst,4)]
   }
   if(itemFlag[r.id]&&r.id!=='dance'&&!flags[itemFlag[r.id]]&&flags.exhibition_task_started&&spot('item'))return ['拿起'+story.itemNames[r.id],()=>take(r.id)]
   if(r.id==='office'&&spot('board'))return state.hasKey?null:flags.senior_restored?['掀開行事曆白板',takeKey]:['查看行事曆白板',()=>say(story.board,4)]
   if(near(0,r.d/2-.5,1.4))return ['離開'+r.name,leave]
   return null
  }
  for(const r of rooms){
   const step=doorstep(r)
   if(step.deck!==deck||Math.hypot(x-step.x,z-step.z)>=rules.reach)continue
   if(r.locked&&!flags.office_unlocked)return ['輸入'+r.name+'的門鎖密碼',()=>{pending={x,z,deck};lock(true);keypad.open(story.padTitle)}]
   return ['進入'+r.name,()=>enter(r.id,x,z,deck)]
  }
  if(deck===bookSpot.deck&&Math.hypot(x-bookSpot.x,z-bookSpot.z)<rules.reach)return ['翻閱值星簿',()=>note(story.book,11,'值星簿')]
  return null
 }
 let within=null
 function interact(){if(within&&state.phase==='flee'&&!state.escaped)within[1]()}
 prompt.addEventListener('click',interact)

 // Called once per frame while the game is running.
 function update(dt,{x,z,deck,running,time}){
  if(noticeTimer>0&&(noticeTimer-=dt)<=0)notice.classList.remove('show')
  if(noteTimer>0&&(noteTimer-=dt)<=0)paper.classList.remove('show')
  if(lineTimer>0&&(lineTimer-=dt)<=0)subtitle('')
  if(!state.started||state.escaped)return
  state.seconds+=dt
  const atMainGate=deck===0&&z>55.6&&Math.abs(x-gate)<3.6
  const atSideGate=deck===0&&z>52.2&&Math.abs(x-sideGate.x)<sideGate.half+.4

  if(state.phase==='home'){
   if(atMainGate){state.phase='scene';state.sceneTime=0;beat=0;playScene(0,x,z,time)}
   else if(atSideGate&&state.seconds-told>4){told=state.seconds;say('側門也鎖著。');sound?.event('lock')}
   return
  }
  if(state.phase==='scene'){playScene(dt,x,z,time);listen(x,z,deck);return}

  for(const c of cues.filter(c=>c[0]<=state.seconds)){cues.splice(cues.indexOf(c),1);c[1]()}
  // The jump: a moment in her face, then she is gone.
  state.shake=0
  dance.update(dt)
  if(state.room==='dance'){
   const me=stage.self.figure;me.visible=true;me.position.set(state.inside.x+dance.state.sway.x,0,state.inside.z+dance.state.sway.z);me.rotation.y=getYaw()+Math.PI;stage.self.breathe(state.seconds);me.updateMatrixWorld(true)
   state.shake=dance.state.shake
  }
  if(scare>0){
   state.shake=Math.min(1,scare*3)
   if((scare-=dt)<=0){senior.figure.visible=false;danger.className='';doing='gone';say(story.gone,4);aim()}
  }

  const hidden=!!state.room
  for(let i=0;i<zombies.length;i++){
   const zb=zombies[i];if(zb.mode==='hidden')continue
   const far=Math.hypot(x-zb.x,z-zb.z),pace=rule('patrolSpeed')*routes[i].pace
   let speed=pace
   if(zb.mode!=='chase'){
    if(zb.mode==='patrol')stroll(i,zb,dt)
    else if(zb.mode==='search'){
     // Walk to where the player was last seen, look both ways, give up.
     if(zb.wait<0){
      speed=rule('searchSpeed');const went=moveZombie(zb,dt,zb.seek.x,zb.seek.z,speed,true)
      zb.blocked=went==='blocked'?zb.blocked+dt:0
      if(went==='arrived'||zb.blocked>1)zb.wait=rule('search')
     }else{
      speed=.4;zb.heading+=Math.cos((rule('search')-zb.wait)*1.7)*dt*1.5
      if((zb.wait-=dt)<=0){zb.mode='patrol';zb.wait=-1}
     }
    }
    const how=hidden?false:notices(i,zb,x,z,deck,running)
    if(how==='glimpse'&&zb.mode==='wary'&&(zb.doubt+=dt)>rule('doubt')||how==='see'||how==='hear'){
     zb.mode='chase';zb.blocked=0;zb.last={x,z};say(how==='hear'?'他聽見你的腳步聲了。':'他看見你了。');sound?.event('sting')
    }else if(how==='glimpse'){
     // Not sure yet: he stops, turns to look, then comes closer.
     if(zb.mode!=='wary'){zb.mode='wary';zb.doubt=0;say('他好像注意到你了。離開他的視線。',3);sound?.event('wary')}
     zb.lost=0;zb.heading=Math.atan2(x-zb.x,z-zb.z)
     if(zb.doubt>.7){moveZombie(zb,dt,x,z,pace,true);speed=2}else speed=.4
    }else if(zb.mode==='wary'){
     zb.doubt=Math.max(0,zb.doubt-dt*.5);speed=.4
     if((zb.lost+=dt)>rule('forget')){zb.mode='patrol';say('他移開了視線。')}
    }
   }else{
    speed=rule('chaseSpeed')
    if(deck!==zb.deck)lose(zb,'他沒有跟過來。')
    else if(far>rules.lose)lose(zb,'他跟丟了。')
    else if(i===0&&rooted>0){rooted-=dt;zb.heading=Math.atan2(x-zb.x,z-zb.z);speed=1.4}
    else{
     zb.last={x,z}
     zb.blocked=moveZombie(zb,dt,x,z,speed,true)==='blocked'?zb.blocked+dt:0
     if(zb.blocked>1.5)lose(zb,'他被擋住了。',{x:zb.x,z:zb.z})
     if(Math.hypot(x-zb.x,z-zb.z)<rules.catch){caughtBy(i);state.audio=quiet;return}
    }
   }
   bodies[i].animate(dt,speed,zb.mode==='chase',time+i*1.7)
   place(i)
  }
  if(scare<=0&&dance.state.mode!=='scare')danger.className=zombies.some(zb=>zb.mode==='chase')?'chase':zombies.some(zb=>zb.mode==='wary')?'wary':''
  // The key hints fade once the player has been moving for a while; H brings them back.
  if(!faded&&state.seconds>25){faded=true;document.body.classList.add('quiet')}
  listen(x,z,deck)

  within=reachable(x,z,deck)
  const label=within?within[0]:''
  if(label!==state.prompt){state.prompt=label;prompt.textContent=label}
  if(state.room)return
  if(atSideGate&&state.hasKey){finish('side');return}
  if((atSideGate||atMainGate)&&state.seconds-told>4){told=state.seconds;say(atSideGate?'側門鎖著。需要鑰匙。':story.locked);sound?.event('lock')}
  // Walking into something that closes the way says what it is.
  if(state.seconds-told>5)for(const [kind,level,bx,bz,w,axis] of barriers){
   if(level!==deck||!blocked[kind])continue
   const along=axis==='x'?x-bx:z-bz,across=axis==='x'?z-bz:x-bx
   if(Math.abs(along)<w/2+.3&&Math.abs(across)<1.2){told=state.seconds;say(blocked[kind]);break}
  }
 }
 // Where the camera stands while the player is in a room, or null.
 function inside(){
  if(!state.room)return null
  const o=built[state.room].origin
  const sway=state.dancing?dance.state.sway:{x:0,z:0}
  return {x:o.x+state.inside.x+sway.x,y:o.y,z:o.z+state.inside.z+sway.z}
 }
 function walk(dx,dz){if(state.room&&!state.hiding&&!state.dancing)stepInside(room(state.room),state.inside,dx,dz)}
 return {state,allowed,update,begin,skipStory,interact,inside,walk,rules,boost,routes,stroll,notices,keypad,log,dance}
}
