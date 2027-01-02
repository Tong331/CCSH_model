import * as T from 'three'

// A jointed figure made of boxes that can do the six dance steps. It faces
// +z; its own left is +x. Three looks:
//   'mannequin'  the blank white figure in the middle of the dance room
//   'student'    the player as the mirror shows them: short hair, a face, a
//                navy jacket over a white shirt, long trousers, a school bag
//   'dancer'     the ones only the mirror has: hair in a bun, a black
//                leotard, pale, and no face
//
// pose(move,p): p runs 0..1 through one step, out and back. move is 'left',
// 'right', 'forward', 'back', 'turn', 'hold', 'scare' or null (standing).
const looks={
 mannequin:{skin:0xe8e4da,top:0xe8e4da,sleeve:0xe8e4da,cuff:0xe8e4da,leg:0xe8e4da,shoe:0xe8e4da},
 student:{skin:0xdcc3a8,top:0x27314a,sleeve:0x27314a,cuff:0x27314a,leg:0x20283c,shoe:0x14151a},
 dancer:{skin:0xc9cfcc,top:0x15171b,sleeve:0xc9cfcc,cuff:0xc9cfcc,leg:0xbfc6c3,shoe:0xcfb3b8}
}
export function createDancer({look='mannequin'}={}){
 const paint=c=>new T.MeshBasicMaterial({color:c}),shade=(c,k)=>new T.Color(c).multiplyScalar(k).getHex(),tone=looks[look]
 const skin=paint(tone.skin),top=paint(tone.top),sleeve=paint(tone.sleeve),cuff=paint(tone.cuff),trouser=paint(tone.leg),shoe=paint(tone.shoe)
 const neck=paint(shade(tone.skin,.78)),black=paint(0x050506),hair=paint(0x17130f)
 const box=(parent,material,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m}
 const pivot=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const figure=new T.Group(),body=pivot(figure,0,0,0)
 const legs=[1,-1].map(s=>{const leg=pivot(body,s*.1,.84,0);box(leg,trouser,.13,.77,.14,0,-.385,0);box(leg,shoe,.135,.07,.23,0,-.805,.04);return leg})
 const chest=pivot(body,0,.84,0)
 box(chest,top,.4,.56,.22,0,.28,0)
 const arms=[1,-1].map(s=>{const arm=pivot(chest,s*.27,.54,0);box(arm,sleeve,.105,.32,.105,0,-.16,0);box(arm,cuff,.095,.24,.095,0,-.43,0);box(arm,skin,.085,.09,.085,0,-.585,0);return arm})
 const head=pivot(chest,0,.58,0)
 box(head,neck,.12,.1,.12,0,.03,0);box(head,skin,.2,.24,.21,0,.2,0)
 // Nothing where a face should be, until she is too close.
 const hollow=[box(head,black,.05,.07,.012,-.05,.24,.106),box(head,black,.05,.07,.012,.05,.24,.106),box(head,black,.1,.09,.012,0,.13,.106)]
 hollow.forEach(h=>{h.visible=false})
 if(look==='student'){
  // Short hair, eyes and a mouth: somebody alive.
  box(head,hair,.22,.07,.23,0,.325,-.005);box(head,hair,.22,.2,.04,0,.23,-.105);box(head,hair,.2,.045,.02,0,.3,.108)
  for(const s of [-1,1]){box(head,hair,.025,.13,.17,s*.105,.26,-.02);box(head,paint(0x2a2320),.032,.03,.012,s*.048,.215,.107)}
  box(head,paint(0x8a5a50),.05,.012,.012,0,.125,.107)
  // The jacket hangs open over a white shirt; a name strip, and a school bag on both shoulders.
  const shirt=paint(0xf1f1ec),bag=paint(0x4a3a34)
  box(chest,shirt,.13,.54,.012,0,.28,.112);box(chest,shirt,.2,.05,.24,0,.555,0);box(chest,paint(0xd9c58a),.07,.02,.012,.13,.42,.113)
  box(chest,bag,.3,.38,.12,0,.3,-.17);for(const s of [-1,1])box(chest,bag,.035,.44,.014,s*.105,.32,.12)
 }
 if(look==='dancer'){
  // Hair drawn up into a bun, and a short wrap skirt over the leotard.
  box(head,hair,.21,.07,.22,0,.325,0);box(head,hair,.21,.19,.03,0,.235,-.105);box(head,hair,.09,.09,.09,0,.35,-.12)
  box(chest,top,.42,.12,.24,0,.03,0)
 }
 function pose(move,p=0){
  const k=Math.sin(Math.PI*Math.min(1,Math.max(0,p))),side=move==='left'?1:move==='right'?-1:0,scare=move==='scare'
  body.position.set(side*.28*k,0,move==='forward'?.3*k:move==='back'?-.3*k:0)
  body.rotation.y=move==='turn'?Math.PI*(1-Math.cos(Math.PI*Math.min(1,Math.max(0,p)))):0
  body.rotation.z=-side*.12*k
  arms.forEach((arm,i)=>{
   const mine=(i?-1:1)===side
   arm.rotation.z=(i?-1:1)*(mine?1.35*k:move==='turn'?.9*k:scare?.25:0)
   arm.rotation.x=move==='forward'?-1.4*k:move==='back'?.6*k:scare?-1.45:0
  })
  legs.forEach((leg,i)=>{leg.rotation.z=(i?-1:1)===side?(i?-1:1)*.3*k:0;leg.rotation.x=move==='forward'?(i?.25:-.35)*k:move==='back'?(i?-.3:.25)*k:0})
  head.rotation.x=move==='back'?.35*k:scare?-.2:0;head.rotation.z=scare?.2:0
  hollow.forEach(h=>{h.visible=scare})
 }
 // Breathing, for the one who is alive: t in seconds.
 function breathe(t){chest.scale.y=1+Math.sin(t*1.7)*.012}
 return {figure,pose,breathe,head}
}
