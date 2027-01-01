import * as T from 'three'

// The zombie instructor, built from boxes like the rest of the campus.
// Still recognisably the instructor: khaki uniform, peaked cap with a gold
// badge, shoulder boards, a red duty armband and a whistle on a lanyard.
// Colours are unlit so he reads against the night.
// The figure stands on y=0 and faces +z. Call animate() every frame; the
// caller refreshes the world matrix afterwards.
export function createInstructor(){
 const paint=color=>new T.MeshBasicMaterial({color})
 const skin=paint(0x8fa386),skinDark=paint(0x5f7260),shirt=paint(0x9a9468),shirtDark=paint(0x6f6b4a)
 const trousers=paint(0x4d4b36),black=paint(0x0b0c0c),capCloth=paint(0x27331f),gold=paint(0xd9b44c)
 const blood=paint(0x6d1410),red=paint(0xb3201a),eye=paint(0xff3a24),silver=paint(0xc9ced2),belt=paint(0x2a1f16)
 const box=(parent,material,w,h,d,x,y,z)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 const pivot=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const figure=new T.Group()

 // Legs swing from the hips. The left trouser leg is torn off at the shin.
 const hips=pivot(figure,0,.86,0)
 const legs=[-1,1].map(side=>{
  const leg=pivot(hips,side*.12,0,0)
  box(leg,trousers,.17,side<0?.56:.78,.19,0,side<0?-.28:-.39,0)
  if(side<0)box(leg,skinDark,.12,.22,.13,0,-.67,0)
  box(leg,black,.18,.09,.3,0,-.815,.05)
  return leg
 })
 box(hips,trousers,.44,.16,.25,0,.02,0)
 box(hips,belt,.46,.07,.27,0,.12,0)
 box(hips,gold,.08,.06,.02,0,.12,.14)

 // Everything above the belt leans forward from the waist.
 const chest=pivot(hips,0,.15,0)
 box(chest,shirt,.46,.58,.26,0,.3,0)
 box(chest,shirtDark,.14,.36,.01,0,.34,.135)   // button placket
 box(chest,shirtDark,.13,.1,.012,-.13,.43,.135) // breast pockets
 box(chest,shirtDark,.13,.1,.012,.13,.43,.135)
 box(chest,blood,.2,.26,.012,.1,.18,.136)       // stains
 box(chest,blood,.12,.1,.012,-.15,.3,.136)
 box(chest,skinDark,.16,.09,.16,0,.62,0)        // neck
 // Shoulder boards with a gold bar.
 for(const side of [-1,1]){box(chest,capCloth,.16,.03,.12,side*.18,.6,0);box(chest,gold,.1,.032,.03,side*.18,.602,0)}
 // Whistle on a lanyard, swinging from the neck.
 const lanyard=pivot(chest,.05,.58,.14)
 box(lanyard,red,.012,.26,.012,0,-.13,0)
 box(lanyard,silver,.07,.035,.035,0,-.27,0)

 // Arms reach forward from the shoulders, one higher than the other.
 const arms=[-1,1].map(side=>{
  const arm=pivot(chest,side*.29,.53,0)
  box(arm,shirt,.13,.3,.14,0,-.15,0)
  box(arm,skin,.1,.3,.11,0,-.44,0)
  box(arm,skinDark,.11,.1,.13,0,-.63,0)          // hand
  if(side<0){box(arm,red,.14,.1,.15,0,-.16,0);box(arm,gold,.1,.03,.152,0,-.16,0)} // duty armband
  else box(arm,blood,.102,.1,.112,0,-.38,0)
  return arm
 })

 // Head hangs to one side under the cap.
 const head=pivot(chest,0,.66,0)
 box(head,skin,.25,.24,.24,0,.13,0)
 box(head,skinDark,.2,.07,.2,0,-.015,.03)        // slack jaw
 box(head,black,.12,.03,.012,0,.04,.122)         // mouth
 box(head,blood,.05,.1,.012,.06,0,.124)
 for(const side of [-1,1])box(head,eye,.045,.04,.012,side*.065,.16,.122)
 box(head,black,.25,.03,.012,0,.215,.122)        // brow shadow under the peak
 // Peaked cap: band, wide crown, peak and badge.
 box(head,capCloth,.27,.07,.26,0,.27,0)
 box(head,capCloth,.33,.06,.32,0,.325,0)
 box(head,black,.25,.02,.12,0,.245,.17)
 box(head,gold,.06,.06,.012,0,.29,.132)
 box(head,gold,.27,.012,.262,0,.24,0)            // gold cord above the peak

 let stride=0
 // speed in metres per second, chasing turns the shuffle into a lunge.
 function animate(dt,speed,chasing,time){
  stride+=dt*speed*(chasing?2.1:2.6)
  const swing=Math.sin(stride),amount=chasing?.75:.42
  // The right leg drags: it swings less and a beat late.
  legs[0].rotation.x=swing*amount
  legs[1].rotation.x=Math.sin(stride+Math.PI+.5)*amount*.45
  hips.position.y=.86+Math.abs(Math.cos(stride))*.035
  hips.rotation.z=Math.sin(stride)*.07+.04
  hips.rotation.y=Math.sin(stride)*.12
  chest.rotation.x=(chasing?.42:.24)+Math.sin(stride*2)*.03
  arms[0].rotation.x=-(chasing?1.45:1.15)+Math.sin(stride+.8)*.13
  arms[1].rotation.x=-(chasing?1.3:.75)+Math.sin(stride+2.6)*.16
  arms[0].rotation.z=.08;arms[1].rotation.z=-.16
  head.rotation.z=.32+Math.sin(time*1.3)*.05
  head.rotation.x=(chasing?-.35:-.12)+Math.sin(time*7)*(chasing?.03:.008)
  lanyard.rotation.x=-chest.rotation.x+Math.sin(stride*2)*.18
  lanyard.rotation.z=Math.sin(stride)*.2
 }
 animate(0,0,false,0)
 return {figure,animate}
}
