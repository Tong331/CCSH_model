// Night escape: going home, the scene at the chained gate, the chase, the
// senior in the toilets, her three exhibits, the office keypad, the key behind
// the whiteboard, the side gate, and how the instructors behave. Frames are
// stepped by hand, so results are repeatable.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const bundle=file=>{
 const js=require('esbuild').buildSync({entryPoints:[file],bundle:true,write:false,format:'cjs',external:['three']}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,()=>({}));return m.exports
}
const {playArea,sideGate,story,scene,stall,farewell,reading,memory,exhibits,bookSpot,code,routes,boost}=bundle('src/game/escape.js')
const {rooms,doorstep}=bundle('src/game/rooms.js')
const {steps,song,length:songLength,beat}=bundle('src/game/dance.js')
const room=id=>rooms.find(r=>r.id===id)
;(async()=>{
 // The rule itself.
 const allowed=playArea(1.84)
 assert.ok(allowed(1,7.27,-27.95)&&allowed(0,0,0)&&allowed(0,sideGate.x,53)&&allowed(0,1.84,57)&&allowed(2,47,0)&&allowed(1,-6,36)&&allowed(3,12.9,-50),'start, court, both gates, the ring upstairs and the central stair are inside')
 assert.ok(!allowed(-1,0,36)&&!allowed(4,-6,36)&&!allowed(1,-56,40)&&!allowed(0,-60,48)&&!allowed(0,40,50)&&!allowed(0,20,-50)&&!allowed(0,1.84,59),'basement, fifth floor, west wing and the streets are outside')
 for(const r of rooms){const s=doorstep(r);assert.ok(allowed(s.deck,s.x,s.z),r.id+' door is inside the play area')}

 fs.mkdirSync('references/escape',{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const open=async()=>{
  const p=await browser.newPage({viewport:{width:480,height:300}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await require('./movement-page.cjs')(p,fs.readFileSync('scripts/playthrough-bot.js','utf8')+`
   window.clock=performance.now()+500
   window.spoken=[]
   window.step=(n=1,dt=.05)=>{for(let i=0;i<n;i++){tick(window.clock+=dt*1000)
    const bar=document.querySelector('#subtitle'),t=bar&&!bar.hidden?bar.className+'|'+bar.textContent:''
    if(t&&spoken.at(-1)!==t)spoken.push(t)}}
   // Drive the bot until it arrives, at most the given seconds.
   window.walk=(seconds)=>{for(let i=0;i<seconds*20;i++){if(bot.drive(.05)){step();return true}step();if(escape.state.escaped||locked)return true}return false}
   window.put=(d,u,v,face,held={})=>{escape.state.room=null;deck=d;active=null;lookout=0;x=u;z=v;if(face!==undefined)yaw=face;keys=held}
   window.putStart=()=>{const [,a,b,,,h]=views[startIndex];put(Math.round((h-1.65)/3.7),a,b)}
   window.hold=held=>{keys=held}
   window.deaf=()=>{escape.rules.see=0;escape.rules.near=0;escape.rules.hear=0}
   window.calm=()=>{for(const z of zombies())if(z.mode!=='hidden')z.mode='patrol'}
   window.zombies=()=>escape.state.zombies
   // Puts instructor i on his route at a point, walking toward the next one.
   window.post=(i,u,v,target,dir=1)=>Object.assign(zombies()[i],{x:u,z:v,target,dir,mode:'patrol',blocked:0})
   window.still=()=>{escape.rules.patrolSpeed=0}
   window.skip=to=>escape.skipStory(to)
   window.ghost=()=>escape.state.ghost
   window.gateX=gate
   window.facing=()=>yaw
   // The action key, a place to stand inside a room, and the keypad's buttons.
   window.act=()=>{step();escape.interact();step()}
   window.within=(u,v)=>{escape.state.inside={x:u,z:v};step()}
   window.type=digits=>{for(const d of digits)escape.keypad.press(d);step()}
   window.esc=escape
   // Dances every step on its beat until the song clock reaches t; returns how it stands.
   window.danceTo=t=>{const d=escape.dance.state;while(d.mode==='play'&&d.t<t){const s=danceSteps[d.next];if(s&&s.move!=='hold'&&d.t>=s.at-.02)escape.dance.press(s.move);step()}return {...d}}
   window.dancePress=move=>{escape.dance.press(move);step();return {...escape.dance.state}}
   import {steps as danceSteps} from './game/dance.js'
   window.here=()=>[x,z]
   window.pushWest=()=>{yaw=Math.PI/2;keys={KeyA:true};step(100);keys={};yaw=0;return escape.state.inside}
   window.corners=()=>escape.routes[1].points.map(([u,v])=>!!walker.resolve(2,null,u,v,u,v)&&escape.allowed(2,u,v))
  `)
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.tick=f})
  await p.goto('file://'+process.cwd()+'/index.html?game=1&quick',{timeout:90000})
  await p.click('#gameBegin')
  await p.waitForFunction(()=>window.__campus.intro.done,{},{timeout:30000,polling:100})
  await p.evaluate(()=>step(2))
  return {p,errors}
 }
 const state=p=>p.evaluate(()=>bot.state())
 const notice=p=>p.locator('#notice').textContent()
 const prompt=p=>p.locator('#prompt').textContent()
 const objective=p=>p.locator('#objective').textContent()
 const seconds=t=>Math.round(t/.05)

 // 1. The story from the classroom to the side gate, on foot.
 {
  const {p,errors}=await open()
  // Walks to a door, checks what E offers there, and goes in.
  const goIn=async id=>{
   const s=doorstep(room(id))
   const far=await p.evaluate(k=>bot.go((d,u,v)=>d===k.deck&&Math.hypot(u-k.x,v-k.z)<.7),s)
   assert.ok(far>3,'a route leads to the door of '+id)
   assert.ok(await p.evaluate(()=>walk(300)),'the walker reaches the door of '+id)
   await p.evaluate(()=>step(2))
  }
  const goOut=async id=>{
   await p.evaluate(d=>within(0,d/2-.9),room(id).d)
   assert.equal(await prompt(p),'離開'+room(id).name)
   await p.evaluate(()=>act())
   assert.equal((await state(p)).escape.room,null,'E at the door leaves '+id)
  }
  let s=await state(p)
  assert.equal(s.escape.phase,'home','the game starts with going home')
  assert.equal(s.escape.ghost.mode,'hidden','no instructor before the gate')
  assert.equal(await objective(p),story.home)
  // Before the story the doors do nothing and the side gate is just locked.
  await p.evaluate(k=>{put(k.deck,k.x,k.z);step(3);esc.interact();step()},doorstep(room('restroom')))
  assert.ok(await prompt(p)===''&&(await state(p)).escape.room===null,'doors stay shut before the chase')
  await p.evaluate(()=>{put(0,-46.1,53.2);step(5)})
  assert.equal(await notice(p),'側門也鎖著。')
  assert.equal((await state(p)).escape.phase,'home')

  // Walk to the main gate: it is chained, and the scene starts.
  await p.evaluate(()=>putStart())
  const toGate=await p.evaluate(()=>bot.go((d,u,v)=>d===0&&v>56&&Math.abs(u-gateX)<1.5))
  assert.ok(toGate>100,'a route leads from the classroom to the main gate')
  assert.ok(await p.evaluate(()=>walk(240)),'the walker reaches the main gate')
  s=await state(p)
  assert.equal(s.escape.phase,'scene','reaching the chained gate starts the scene: '+JSON.stringify(s))
  assert.ok(s.locked,'the player cannot move during the scene')
  assert.equal(await notice(p),story.locked)
  assert.equal(s.escape.ghost.mode,'stand','the instructor is standing in the yard')
  assert.ok(s.escape.note===story.tag&&await p.locator('#note.show').isVisible(),'the tag on the lock is shown')
  await p.screenshot({path:'references/escape/gate.jpg',quality:85})
  // Half way: the camera has turned to face him.
  await p.evaluate(t=>step(Math.round(t/.05)),scene.teacher+.5)
  const facing=await p.evaluate(()=>{const g=ghost(),s=bot.state();const want=Math.atan2(s.x-g.x,s.z-g.z);return Math.abs(Math.atan2(Math.sin(want-facing()),Math.cos(want-facing())))})
  assert.ok(facing<.02,'the player turns to face the instructor, off by '+facing)
  await p.screenshot({path:'references/escape/instructor.jpg',quality:85})
  await p.evaluate(t=>step(Math.round(t/.05)),scene.flee-scene.teacher)
  s=await state(p)
  assert.equal(s.escape.phase,'flee','the scene ends in the chase')
  assert.ok(!s.locked&&s.escape.ghost.mode==='chase','controls come back with the instructor chasing')
  assert.deepEqual(await p.evaluate(()=>spoken),['teacher|'+story.teacher,'|'+story.broadcast,'teacher distorted|'+story.threat],'the three lines play in order')
  assert.ok(await p.locator('#subtitle').isHidden())
  assert.equal(await objective(p),story.flee)
  assert.deepEqual(s.escape.zombies.map(z=>z.mode),['chase','patrol','hidden'],'the corridor instructor starts his rounds; the guard waits for the key')

  // Standing still gets the player caught; they wake up in the classroom.
  await p.evaluate(()=>step(120))
  s=await state(p)
  assert.equal(s.escape.caught,1,'he catches a player who does not run')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01,'caught players wake up in the classroom')

  // The rest of the story, with the instructors unable to notice.
  await p.evaluate(()=>{deaf();calm();spoken.length=0})
  // The toilets: hide in a stall, hear the voices, meet the senior.
  await goIn('restroom')
  assert.equal(await prompt(p),'進入廁所')
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.escape.room==='restroom'&&s.escape.flags.restroom_encounter_started,'E at the door goes in: '+JSON.stringify(s.escape.flags))
  assert.equal(await objective(p),story.stall)
  // Walking inside stays inside the walls.
  const wall=await p.evaluate(()=>pushWest())
  assert.ok(Math.abs(wall.x)<3&&Math.abs(wall.z)<3.5,'the room has walls: '+JSON.stringify(wall))
  await p.evaluate(([u,v])=>within(u,v),room('restroom').things.stall)
  assert.equal(await prompt(p),story.stall)
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.locked&&s.escape.hiding,'hiding in the stall holds the player still')
  await p.evaluate(n=>step(n),seconds(stall.end+.5))
  s=await state(p)
  assert.ok(!s.locked&&!s.escape.hiding&&s.escape.zombies[0].mode==='hidden','afterwards the instructor has gone')
  assert.deepEqual(await p.evaluate(()=>spoken),story.jeers.map(t=>'voices|'+t),'the voices outside play in order')
  assert.equal(await objective(p),story.corner)
  await p.screenshot({path:'references/escape/senior.jpg',quality:85})
  await p.evaluate(([u,v])=>within(u-1.2,v+1.2),room('restroom').things.senior)
  assert.equal(await prompt(p),story.ask)
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.escape.flags.senior_jumpscare_played&&s.escape.shake>0&&await p.locator('#danger.scare').count(),'she is suddenly in the player\'s face')
  await p.evaluate(()=>step(30))
  assert.equal(await notice(p),story.gone)
  assert.ok((await state(p)).escape.shake===0&&await prompt(p)!==story.ask,'the jump happens once')
  await p.evaluate(([u,v])=>within(u,v+.8),room('restroom').things.papers)
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.escape.note===story.sheet&&s.escape.flags.senior_2008_documents_found&&s.escape.flags.exhibition_task_started,'the 2008 work sheet starts the exhibition')
  assert.equal(await objective(p),story.exhibition(0))
  // The back of the sheet is her note on why nobody was let out, and the player says why he helps.
  await p.evaluate(()=>{spoken.length=0})
  await p.evaluate(n=>step(n),seconds(reading.diary+1))
  assert.equal((await state(p)).escape.note,story.diary,'the sheet turns over to her note')
  await p.evaluate(n=>step(n),seconds(reading.end-reading.diary))
  assert.deepEqual(await p.evaluate(()=>spoken),story.thoughts.map(t=>'self|'+t),'the player thinks it over')
  await goOut('restroom')

  // The dance room: the sheet, then the tape, then one whole song without a slip.
  const studio=room('dance').things,byTape=[studio.recorder[0]-1,studio.recorder[1]-.2]
  const restart=async()=>{
   await p.evaluate(n=>step(n),seconds(song.scare+.2))
   const d=(await state(p)).escape
   assert.ok(d.dance.mode==='idle'&&!d.dancing&&d.items===0&&d.inside.x===studio.spot[0]&&d.inside.z===studio.spot[1],'after the scare she is back in the middle and the player at the start')
   assert.equal(await prompt(p),story.play,'the tape can be started again from there')
   await p.evaluate(()=>act())
  }
  async function dance(){
   await p.evaluate(at=>within(...at),byTape)
   assert.equal(await prompt(p),'查看錄音機','the tape does nothing without the sheet')
   await p.evaluate(()=>act())
   assert.equal((await state(p)).escape.dance.mode,'idle')
   await p.evaluate(([u,v])=>within(u,v+1),studio.item)
   assert.equal(await prompt(p),'拿起'+story.sheetName)
   await p.evaluate(()=>act())
   s=await state(p)
   assert.ok(s.escape.note===story.danceSheet&&s.escape.flags.dance_sheet_collected&&s.escape.items===0,'the sheet is read, but the dance is not done')
   await p.evaluate(at=>within(...at),byTape)
   assert.equal(await prompt(p),story.play)
   await p.evaluate(()=>act())
   s=await state(p)
   assert.ok(s.escape.dancing&&s.escape.dance.mode==='play'&&s.escape.inside.z===studio.spot[1],'the song starts and the player is on the mark')
   // No walking during the song, and keys during the count-in do nothing.
   assert.deepEqual(await p.evaluate(()=>{hold({KeyW:true});step(10);hold({});return esc.state.inside}),{x:studio.spot[0],z:studio.spot[1]},'the player stays on the mark')
   assert.equal((await p.evaluate(()=>dancePress('left'))).mode,'play','a key in the count-in is ignored')
   assert.equal(await prompt(p),'','nothing else can be done while dancing')
   // A wrong step.
   let d=await p.evaluate(at=>{danceTo(at-.02);return dancePress('forward')},steps[0].at)
   assert.ok(d.mode==='scare'&&d.reason==='wrong'&&d.fails===1&&await p.locator('#danger.scare').count(),'a wrong step brings her to the player\'s face')
   assert.ok((await state(p)).escape.shake>0,'the view shakes')
   await restart()
   // A missed beat.
   d=await p.evaluate(n=>{danceTo(0);step(n);return {...esc.dance.state}},seconds(steps[0].at+song.window+.1))
   assert.ok(d.mode==='scare'&&d.reason==='miss'&&d.fails===2,'a missed beat ends the song')
   await restart()
   // A key between beats, and then a key on a rest.
   d=await p.evaluate(at=>{danceTo(at);return dancePress('right')},steps[1].at+song.window+.15)
   assert.ok(d.mode==='scare'&&d.reason==='early'&&d.next===2,'a key off the beat ends the song, however far it had got')
   await restart()
   assert.ok((await state(p)).escape.dance.assist&&await p.locator('#dance.assist').count(),'after three failures the beats are shown')
   d=await p.evaluate(at=>{danceTo(at-.02);return dancePress('turn')},steps[7].at)
   assert.ok(d.mode==='scare'&&d.reason==='wrong','moving on a rest ends the song')
   await restart()
   // The whole song.
   d=await p.evaluate(t=>danceTo(t),steps[24].at-.3)
   assert.ok(d.mode==='play'&&d.next===24,'three lines in')
   assert.equal(await p.evaluate(()=>esc.dance.state.mode&&[...document.querySelectorAll('#dance .row span.done')].length),0,'the last line starts empty')
   d=await p.evaluate(t=>danceTo(t+1),songLength)
   assert.ok(d.mode==='done'&&d.next===steps.length&&d.fails===4,'the whole song is danced')
   assert.ok(!(await state(p)).escape.dancing&&await p.locator('#dance').isHidden(),'the dance is over')
  }
  // The three exhibits, in any order.
  for(const [n,id] of ['dance','dye','banquet'].entries()){
   await goIn(id)
   assert.equal(await prompt(p),'進入'+room(id).name)
   await p.evaluate(()=>act())
   if(id==='dance')await dance()
   else{
    await p.evaluate(([u,v])=>within(u,v+1),room(id).things.item)
    assert.equal(await prompt(p),'拿起'+story.itemNames[id])
    await p.evaluate(()=>act())
   }
   s=await state(p)
   assert.ok(s.escape.items===n+1&&s.escape.note===story.items[id],'exhibit '+id+' is taken: '+JSON.stringify(s.escape.flags))
   assert.notEqual(await prompt(p),'拿起'+story.itemNames[id],'an exhibit is taken once')
   if(n<2){
    assert.equal(await objective(p),story.exhibition(n+1))
    await p.evaluate(()=>{spoken.length=0})
    await p.evaluate(n=>step(n),seconds(memory.end+.5))
    assert.deepEqual(await p.evaluate(()=>spoken),['senior|'+story.memories[id]],'she remembers the piece aloud')
    await goOut(id)
   }
  }
  // With all three she comes back as she was, and says where the key is.
  await p.evaluate(()=>{spoken.length=0})
  await p.evaluate(n=>step(n),seconds(farewell.lines[0]+1))
  await p.screenshot({path:'references/escape/farewell.jpg',quality:85})
  await p.evaluate(n=>step(n),seconds(farewell.end))
  s=await state(p)
  assert.ok(s.escape.flags.senior_restored,'the senior is at rest')
  assert.deepEqual(await p.evaluate(()=>spoken),[story.memories.banquet,...story.thanks].map(t=>'senior|'+t),'she remembers the last piece, then her three lines play in order')
  assert.equal(await objective(p),story.toOffice)
  await goOut('banquet')

  // The logbook has the code.
  const toBook=await p.evaluate(k=>bot.go((d,u,v)=>d===k.deck&&Math.hypot(u-k.x,v-k.z)<.8),bookSpot)
  assert.ok(toBook>3&&await p.evaluate(()=>walk(240)),'the walker reaches the logbook')
  await p.evaluate(()=>step(2))
  assert.equal(await prompt(p),'翻閱值星簿')
  await p.evaluate(()=>act())
  assert.ok((await state(p)).escape.note===story.book&&story.book.includes(code),'the logbook gives the door code')
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('#log').isVisible()&&await p.locator('#log article').count()>=6,'Tab lists everything read so far')
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('#log').isHidden())

  // The office door wants the code. Three wrong tries bring an instructor.
  await goIn('office')
  assert.equal(await prompt(p),'輸入教官室的門鎖密碼')
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.locked&&await p.locator('#keypad').isVisible()&&s.escape.room===null,'the keypad opens and the door stays shut')
  await p.evaluate(()=>type('0000'))
  assert.ok(await notice(p)===story.wrong&&await p.locator('#keypad.wrong').isVisible(),'a wrong code is refused')
  await p.evaluate(()=>{type('1111');type('2222')})
  s=await state(p)
  assert.ok(s.escape.wrong===3&&s.escape.zombies[0].mode!=='hidden'&&await p.locator('#subtitle').textContent()===story.tamper,'three wrong codes raise the alarm: '+JSON.stringify(s.escape.zombies[0]))
  await p.screenshot({path:'references/escape/keypad.jpg',quality:85})
  await p.keyboard.press('Escape');await p.evaluate(()=>step(2))
  assert.ok(!(await state(p)).locked&&await p.locator('#keypad').isHidden(),'Esc steps back from the keypad')
  await p.evaluate(()=>{calm();act()})
  for(const d of code)await p.keyboard.press(d)
  await p.evaluate(()=>step(2))
  s=await state(p)
  assert.ok(s.escape.flags.office_unlocked&&s.escape.room==='office'&&!s.locked,'the right code opens the office')
  // The key is behind the whiteboard.
  await p.evaluate(([u,v])=>within(u,v+.8),room('office').things.board)
  assert.equal(await prompt(p),'掀開行事曆白板')
  await p.evaluate(()=>act())
  s=await state(p)
  assert.ok(s.escape.hasKey&&s.escape.alert&&s.escape.flags.side_gate_key_found,'the key is taken: '+JSON.stringify(s.escape.flags))
  assert.equal(await objective(p),story.carry)
  assert.ok(s.escape.zombies.every(z=>z.mode!=='hidden'),'taking the key brings out every instructor')
  assert.equal(await p.locator('#subtitle').textContent(),story.alarm)
  await p.screenshot({path:'references/escape/key.jpg',quality:85})
  await goOut('office')
  const toSide=await p.evaluate(()=>bot.go((d,u,v)=>d===0&&v>52.8&&Math.abs(u+46.1)<2))
  assert.ok(toSide>100,'a route leads from the office to the side gate')
  assert.ok(await p.evaluate(()=>walk(240)),'the walker reaches the side gate')
  s=await state(p)
  assert.equal(s.escape.escaped,'side','the key opens the side gate: '+JSON.stringify(s))
  assert.ok(s.locked&&await p.locator('#gameEnd').isVisible()&&s.escape.flags.final_escape_completed)
  await p.screenshot({path:'references/escape/escaped.jpg',quality:85})
  assert.deepEqual(errors,[]);await p.close()
 }

 // 2. The instructors.
 {
  const {p,errors}=await open()
  await p.evaluate(()=>{skip('exhibition');post(0,-20,-2,1);still();step(2)})
  let s=await state(p)
  assert.ok(s.escape.phase==='flee'&&s.escape.ghost.mode==='patrol')
  const mode=i=>p.evaluate(i=>zombies()[i].mode,i)
  // Without the key the side gate says so.
  await p.evaluate(()=>{put(0,-46.1,53.2);step(5)})
  assert.equal(await notice(p),'側門鎖著。需要鑰匙。')
  // The whiteboard gives nothing up before she has said where the key is.
  await p.evaluate(()=>{esc.state.flags.office_unlocked=true;esc.state.room='office'})
  await p.evaluate(([u,v])=>within(u,v+.8),room('office').things.board)
  assert.equal(await prompt(p),'查看行事曆白板')
  await p.evaluate(()=>act())
  assert.ok(!(await state(p)).escape.hasKey&&await notice(p)===story.board,'no key without her word')
  // The court instructor walks east along the north side. He sees ahead, not behind.
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,-30,-2);step(3)})
  assert.equal(await mode(0),'patrol','someone ten metres behind him goes unseen')
  await p.evaluate(()=>{put(0,-20,8);step(3)})
  assert.equal(await mode(0),'patrol','someone off to his side goes unseen')
  await p.evaluate(()=>{put(0,-11,-1);step(3)})
  assert.equal(await mode(0),'chase','someone close in front of him is seen')
  assert.equal(await notice(p),'他看見你了。')
  // Farther off he is not sure: he grows wary, and chases if the player stays in view.
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,0,-2);step(3)})
  assert.equal(await mode(0),'wary','someone twenty metres ahead makes him wary')
  assert.equal(await notice(p),'他好像注意到你了。離開他的視線。')
  assert.ok(await p.locator('#danger.wary').count(),'the screen edge warns the player')
  await p.evaluate(()=>{putStart();step(60)})
  assert.equal(await mode(0),'patrol','he loses interest when the player gets out of sight')
  assert.equal(await notice(p),'他移開了視線。')
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,0,-2);step(50)})
  assert.equal(await mode(0),'chase','staying in view turns wariness into a chase')
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,8,-2);step(3)})
  assert.equal(await mode(0),'patrol','beyond twenty-five metres he sees nothing')
  // Too close is noticed from any side.
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,-23,-2);step(3)})
  assert.equal(await mode(0),'chase','someone right behind him is noticed')
  // Running is heard from far away, whichever way he faces.
  await p.evaluate(()=>{post(0,-20,-2,1);put(0,-46,10,Math.PI,{KeyW:true});step(6)})
  assert.equal(await mode(0),'patrol','walking at a distance goes unnoticed')
  await p.evaluate(()=>{put(0,-46,10,Math.PI,{KeyW:true,ShiftLeft:true});step(3)})
  assert.equal(await mode(0),'chase','running on the ground floor is heard')
  assert.equal(await notice(p),'他聽見你的腳步聲了。')
  // Changing floors shakes him off: he goes to where he last saw the player, looks around, gives up.
  const lastSeen=await p.evaluate(()=>{hold({});step(2);const at=here();putStart();step(3);return at})
  assert.equal(await mode(0),'search','he does not follow upstairs')
  assert.equal(await notice(p),'他沒有跟過來。')
  const searched=await p.evaluate(()=>{const g=ghost();let n=0;while(g.wait<0&&n++<600)step(1);return {x:g.x,z:g.z,mode:g.mode,n}})
  assert.ok(Math.hypot(searched.x-lastSeen[0],searched.z-lastSeen[1])<1&&searched.mode==='search','he walks to where he last saw the player: '+JSON.stringify([searched,lastSeen]))
  await p.evaluate(()=>step(100))
  assert.equal(await mode(0),'patrol','and gives up after looking around')
  // He walks around walls rather than through them while chasing.
  // The west wing stands between the yard and the passage to the side gate.
  const stopped=await p.evaluate(()=>{const g=ghost();g.x=-5;g.z=50;g.mode='chase';put(0,-46.5,45)
   for(let i=0;i<200&&g.mode==='chase';i++)step(1)
   return {mode:g.mode,x:g.x,z:g.z}})
  s=await state(p)
  assert.ok(s.escape.caught===0&&stopped.mode==='search'&&stopped.x>-10,'a building between them stops the chase: '+JSON.stringify(stopped))
  assert.equal(await notice(p),'他被擋住了。')

  // A door hides the player from someone far behind, who comes to look and leaves.
  const door=doorstep(room('restroom'))
  await p.evaluate(k=>{const g=ghost();g.x=k.x+1;g.z=k.z+14;g.mode='chase';put(0,k.x,k.z);step(2);act()},door)
  s=await state(p)
  assert.ok(s.escape.room==='restroom'&&s.escape.caught===0&&s.escape.ghost.mode==='search','he loses a player who gets through a door in time')
  const waited=await p.evaluate(()=>{const g=ghost();let n=0;while(g.wait<0&&n++<400)step(1);return {x:g.x,z:g.z}})
  assert.ok(Math.hypot(waited.x-door.x,waited.z-door.z)<1.5,'he comes to the door: '+JSON.stringify(waited))
  await p.evaluate(()=>step(100))
  assert.ok(await mode(0)==='patrol'&&(await state(p)).escape.caught===0,'and goes away without finding anyone inside')
  // Someone right behind pulls the player back out.
  await p.evaluate(k=>{const g=ghost();g.x=k.x+1;g.z=k.z+4;g.mode='chase';put(0,k.x,k.z);step(1);act()},door)
  s=await state(p)
  assert.ok(s.escape.caught===1&&s.escape.room===null&&await notice(p)===story.dragged,'a door does not help with him at the player\'s heels')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01&&Math.abs(s.z+27.95)<.01,'caught players wake up in the classroom: '+JSON.stringify(s))

  // The corridor instructor walks the third floor of 信義樓 and round into 仁愛樓.
  assert.equal(routes[1].deck,2)
  await p.evaluate(()=>{post(0,30,20,3);post(1,30,-27.9,0,-1);put(2,10,-38.5);step(3)})
  assert.equal(await mode(1),'patrol','the stair hall is out of his sight')
  await p.evaluate(()=>{put(2,21,-27.9);step(3)})
  assert.equal(await mode(1),'chase','he sees along the corridor')
  await p.evaluate(()=>{post(1,30,-27.9,0,-1);put(2,38,-27.9);step(3)})
  assert.equal(await mode(1),'patrol','but not behind him')
  await p.evaluate(()=>{put(1,38,-27.9);step(3);put(1,25,-27.9,0,{KeyW:true,ShiftLeft:true});step(3)})
  assert.equal(await mode(1),'patrol','the floor below is not his')
  // He chases along the corridor and gives up at the stairs.
  await p.evaluate(()=>{put(2,21,-27.9);step(10)})
  const closing=await p.evaluate(()=>zombies()[1].x)
  assert.ok(await mode(1)==='chase'&&closing<28,'he runs down the corridor after the player: '+closing)
  const before=await p.evaluate(()=>{const g=zombies()[1],from=g.x;step(10);return Math.abs(g.x-from)})
  await p.evaluate(()=>{putStart();step(3)})
  assert.equal(await mode(1),'search','he stays on his floor')
  // His whole route can be walked.
  const legs=await p.evaluate(()=>corners())
  assert.ok(legs.every(Boolean),'every corner of the corridor route is a place to stand: '+legs)

  // The guard only exists once the key is taken, and then everyone is faster and sharper.
  assert.equal(await mode(2),'hidden')
  await p.evaluate(()=>{calm();skip('key');step(2)})
  s=await state(p)
  assert.ok(s.escape.hasKey&&s.escape.alert&&s.escape.zombies[2].mode==='patrol','the guard comes out with the key')
  await p.evaluate(()=>{post(2,-46.5,20,0,-1);put(0,-46.5,32);step(3)})
  assert.equal(await mode(2),'chase','the guard sees down the side of the court to the passage')
  await p.evaluate(()=>{calm();post(1,30,-27.9,0,-1);zombies()[1].mode='chase';put(2,6,-27.9);step(2)})
  const after=await p.evaluate(()=>{const g=zombies()[1],from=g.x;step(10);return Math.abs(g.x-from)})
  assert.ok(await mode(1)==='chase'&&Math.abs(after/before-boost.chaseSpeed)<.05,'the final chase is faster: '+[before,after])
  await p.evaluate(()=>{calm();putStart();post(0,-20,-2,1);put(0,8,-2);step(3)})
  assert.equal(await mode(0),'wary','he now sees twenty-eight metres')
  await p.evaluate(()=>{calm();post(0,-20,-2,1);put(0,-2,-40);put(1,7.27,-27.95);step(3)})
  assert.equal(await mode(0),'patrol','but still not onto another floor')

  // Standing close gets the player caught and sent back to the classroom.
  await p.evaluate(()=>{calm();post(0,0,0,1);put(0,3,3);step(60)})
  s=await state(p)
  assert.equal(s.escape.caught,2,'he catches a player who stays close')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01&&Math.abs(s.z+27.95)<.01,'caught players wake up in the classroom: '+JSON.stringify(s))
  assert.ok(s.escape.hasKey,'the key is kept')
  assert.deepEqual(errors,[]);await p.close()
 }
 console.log('Going home, gate scene, chase, senior, exhibits, keypad, key, side gate and instructors passed')
 }finally{await browser.close()}
})()
