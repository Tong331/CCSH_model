// School PA broadcast: subtitle bar, speech synthesis when the browser has a
// voice, and a Web Audio chime / static bed. Subtitles alone carry the story,
// so every audio path may fail silently.
export function createBroadcast({quick=false}={}){
 const bar=document.createElement('div')
 bar.id='subtitle';bar.hidden=true;bar.setAttribute('role','status')
 document.body.append(bar)
 const pace=quick?.02:1
 const sleep=s=>new Promise(done=>setTimeout(done,s*1000*pace))
 let audio=null
 // Must be called from a user gesture so the browser lets audio start.
 function unlock(){
  if(quick||audio)return
  try{audio=new (window.AudioContext||window.webkitAudioContext)()}catch{audio=null}
 }
 function tone(frequency,start,length,level=.12){
  if(!audio)return
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+start
  o.frequency.value=frequency
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+length)
  o.connect(g).connect(audio.destination);o.start(t);o.stop(t+length)
 }
 function chime(){tone(659,0,1.1);tone(523,.45,1.1);tone(392,.9,1.6);return sleep(2.2)}
 // Band-limited noise. Returns a stop function.
 function noise(level){
  if(!audio)return()=>{}
  const buffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  source.buffer=buffer;source.loop=true;filter.type='bandpass';filter.frequency.value=1900;filter.Q.value=.6;gain.gain.value=level
  source.connect(filter).connect(gain).connect(audio.destination);source.start()
  return()=>{try{gain.gain.setTargetAtTime(0,audio.currentTime,.08);source.stop(audio.currentTime+.4)}catch{}}
 }
 // Two speakers: the instructor is a man, the PA announcer is someone else.
 // Browsers name their voices differently, so known male and female names
 // are tried first; failing that the two simply get different voices, and
 // the instructor is always pitched low.
 const male=/zhiwei|kangkang|yunxi|yunyang|yunjian|yunye|danny|male|男/i,female=/hanhan|yating|hsiao|huihui|yaoyao|xiaoxiao|xiaoyi|tracy|google|female|女/i
 function cast(){
  const all=window.speechSynthesis.getVoices().filter(v=>/^(zh|cmn|yue)/i.test(v.lang))
  const local=v=>/TW|Hant/i.test(v.lang)?0:1,pick=list=>list.sort((a,b)=>local(a)-local(b))[0]
  const teacher=pick(all.filter(v=>male.test(v.name)))||pick(all.filter(v=>!female.test(v.name)))||pick([...all])
  const pa=pick(all.filter(v=>v!==teacher&&female.test(v.name)))||pick(all.filter(v=>v!==teacher))||teacher
  // The senior is a second woman where there is one.
  const senior=pick(all.filter(v=>v!==teacher&&v!==pa&&female.test(v.name)))||pa
  return {teacher:teacher||null,pa:pa||null,senior:senior||null}
 }
 // who: 'teacher', 'pa' or 'senior'.
 function voice(text,{pitch,rate,who='pa'}){
  const synth=window.speechSynthesis
  // The recording has no speech engine: it notes each line and voices them afterwards.
  window.__speechLog?.push([window.__videoTime||0,text,who,pitch,rate])
  if(quick||!synth||typeof SpeechSynthesisUtterance==='undefined')return Promise.resolve()
  return new Promise(done=>{
   const u=new SpeechSynthesisUtterance(text),roles=cast()
   u.lang='zh-TW';u.voice=roles[who];if(u.voice)u.lang=u.voice.lang
   // Without a man's voice to use, push the instructor's pitch further down.
   u.pitch=who==='teacher'&&!(u.voice&&male.test(u.voice.name))?Math.min(pitch,.3):pitch;u.rate=rate
   u.onend=u.onerror=()=>done()
   try{synth.cancel();synth.speak(u)}catch{done()}
  })
 }
 // Which voices the two speakers would get, for checking on a given machine.
 const voices=()=>{try{const r=cast();return {teacher:r.teacher?.name||null,pa:r.pa?.name||null,senior:r.senior?.name||null}}catch{return {teacher:null,pa:null,senior:null}}}
 // Shows the line, speaks it, and resolves when both the voice and a
 // reading-time floor have passed. A ceiling covers browsers whose speech
 // engine never reports the end.
 async function say(text,{distorted=false}={}){
  bar.textContent=text;bar.hidden=false;bar.classList.toggle('distorted',distorted)
  const stop=distorted?noise(.05):()=>{}
  const reading=1.2+text.length*.17
  await Promise.all([sleep(reading),Promise.race([voice(text,distorted?{pitch:.35,rate:.82}:{pitch:1,rate:1}),sleep(reading*2.2)])])
  stop()
 }
 async function staticBurst(seconds){
  bar.textContent='……';bar.hidden=false;bar.classList.add('distorted')
  const stop=noise(.16);await sleep(seconds);stop()
 }
 function clear(){bar.hidden=true;bar.textContent='';bar.classList.remove('distorted')}
 // speak and noise are the raw voice and static, for scenes that time their own subtitles.
 return {unlock,chime,say,staticBurst,clear,sleep,speak:voice,voices,noise,bar}
}
