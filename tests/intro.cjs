// Night escape opening (?game=1): start screen, locked controls, waking up,
// controls handed back with the first objective, and the chained school gate.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {story}=(()=>{
 const js=require('esbuild').buildSync({entryPoints:['src/game/escape.js'],bundle:true,write:false,format:'cjs',external:['three']}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,()=>({}));return m.exports
})()
;(async()=>{
 require('node:fs').mkdirSync('references/intro',{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const url='file://'+process.cwd()+'/index.html'
 const p=await browser.newPage({viewport:{width:960,height:600}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const frames=(n=2)=>p.evaluate(n=>new Promise(done=>{const step=()=>n--?requestAnimationFrame(step):done();step()}),n)
 const at=()=>p.evaluate(()=>[window.__campus.x,window.__campus.z])

 await p.goto(url+'?game=1&quick',{timeout:90000})
 await p.waitForSelector('#gameStart')
 assert.equal(await p.evaluate(()=>window.__campus.intro.phase),'start')
 assert.ok(await p.evaluate(()=>window.__campus.locked),'controls start locked')
 assert.ok(await p.locator('select').isHidden()&&await p.locator('footer').isHidden(),'tour shortcuts hidden during the opening')
 assert.ok(await p.evaluate(()=>window.__campus.gateSealed),'the school gate is chained from the start')
 const start=await at()
 await p.keyboard.down('w');await frames(4);await p.keyboard.up('w')
 assert.deepEqual(await at(),start,'no walking before the opening ends')
 await p.click('#gameBegin')
 await p.waitForFunction(()=>window.__campus.intro.done&&window.__campus.escape.started,{},{timeout:30000})
 assert.ok(!await p.evaluate(()=>window.__campus.locked))
 assert.equal(await p.evaluate(()=>window.__campus.escape.phase),'home','the story has not started yet')
 assert.equal(await p.locator('#objective').textContent(),story.home)
 assert.ok(await p.locator('#gameStart').count()===0&&await p.locator('#subtitle').isHidden(),'no broadcast at the start')
 assert.ok(await p.locator('select').isHidden()&&await p.locator('#mode').isVisible(),'no teleport shortcuts in the game')
 await p.keyboard.down('w')
 await p.waitForFunction(([x,z])=>Math.hypot(window.__campus.x-x,window.__campus.z-z)>.3,start)
 await p.keyboard.up('w')
 await frames(3);await p.screenshot({path:'references/intro/awake.jpg',quality:85})
 assert.deepEqual(errors,[])
 await p.close()

 // Walk from inside the entrance hall toward the street, with and without the game.
 const walkOut=async query=>{
  const q=await browser.newPage({viewport:{width:480,height:300}})
  await require('./movement-page.cjs')(q,`
   window.walkOut=()=>{locked=false;deck=0;active=null;lookout=0;x=gate;z=55;yaw=Math.PI;pitch=0;keys={KeyW:true}
    let t=performance.now()+500;tick(t);for(let i=0;i<60;i++)tick(t+=76)
    keys={};return z}
  `)
  await q.addInitScript(()=>{window.requestAnimationFrame=f=>window.tick=f})
  await q.goto(url+query,{timeout:90000})
  const z=await q.evaluate(()=>walkOut())
  if(query)await q.screenshot({path:'references/intro/gate.jpg',quality:85})
  await q.close()
  return z
 }
 const tour=await walkOut(''),game=await walkOut('?game=1&quick')
 assert.ok(tour>60,'the tour can leave through the gate, reached z='+tour)
 assert.ok(game>55&&game<57.7,'the game gate is chained shut, stopped at z='+game)
 console.log('Opening, control lock, first objective and chained gate passed')
 }finally{await browser.close()}
})()
