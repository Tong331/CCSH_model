// Records a bot playing the night escape from the start screen to the side gate.
//   node scripts/record-playthrough.cjs [out.mp4] [--gpu] [--every=N] [--max=SECONDS]
// Time is virtual: every captured frame advances the page by 1/30 s, so the
// video is smooth however slowly the scene renders. Needs ffmpeg on PATH.
// --every=N keeps one frame in N as a still and skips the video (for checking).
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const args=process.argv.slice(2),flag=n=>args.find(a=>a.startsWith('--'+n))
const out=path.resolve(args.find(a=>!a.startsWith('--'))||'references/playthrough/escape.mp4')
const every=+(flag('every')||'=0').split('=')[1],max=+(flag('max')||'=400').split('=')[1]
const fps=30,frames=path.join(path.dirname(out),'frames')
;(async()=>{
 fs.rmSync(frames,{recursive:true,force:true});fs.mkdirSync(frames,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:flag('gpu')?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>console.log('page error:',e.message))
 const source=fs.readFileSync('src/main.js','utf8')+'\n'+fs.readFileSync('scripts/playthrough-bot.js','utf8')+`
 // The director: what the player does, one frame at a time.
 window.director=(()=>{
  let phase='title',wait=0,told=''
  const atKey=(d,u,v)=>d===keySpot.deck&&Math.hypot(u-keySpot.x,v-keySpot.z)<.6
  const atGate=(d,u,v)=>d===0&&v>52.8&&Math.abs(u-sideGate.x)<1.6
  const onCourt=(d,u,v)=>d===0&&v<-14
  const next=(name,pause=0)=>{phase=name;wait=pause}
  return dt=>{
   if(wait>0){wait-=dt;return phase}
   const s=escape.state
   if(phase==='title'){if(window.__campus.intro.phase!=='start')next('intro')}
   else if(phase==='intro'){if(s.started){next('look',1.2)}}
   else if(phase==='look'){bot.go(atKey);next('toKey')}
   else if(phase==='toKey'){if(bot.drive(dt)||s.hasKey){bot.stop();next('gotKey',2.2)}}
   else if(phase==='gotKey'){bot.go(onCourt);next('toCourt')}
   else if(phase==='toCourt'){if(bot.drive(dt)){told=0;next('watch')}}
   else if(phase==='watch'){
    // Stand at the edge of the court and watch the instructor for a moment.
    const g=s.ghost;bot.look(Math.atan2(x-g.x,z-g.z),.02,dt);told+=dt
    if(told>3.2&&Math.hypot(x-g.x,z-g.z)>16){bot.go(atGate);next('toGate')}
   }
   else if(phase==='toGate'){if(bot.drive(dt)||s.escaped){bot.stop();next('end',4)}}
   else if(phase==='end')next('done')
   return phase
  }
 })()
 `
 const bundle=require('esbuild').buildSync({stdin:{contents:`import {keySpot,sideGate} from './game/escape.js'\n`+source,resolveDir:path.resolve('src')},bundle:true,write:false}).outputFiles[0].text
 await page.route('**/campus.js',r=>r.fulfill({body:bundle,contentType:'application/javascript'}))
 await page.clock.install()
 await page.addInitScript(()=>{
  // No audio is recorded, so let subtitles run on their reading time.
  Object.defineProperty(window,'speechSynthesis',{value:undefined})
  window.requestAnimationFrame=f=>{window.tick=f;return 0}
 })
 await page.goto('file://'+process.cwd()+'/index.html?game=1',{timeout:120000})
 await page.waitForSelector('#gameStart')
 let count=0,kept=0,phase='title'
 const started=Date.now()
 for(;phase!=='done'&&count<max*fps;count++){
  if(count===fps*1.5)await page.click('#gameBegin')
  await page.clock.runFor(1000/fps)
  phase=await page.evaluate(dt=>{const p=director(dt);tick(performance.now());return p},1/fps)
  if(!every||count%every===0){
   await page.screenshot({path:path.join(frames,String(kept++).padStart(6,'0')+'.jpg'),type:'jpeg',quality:92})
  }
  if(count%150===0)console.log(`${(count/fps).toFixed(0)} s  ${phase}  ${((Date.now()-started)/1000).toFixed(0)} s elapsed`)
 }
 console.log(`captured ${kept} frames, ${(count/fps).toFixed(1)} s of play, phase ${phase}, state`,JSON.stringify(await page.evaluate(()=>bot.state().escape)))
 }finally{await browser.close()}
 if(every)return console.log('stills in '+frames)
 const r=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(frames,'%06d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart',out],{stdio:'inherit'})
 if(r.status!==0)throw Error('ffmpeg failed')
 fs.rmSync(frames,{recursive:true,force:true})
 console.log('video: '+out)
})()
