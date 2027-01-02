// Records a bot playing the night escape from the start screen to the side gate:
// the gate scene, the toilets, the three exhibits, the office and the way out.
//   node scripts/record-playthrough.cjs [out.mp4] [--gpu] [--every=N] [--max=SECONDS]
// Time is virtual: every captured frame advances the page by 1/30 s, so the
// video is smooth however slowly the scene renders. Needs ffmpeg on PATH.
// The soundtrack is rendered afterwards from a log of the game's sound calls
// (src/game/sound.js); spoken lines are not in it, only in the subtitles.
// --every=N keeps one frame in N as a still and skips the video (for checking).
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const args=process.argv.slice(2),flag=n=>args.find(a=>a.startsWith('--'+n))
const out=path.resolve(args.find(a=>!a.startsWith('--'))||'references/playthrough/escape.mp4')
const every=+(flag('every')||'=0').split('=')[1],max=+(flag('max')||'=900').split('=')[1]
const fps=30,frames=path.join(path.dirname(out),'frames')
;(async()=>{
 fs.rmSync(frames,{recursive:true,force:true});fs.mkdirSync(frames,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:flag('gpu')?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader']})
 let speech=[]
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
  let phase='title',wait=0,job=null,act=null,caught=0,said=0
  // Shows a thought for a few seconds, or until the next one.
  const think=(text,seconds=6)=>{thought.textContent=text;said=seconds}
  const near=(D,U,V,r=1)=>(d,u,v)=>d===D&&Math.hypot(u-U,v-V)<r
  const atMainGate=(d,u,v)=>d===0&&v>56&&Math.abs(u-gate)<1.5
  const door=id=>{const s=doorstep(rooms.find(r=>r.id===id));return near(s.deck,s.x,s.z,.7)}
  const spot=(id,name)=>rooms.find(r=>r.id===id).things[name]
  const atBook=near(bookSpot.deck,bookSpot.x,bookSpot.z,.9),arcadeWest=near(0,-21,32.6,.8)
  const atSideGate=(d,u,v)=>d===0&&v>52.8&&Math.abs(u-sideGate.x)<1.6
  const next=(name,pause=0)=>{phase=name;wait=pause}
  const zombies=()=>escape.state.zombies,chased=()=>zombies().some(z=>z.mode==='chase')
  // True when walking this track from now on goes unnoticed, with a metre to
  // spare. holds[k] seconds are spent standing at marks[k]; lead is the time
  // lost turning round before setting off.
  function unseen(track,marks,holds,lead){
   const copy=zombies().map(z=>({...z}))
   if(copy.some(z=>z.mode==='wary'||z.mode==='chase'||z.mode==='search'))return false
   const at=(d,u,v)=>{for(let i=0;i<copy.length;i++){if(copy[i].mode!=='patrol')continue;escape.stroll(i,copy[i],.05);if(escape.notices(i,copy[i],u,v,d,false,1))return true}return false}
   // Until the walk begins the player is wherever it is now: out of sight if that is a room.
   for(let t=0;t<lead;t+=.05)if(at(deck,x,z)&&!escape.state.room)return false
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
  // Starts a walk that waits for a safe moment: inside the room if the player
  // is in one, standing at its door. "then" is the phase that follows; words
  // are what the player thinks while waiting, setting off and holding. A plan
  // is a list of goals, seconds to stand, 'E' (the action key) and 'hold'.
  const sneak=(plan,then,words)=>{job={plan,then,words,i:-1,holds:[],held:0,seen:null,timer:0,rest:0,waited:0};phase='sneak'}
  function sneaking(dt){
   const s=escape.state
   if(s.escaped){bot.stop();think('');return next('end',4)}
   if(s.caught!==caught){caught=s.caught;bot.stop();job.i=-1;job.seen=null;think('……又回到教室了。再試一次。');return}
   if(chased()&&!s.room){
    // Noticed after all: run for another floor, or for the gate if it is close.
    job.i=-1;job.seen=null;bot.run=true
    const gate=s.hasKey&&deck===0&&z>30&&x<-43,here=deck
    think(gate?'被看到了！直接衝向側門！':'被看到了！先跑到別的樓層甩開他。')
    bot.go(gate?atSideGate:d=>d!==here);return next('bolt')
   }
   if(job.i<0){
    // Watch the nearest instructor and look for a gap every second.
    const g=zombies().filter(q=>q.mode!=='hidden').sort((a,b)=>Math.hypot(a.x-x,a.z-z)+Math.abs(a.deck-deck)*30-Math.hypot(b.x-x,b.z-z)-Math.abs(b.deck-deck)*30)[0]
    // Look at him, down over the railing if he is on the floor below.
    if(g&&!s.room)bot.look(Math.atan2(x-g.x,z-g.z),g.deck<deck?-.2:.02,dt)
    job.waited+=dt
    if(job.waited>1.5&&said<=0)think(s.room?job.words.inside||job.words.wait:job.words.wait,8)
    if((job.timer-=dt)>0)return
    job.timer=1;job.seen??=bot.preview(job.plan)
    if(!job.seen)throw Error('no route for '+job.then)
    const safe=holds=>timings(job.seen).every(([track,marks,lead])=>unseen(track,marks,holds,lead)),{marks}=job.seen
    let found=null
    if(!marks.length){if(safe([]))found=[]}
    else if(marks.length===1)found=waits.map(a=>[a]).find(safe)
    else for(const a of waits){const b=waits.find(b=>safe([a,b]));if(b!==undefined){found=[a,b];break}}
    if(!found){
     // With ?debug: now and then say who would notice the walk, and where.
     if(window.DEBUG&&Math.round(job.waited)%15===0){
      const copy=zombies().map(z=>({...z})),{track}=job.seen;let hit='nobody'
      for(let k=0;k<track.length&&hit==='nobody';k++)for(let i=0;i<copy.length;i++){if(copy[i].mode!=='patrol')continue;escape.stroll(i,copy[i],.05);const how=escape.notices(i,copy[i],track[k][1],track[k][2],track[k][0],false,1);if(how){hit=copy[i].name+' '+how+' at t='+(k*.05).toFixed(1)+' me '+track[k].map(v=>+v.toFixed(1))+' him '+copy[i].x.toFixed(1)+','+copy[i].z.toFixed(1);break}}
      console.log('sneak blocked ('+job.then+', waited '+job.waited.toFixed(0)+'): '+hit+' | track '+(track.length*.05).toFixed(0)+' s, marks '+marks.map(m=>(m*.05).toFixed(0)))
     }
     return
    }
    // The walker has been turning its head while it waited, so walk the plan
    // in the head once more from the way it faces now, and check again.
    job.seen=bot.preview(job.plan)
    if(!safe(found))return
    console.log('sneak to '+job.then+' after waiting '+job.waited.toFixed(1)+' s, holds '+found)
    job.holds=found;job.held=0;job.i=0;job.rest=-1;think(job.words.go,5)
    if(s.room)escape.interact()      // out of the door
   }
   const leg=job.plan[job.i]
   if(leg===undefined){const then=job.then;job=null;return next(then)}
   if(typeof leg==='function'){
    if(job.rest<0){bot.run=false;bot.go(leg);job.rest=0}
    // Walking up behind an instructor who is slower: hang back until he has drawn ahead.
    const close=!s.alert&&zombies().some(q=>q.mode==='patrol'&&q.deck===deck&&Math.hypot(q.x-x,q.z-z)<7.5&&Math.sin(q.heading)*(x-q.x)+Math.cos(q.heading)*(z-q.z)<0)
    if(close){keys={};if(said<=0)think('跟得太近了。停一下，讓他走遠一點。',3)}
    else if(bot.drive(dt)){bot.stop();job.i++;job.rest=-1}
   }else if(leg==='E'){escape.interact();job.i++}
   else{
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
  // What the player does inside a room, one step at a time: {go:[x,z]} walks
  // to a spot, {e:1} presses the action key, {wait:s}, {say:text},
  // {until:fn} waits for something, {keys:'1218'} types on the keypad.
  const indoors=(steps,then)=>{act={steps:[...steps],then,t:0,n:0};phase='indoors'}
  function acting(dt){
   const step=act.steps[0]
   if(!step){const then=act.then;act=null;return next(then)}
   const done=()=>{act.steps.shift();act.t=0;act.n=0}
   act.t+=dt
   if(step.go){if(bot.indoor(step.go[0],step.go[1],dt)||act.t>12)done()}
   else if(step.e){escape.interact();done()}
   else if(step.say){think(step.say,step.for||6);done()}
   else if(step.wait!==undefined){if(act.t>=step.wait)done()}
   else if(step.until){if(step.until()||act.t>60)done()}
   else if(step.dance){
    // Dance each step on its beat; with slip, get that one wrong.
    const d=escape.state.dance,s=danceSteps[d.next],code=move=>Object.keys(danceKeys).find(k=>danceKeys[k]===move)
    if(d.mode==='play'&&s&&s.move!=='hold'&&d.t>=s.at-.01){
     const wrong=step.dance.slip===d.next
     dispatchEvent(new KeyboardEvent('keydown',{code:code(wrong?(s.move==='left'?'right':'left'):s.move),bubbles:true}))
    }
    if(d.mode==='play'&&step.dance.words){const w=step.dance.words.find(w=>!w.said&&d.next>=w.at);if(w){w.said=true;think(w.say,7)}}
    if(act.t>1&&(d.mode==='idle'||d.mode==='done'))done()
   }
   else if(step.keys){if(act.t>=.45){act.t=0;escape.keypad.press(step.keys[act.n++]);if(act.n>=step.keys.length)done()}}
  }
  const out=id=>{const r=rooms.find(q=>q.id===id);return {go:[0,r.d/2-.9]}}
  const fetch=(id,words)=>[{e:1},{wait:1},{say:words},{go:[spot(id,'item')[0],spot(id,'item')[1]+.9]},{wait:.5},{e:1},{wait:6},out(id)]
  return dt=>{
   if(said>0&&(said-=dt)<=0)thought.textContent=''
   if(wait>0){wait-=dt;return phase}
   const s=escape.state
   if(phase==='title'){if(window.__campus.intro.phase!=='start')next('waking')}
   else if(phase==='waking'){if(s.started)next('home',1.5)}
   // ?from=key (for trying out the last stretch): start in the office with the key in hand.
   else if(phase==='home'&&location.search.includes('from=key')){const at=doorstep(rooms.find(q=>q.id==='office'));deck=at.deck;active=null;x=at.x;z=at.z;escape.skipStory('key');s.room='office';s.inside={x:0,z:2.1};caught=s.caught;next('out',1)}
   // Going home: walk to the main gate.
   else if(phase==='home'){bot.run=false;bot.go(atMainGate);think('睡過頭了……先去校門口，回家。');next('toMainGate')}
   else if(phase==='toMainGate'){if(bot.drive(dt)||s.phase!=='home'){bot.stop();next('scene')}}
   // The scene at the gate plays by itself. Then run across the court for the toilets.
   else if(phase==='scene'){if(s.phase==='flee'){caught=s.caught;bot.run=true;bot.go(door('restroom'));think('他不是教官！穿過操場，躲進北邊的廁所！');next('dash')}}
   else if(phase==='dash'){
    if(s.caught!==caught){caught=s.caught;bot.stop();bot.run=false;think('……又回到教室了。這次用走的，別被看見。');sneak([door('restroom')],'restroom',{wait:'等他走遠再下樓。',go:'趁現在，去操場北邊的廁所。',hold:''})}
    else if(bot.drive(dt)){bot.stop();bot.run=false;next('restroom')}
   }
   // The toilets: hide, listen, and meet the senior.
   else if(phase==='restroom')indoors([{e:1},{wait:.8},{say:'他快追上來了，先躲進隔間！'},{go:[spot('restroom','stall')[0]+.1,spot('restroom','stall')[1]]},{e:1},
    {until:()=>!s.hiding&&!locked},{wait:1.2},{say:'……剛才那是什麼聲音？角落裡有人。'},{go:[1.1,-1.5]},{wait:.8},{e:1},{wait:2.6},{say:'她不見了……地上有她留下的東西。'},{wait:.6},{e:1},{wait:7.5},
    {say:'2008 年的畢業展，三個項目都沒完成……背面還有字。'},{wait:15.5},{say:'印染教室、餐飲教室、舞蹈教室。一件一件幫她找回來。'},{wait:1.5},out('restroom')],'toDance')
   // Her three exhibits. Upstairs one instructor walks the third-floor corridors.
   else if(phase==='toDance')sneak([door('dance')],'dance',{inside:'先在廁所裡聽一下外面的動靜。',wait:'等他走遠。',go:'外面沒有人了。先去教資中心四樓的舞蹈教室。',hold:''})
   else if(phase==='dance')indoors([{e:1},{wait:1.2},{say:'中間站著一具舞者模特，面對著門口……排練表在凳子上。'},{go:[spot('dance','item')[0],spot('dance','item')[1]+.9]},{wait:.5},{e:1},{wait:7},
    {say:'四段舞步，每兩拍一步。要放錄音機裡的帶子。'},{go:[spot('dance','recorder')[0]-1,spot('dance','recorder')[1]-.2]},{wait:.6},{e:1},
    {dance:{slip:13,words:[{at:0,say:'她先做，我晚一拍跟上。W A S D 是前左後右，空白鍵旋轉。'},{at:9,say:'鏡子裡……多了一個人？'}]}},
    {wait:2.4},{say:'跳錯一步，她就貼到面前。整首要從頭再來。'},{wait:1.5},{e:1},
    {dance:{words:[{at:0,say:'再一次。這次一步都不能錯。'},{at:16,say:'別看鏡子裡的人，她們的拍子是錯的。'},{at:24,say:'最後一段她不帶了。照排練表：右、左、後、前、轉、停、轉、停。'}]}},
    {wait:7},{say:'跳完了。她不動了。'},{wait:1},out('dance')],'toDye')
   else if(phase==='toDye')sneak([door('dye')],'dye',{inside:'三樓走廊有一個在巡。等他往東走遠再出去。',wait:'等他走遠。',go:'他走遠了。印染教室在三樓走廊西邊。',hold:''})
   else if(phase==='dye')indoors(fetch('dye','衣片被撕成四片，還有一張設計草圖。'),'toBanquet')
   else if(phase==='toBanquet')sneak([door('banquet')],'banquet',{inside:'躲在教室裡最安全。等他從門口走過去、背對這邊。',wait:'等他走遠。',go:'跟在他後面走，他只看得到前面。',hold:''})
   else if(phase==='banquet')indoors([...fetch('banquet','圓桌上擺好了餐具，菜卻從來沒上過。').slice(0,-1),{until:()=>s.flags.senior_restored},{say:'鑰匙在教官室的白板後面。密碼在值星簿上。'},{wait:11},out('banquet')],'toOffice')
   // The logbook on the way, then down to the office.
   else if(phase==='toOffice')sneak([atBook,'E',3.5,door('office')],'office',{inside:'等巡走廊的那個走過去。',wait:'等他走遠。',go:'先去翻值星簿，再下樓到穿堂的教官室。',hold:''})
   else if(phase==='office')indoors([{say:'密碼是 1218。'},{e:1},{wait:1},{keys:code},{wait:1.5},{go:[0,-1.5]},{wait:.6},{say:'行事曆白板……後面真的有東西。'},{e:1},{wait:4},{say:'拿到鑰匙了，但他們全都醒了，而且比剛才更快。'},out('office')],'out')
   // The way out: west along the arcade, a wait, then into the passage while
   // the guard walks north up the side of the court with his back to it.
   else if(phase==='out')sneak([arcadeWest,'hold',atSideGate],'end',{
    inside:'先別出去。守衛沿著操場西邊來回走，往南走的時候看得到側門通道。',wait:'等他們走開。',go:'先沿著騎樓往西走一段。',hold:'等守衛轉身往北走，再衝進側門通道。'})
   else if(phase==='sneak')sneaking(dt)
   else if(phase==='indoors')acting(dt)
   else if(phase==='bolt'){if(s.escaped){bot.stop();next('end',4)}else if(bot.drive(dt)||!chased()){bot.stop();bot.run=false;phase='sneak';wait=1.5;think('甩開了。喘口氣，再找機會。')}}
   else if(phase==='end')next('done')
   return phase
  }
 })()
 `
 const bundle=require('esbuild').buildSync({stdin:{contents:`import {sideGate,bookSpot,code} from './game/escape.js'\nimport {rooms,doorstep} from './game/rooms.js'\nimport {steps as danceSteps,keys as danceKeys} from './game/dance.js'\nimport {renderSound} from './game/sound.js'\n`+source,resolveDir:path.resolve('src')},bundle:true,write:false}).outputFiles[0].text
 await page.route('**/campus.js',r=>r.fulfill({body:bundle,contentType:'application/javascript'}))
 await page.clock.install()
 await page.addInitScript(()=>{
  // No audio is recorded, so let subtitles run on their reading time.
  Object.defineProperty(window,'speechSynthesis',{value:undefined})
  window.requestAnimationFrame=f=>{window.tick=f;return 0}
  window.__soundLog=[];window.__speechLog=[];window.__videoTime=0
  window.DEBUG=location.search.includes('debug')
 })
 await page.goto('file://'+process.cwd()+'/index.html?game=1'+(process.env.TRACE?'&debug':'')+(flag('from')?'&'+flag('from').slice(2):''),{timeout:120000})
 await page.waitForSelector('#gameStart')
 // Freeze the page clock: from here time only moves when a frame is captured,
 // so the game, the bot's forecasts, the video and the soundtrack all agree.
 await page.clock.pauseAt(new Date(Date.now()+60000))
 let count=0,kept=0,phase='title',caught=0
 const started=Date.now()
 for(;phase!=='done'&&count<max*fps;count++){
  if(count===fps*1.5)await page.click('#gameBegin')
  await page.clock.runFor(1000/fps)
  const st=await page.evaluate(([dt,now])=>{window.__videoTime=now;const p=director(dt);tick(performance.now());const c=window.__campus,g=c.escape&&c.escape.ghost;return{p,caught:c.escape?c.escape.caught:0,at:[c.deck,+c.x.toFixed(1),+c.z.toFixed(1)],ghost:c.escape&&c.escape.zombies.map(z=>z.name[0]+' '+z.x.toFixed(1)+','+z.z.toFixed(1)+' '+z.mode).join(' | ')}},[1/fps,(count+1)/fps])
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
  speech=await page.evaluate(()=>window.__speechLog)
 }
 }finally{await browser.close()}
 if(every)return console.log('stills in '+frames)
 // The spoken lines: Windows' own voices say each one to a file, and they are
 // mixed in where they were spoken. Without those voices the video has sound effects only.
 const voiceOf={teacher:'Zhiwei',pa:'Hanhan',senior:'Yating'},spokenFiles=[]
 if(speech.length&&process.platform==='win32'){
  const lines=speech.map(([at,text,who,pitch,rate],i)=>({at,who,text,voice:voiceOf[who]||'Hanhan',pitch,rate,file:path.join(frames,'line'+i+'.wav')}))
  fs.writeFileSync(path.join(frames,'lines.json'),JSON.stringify(lines))
  const said=spawnSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.resolve('scripts/speak.ps1'),'-list',path.join(frames,'lines.json')],{encoding:'utf8'})
  if(said.status===0)spokenFiles.push(...lines.filter(l=>fs.existsSync(l.file)))
  else console.log('no spoken lines: '+(said.stderr||'').trim().split('\n')[0])
  console.log('spoken lines: '+spokenFiles.length+' of '+speech.length)
 }
 // The PA and the voices through the door sound boxed in; the others are left as they are.
 const mix=spokenFiles.map((l,i)=>`[${i+2}:a]${l.who==='pa'?'highpass=f=450,lowpass=f=3000,aecho=0.8:0.7:70:0.25,':''}volume=${l.who==='pa'?2.2:1.8},adelay=${Math.round(l.at*1000)}:all=1[v${i}]`)
 const audio=spokenFiles.length?['-filter_complex',mix.join(';')+';[1:a]'+spokenFiles.map((l,i)=>`[v${i}]`).join('')+`amix=inputs=${spokenFiles.length+1}:normalize=0:duration=first,alimiter=limit=0.9[a]`,'-map','0:v','-map','[a]']:[]
 const r=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(frames,'%06d.jpg'),'-i',path.join(frames,'sound.wav'),...spokenFiles.flatMap(l=>['-i',l.file]),...audio,'-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out],{stdio:'inherit'})
 if(r.status!==0)throw Error('ffmpeg failed')
 fs.rmSync(frames,{recursive:true,force:true})
 console.log('video: '+out)
})()
