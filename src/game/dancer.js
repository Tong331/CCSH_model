import * as T from 'three'

// A jointed figure made of boxes that can do the six dance steps. It is the
// mannequin in the dance room, the dancers that exist only in the mirror, and
// the player's own reflection. It faces +z; its own left is +x.
//
// pose(move,p): p runs 0..1 through one step, out and back. move is 'left',
// 'right', 'forward', 'back', 'turn', 'hold', 'scare' or null (standing).
export function createDancer({color=0xe8e4da,body:cloth=color,face=false}={}){
 const paint=c=>new T.MeshBasicMaterial({color:c}),shade=(c,k)=>new T.Color(c).multiplyScalar(k).getHex()
 const skin=paint(color),suit=paint(cloth),dark=paint(shade(color,.78)),black=paint(0x050506)
 const box=(parent,material,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m}
 const pivot=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const figure=new T.Group(),body=pivot(figure,0,0,0)
 const legs=[1,-1].map(s=>{const leg=pivot(body,s*.1,.84,0);box(leg,suit,.13,.84,.14,0,-.42,0);return leg})
 const chest=pivot(body,0,.84,0)
 box(chest,suit,.4,.56,.22,0,.28,0)
 const arms=[1,-1].map(s=>{const arm=pivot(chest,s*.27,.54,0);box(arm,skin,.1,.62,.1,0,-.31,0);return arm})
 const head=pivot(chest,0,.58,0)
 box(head,dark,.12,.1,.12,0,.03,0);box(head,skin,.2,.24,.21,0,.2,0)
 // Nothing where a face should be, until she is too close.
 const hollow=[box(head,black,.05,.07,.012,-.05,.24,.106),box(head,black,.05,.07,.012,.05,.24,.106),box(head,black,.1,.09,.012,0,.13,.106)]
 hollow.forEach(h=>{h.visible=face})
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
  hollow.forEach(h=>{h.visible=face||scare})
 }
 return {figure,pose,head}
}
