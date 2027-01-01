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
 // What it is thinking is shown as a caption, so a viewer knows why it waits.
 window.renderSound=renderSound
 document.head.append(Object.assign(document.createElement('style'),{textContent:'#thought{position:fixed;z-index:7;top:64px;left:50%;transform:translateX(-50%);max-width:70vw;padding:8px 16px;border-radius:10px;background:#0b1f2bd8;border:1px solid #8fc7e8aa;color:#d9efff;font:italic 15px system-ui;pointer-events:none;transition:opacity .3s}#thought:empty{opacity:0}#thought:before{content:"玩家　";font:600 11px system-ui;letter-spacing:2px;color:#8fc7e8}'}))
 const thought=document.body.appendChild(Object.assign(document.createElement('div'),{id:'thought'}))
 window.director=(()=>{
  let phase='title',wait=0,job=null,caught=0,said=0
  // Shows a thought for a few seconds, or until the next one.
  const think=(text,seconds=6)=>{thought.textContent=text;said=seconds}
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
  // True when walking this track from now on goes unnoticed, with a metre to
  // spare. holds[k] seconds are spent standing at marks[k]; lead is the time
  // lost turning round before setting off.
  function unseen(track,marks,holds,lead){
   const copy=zombies().map(z=>({...z})),fast=escape.state.alert?escape.rules.alert:1
   if(copy.some(z=>z.mode==='wary'||z.mode==='chase'))return false
   const at=(d,u,v)=>{for(let i=0;i<copy.length;i++){if(copy[i].mode!=='patrol')continue;escape.stroll(i,copy[i],.05,fast);if(escape.notices(i,copy[i],u,v,d,false,1))return true}return false}
   for(let t=0;t<lead;t+=.05)if(at(deck,x,z))return false
   for(let k=0;k<track.length;k++){
    const m=marks.indexOf(k)
    if(m>=0)for(let t=0;t<holds[m];t+=.05)if(at(...track[Math.max(0,k-1)]))return false
    if(at(...track[k]))return false
   }
   return true
  }
  // A plan has to hold if the walker sets off a little late, and also if it
  // covers the ground a little faster than the walk in the head did.
  const timings=({track,marks})=>{
   const quick=track.filter((q,k)=>k%20!==19),early=marks.map(m=>m-Math.floor(m/20))
   return [[track,marks,.4],[track,marks,1.4],[track,marks,2.4],[quick,early,.2],[quick,early,1.4]]
  }
  const waits=[0,3,6,9,12,15,18,21,24,28,32]
  // Starts a walk that waits for a safe moment. "then" is the phase that
  // follows; words are what the player thinks while waiting, setting off and holding.
  const sneak=(plan,then,words)=>{job={plan,then,words,i:-1,holds:[],held:0,seen:null,timer:0,rest:0,waited:0};phase='sneak'}
  function sneaking(dt){
   const s=escape.state
   if(s.escaped){bot.stop();think('');return next('end',4)}
   if(s.caught!==caught){caught=s.caught;bot.stop();job.i=-1;job.seen=null;think('……又回到教室了。再試一次。');return}
   if(chased()){
    // Noticed after all: run for another floor, or for the gate if it is close.
    job.i=-1;job.seen=null;bot.run=true
    const gate=s.hasKey&&deck===0&&z>30&&x<-43
    think(gate?'被看到了！直接衝向側門！':'被看到了！先跑到別的樓層甩開他。')
    bot.go(gate?atSideGate:deck===2?d=>d!==2:upstairs);return next('bolt')
   }
   if(job.i<0){
    // Watch the nearest instructor and look for a gap every second.
    const g=zombies().filter(q=>q.mode!=='hidden').sort((a,b)=>Math.hypot(a.x-x,a.z-z)+Math.abs(a.deck-deck)*30-Math.hypot(b.x-x,b.z-z)-Math.abs(b.deck-deck)*30)[0]
    // Look at him, down over the railing if he is on the floor below.
    if(g)bot.look(Math.atan2(x-g.x,z-g.z),g.deck<deck?-.2:.02,dt)
    job.waited+=dt
    if(job.waited>1.5&&said<=0)think(job.words.wait,8)
    if((job.timer-=dt)>0)return
    job.timer=1;job.seen??=bot.preview(job.plan)
    if(!job.seen)throw Error('no route for '+job.then)
    const safe=holds=>timings(job.seen).every(([track,marks,lead])=>unseen(track,marks,holds,lead)),{marks}=job.seen
    let found=null
    if(!marks.length){if(safe([]))found=[]}
    else if(marks.length===1)found=waits.map(a=>[a]).find(safe)
    else for(const a of waits){const b=waits.find(b=>safe([a,b]));if(b!==undefined){found=[a,b];break}}
    if(!found)return
    // The walker has been turning its head while it waited, so walk the plan
    // in the head once more from the way it faces now, and check again.
    job.seen=bot.preview(job.plan)
    if(!safe(found))return
    console.log('sneak to '+job.then+' after waiting '+job.waited.toFixed(1)+' s, holds '+found)
    job.holds=found;job.held=0;job.i=0;job.rest=-1;think(job.words.go,5)
    if(window.DEBUG){ // forecast of everyone, to compare with what really happens
     const copy=zombies().map(z=>({...z})),fast=escape.state.alert?escape.rules.alert:1,me=[],{track,marks}=job.seen
     track.forEach((q,k)=>{const m=marks.indexOf(k);if(m>=0)for(let t=0;t<found[m];t+=.05)me.push(track[Math.max(0,k-1)]);me.push(q)})
     job.fore=me.map(q=>{copy.forEach((z,i)=>{if(z.mode==='patrol')escape.stroll(i,z,.05,fast)});return [q,copy.map(z=>[+z.x.toFixed(1),+z.z.toFixed(1)])]});job.clock=0;job.next=0
    }
   }
   if(window.DEBUG&&job.fore){job.clock+=dt;if(job.clock>=job.next){job.next+=2;const f=job.fore[Math.min(job.fore.length-1,Math.round(job.clock/.05))]
    console.log('sneak t='+job.clock.toFixed(1)+' me '+[deck,x.toFixed(1),z.toFixed(1)]+' plan '+f[0].map(v=>+v.toFixed(1))+' | zombies '+zombies().map(q=>q.x.toFixed(1)+','+q.z.toFixed(1)+' '+q.mode).join(' / ')+' plan '+f[1].join(' / '))}}
   const leg=job.plan[job.i]
   if(leg===undefined){const then=job.then;job=null;return next(then)}
   if(typeof leg==='function'){
    if(job.rest<0){bot.run=false;bot.go(leg);job.rest=0}
    if(bot.drive(dt)){bot.stop();job.i++;job.rest=-1}
   }else{
    if(job.rest<0){
     job.rest=leg==='hold'?job.holds[job.held++]:leg
     if(leg==='hold'&&job.rest>0)think(job.words.hold,Math.min(6,job.rest))
    }
    // While standing, keep an eye on whoever is nearest.
    const g=zombies().filter(q=>q.mode!=='hidden'&&q.deck===deck).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]
    if(g&&leg==='hold')bot.look(Math.atan2(x-g.x,z-g.z),.02,dt)
    if((job.rest-=dt)<=0){job.i++;job.rest=-1}
   }
  }
  return dt=>{
   if(said>0&&(said-=dt)<=0)thought.textContent=''
   if(wait>0){wait-=dt;return phase}
   const s=escape.state
   if(phase==='title'){if(window.__campus.intro.phase!=='start')next('waking')}
   else if(phase==='waking'){if(s.started)next('home',1.5)}
   // Going home: walk to the main gate.
   else if(phase==='home'){bot.run=false;bot.go(atMainGate);think('睡過頭了……先去校門口，回家。');next('toMainGate')}
   else if(phase==='toMainGate'){if(bot.drive(dt)||s.phase!=='home'){bot.stop();next('scene')}}
   // The scene at the gate plays by itself. Then run through the hall for the stairs.
   else if(phase==='scene'){if(s.phase==='flee'){bot.run=true;bot.go(inHall);think('他不是教官！穿過穿堂，跑上樓甩開他！');next('dash')}}
   else if(phase==='dash'){if(bot.drive(dt)){bot.go(upstairs);next('flee')}}
   else if(phase==='flee'){
    if(deck===1&&!bot.walking)bot.go(upstairs)      // caught and sent back: already upstairs
    if(bot.drive(dt)){bot.stop();bot.run=false;caught=s.caught;think('他沒有跟上樓。牌子說值星表在操場北側的公佈欄。');next('board',4)}
   }
   // Clue 2: along the north edge of the court to the notice board and back.
   else if(phase==='board')sneak([atBoard,2.5,upstairs],'toStairHall',{
    wait:'他只看得到前面。等他背對這邊、走遠一點再下去。',go:'就是現在。貼著北邊用走的，跑步會被聽見。',hold:''})
   else if(phase==='toStairHall'){bot.go(stairHall);think('值星簿在信義樓三樓走廊。先上樓。');next('walk:book')}
   // Clue 3: out of the stair hall to the logbook while he walks the other way.
   else if(phase==='book')sneak([atBook,2.5,stairHall],'toKey',{
    wait:'走廊上也有一個。躲在梯廳，等他走過去、背對這邊。',go:'他走遠了，趁現在去翻值星簿。',hold:''})
   else if(phase==='toKey'){bot.go(atKey);think('密碼 1218。鑰匙箱在教資中心四樓。');next('walk:gotKey')}
   else if(phase==='gotKey'){wait=3.5;phase='toRamp'}
   else if(phase==='toRamp'){bot.go(rampTop);think('拿到鑰匙了，但他們都被叫醒了。回一樓，去側門。');next('walk:out')}
   // The way out: down the west edge of the court, then past the guard to the side gate.
   else if(phase==='out')sneak([westLane,'hold',atSideGate],'end',{
    wait:'等操場那個走開再下坡道。',go:'走操場最西邊，離他遠一點。',hold:'守衛在側門通道來回走。等他往東走開再進去。'})
   else if(phase==='sneak')sneaking(dt)
   else if(phase==='bolt'){if(s.escaped){bot.stop();next('end',4)}else if(bot.drive(dt)||!chased()&&deck!==0&&deck!==2){bot.stop();bot.run=false;phase='sneak';wait=1.5;think('甩開了。喘口氣，再找機會。')}}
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
  window.DEBUG=location.search.includes('debug')
 })
 await page.goto('file://'+process.cwd()+'/index.html?game=1'+(process.env.TRACE?'&debug':''),{timeout:120000})
 await page.waitForSelector('#gameStart')
 // Freeze the page clock: from here time only moves when a frame is captured,
 // so the game, the bot's forecasts, the video and the soundtrack all agree.
 await page.clock.pauseAt(new Date(Date.now()+60000))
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
