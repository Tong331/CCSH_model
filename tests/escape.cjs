// Night escape: going home, the scene at the chained gate, the chase, the
// trail of clues to the key, the side gate and the three instructors. Frames are stepped by hand, so results
// are repeatable.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const bundle=file=>{
 const js=require('esbuild').buildSync({entryPoints:[file],bundle:true,write:false,format:'cjs',external:['three']}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,()=>({}));return m.exports
}
const {playArea,keySpot,sideGate,story,scene,clues,routes}=bundle('src/game/escape.js')
;(async()=>{
 // The rule itself.
 const allowed=playArea(1.84)
 assert.ok(allowed(1,7.27,-27.95)&&allowed(3,keySpot.x,keySpot.z)&&allowed(0,0,0)&&allowed(0,sideGate.x,53)&&allowed(0,1.84,57),'start, key, court, side gate and main gate are inside')
 assert.ok(!allowed(-1,0,36)&&!allowed(1,-46,0)&&!allowed(2,50,-28)&&!allowed(0,-60,48)&&!allowed(0,40,50)&&!allowed(0,20,-50)&&!allowed(0,1.84,59),'basement, other wings and the streets are outside')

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
   window.put=(d,u,v,face,held={})=>{deck=d;active=null;lookout=0;x=u;z=v;if(face!==undefined)yaw=face;keys=held}
   window.putStart=()=>{const [,a,b,,,h]=views[startIndex];put(Math.round((h-1.65)/3.7),a,b)}
   window.hold=held=>{keys=held}
   window.deaf=()=>{escape.rules.see=0;escape.rules.near=0;for(const r of escape.routes)r.hear=0}
   window.calm=()=>{for(const z of zombies())if(z.mode==='chase')z.mode='patrol'}
   window.zombies=()=>escape.state.zombies
   // Puts instructor i on his route at a point, walking toward the next one.
   window.post=(i,u,v,target,dir=1)=>Object.assign(zombies()[i],{x:u,z:v,target,dir,mode:'patrol',blocked:0})
   window.still=()=>{escape.rules.patrolSpeed=0}
   window.skip=()=>escape.skipStory()
   window.ghost=()=>escape.state.ghost
   window.gateX=gate
   window.facing=()=>yaw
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

 // 1. The story from the classroom to the side gate, on foot.
 {
  const {p,errors}=await open()
  let s=await state(p)
  assert.equal(s.escape.phase,'home','the game starts with going home')
  assert.equal(s.escape.ghost.mode,'hidden','no instructor before the gate')
  assert.equal(await p.locator('#objective').textContent(),story.home)
  // Nothing outside the play area can be reached.
  const outside=await p.evaluate(()=>bot.go((d,u,v)=>d<0||d>=1&&(v>-15||u>44.5)||d===0&&(u<-50||u>49||v<-30||v>30.5&&v<46&&u>33||v>57.7)))
  assert.equal(outside,0,'no walkable route leaves the play area')
  // Before the story the key box does nothing and the side gate is just locked.
  await p.evaluate(k=>{put(k.deck,k.x,k.z);step(5)},keySpot)
  assert.ok(!(await state(p)).escape.hasKey,'the key box does nothing before the chase')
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
  assert.ok(s.escape.clue===1&&s.escape.note===story.tag&&await p.locator('#note.show').isVisible(),'the tag on the lock is the first clue')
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
  assert.equal(await p.locator('#objective').textContent(),story.flee)
  assert.deepEqual(s.escape.zombies.map(z=>z.mode),['chase','patrol','hidden'],'the corridor instructor starts his rounds; the guard waits for the key')

  // Standing still gets the player caught; they wake up in the classroom.
  await p.evaluate(()=>step(120))
  s=await state(p)
  assert.equal(s.escape.caught,1,'he catches a player who does not run')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01,'caught players wake up in the classroom')

  // Now follow the clues, with the instructors unable to notice.
  await p.evaluate(()=>{deaf();calm()})
  // The key box needs the code from the logbook.
  await p.evaluate(k=>{put(k.deck,k.x,k.z);step(5)},keySpot)
  assert.ok(!(await state(p)).escape.hasKey&&await notice(p)===story.boxLocked,'the key box stays shut without the code')
  await p.evaluate(()=>putStart())
  const trail=[[clues.board,2,story.board,story.toBook],[clues.book,3,story.book,story.toBox]]
  for(const [spot,clue,text,next] of trail){
   const far=await p.evaluate(k=>bot.go((d,u,v)=>d===k.deck&&Math.hypot(u-k.x,v-k.z)<.8),spot)
   assert.ok(far>20,'a route leads to clue '+clue)
   assert.ok(await p.evaluate(()=>walk(240)),'the walker reaches clue '+clue)
   s=await state(p)
   assert.ok(s.escape.clue===clue&&s.escape.note===text,'clue '+clue+' is read: '+JSON.stringify(s))
   assert.equal(await p.locator('#objective').textContent(),next)
   await p.screenshot({path:'references/escape/clue'+clue+'.jpg',quality:85})
  }
  const toKey=await p.evaluate(k=>bot.go((d,u,v)=>d===k.deck&&Math.hypot(u-k.x,v-k.z)<.6),keySpot)
  assert.ok(toKey>20,'a route leads from the logbook to the key box')
  assert.ok(await p.evaluate(()=>walk(120)),'the walker reaches the key box')
  s=await state(p)
  assert.ok(s.escape.hasKey&&s.escape.alert,'the code opens the box: '+JSON.stringify(s))
  assert.equal(await p.locator('#objective').textContent(),story.carry)
  assert.equal(s.escape.zombies[2].mode,'patrol','taking the key brings out the guard')
  assert.equal(await p.locator('#subtitle').textContent(),story.alarm)
  await p.screenshot({path:'references/escape/key.jpg',quality:85})
  const toSide=await p.evaluate(()=>bot.go((d,u,v)=>d===0&&v>52.8&&Math.abs(u+46.1)<2))
  assert.ok(toSide>100,'a route leads from the key down to the side gate')
  assert.ok(await p.evaluate(()=>walk(240)),'the walker reaches the side gate')
  s=await state(p)
  assert.equal(s.escape.escaped,'side','the key opens the side gate: '+JSON.stringify(s))
  assert.ok(s.locked&&await p.locator('#gameEnd').isVisible())
  await p.screenshot({path:'references/escape/escaped.jpg',quality:85})
  assert.deepEqual(errors,[]);await p.close()
 }

 // 2. The instructors on patrol.
 {
  const {p,errors}=await open()
  await p.evaluate(()=>{skip();still();step(2)})
  let s=await state(p)
  assert.ok(s.escape.phase==='flee'&&s.escape.ghost.mode==='patrol')
  const mode=i=>p.evaluate(i=>zombies()[i].mode,i)
  // Without the key the side gate says so.
  await p.evaluate(()=>{put(0,-46.1,53.2);step(5)})
  assert.equal(await notice(p),'側門鎖著。需要鑰匙。')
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
  await p.evaluate(()=>{put(0,0,-24);put(1,7.27,-27.95);step(60)})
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
  // Changing floors shakes him off.
  await p.evaluate(()=>{putStart();step(3)})
  assert.equal(await mode(0),'patrol','he does not follow upstairs')
  assert.equal(await notice(p),'他沒有跟過來。')
  // He walks around walls rather than through them while chasing.
  // The west wing stands between the yard and the passage to the side gate.
  const stopped=await p.evaluate(()=>{const g=ghost();g.x=-5;g.z=50;g.mode='chase';put(0,-46.5,45)
   for(let i=0;i<200&&g.mode==='chase';i++)step(1)
   return {mode:g.mode,x:g.x,z:g.z}})
  s=await state(p)
  assert.ok(s.escape.caught===0&&stopped.mode==='patrol'&&stopped.x>-10,'a building between them stops the chase: '+JSON.stringify(stopped))
  assert.equal(await notice(p),'他被擋住了。')

  // The corridor instructor walks the third floor of 信義樓.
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
  await p.evaluate(()=>{putStart();step(3)})
  assert.equal(await mode(1),'patrol','he stays on his floor')

  // The guard only exists once the key is taken, and everyone speeds up.
  assert.equal(await mode(2),'hidden')
  await p.evaluate(k=>{window.__campus.escape.clue=3;put(k.deck,k.x,k.z);step(3)},keySpot)
  s=await state(p)
  assert.ok(s.escape.hasKey&&s.escape.alert&&s.escape.zombies[2].mode==='patrol','the guard comes out with the key')
  await p.evaluate(()=>{post(2,-46.5,40,1,1);put(0,-46.5,33);step(3)})
  assert.equal(await mode(2),'chase','the guard sees up the passage to the side gate')

  // Standing close gets the player caught and sent back to the classroom.
  await p.evaluate(()=>{calm();post(0,0,0,1);put(0,3,3);step(60)})
  s=await state(p)
  assert.equal(s.escape.caught,1,'he catches a player who stays close')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01&&Math.abs(s.z+27.95)<.01,'caught players wake up in the classroom: '+JSON.stringify(s))
  assert.ok(s.escape.hasKey,'the key is kept')
  assert.deepEqual(errors,[]);await p.close()
 }
 console.log('Going home, gate scene, chase, clue trail, side gate and three instructors passed')
 }finally{await browser.close()}
})()
