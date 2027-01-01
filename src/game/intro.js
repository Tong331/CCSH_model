import {createBroadcast} from './broadcast.js'

// Lines from knowledge/plan.md.
export const introLines={
 patrol:'學務處報告，教官即將進行夜間巡查，請各班同學保持安靜。於走廊奔跑、擅自進入其他班級者，格殺勿論。',
 correction:'請注意，本校今日並未安排任何教官值勤。',
 open:'趁校門還開著，離開學校。',
 sealed:'校門已經關閉。',
 objective:'校門不見了。找到離開學校的方法。'
}
// Seconds the gate stays open after the controls are handed back.
export const gateDelay=60

const style=`
#gameStart{position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:#030807;color:#dfeee9;text-align:center;transition:opacity 1.6s}
#gameStart.waking{opacity:0;pointer-events:none}
#gameStart h1{font:600 26px system-ui;letter-spacing:6px;margin:0 0 10px}
#gameStart p{color:#9fbab3;margin:0 0 26px;line-height:1.7}
#gameStart button{background:#c6efbc;color:#163d34;padding:12px 26px;font-size:16px;min-height:44px}
#subtitle{position:fixed;z-index:8;left:50%;bottom:calc(118px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(720px,88vw);padding:12px 18px;background:#050d0ce0;border-left:3px solid #c6efbc;border-radius:8px;font-size:16px;line-height:1.65;pointer-events:none}
#subtitle:before{content:"廣播　";color:#c6efbc;font-size:12px;letter-spacing:2px}
#subtitle.distorted{border-left-color:#d8584f;color:#ffd9d4;text-shadow:1px 0 #d8584f99,-1px 0 #4fc3d899;animation:jitter .18s steps(2) infinite}
#subtitle.distorted:before{color:#d8584f}
#objective{position:fixed;z-index:6;top:18px;left:50%;transform:translateX(-50%);padding:9px 16px;background:#050d0cd0;border:1px solid #c6efbc70;border-radius:10px;color:#e9f6e4;pointer-events:none;white-space:nowrap}
.photo-held #objective{display:none}
.game select,.game footer button:not(#mode),.game #more{display:none!important}
.intro #pad,.intro footer,.intro select,.intro #more,.intro aside{visibility:hidden}
@keyframes jitter{50%{transform:translateX(calc(-50% + 1.5px))}}
@media(prefers-reduced-motion:reduce){#subtitle.distorted{animation:none}}
`

// Runs the opening: start screen → wake up at the desk → distorted patrol
// broadcast → static → corrected broadcast → controls handed back.
// `host` is supplied by main.js: lock(bool) freezes movement, setPitch(v)
// tilts the head, pitch is the resting look angle of the start view,
// sealGate() walls off the school gate.
export function runIntro(host,{quick=false}={}){
 document.head.append(Object.assign(document.createElement('style'),{textContent:style}))
 const broadcast=createBroadcast({quick})
 const start=document.createElement('div')
 start.id='gameStart'
 start.innerHTML='<div><h1>晚自習</h1><p>你在教室裡睡著了。<br>醒來時，整棟樓只剩下你一個人。</p><button id="gameBegin">睜開眼睛</button></div>'
 document.body.append(start)
 document.body.classList.add('intro')
 const link=document.querySelector('#escape')
 if(link){link.textContent='回到漫遊';link.href=location.pathname}
 host.lock(true)
 host.setPitch(-1.05)
 const state={phase:'start',done:false}
 async function play(){
  broadcast.unlock()
  state.phase='waking';start.classList.add('waking')
  // Lift the head from the desk while the black screen fades.
  const from=-1.05,to=host.pitch,steps=40
  for(let i=1;i<=steps;i++){const k=i/steps;host.setPitch(from+(to-from)*k*k*(3-2*k));await broadcast.sleep(2.4/steps)}
  start.remove()
  state.phase='patrol';await broadcast.chime();await broadcast.say(introLines.patrol,{distorted:true})
  state.phase='static';await broadcast.staticBurst(1.6)
  state.phase='correction';await broadcast.say(introLines.correction)
  broadcast.clear()
  const objective=document.createElement('div')
  objective.id='objective';objective.textContent=introLines.open
  document.body.append(objective)
  document.body.classList.remove('intro')
  host.lock(false)
  state.phase='play';state.done=true
  // The gate stays open for a while, then the wall goes up.
  await broadcast.sleep(gateDelay)
  host.sealGate()
  state.sealed=true
  await broadcast.chime();await broadcast.say(introLines.sealed);broadcast.clear()
  objective.textContent=introLines.objective
 }
 start.querySelector('button').addEventListener('click',()=>{if(state.phase==='start')play()},{once:true})
 return state
}
