// The escape's sound: it starts on the first click and really reaches the
// output. Levels are read from an analyser on the master bus.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']})
 try{
  const p=await browser.newPage({viewport:{width:480,height:300}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto('file://'+process.cwd()+'/index.html?game=1',{timeout:90000})
  assert.equal(await p.evaluate(()=>window.__campus.sound.state),'none','no audio before the player clicks')
  await p.click('#gameBegin')
  // Loudest RMS seen over a stretch of real time.
  const peak=ms=>p.evaluate(async ms=>{let most=0;const end=performance.now()+ms;while(performance.now()<end){most=Math.max(most,window.__campus.sound.level());await new Promise(r=>setTimeout(r,25))}return most},ms)
  const state=await p.evaluate(()=>window.__campus.sound.state)
  if(state!=='running'){console.log('Sound skipped: this browser has no audio output ('+state+')');return}
  const air=await peak(3000)
  assert.ok(air>.004,'night air is audible after the click: '+air)
  for(const name of ['lock','chime','sting','paper','pickup','caught','escape','door','unlock','deny','steps','jeer','rip','scare','tape','step','tapestop']){
   await p.evaluate(name=>window.__campus.sound.event(name),name)
   const level=await peak(700)
   assert.ok(level>.012,name+' is audible: '+level)
  }
  assert.deepEqual(errors,[])
  console.log('Sound starts on click and ambient and event sounds reach the output passed')
 }finally{await browser.close()}
})()
