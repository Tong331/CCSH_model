// Two overlays for the escape: a four-digit keypad and the notebook of
// everything the player has read. Both are plain DOM, so tests can click them.
const style=`
#keypad{position:fixed;inset:0;z-index:8;display:grid;place-items:center;background:#02060699}
#keypad[hidden],#log[hidden]{display:none}
#keypad>div{background:#1b2225;border:1px solid #5b6468;border-radius:14px;padding:18px 20px;box-shadow:0 14px 50px #000c;text-align:center}
#keypad h2{margin:0 0 10px;font:600 14px system-ui;letter-spacing:3px;color:#aab6b2}
#keypad output{display:block;margin:0 auto 12px;padding:10px 0;width:196px;background:#071210;border-radius:8px;color:#8dffb0;font:600 26px ui-monospace,monospace;letter-spacing:14px;text-indent:14px;min-height:32px}
#keypad.wrong output{color:#ff7a6b;animation:keyshake .3s}
#keypad .keys{display:grid;grid-template-columns:repeat(3,60px);gap:8px;justify-content:center}
#keypad button{min-height:48px;margin:0;font:600 18px system-ui;background:#2e383c;color:#e9f6e4}
#keypad button.small{font-size:13px;color:#aab6b2}
#keypad p{margin:12px 0 0;color:#8a9793;font-size:12px}
@keyframes keyshake{25%{translate:-6px 0}75%{translate:6px 0}}
#log{position:fixed;z-index:8;right:18px;top:18px;bottom:18px;width:min(380px,86vw);overflow:auto;background:#10181af2;border:1px solid #c6efbc50;border-radius:14px;padding:16px 18px;box-shadow:0 14px 50px #000c}
#log h2{margin:0 0 4px;font:600 15px system-ui;letter-spacing:3px;color:#c6efbc}
#log small{margin-bottom:12px}
#log article{margin:0 0 12px;padding:12px 14px;background:#e9e2cc;color:#2b2a24;border-radius:3px;font:14px/1.75 "Noto Serif TC",serif;white-space:pre-line}
#log article b{display:block;font:600 12px system-ui;letter-spacing:2px;color:#7a5a2a;margin-bottom:4px}
#log p{color:#8a9793}
`
let styled=false
const mount=(id,html)=>{
 if(!styled){styled=true;document.head.append(Object.assign(document.createElement('style'),{textContent:style}))}
 const e=document.createElement('div');e.id=id;e.hidden=true;e.innerHTML=html;document.body.append(e);return e
}

// open(title) shows the pad. onEnter(code) is called with four digits and
// answers whether they were right; onClose when the player steps back.
export function createKeypad({onEnter,onClose,onKey}){
 const pad=mount('keypad','<div><h2></h2><output></output><div class="keys"></div><p>數字鍵輸入　·　Esc 離開</p></div>')
 const title=pad.querySelector('h2'),screen=pad.querySelector('output'),keys=pad.querySelector('.keys')
 let code='',stale=false
 const show=()=>{screen.textContent=code.padEnd(4,'·')}
 function press(k){
  if(pad.hidden)return
  if(k==='x')return close()
  if(stale||k==='c'){code='';stale=false;pad.classList.remove('wrong')}
  if(k==='b')code=code.slice(0,-1)
  if(/^\d$/.test(k)&&code.length<4){code+=k;onKey?.()}
  show()
  if(code.length===4){if(onEnter(code))close();else{stale=true;pad.classList.add('wrong')}}
 }
 for(const k of ['1','2','3','4','5','6','7','8','9','c','0','x']){
  const b=document.createElement('button');b.textContent=k==='c'?'清除':k==='x'?'離開':k;if(k==='c'||k==='x')b.className='small'
  b.onclick=()=>press(k);keys.append(b)
 }
 addEventListener('keydown',e=>{
  if(pad.hidden)return
  e.stopPropagation();e.preventDefault()
  const digit=/^(?:Digit|Numpad)(\d)$/.exec(e.code)
  if(digit)press(digit[1]);else if(e.code==='Backspace')press('b');else if(e.code==='Escape')press('x')
 },true)
 function open(text){title.textContent=text;code='';stale=false;show();pad.classList.remove('wrong');pad.hidden=false}
 function close(){if(pad.hidden)return;pad.hidden=true;onClose?.()}
 return {open,close,press,get shown(){return !pad.hidden}}
}

// The notebook: every sheet read so far, newest first. Tab opens and closes it.
export function createLog(){
 const panel=mount('log','<h2>線索紀錄</h2><small>Tab 關閉</small><div></div>'),list=panel.querySelector('div'),entries=[]
 function draw(){
  list.innerHTML=entries.length?'':'<p>還沒有找到任何線索。</p>'
  for(const [name,text] of [...entries].reverse()){const a=document.createElement('article'),b=document.createElement('b');b.textContent=name;a.append(b,text);list.append(a)}
 }
 function add(name,text){const old=entries.findIndex(e=>e[0]===name);if(old>=0)entries.splice(old,1);entries.push([name,text]);if(!panel.hidden)draw()}
 function toggle(show=panel.hidden){panel.hidden=!show;if(show)draw()}
 addEventListener('keydown',e=>{if(e.code==='Tab'){e.preventDefault();if(!e.repeat)toggle()}},true)
 return {add,toggle,entries,get shown(){return !panel.hidden}}
}
