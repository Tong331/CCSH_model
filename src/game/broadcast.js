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
 function voice(text,{pitch,rate}){
  const synth=window.speechSynthesis
  if(quick||!synth||typeof SpeechSynthesisUtterance==='undefined')return Promise.resolve()
  return new Promise(done=>{
   const u=new SpeechSynthesisUtterance(text)
   u.lang='zh-TW';u.pitch=pitch;u.rate=rate
   u.voice=synth.getVoices().find(v=>/^zh[-_](TW|Hant)/i.test(v.lang))||synth.getVoices().find(v=>/^zh/i.test(v.lang))||null
   u.onend=u.onerror=()=>done()
   try{synth.cancel();synth.speak(u)}catch{done()}
  })
 }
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
 return {unlock,chime,say,staticBurst,clear,sleep,speak:voice,noise,bar}
}
