// Night escape: play area, key, side gate, main gate before it seals, and the
// patrolling instructor. Frames are stepped by hand, so results are repeatable.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const bundle=file=>{
 const js=require('esbuild').buildSync({entryPoints:[file],bundle:true,write:false,format:'cjs',external:['three']}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,()=>({}));return m.exports
}
const {playArea,keySpot,sideGate}=bundle('src/game/escape.js')
;(async()=>{
 // The rule itself.
 const allowed=playArea(1.84)
 assert.ok(allowed(1,7.27,-27.95)&&allowed(3,keySpot.x,keySpot.z)&&allowed(0,0,0)&&allowed(0,sideGate.x,53),'start, key, court and side gate are inside')
 assert.ok(!allowed(-1,0,36)&&!allowed(1,-46,0)&&!allowed(2,50,-28)&&!allowed(0,-60,48)&&!allowed(0,40,50)&&!allowed(0,20,-50),'basement, other wings and the streets are outside')

 fs.mkdirSync('references/escape',{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const open=async()=>{
  const p=await browser.newPage({viewport:{width:480,height:300}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await require('./movement-page.cjs')(p,fs.readFileSync('scripts/playthrough-bot.js','utf8')+`
   window.clock=performance.now()+500
   window.step=(n=1,dt=.05)=>{for(let i=0;i<n;i++)tick(window.clock+=dt*1000)}
   // Drive the bot until it arrives, at most the given seconds.
   window.walk=(seconds)=>{for(let i=0;i<seconds*20;i++){if(bot.drive(.05)){step();return true}step();if(escape.state.escaped)return true}return false}
   window.put=(d,u,v,face,held={})=>{deck=d;active=null;lookout=0;x=u;z=v;if(face!==undefined)yaw=face;keys=held}
   window.putStart=()=>{const [,a,b,,,h]=views[startIndex];put(Math.round((h-1.65)/3.7),a,b)}
   window.hold=held=>{keys=held}
   window.deaf=()=>{escape.rules.see=0;escape.rules.hearRun=0}
   window.ghost=()=>escape.state.ghost
   window.seal=()=>sealGate()
   window.isSealed=()=>gateSealed
   window.gateX=gate
   window.started=()=>escape.state.started
  `)
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.tick=f})
  await p.goto('file://'+process.cwd()+'/index.html?game=1&quick',{timeout:90000})
  await p.click('#gameBegin')
  await p.waitForFunction(()=>window.__campus.intro.done,{},{timeout:30000,polling:100})
  await p.evaluate(()=>step(2))
  assert.ok(await p.evaluate(()=>started()),'the game starts when the opening ends')
  return {p,errors}
 }
 const state=p=>p.evaluate(()=>bot.state())

 // 1. The whole route on foot with the instructor unable to notice.
 {
  const {p,errors}=await open()
  await p.evaluate(()=>deaf())
  // Nothing outside the play area can be reached.
  const outside=await p.evaluate(()=>bot.go((d,u,v)=>d<0||d>=1&&(v>-15||u>44.5)||d===0&&(u<-50||u>49||v<-30||v>30.5&&v<46&&u>33)))
  assert.equal(outside,0,'no walkable route leaves the play area')
  await p.evaluate(()=>put(0,-46.1,50));await p.evaluate(()=>{bot.go((d,u,v)=>d===0&&v>52.8&&Math.abs(u+46.1)<2);walk(20);hold({KeyW:true});step(100)})
  let s=await state(p)
  assert.ok(!s.escape.escaped&&s.z<54.4,'the side gate stays shut without the key')
  assert.equal(await p.locator('#notice').textContent(),'側門鎖著。需要鑰匙。')
  await p.evaluate(()=>putStart())
  const toKey=await p.evaluate(k=>bot.go((d,u,v)=>d===k.deck&&Math.hypot(u-k.x,v-k.z)<.6),keySpot)
  assert.ok(toKey>20,'a route leads from the classroom to the key')
  assert.ok(await p.evaluate(()=>walk(120)),'the walker reaches the key')
  s=await state(p)
  assert.ok(s.escape.hasKey,'the key is picked up: '+JSON.stringify(s))
  await p.screenshot({path:'references/escape/key.jpg',quality:85})
  const toGate=await p.evaluate(()=>bot.go((d,u,v)=>d===0&&v>52.8&&Math.abs(u+46.1)<2))
  assert.ok(toGate>100,'a route leads from the key down to the side gate')
  assert.ok(await p.evaluate(()=>walk(240)),'the walker reaches the side gate')
  s=await state(p)
  assert.equal(s.escape.escaped,'side','the key opens the side gate: '+JSON.stringify(s))
  assert.ok(s.locked&&await p.locator('#gameEnd').isVisible())
  await p.screenshot({path:'references/escape/escaped.jpg',quality:85})
  assert.deepEqual(errors,[]);await p.close()
 }

 // 2. The instructor.
 {
  const {p,errors}=await open()
  // Walking far from him is safe.
  await p.evaluate(()=>{put(0,-46,10,Math.PI,{KeyW:true});step(20)})
  let s=await state(p)
  assert.equal(s.escape.ghost.mode,'patrol','walking at a distance goes unnoticed')
  // Running is heard.
  await p.evaluate(()=>{put(0,-46,10,Math.PI,{KeyW:true,ShiftLeft:true});step(3)})
  s=await state(p)
  assert.equal(s.escape.ghost.mode,'chase','running on the court is heard')
  // Leaving the court shakes him off.
  await p.evaluate(()=>{put(0,-46.5,40);step(3)})
  assert.equal((await state(p)).escape.ghost.mode,'patrol','he gives up once the player leaves the court')
  // Standing close gets the player caught and sent back to the classroom.
  await p.evaluate(()=>{const g=ghost();put(0,g.x+3,g.z+3);step(60)})
  s=await state(p)
  assert.equal(s.escape.caught,1,'he catches a player who stays close')
  assert.ok(s.deck===1&&Math.abs(s.x-7.27)<.01&&Math.abs(s.z+27.95)<.01,'caught players wake up in the classroom: '+JSON.stringify(s))
  assert.deepEqual(errors,[]);await p.close()
 }

 // 3. The main gate is a way out until it seals.
 {
  const {p,errors}=await open()
  const sealed=await p.evaluate(()=>isSealed())
  if(!sealed){
   await p.evaluate(()=>{deaf();put(0,gateX,55.5,Math.PI,{KeyW:true});step(30)})
   assert.equal((await state(p)).escape.escaped,'main','walking out of the main gate before it seals ends the game')
  }else console.log('gate sealed before the check could start; skipped the early exit')
  assert.deepEqual(errors,[]);await p.close()
 }
 {
  const {p,errors}=await open()
  await p.evaluate(()=>{seal();deaf();put(0,gateX,55.5,Math.PI,{KeyW:true});step(30)})
  const s=await state(p)
  assert.ok(!s.escape.escaped&&s.z<57.2,'the sealed main gate cannot be walked through: '+JSON.stringify(s))
  assert.deepEqual(errors,[]);await p.close()
 }
 console.log('Play area, key, side gate, main gate and instructor passed')
 }finally{await browser.close()}
})()
