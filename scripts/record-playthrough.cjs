// Records a bot playing the night escape from the start screen to the side gate.
//   node scripts/record-playthrough.cjs [out.mp4] [--gpu] [--every=N] [--max=SECONDS]
// Time is virtual: every captured frame advances the page by 1/30 s, so the
// video is smooth however slowly the scene renders. Needs ffmpeg on PATH.
// The soundtrack is rendered afterwards from a log of the game's sound calls
// (src/game/sound.js); spoken lines are not in it, only in the subtitles.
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
 page.on('console',m=>{if(m.text().startsWith('sneak'))console.log('  '+m.text())})
 const source=fs.readFileSync('src/main.js','utf8')+'\n'+fs.readFileSync('scripts/playthrough-bot.js','utf8')+`
 // The director: what the player does, one frame at a time. Past the gate
 // scene it sneaks: before each walk it runs the instructors forward in time
 // under the game's own rules and only sets off when nobody would notice.
 window.renderSound=renderSound
 window.director=(()=>{
  let phase='title',wait=0,job=null,caught=0
  const near=(D,U,V,r=1)=>(d,u,v)=>d===D&&Math.hypot(u-U,v-V)<r
  const atMainGate=(d,u,v)=>d===0&&v>56&&Math.abs(u-gate)<1.5
  const inHall=(d,u,v)=>d===0&&v<44&&Math.abs(u-gate-2)<1.2
  const upstairs=d=>d>=1
  const northEast=near(0,38,-20),atBoard=near(0,clues.board.x,clues.board.z,.9),atBook=near(2,clues.book.x,clues.book.z,.9)
  const westLane=near(0,-47,8),stairHall=near(2,10,-38.5),rampTop=(d,u,v)=>d===1&&u<-31&&v>-21.5
  const atKey=(d,u,v)=>d===keySpot.deck&&Math.hypot(u-keySpot.x,v-keySpot.z)<.6
  const atSideGate=(d,u,v)=>d===0&&v>52.8&&Math.abs(u-sideGate.x)<1.6
  const next=(name,pause=0)=>{phase=name;wait=pause}
  const zombies=()=>escape.state.zombies,chased=()=>zombies().some(z=>z.mode==='chase')
  // True when walking this track from now on goes unnoticed, with two metres to spare.
  function unseen(track,mark,hold,lead){
   const copy=zombies().map(z=>({...z})),fast=escape.state.alert?escape.rules.alert:1
   const at=(d,u,v)=>{for(let i=0;i<copy.length;i++){if(copy[i].mode!=='patrol')continue;escape.stroll(i,copy[i],.05,fast);if(escape.notices(i,copy[i],u,v,d,false,2))return true}return false}
   for(let t=0;t<lead;t+=.05)if(at(deck,x,z))return false          // time to turn round
   for(let k=0;k<track.length;k++){
    if(k===mark)for(let t=0;t<hold;t+=.05)if(at(...track[Math.max(0,k-1)]))return false
    if(at(...track[k]))return false
   }
   return true
  }
  // Starts a walk that waits for a safe moment. "then" is the phase that follows.
  const sneak=(plan,then)=>{job={plan,then,i:-1,hold:0,seen:null,timer:0,rest:0,waited:0};phase='sneak'}
  function sneaking(dt){
   const s=escape.state
   if(s.escaped){bot.stop();return next('end',4)}
   if(s.caught!==caught){caught=s.caught;bot.stop();job.i=-1;job.seen=null;return}
   if(chased()){
    // Noticed after all: run for another floor, or for the gate if it is close.
    job.i=-1;job.seen=null;bot.run=true
    bot.go(s.hasKey&&deck===0&&z>30&&x<-43?atSideGate:deck===2?d=>d!==2:upstairs);return next('bolt')
   }
   if(job.i<0){
    // Watch the nearest instructor and look for a gap every half second.
    const g=zombies().filter(q=>q.mode!=='hidden').sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]
    if(g)bot.look(Math.atan2(x-g.x,z-g.z),.02,dt)
    job.waited+=dt
    if((job.timer-=dt)>0)return
    job.timer=.5;job.seen??=bot.preview(job.plan)
    if(!job.seen)throw Error('no route for '+job.then)
    const holds=job.seen.mark<0?[0]:[0,2,4,6,8,10,12,14,16,18,20,24,28,32]
    const hold=holds.find(h=>[.4,1.4,2.4].every(lead=>unseen(job.seen.track,job.seen.mark,h,lead)))
    if(hold===undefined)return
    console.log('sneak to '+job.then+' after waiting '+job.waited.toFixed(1)+' s, hold '+hold)
    job.hold=hold;job.i=0;job.rest=-1
   }
   const leg=job.plan[job.i]
   if(leg===undefined){const then=job.then;job=null;return next(then)}
   if(typeof leg==='function'){
    if(job.rest<0){bot.run=false;bot.go(leg);job.rest=0}
    if(bot.drive(dt)){bot.stop();job.i++;job.rest=-1}
   }else{
    if(job.rest<0)job.rest=leg==='hold'?job.hold:leg
    if((job.rest-=dt)<=0){job.i++;job.rest=-1}
   }
  }
  return dt=>{
   if(wait>0){wait-=dt;return phase}
   const s=escape.state
   if(phase==='title'){if(window.__campus.intro.phase!=='start')next('waking')}
   else if(phase==='waking'){if(s.started)next('home',1.5)}
   // Going home: walk to the main gate.
   else if(phase==='home'){bot.run=false;bot.go(atMainGate);next('toMainGate')}
   else if(phase==='toMainGate'){if(bot.drive(dt)||s.phase!=='home'){bot.stop();next('scene')}}
   // The scene at the gate plays by itself. Then run through the hall for the stairs.
   else if(phase==='scene'){if(s.phase==='flee'){bot.run=true;bot.go(inHall);next('dash')}}
   else if(phase==='dash'){if(bot.drive(dt)){bot.go(upstairs);next('flee')}}
   else if(phase==='flee'){
    if(deck===1&&!bot.walking)bot.go(upstairs)      // caught and sent back: already upstairs
    if(bot.drive(dt)){bot.stop();bot.run=false;caught=s.caught;next('board',1.8)}
   }
   // Clue 2: along the north side of the court to the notice board and back.
   else if(phase==='board')sneak([northEast,'hold',atBoard,3,northEast,upstairs],'toStairHall')
   else if(phase==='toStairHall'){bot.go(stairHall);next('walk:book')}
   // Clue 3: out of the stair hall to the logbook while he walks the other way.
   else if(phase==='book')sneak([atBook,2.5,stairHall],'toKey')
   else if(phase==='toKey'){bot.go(atKey);next('walk:gotKey')}
   else if(phase==='gotKey'){wait=3.5;phase='toRamp'}
   else if(phase==='toRamp'){bot.go(rampTop);next('walk:out')}
   // The way out: past the court instructor and the guard to the side gate.
   else if(phase==='out')sneak([westLane,'hold',atSideGate],'end')
   else if(phase==='sneak')sneaking(dt)
   else if(phase==='bolt'){if(s.escaped){bot.stop();next('end',4)}else if(bot.drive(dt)||!chased()&&deck!==0&&deck!==2){bot.stop();bot.run=false;phase='sneak';wait=1.5}}
   else if(phase.startsWith('walk:')){if(bot.drive(dt)){bot.stop();next(phase.slice(5),1)}}
   else if(phase==='end')next('done')
   return phase
  }
 })()
 `
 const bundle=require('esbuild').buildSync({stdin:{contents:`import {keySpot,sideGate,clues} from './game/escape.js'\nimport {renderSound} from './game/sound.js'\n`+source,resolveDir:path.resolve('src')},bundle:true,write:false}).outputFiles[0].text
 await page.route('**/campus.js',r=>r.fulfill({body:bundle,contentType:'application/javascript'}))
 await page.clock.install()
 await page.addInitScript(()=>{
  // No audio is recorded, so let subtitles run on their reading time.
  Object.defineProperty(window,'speechSynthesis',{value:undefined})
  window.requestAnimationFrame=f=>{window.tick=f;return 0}
  window.__soundLog=[]
 })
 await page.goto('file://'+process.cwd()+'/index.html?game=1',{timeout:120000})
 await page.waitForSelector('#gameStart')
 let count=0,kept=0,phase='title',caught=0
 const started=Date.now()
 for(;phase!=='done'&&count<max*fps;count++){
  if(count===fps*1.5)await page.click('#gameBegin')
  await page.clock.runFor(1000/fps)
  const st=await page.evaluate(dt=>{const p=director(dt);tick(performance.now());const c=window.__campus,g=c.escape&&c.escape.ghost;return{p,caught:c.escape?c.escape.caught:0,at:[c.deck,+c.x.toFixed(1),+c.z.toFixed(1)],ghost:c.escape&&c.escape.zombies.map(z=>z.name[0]+' '+z.x.toFixed(1)+','+z.z.toFixed(1)+' '+z.mode).join(' | ')}},1/fps)
  if(st.caught!==caught||process.env.TRACE&&count%(+process.env.TRACE)===0)console.log(`${(count/fps).toFixed(1)} s ${st.p} caught ${st.caught} at ${st.at} | ${st.ghost}`)
  caught=st.caught;phase=st.p
  if(!every||count%every===0){
   await page.screenshot({path:path.join(frames,String(kept++).padStart(6,'0')+'.jpg'),type:'jpeg',quality:92})
  }
  if(count%150===0)console.log(`${(count/fps).toFixed(0)} s  ${phase}  ${((Date.now()-started)/1000).toFixed(0)} s elapsed`)
 }
 console.log(`captured ${kept} frames, ${(count/fps).toFixed(1)} s of play, phase ${phase}, state`,JSON.stringify(await page.evaluate(()=>bot.state().escape)))
 if(!every){
  // Render the logged sound to a WAV and fetch it in pieces.
  const size=await page.evaluate(async seconds=>{window.__wav=await renderSound(window.__soundLog,seconds);return window.__wav.length},count/fps)
  const wav=fs.openSync(path.join(frames,'sound.wav'),'w')
  for(let from=0;from<size;from+=3<<20){
   const part=await page.evaluate(([a,b])=>{let text='';const bytes=window.__wav.subarray(a,b);for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768));return btoa(text)},[from,Math.min(size,from+(3<<20))])
   fs.writeSync(wav,Buffer.from(part,'base64'))
  }
  fs.closeSync(wav)
  console.log('soundtrack: '+(size/1048576).toFixed(1)+' MB')
 }
 }finally{await browser.close()}
 if(every)return console.log('stills in '+frames)
 const r=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(frames,'%06d.jpg'),'-i',path.join(frames,'sound.wav'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out],{stdio:'inherit'})
 if(r.status!==0)throw Error('ffmpeg failed')
 fs.rmSync(frames,{recursive:true,force:true})
 console.log('video: '+out)
})()
