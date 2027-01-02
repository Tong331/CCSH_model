// Every sound in the escape is synthesized here, so the game ships no audio
// files. buildSound(ctx) wires the instruments into any AudioContext and
// returns update/event functions that take the context time to schedule at.
// The live game passes ctx.currentTime; scripts/record-playthrough.cjs replays
// a log of the same calls into an OfflineAudioContext to make the video's
// soundtrack. Nothing here uses timers or Math.random, so both sound alike.

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))

// The tape's tune in A minor, eight bars of eight half beats (0 is a rest), and each bar's bass note.
const [A4,B4,C5,D5,E5,F5,G5,A5,Gs4]=[440,493.9,523.3,587.3,659.3,698.5,784,880,415.3]
const melody=[E5,0,C5,0,A4,0,C5,0, E5,0,A5,0,G5,0,E5,0, F5,0,D5,0,B4,0,D5,0, E5,0,0,0,0,0,E5,D5,
 C5,0,A4,0,C5,0,E5,0, D5,0,B4,0,Gs4,0,B4,0, C5,0,E5,0,D5,0,B4,0, A4,0,0,0,0,0,0,0]
const bass=[110,110,146.8,164.8,110,164.8,110,110]

export function buildSound(ctx){
 let seed=12345
 const random=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 master.gain.value=1.5;limiter.threshold.value=-10;limiter.ratio.value=8
 master.connect(limiter).connect(ctx.destination)
 const white=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=white.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=random()*2-1
 const panned=(pan)=>{
  if(!ctx.createStereoPanner)return master
  const p=ctx.createStereoPanner();p.pan.value=clamp(pan||0,-1,1);p.connect(master);return p
 }
 const looped=()=>{const s=ctx.createBufferSource();s.buffer=white;s.loop=true;s.start();return s}
 // A short filtered noise hit: footsteps, scrapes, paper, rattles.
 function burst(t,{type='lowpass',freq=300,q=.8,level=.3,attack=.005,decay=.12,pan=0}){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
  s.buffer=white;f.type=type;f.frequency.value=freq;f.Q.value=q
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+attack+decay)
  s.connect(f).connect(g).connect(panned(pan));s.start(t,random()*1.5);s.stop(t+attack+decay+.05)
 }
 // A pitched note, optionally sliding to another pitch.
 function tone(t,{freq,to,type='sine',level=.2,attack=.01,decay=.5,pan=0}){
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+attack+decay)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+attack+decay)
  o.connect(g).connect(panned(pan));o.start(t);o.stop(t+attack+decay+.05)
 }

 // Night air: slow wind that swells and fades.
 const wind=ctx.createBiquadFilter(),windGain=ctx.createGain(),swell=ctx.createOscillator(),swellDepth=ctx.createGain()
 wind.type='lowpass';wind.frequency.value=420;windGain.gain.value=.16
 swell.frequency.value=.09;swellDepth.gain.value=.09;swell.connect(swellDepth).connect(windGain.gain);swell.start()
 looped().connect(wind).connect(windGain).connect(master)
 // The instructor: a low growl that gets louder and moves with him.
 const growlA=ctx.createOscillator(),growlB=ctx.createOscillator(),throat=ctx.createBiquadFilter(),rasp=ctx.createGain(),flutter=ctx.createOscillator(),flutterDepth=ctx.createGain()
 const growl=ctx.createGain(),growlPan=ctx.createStereoPanner?ctx.createStereoPanner():null
 growlA.type=growlB.type='sawtooth';growlA.frequency.value=61;growlB.frequency.value=66.5
 throat.type='lowpass';throat.frequency.value=420;throat.Q.value=3
 rasp.gain.value=.6;flutter.frequency.value=9;flutterDepth.gain.value=.4;flutter.connect(flutterDepth).connect(rasp.gain)
 growl.gain.value=0
 growlA.connect(throat);growlB.connect(throat);throat.connect(rasp).connect(growl)
 if(growlPan){growl.connect(growlPan);growlPan.connect(master)}else growl.connect(master)
 growlA.start();growlB.start();flutter.start()
 // Radio static under a distorted voice.
 const hiss=ctx.createBiquadFilter(),hissGain=ctx.createGain()
 hiss.type='bandpass';hiss.frequency.value=1900;hiss.Q.value=.6;hissGain.gain.value=0
 looped().connect(hiss).connect(hissGain).connect(master)

 // Indoors: the hum of a fluorescent tube instead of the night outside.
 const hum=ctx.createOscillator(),humGain=ctx.createGain()
 hum.type='triangle';hum.frequency.value=100;humGain.gain.value=0;hum.connect(humGain).connect(master);hum.start()
 let step=0,drag=0,heart=0,cricket=1.5,left=false
 // s: {moving, running, chase, static, indoor, zombie:{dist,pan,chasing}|null}
 function update(t,dt,s){
  const z=s.zombie,near=z?clamp(1-z.dist/34,0,1):0
  growl.gain.setTargetAtTime(near*near*(z?.chasing?.75:.5),t,.12)
  growlPan?.pan.setTargetAtTime(z?clamp(z.pan,-1,1):0,t,.1)
  throat.frequency.setTargetAtTime(z?.chasing?640:420,t,.3)
  hissGain.gain.setTargetAtTime(s.static?.22:0,t,.06)
  windGain.gain.setTargetAtTime(s.indoor?.03:.16,t,.25);swellDepth.gain.setTargetAtTime(s.indoor?.01:.09,t,.25);humGain.gain.setTargetAtTime(s.indoor?.035:0,t,.25)
  // The player's own feet: every step when walking, quicker and harder when running.
  if(s.moving){
   step-=dt
   if(step<=0){left=!left;step=s.running?.29:.5;burst(t,{freq:s.running?300:230,level:s.running?1:.6,decay:s.running?.09:.11,pan:left?-.12:.12});burst(t,{type:'bandpass',freq:1700,q:1.2,level:s.running?.22:.1,decay:.04})}
  }else step=.08
  // His feet: one step, then the dragged leg.
  if(z&&near>0){
   drag-=dt
   if(drag<=0){
    drag=z.chasing?.46:.95
    burst(t,{freq:150,level:.6*near,decay:.13,pan:z.pan})
    burst(t+(z.chasing?.16:.3),{type:'bandpass',freq:850,q:.7,level:.32*near,attack:.04,decay:z.chasing?.18:.34,pan:z.pan})
   }
  }else drag=.2
  // A heartbeat while being chased, faster as he closes in.
  if(s.chase){
   heart-=dt
   if(heart<=0){
    heart=clamp(.42+(z?z.dist:20)*.022,.42,.9)
    tone(t,{freq:62,to:42,level:.7,decay:.13});tone(t+.15,{freq:56,to:40,level:.5,decay:.12})
   }
  }else heart=0
  // Crickets somewhere out in the dark.
  cricket-=dt
  if(cricket<=0&&s.indoor)cricket=2
  else if(cricket<=0){
   cricket=1.6+random()*3.4
   const pan=random()*1.6-.8,pitch=4100+random()*700,count=2+Math.floor(random()*3)
   for(let i=0;i<count;i++)for(let k=0;k<3;k++)tone(t+i*.22+k*.045,{freq:pitch,level:.028,attack:.004,decay:.03,pan})
  }
 }
 const events={
  // School PA chime before an announcement.
  chime(t){tone(t,{freq:659,level:.32,decay:1.2,type:'triangle'});tone(t+.45,{freq:523,level:.32,decay:1.2,type:'triangle'});tone(t+.9,{freq:392,level:.34,decay:1.8,type:'triangle'})},
  // A chain and padlock pulled tight.
  lock(t){for(let i=0;i<5;i++)burst(t+i*.07+random()*.03,{type:'bandpass',freq:2600+random()*1800,q:6,level:.3,decay:.06});burst(t+.36,{freq:240,level:.45,decay:.16})},
  paper(t){burst(t,{type:'highpass',freq:2400,level:.16,attack:.05,decay:.22});burst(t+.2,{type:'highpass',freq:3200,level:.1,attack:.03,decay:.16})},
  pickup(t){tone(t,{freq:880,level:.2,decay:.25,type:'triangle'});tone(t+.11,{freq:1320,level:.2,decay:.5,type:'triangle'});burst(t,{type:'bandpass',freq:4200,q:5,level:.16,decay:.09})},
  // He has half seen something: two soft, uneasy notes.
  wary(t){tone(t,{freq:233,level:.2,decay:.7,type:'triangle'});tone(t+.22,{freq:220,level:.2,decay:1,type:'triangle'})},
  // Something is wrong: a low cluster with a falling scrape.
  sting(t){tone(t,{freq:98,to:70,type:'sawtooth',level:.3,decay:1.5});tone(t,{freq:104,to:73,type:'sawtooth',level:.3,decay:1.5});tone(t,{freq:311,to:290,type:'triangle',level:.16,decay:1.1});burst(t,{type:'bandpass',freq:600,q:.5,level:.3,attack:.02,decay:.7})},
  // A door opening and shutting.
  door(t){burst(t,{type:'bandpass',freq:520,q:2,level:.3,attack:.02,decay:.16});burst(t+.34,{freq:170,level:.6,decay:.14})},
  // Keypad: a key, the wrong code, the bolt drawing back.
  key(t){tone(t,{freq:1180,level:.12,decay:.07,type:'square'})},
  deny(t){tone(t,{freq:196,level:.26,decay:.22,type:'square'});tone(t+.24,{freq:156,level:.26,decay:.4,type:'square'})},
  unlock(t){tone(t,{freq:880,level:.16,decay:.12,type:'square'});tone(t+.13,{freq:1320,level:.16,decay:.2,type:'square'});burst(t+.36,{freq:260,level:.55,decay:.12});burst(t+.42,{type:'bandpass',freq:1900,q:3,level:.2,decay:.05})},
  // Dragging feet passing outside a door.
  steps(t){for(let i=0;i<4;i++){burst(t+i*.8,{freq:140,level:.34-i*.06,decay:.13,pan:-.5+i*.3});burst(t+i*.8+.3,{type:'bandpass',freq:800,q:.7,level:.18-i*.03,attack:.04,decay:.3,pan:-.5+i*.3})}},
  // Girls laughing at someone, heard through a door: quick falling notes.
  jeer(t){for(let i=0;i<7;i++)tone(t+i*.13+random()*.03,{freq:880-i*38+random()*60,to:640-i*20,type:'triangle',level:.1,attack:.01,decay:.09,pan:random()*.8-.4})},
  // Cloth torn in two.
  rip(t){burst(t,{type:'highpass',freq:1800,level:.34,attack:.03,decay:.5});for(let i=0;i<9;i++)burst(t+.04+i*.05,{type:'bandpass',freq:2600+random()*1500,q:4,level:.16,decay:.04})},
  // A face where there was none: a shriek over a blow.
  scare(t){tone(t,{freq:1400,to:2300,type:'sawtooth',level:.34,attack:.005,decay:.7});tone(t,{freq:1477,to:2150,type:'sawtooth',level:.3,attack:.005,decay:.7});tone(t,{freq:70,to:38,type:'sawtooth',level:.7,decay:.8});burst(t,{freq:1200,level:.8,attack:.004,decay:.5})},
  // The rehearsal tape, one half beat at a time (src/game/dance.js): four
  // clicks to count in, then a music box that has drifted out of tune.
  dance(t,h){
   if(h<8){if(h%2===0)burst(t,{type:'bandpass',freq:h===6?2400:1800,q:8,level:.5,decay:.05});return}
   const m=h-8,at=m%64,again=m>=64,bar=at>>3
   const note=melody[at],low=bass[bar]
   if(at%8===0||at%8===4)tone(t,{freq:low*(at%8?1.5:1),type:'triangle',level:.2,decay:.55})
   if(m%4===0)burst(t,{type:'bandpass',freq:5200,q:6,level:.1,decay:.03})
   if(note){
    const f=note*(again?.982:1)
    tone(t,{freq:f,level:.2,attack:.004,decay:.8});tone(t,{freq:f*2.005,type:'triangle',level:.07,attack:.004,decay:.4})
    // The second time round something plays along, a little wrong.
    if(again&&at%16===0)tone(t+.02,{freq:f*1.414,level:.06,attack:.01,decay:1.1,pan:.5})
   }
  },
  // The play key going down, a foot landing on the beat, the tape dragging to a stop.
  tape(t){burst(t,{type:'bandpass',freq:1500,q:3,level:.4,decay:.05});burst(t+.08,{type:'highpass',freq:3000,level:.05,attack:.1,decay:.6})},
  step(t){burst(t,{freq:260,level:.32,decay:.07})},
  tapestop(t){tone(t,{freq:520,to:60,type:'triangle',level:.25,decay:.5});tone(t,{freq:659,to:70,level:.2,decay:.5})},
  caught(t){tone(t,{freq:110,to:28,type:'sawtooth',level:.6,decay:1});burst(t,{freq:900,level:.7,attack:.01,decay:.6})},
  // The gate shuts behind you; the street is quiet.
  escape(t){burst(t,{freq:200,level:.5,decay:.3});[523,659,784,1047].forEach((f,i)=>tone(t+.5+i*.28,{freq:f,level:.22,decay:1.6,type:'triangle'}))}
 }
 return {update,event:(t,name,arg)=>events[name]?.(t,arg),master}
}

// The live game's sound. Calls are also appended to window.__soundLog when a
// recorder has put an array there, with the game time they happened at.
export function createSound({quick=false}={}){
 let ctx=null,engine=null,meter=null,samples=null,clock=0
 // Must run inside a user gesture, or the browser keeps the context suspended.
 function unlock(){
  if(quick)return
  try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();engine=buildSound(ctx)
    meter=ctx.createAnalyser();meter.fftSize=2048;samples=new Float32Array(meter.fftSize);engine.master.connect(meter)
   }
   if(ctx.state==='suspended')ctx.resume()
  }catch{ctx=engine=null}
 }
 return {
  unlock,
  update(dt,s){clock+=dt;window.__soundLog?.push(['u',clock,dt,s]);if(engine&&ctx.state==='running')engine.update(ctx.currentTime+.02,dt,s)},
  event(name,arg){window.__soundLog?.push(['e',clock,name,arg]);if(engine&&ctx.state==='running')engine.event(ctx.currentTime+.02,name,arg)},
  // What is actually reaching the speakers: context state and the current RMS level.
  get state(){return ctx?ctx.state:'none'},
  level(){if(!meter)return 0;meter.getFloatTimeDomainData(samples);let sum=0;for(const v of samples)sum+=v*v;return Math.sqrt(sum/samples.length)}
 }
}

// Renders a logged session to 16-bit stereo WAV bytes.
export async function renderSound(log,seconds,rate=32000){
 const ctx=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate),engine=buildSound(ctx)
 for(const [kind,t,a,b] of log){if(t>=seconds)break;kind==='u'?engine.update(t,a,b):engine.event(t,a,b)}
 const audio=await ctx.startRendering(),n=audio.length,l=audio.getChannelData(0),r=audio.getChannelData(1)
 const wav=new DataView(new ArrayBuffer(44+n*4)),text=(at,s)=>[...s].forEach((c,i)=>wav.setUint8(at+i,c.charCodeAt(0)))
 text(0,'RIFF');wav.setUint32(4,36+n*4,true);text(8,'WAVEfmt ');wav.setUint32(16,16,true);wav.setUint16(20,1,true);wav.setUint16(22,2,true)
 wav.setUint32(24,rate,true);wav.setUint32(28,rate*4,true);wav.setUint16(32,4,true);wav.setUint16(34,16,true);text(36,'data');wav.setUint32(40,n*4,true)
 for(let i=0;i<n;i++){wav.setInt16(44+i*4,clamp(l[i],-1,1)*32767,true);wav.setInt16(46+i*4,clamp(r[i],-1,1)*32767,true)}
 return new Uint8Array(wav.buffer)
}
