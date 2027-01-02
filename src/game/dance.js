// The dance room's level: one whole song danced with the mannequin. It has
// nothing to do with the instructors. Everything about the song is data:
// `lines` is the rehearsal sheet, `steps` the timeline made from it.
//
// Rules: each step must be pressed within `window` seconds of its beat. A
// wrong key, a missed beat, a key during a rest or a key outside any window
// ends the song at once: the mannequin is in the player's face, and the whole
// song starts over. After `assistAfter` failures the screen shows each beat
// coming, but the rule stays the same.
export const song={bpm:90,countIn:4,every:2,window:.25,tail:2,assistAfter:3,scare:1.7}
export const lines=[
 ['left','right','left','right','forward','back','turn','hold'],
 ['forward','forward','back','back','left','right','turn','hold'],
 ['left','left','right','right','turn','forward','back','hold'],
 ['right','left','back','forward','turn','hold','turn','hold']
]
export const glyph={left:'←',right:'→',forward:'↑',back:'↓',turn:'↻',hold:'・'}
export const keys={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',Space:'turn'}
export const beat=60/song.bpm
export const steps=lines.flat().map((move,i)=>({at:(song.countIn+i*song.every)*beat,move,line:Math.floor(i/lines[0].length)}))
export const length=steps.at(-1).at+song.tail*beat
// The mannequin does each step one beat ahead of the player, except in the
// last line, where she stands still. The mirror gains a dancer at each of
// `appear` (step numbers); they are half a beat early or late, dance the
// wrong steps in the last line, and on the `stare` steps all face the player.
export const lead={ahead:1,until:24}
export const mirror={appear:[8,16,24],offset:[.5,-.5,.5],stare:[29,31]}
export const sheetText=lines.map((line,i)=>`第${'一二三四'[i]}段　`+line.map(m=>glyph[m]).join(' ')).join('\n')

const style=`
#dance{position:fixed;z-index:7;left:50%;top:92px;transform:translateX(-50%);padding:12px 18px 10px;background:#0b1211e6;border:1px solid #e7b7c455;border-radius:12px;text-align:center;color:#f1e6e9;pointer-events:none}
#dance[hidden]{display:none}
#dance b{display:block;font:600 12px system-ui;letter-spacing:3px;color:#e7b7c4;margin-bottom:6px}
#dance .row{display:flex;gap:8px;justify-content:center}
#dance .row span{width:34px;height:34px;display:grid;place-items:center;border-radius:8px;background:#1d2726;font:600 20px system-ui;color:#8f9a97}
#dance .row span.done{background:#3d5a4b;color:#d9ffe6}
#dance.assist .row span.now{outline:2px solid #ffe4a0;color:#fff}
#dance .cue{display:none;margin:10px auto 2px;width:260px;height:8px;border-radius:4px;background:#1d2726;overflow:hidden}
#dance.assist .cue{display:block}
#dance .cue i{display:block;height:100%;width:0;background:#ffe4a0}
#dance .cue i.go{background:#7dffa8}
#dance small{display:block;margin-top:8px;color:#8a9793;font-size:12px;letter-spacing:1px}
`
const ease=p=>Math.min(1,Math.max(0,p))

// figures: {lead, leadImage, self, ghosts[]} from src/game/dancer.js; leadImage
// stands in the mirror. at: {centre:[x,z], ghosts:[[x,z]...]} in room coordinates.
// player(): {x,z,yaw} of the player in the room. Hooks: onStart, onFail(reason), onReset, onDone.
export function createDance({figures,at,player,sound,onFail,onReset,onDone}){
 document.head.append(Object.assign(document.createElement('style'),{textContent:style}))
 const hud=Object.assign(document.createElement('div'),{id:'dance',hidden:true})
 hud.innerHTML=`<b></b><div class="row">${lines[0].map(()=>'<span></span>').join('')}</div><div class="cue"><i></i></div><small>W ↑　S ↓　A ←　D →　空白鍵 ↻　・不要動</small>`
 document.body.append(hud)
 const title=hud.querySelector('b'),cells=[...hud.querySelectorAll('.row span')],bar=hud.querySelector('.cue i')
 // mode: idle → play → (scare → idle) or done.
 const state={mode:'idle',t:0,next:0,fails:0,assist:false,reason:'',shake:0,sway:{x:0,z:0}}
 let half=-1,wait=0,mine=null,shown=''
 const per=lines[0].length
 const twin=fn=>{fn(figures.lead);fn(figures.leadImage)}
 const set=(f,x,z,turn)=>{f.figure.position.set(x,0,z);f.figure.rotation.y=turn;f.figure.updateMatrixWorld(true)}
 function rest(){
  twin(f=>{f.pose(null);set(f,at.centre[0],at.centre[1],state.mode==='idle'||state.mode==='done'?0:Math.PI)})
  figures.ghosts.forEach(g=>{g.figure.visible=false})
  figures.self.pose(null);state.sway.x=state.sway.z=0
 }
 function start(){
  if(state.mode!=='idle')return
  state.mode='play';state.t=0;state.next=0;state.reason='';half=-1;mine=null;shown=''
  state.assist=state.fails>=song.assistAfter;hud.classList.toggle('assist',state.assist);hud.hidden=false
  sound?.event('tape');rest();draw()
 }
 function fail(reason){
  state.mode='scare';state.reason=reason;state.fails++;wait=song.scare;hud.hidden=true
  sound?.event('tapestop');sound?.event('scare')
  // She is suddenly in front of whoever got it wrong.
  const p=player(),fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw)
  twin(f=>{f.pose('scare');set(f,p.x+fx*.72,p.z+fz*.72,p.yaw)})
  figures.lead.figure.position.y=figures.leadImage.figure.position.y=-.06
  twin(f=>f.figure.updateMatrixWorld(true))
  onFail?.(reason)
 }
 // A step key. Anything pressed where no step is due ends the song.
 function press(move){
  if(state.mode!=='play'||state.t<steps[0].at-beat)return
  const s=steps[state.next]
  if(!s||Math.abs(state.t-s.at)>song.window)return fail('early')
  if(s.move==='hold'||s.move!==move)return fail('wrong')
  state.next++;mine={move,from:state.t};sound?.event('step');draw()
 }
 // Which step a dancer who is `shift` seconds ahead is in the middle of.
 function doing(shift,span=beat*1.15){
  const t=state.t+shift,i=Math.floor((t-steps[0].at)/(song.every*beat)),s=steps[i]
  if(!s)return null
  const p=(t-s.at)/span
  return p<=1?{i,move:s.move,p}:null
 }
 function draw(){
  const line=steps[Math.min(state.next,steps.length-1)].line,first=line*per
  const text=state.t<steps[0].at-beat?'預備':`第 ${line+1} 段 ／ ${lines.length}`
  if(text!==shown){shown=text;title.textContent=text}
  cells.forEach((c,i)=>{c.textContent=glyph[lines[line][i]];c.className=first+i<state.next?'done':first+i===state.next?'now':''})
 }
 function update(dt){
  state.shake=0
  if(state.mode==='scare'){
   state.shake=Math.min(1,wait*2.5)
   if((wait-=dt)<=0){state.mode='idle';rest();onReset?.()}
   return
  }
  if(state.mode!=='play')return
  state.t+=dt
  // The tape: one call per half beat, so the music stops the moment the song does.
  for(const now=Math.floor(state.t/(beat/2));half<now;)sound?.event('dance',++half)
  // A beat gone by with nothing pressed: fine for a rest, the end otherwise.
  while(state.next<steps.length&&state.t>steps[state.next].at+song.window){
   if(steps[state.next].move!=='hold')return fail('miss')
   state.next++;draw()
  }
  if(state.next===steps.length&&state.t>=length){state.mode='done';hud.hidden=true;rest();sound?.event('pickup');onDone?.();return}
  if(state.t<steps[0].at)draw()
  if(state.assist){const s=steps[state.next],left=s?s.at-state.t:9;bar.style.width=ease(1-left/(song.every*beat))*100+'%';bar.className=Math.abs(left)<=song.window?'go':''}

  // She leads, a beat ahead, until the last line.
  const hers=doing(lead.ahead*beat)
  twin(f=>{f.pose(hers&&hers.i<lead.until?hers.move:null,hers?hers.p:0);set(f,at.centre[0],at.centre[1],Math.PI)})
  // The ones in the mirror.
  const p=player(),staring=mirror.stare.some(i=>state.t>steps[i].at-beat*.5&&state.t<steps[i].at+beat*1.2)
  figures.ghosts.forEach((g,i)=>{
   const [gx,gz]=at.ghosts[i],seen=state.t>=steps[mirror.appear[i]].at-beat
   g.figure.visible=seen;if(!seen)return
   const theirs=doing(mirror.offset[i]*beat),wrong=theirs&&theirs.i>=lead.until?steps[(theirs.i+i+3)%steps.length].move:theirs?.move
   g.pose(staring?null:wrong||null,theirs?theirs.p:0)
   set(g,gx,gz,staring?Math.atan2(p.x-gx,p.z-gz):Math.PI)
  })
  // The player's own step, in the mirror and as a small sway of the view.
  const q=mine?(state.t-mine.from)/(beat*.9):2,k=q<=1?Math.sin(Math.PI*q):0,m=q<=1?mine.move:null
  figures.self.pose(m,q);state.sway.x=m==='left'?-.22*k:m==='right'?.22*k:0;state.sway.z=m==='forward'?-.22*k:m==='back'?.22*k:0
 }
 // Step keys go to the dance and nowhere else while the song plays.
 addEventListener('keydown',e=>{
  if(state.mode!=='play'&&state.mode!=='scare')return
  if(!(e.code in keys)&&e.code!=='KeyE')return
  e.stopPropagation();e.preventDefault()
  if(!e.repeat&&keys[e.code])press(keys[e.code])
 },true)
 rest()
 return {state,start,press,update,rest}
}
