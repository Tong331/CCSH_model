// The edge of the play area. Wherever the model would let the player walk on
// and the game does not, something visible has to stand there (`barriers` in
// src/game/escape.js): no invisible walls. Also: the stairs the game opens
// really join the floors.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const {barriers}=(()=>{
 const js=require('esbuild').buildSync({entryPoints:['src/game/escape.js'],bundle:true,write:false,format:'cjs',external:['three']}).outputFiles[0].text
 const m={exports:{}};new Function('module','exports','require',js)(m,m.exports,()=>({}));return m.exports
})()
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:480,height:300}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await require('./movement-page.cjs')(p,fs.readFileSync('scripts/playthrough-bot.js','utf8')+`
  // Floods every place the player can reach and lists each step that the
  // model allows but the play area refuses: [deck, x, z].
  window.edges=()=>{
   const step=.5,ox=x,oz=z,id=(d,a,u,v)=>d+'|'+a+'|'+Math.round((u-ox)/step)+'|'+Math.round((v-oz)/step)
   const nodes=[[deck,active,x,z]],seen=new Set([id(deck,active,x,z)]),leaks=[],decks=new Set()
   for(let head=0;head<nodes.length;head++){
    const [d0,a0,x0,z0]=nodes[head];decks.add(d0)
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
     let d=d0,a=a0,u=x0,v=z0,ok=true
     for(let i=0;i<5&&ok;i++){const nu=u+dx/5,nv=v+dz/5,r=walker.resolve(d,a,u,v,nu,nv);if(!r)ok=false;else{d=r.deck;a=r.active;u=nu;v=nv}}
     if(!ok)continue
     if(!escape.allowed(d,u,v)){leaks.push([d0,x0,z0]);continue}
     const k=id(d,a,u,v);if(!seen.has(k)){seen.add(k);nodes.push([d,a,u,v])}
    }
   }
   return {cells:nodes.length,leaks,decks:[...decks].sort()}
  }
  window.put=(d,u,v)=>{deck=d;active=null;lookout=0;x=u;z=v}
  window.reach=(d,u,v,r)=>bot.go((dd,uu,vv)=>dd===d&&Math.hypot(uu-u,vv-v)<r)
 `)
 await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.tick=f})
 await p.goto('file://'+process.cwd()+'/index.html?game=1&quick',{timeout:90000})
 const {cells,leaks,decks}=await p.evaluate(()=>edges())
 assert.ok(cells>20000,'the play area is flooded: '+cells)
 assert.deepEqual(decks,[0,1,2,3],'the ground floor and three floors above it can be reached')
 const covered=([d,u,v])=>barriers.some(([,deck,x,z,w,axis])=>deck===d&&Math.abs(axis==='x'?u-x:v-z)<w/2+.55&&Math.abs(axis==='x'?v-z:u-x)<1.3)
 if(process.env.LEAKS)console.log(leaks.filter(l=>l[0]===+process.env.LEAKS).map(l=>l.map(n=>+n.toFixed(1)).join(',')).join(' '))
 const open=leaks.filter(l=>!covered(l)).map(l=>l.map(n=>+n.toFixed(1)).join(','))
 assert.deepEqual(open,[],'every closed way has something standing in it')
 // Each barrier closes something: none is left over from an older boundary.
 for(const b of barriers)assert.ok(leaks.some(l=>covered(l)&&[b].some(([,deck,x,z,w,axis])=>deck===l[0]&&Math.abs(axis==='x'?l[1]-x:l[2]-z)<w/2+.55&&Math.abs(axis==='x'?l[2]-z:l[1]-x)<1.3)),'barrier '+b.join(' ')+' stands where a way is closed')
 // The three ways up from the ground floor: the north-west ramp, the central
 // stair and the south-east stair. A short route means the stair itself is
 // used, not a detour by another one.
 for(const [name,from,to,most] of [['ramp',[0,-26,-19.6],[1,-31,-19.6],60],['central stair',[0,-3,38],[1,-3,38],160],['south-east stair',[0,40.3,29],[1,40.3,33.6],80]]){
  await p.evaluate(a=>put(...a),from)
  const far=await p.evaluate(a=>reach(...a,2.5),to)
  assert.ok(far>3&&far<most,'the '+name+' joins the ground floor to the second: '+far+' steps')
 }
 assert.deepEqual(errors,[])
 console.log('Play area edges all have visible barriers, and three stairs join the floors: passed ('+leaks.length+' closed steps, '+barriers.length+' barriers)')
 }finally{await browser.close()}
})()
