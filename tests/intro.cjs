// Night escape opening (?game=1): start screen, locked controls, two broadcasts,
// controls handed back, and the school gate that seals after a delay.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {introLines}=(()=>{
 const js=require('esbuild').buildSync({entryPoints:['src/game/intro.js'],bundle:true,write:false,format:'cjs'}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports',js)(m,m.exports);return m.exports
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
 const start=await at()
 await p.keyboard.down('w');await frames(4);await p.keyboard.up('w')
 assert.deepEqual(await at(),start,'no walking before the opening ends')
 await p.evaluate(()=>{
  window.lines=[]
  new MutationObserver(()=>{const t=document.querySelector('#subtitle').textContent;if(t&&window.lines.at(-1)!==t)window.lines.push(t)})
   .observe(document.querySelector('#subtitle'),{childList:true,characterData:true,subtree:true})
 })
 await p.click('#gameBegin')
 await p.waitForFunction(()=>window.__campus.intro.done,{},{timeout:30000})
 const lines=await p.evaluate(()=>window.lines)
 assert.deepEqual(lines.filter(t=>t!=='……'),[introLines.patrol,introLines.correction],'both broadcasts play in order')
 assert.ok(lines.indexOf('……')===1,'static between the broadcasts')
 assert.ok(!await p.evaluate(()=>window.__campus.locked))
 assert.equal(await p.locator('#objective').textContent(),introLines.open)
 assert.ok(!await p.evaluate(()=>window.__campus.gateSealed),'the gate is still open when the controls come back')
 assert.ok(await p.locator('#gameStart').count()===0&&await p.locator('#subtitle').isHidden())
 assert.ok(await p.locator('select').isHidden()&&await p.locator('#mode').isVisible(),'no teleport shortcuts in the game')
 await p.keyboard.down('w')
 await p.waitForFunction(([x,z])=>Math.hypot(window.__campus.x-x,window.__campus.z-z)>.3,start)
 await p.keyboard.up('w')
 await frames(3);await p.screenshot({path:'references/intro/awake.jpg',quality:85})
 // The gate closes on its own a while after the opening.
 await p.waitForFunction(text=>document.querySelector('#objective').textContent===text,introLines.objective,{timeout:30000})
 assert.ok(await p.evaluate(()=>window.__campus.gateSealed&&window.__campus.intro.sealed),'the gate seals after the delay')
 assert.equal((await p.evaluate(()=>window.lines)).at(-1),introLines.sealed,'the closing is announced')
 assert.deepEqual(errors,[])
 await p.close()

 // Walk from inside the entrance hall toward the street, with and without the game.
 const walkOut=async(query,seal=false)=>{
  const q=await browser.newPage({viewport:{width:480,height:300}})
  await require('./movement-page.cjs')(q,`
   window.walkOut=seal=>{if(seal)sealGate();locked=false;deck=0;active=null;lookout=0;x=gate;z=55.5;yaw=Math.PI;pitch=0;keys={KeyW:true}
    let t=performance.now()+500;tick(t);for(let i=0;i<60;i++)tick(t+=76)
    keys={};return z}
  `)
  await q.addInitScript(()=>{window.requestAnimationFrame=f=>window.tick=f})
  await q.goto(url+query,{timeout:90000})
  const z=await q.evaluate(seal=>walkOut(seal),seal)
  if(seal)await q.screenshot({path:'references/intro/gate.jpg',quality:85})
  await q.close()
  return z
 }
 const tour=await walkOut(''),early=await walkOut('?game=1&quick'),game=await walkOut('?game=1&quick',true)
 assert.ok(tour>60,'the tour can leave through the gate, reached z='+tour)
 assert.ok(early>60,'the game gate is open before it seals, reached z='+early)
 assert.ok(game>56&&game<57.1,'the sealed game gate is walled off, stopped at z='+game)
 console.log('Opening, broadcasts, control lock and sealed gate passed')
 }finally{await browser.close()}
})()
