import * as T from 'three'

// The 2008 senior: an old-style uniform, long hair over her face. Built from
// boxes like everything else, unlit so she reads in the dark.
// pose('crouch') huddles her in a corner, 'scare' lifts a hollow face for the
// jump, 'calm' stands her upright with her hair drawn back.
export function createSenior(){
 const paint=color=>new T.MeshBasicMaterial({color})
 const skin=paint(0xd9d3c8),grey=paint(0x9aa39f),shirt=paint(0xe6e8e4),skirt=paint(0x1d2740),hair=paint(0x0c0d10),dark=paint(0x050506),tie=paint(0x7a1f2a),sock=paint(0xdedfe0)
 const box=(parent,material,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m}
 const pivot=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const figure=new T.Group(),body=pivot(figure,0,0,0)
 const legs=[-1,1].map(s=>{const leg=pivot(body,s*.09,.8,0);box(leg,skin,.11,.5,.12,0,-.32,0);box(leg,sock,.115,.24,.125,0,-.64,0);box(leg,dark,.12,.07,.24,0,-.765,.04);return leg})
 const hips=pivot(body,0,.8,0)
 box(hips,skirt,.4,.42,.3,0,-.12,0)
 const chest=pivot(hips,0,.08,0)
 box(chest,shirt,.36,.46,.2,0,.23,0);box(chest,skirt,.2,.1,.01,0,.42,.105);box(chest,tie,.05,.2,.012,0,.3,.106)
 const arms=[-1,1].map(s=>{const arm=pivot(chest,s*.23,.42,0);box(arm,shirt,.1,.22,.11,0,-.11,0);box(arm,skin,.08,.36,.09,0,-.4,0);return arm})
 const head=pivot(chest,0,.5,0)
 box(head,skin,.2,.22,.2,0,.12,0)
 box(head,hair,.24,.12,.24,0,.23,-.01);box(head,hair,.24,.5,.06,0,-.02,-.11)
 for(const s of [-1,1])box(head,hair,.05,.42,.2,s*.11,.0,0)
 // Hair hanging over the face, and the face it hides.
 const veil=box(head,hair,.2,.3,.02,0,.08,.105)
 const eyes=[-1,1].map(s=>box(head,dark,.055,.05,.012,s*.05,.15,.102)),mouth=box(head,dark,.09,.02,.012,0,.05,.102)
 const calmEyes=[-1,1].map(s=>box(head,paint(0x2a2320),.04,.018,.012,s*.05,.15,.102))
 function pose(name){
  const crouch=name==='crouch',scare=name==='scare'
  body.position.y=crouch?-.42:0;body.rotation.x=0
  legs.forEach(l=>{l.rotation.x=crouch?-1.45:0});hips.rotation.x=crouch?.55:0
  chest.rotation.x=crouch?.5:scare?-.1:0
  arms.forEach((a,i)=>{a.rotation.x=crouch?-1.5:scare?-1.35:0;a.rotation.z=crouch?(i?-.35:.35):0})
  head.rotation.x=crouch?.55:scare?-.25:0;head.rotation.z=scare?.3:0
  veil.visible=crouch
  eyes.forEach(e=>{e.visible=scare;e.scale.set(1,1.3,1)});mouth.visible=!crouch;mouth.scale.set(scare?.8:.6,scare?3.5:1,1);mouth.position.y=scare?.035:.05
  calmEyes.forEach(e=>{e.visible=name==='calm'})
  skin.color.set(name==='calm'?0xe9d8c6:scare?0xa9b3ae:0xd9d3c8)
 }
 pose('crouch')
 return {figure,pose}
}
