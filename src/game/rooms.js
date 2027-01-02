import * as T from 'three'
import {createDancer} from './dancer.js'

// Rooms the escape adds behind doors. The campus model has no interiors, so
// each room is a plain box built far below the school; walking through its
// door on a corridor moves the player there. Inside, positions are local to
// the room: x across, z from the back wall (negative) to the door (positive).
//
// door: where the door stands on the campus and which way it faces
// (turn is the rotation about y of something facing +z). The player stands
// one metre in front of it. solids are [x0,z0,x1,z1] blocks of furniture.
// things are spots the story refers to by name. A room with `mirror` has its
// back wall open onto a second, reversed copy of itself: a mirror that can
// also show what is not in the room.
export const rooms=[
 {id:'restroom',name:'廁所',door:{deck:0,x:23,z:-28.4,turn:0},w:6,d:7,h:3,floor:0x6f7d7a,wall:0xb9c4bf,
  solids:[[-3,-3.5,-1.5,.1],[2.4,-1.2,3,2.6]],
  things:{stall:[-.9,-1.7],hide:[-2.3,-1.7],senior:[2.2,-2.8],papers:[1.3,-2.1]}},
 {id:'dye',name:'印染教室',door:{deck:2,x:-10,z:-28.7,turn:0},w:8,d:7,h:3.1,floor:0x5e5a52,wall:0xc7bfae,
  solids:[[-2.6,-1.6,-.4,-.4],[.6,-1.6,2.8,-.4],[-4,-3.5,-3.3,1]],
  things:{item:[-1.5,-.1],ghost:[1.8,-2.6]}},
 {id:'banquet',name:'餐飲教室',door:{deck:2,x:47.75,z:4,turn:-Math.PI/2},w:8,d:7,h:3.1,floor:0x6a5a4a,wall:0xd2c6b2,
  solids:[[-1.1,-1.9,1.1,.3],[3.3,-3.5,4,1.5]],
  things:{item:[0,.8],ghost:[-2.4,-2.6]}},
 {id:'dance',name:'舞蹈教室',door:{deck:3,x:12.9,z:-51.9,turn:0},w:9,d:8,h:3.4,floor:0x8a6f4e,wall:0xcfc9bd,mirror:true,
  solids:[[-.45,-1.15,.45,-.25],[1.25,2.65,1.75,3.15]],
  things:{item:[3.2,-2.4],ghost:[-2.6,-2.4],dancer:[0,-.7],spot:[0,2.5],recorder:[1.5,2.9],mirrored:[[-2.5,-2.2],[2.6,-2.4],[-1.1,3.3]]}},
 {id:'office',name:'教官室',door:{deck:0,x:-9.15,z:41,turn:Math.PI/2},w:7,d:6,h:3,floor:0x4f5a57,wall:0xb4b9ad,locked:true,
  solids:[[-3.5,-1.4,-1.9,1.2],[1.6,-.6,3.5,.6]],
  things:{board:[0,-2.2]}}
]
export const room=id=>rooms.find(r=>r.id===id)
// Where the player stands in front of a door, and the way they face on leaving.
export const doorstep=r=>({deck:r.door.deck,x:r.door.x+Math.sin(r.door.turn),z:r.door.z+Math.cos(r.door.turn),yaw:r.door.turn+Math.PI})
const depth=-80

// One step inside a room: walls and furniture stop it, one axis at a time.
export function stepInside(r,at,dx,dz){
 const free=(x,z)=>Math.abs(x)<r.w/2-.35&&Math.abs(z)<r.d/2-.35&&!r.solids.some(([a,b,c,d])=>x>a-.3&&x<c+.3&&z>b-.3&&z<d+.3)
 if(free(at.x+dx,at.z))at.x+=dx
 if(free(at.x,at.z+dz))at.z+=dz
}

const flat=color=>new T.MeshBasicMaterial({color})
const shade=(color,k)=>new T.Color(color).multiplyScalar(k).getHex()
export function box(parent,w,h,d,x,y,z,color){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),flat(color));m.position.set(x,y,z);parent.add(m);return m
}
// A lit sign with a few characters on it.
function sign(text,w,h,back='#12352c',ink='#d9ffe6'){
 const c=document.createElement('canvas');c.width=256;c.height=Math.round(256*h/w)
 const g=c.getContext('2d');g.fillStyle=back;g.fillRect(0,0,c.width,c.height)
 g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font=`600 ${Math.round(c.height*.62)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`
 g.fillText(text,c.width/2,c.height/2,c.width*.92)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}))
}
// A sheet of paper lying on something.
const sheet=(g,x,y,z,turn=0,w=.3,d=.42)=>{const m=box(g,w,.012,d,x,y,z,0xe9e2cc);m.rotation.y=turn;return m}
const table=(g,x,z,w,d,h=.78,top=0x8b7358)=>{box(g,w,.06,d,x,h,z,top);for(const a of [-1,1])for(const b of [-1,1])box(g,.07,h,.07,x+a*(w/2-.08),h/2,z+b*(d/2-.08),0x3c4043)}

const furnish={
 restroom(g,r){
  // Three stalls along the west wall, sinks and a mirror along the east.
  for(let i=0;i<=3;i++)box(g,1.5,2.1,.05,-2.25,1.15,-3.5+i*1.2,0x8fa39b)
  const doors=[]
  for(let i=0;i<3;i++){const door=box(g,.05,1.9,1.05,-1.5,1.1,-2.9+i*1.2,0x7d9289);doors.push(door)}
  // The middle stall stands open until someone hides in it.
  doors[1].position.set(-1.05,1.1,-2.3);doors[1].rotation.y=Math.PI/2;g.userData.stallDoor=doors[1]
  box(g,.55,.5,.4,-2.7,.25,-1.7,0xe8ece9)
  box(g,.6,.12,3.6,2.7,.82,.7,0xe8ece9);box(g,.04,1,3.4,2.96,1.7,.7,0x9fb7c4)
  for(let i=0;i<3;i++)box(g,.08,.16,.08,2.82,.98,-.5+i*1.2,0xb9c0c4)
  // What she dropped: torn cloth and sheets of paper.
  const [px,pz]=r.things.papers,litter=new T.Group();g.add(litter);g.userData.papers=litter
  sheet(litter,px,.01,pz,.4);sheet(litter,px+.4,.01,pz+.3,-.7);sheet(litter,px-.3,.01,pz+.45,1.2)
  for(const [a,b,c,t] of [[.2,-.35,0xb7455a,.5],[.7,-.1,0x9d3a4c,-.3],[-.5,-.05,0xc45a6b,1.1]]){const m=box(litter,.38,.02,.22,px+a,.012,pz+b,c);m.rotation.y=t}
 },
 dye(g,r){
  table(g,-1.5,-1,2.2,1.2);table(g,1.7,-1,2.2,1.2)
  // Dye vats on one table, a drying rack of cloth along the west wall.
  for(const [x,c] of [[1.1,0x33508a],[1.7,0x8a3344],[2.3,0x8a7a2a]])box(g,.36,.3,.36,x,.96,-1,c)
  box(g,.06,1.8,4.3,-3.65,.9,-1.25,0x4a4f55)
  for(const [z,c] of [[-2.9,0x33508a],[-2,0xb7455a],[-1.1,0xd9cfa8],[-.2,0x8a3344],[.6,0x3d6b57]])box(g,.04,1.2,.7,-3.55,1.1,z,c)
  const item=new T.Group();g.add(item);g.userData.item=item
  sheet(item,-1.7,.82,-.85,.2);for(const [a,b,t] of [[.25,.1,.6],[.55,-.15,-.4],[.1,-.3,1]]){const m=box(item,.3,.02,.2,-1.7+a,.825,-.85+b,0xb7455a);m.rotation.y=t}
 },
 banquet(g,r){
  // One round table laid for a banquet that was never served.
  const top=new T.Mesh(new T.CylinderGeometry(1.1,1.1,.06,24),flat(0xe6dfd0));top.position.set(0,.78,-.8);g.add(top)
  box(g,.16,.78,.16,0,.39,-.8,0x3c4043)
  for(let i=0;i<6;i++){const a=i*Math.PI/3,p=new T.Mesh(new T.CylinderGeometry(.14,.14,.02,16),flat(0xf4f1ea));p.position.set(Math.sin(a)*.78,.82,-.8+Math.cos(a)*.78);g.add(p)
   box(g,.42,.46,.42,Math.sin(a)*1.55,.23,-.8+Math.cos(a)*1.55,0x5a4636)}
  box(g,.65,.9,4.8,3.65,.45,-1,0x8b9297);box(g,.6,.04,4.7,3.65,.92,-1,0xb9c0c4)
  const item=new T.Group();g.add(item);g.userData.item=item
  sheet(item,0,.82,-.1,.1,.24,.34);box(item,.2,.014,.05,0,.83,-.22,0x8a3344)
 },
 dance(g,r){
  // The back wall is a mirror: a frame round the opening, a faint sheen on
  // the glass, and everything in the room built a second time behind it.
  const {w,d,h}=r,image=g.userData.image,low=.25,high=2.65,edge=.3
  box(g,w,low,.1,0,low/2,-d/2-.05,shade(r.wall,.8));box(g,w,h-high,.1,0,(h+high)/2,-d/2-.05,r.wall)
  for(const s of [-1,1])box(g,edge,high-low,.1,s*(w-edge)/2,(high+low)/2,-d/2-.05,r.wall)
  for(let x=-w/2+edge;x<=w/2-edge+.01;x+=(w-2*edge)/4)box(g,.04,high-low,.05,x,(high+low)/2,-d/2+.02,0x7f97a4)
  const glass=new T.Mesh(new T.PlaneGeometry(w-2*edge,high-low),new T.MeshBasicMaterial({color:0x9fc4d6,transparent:true,opacity:.13,depthWrite:false}))
  glass.position.set(0,(high+low)/2,-d/2+.005);g.add(glass)
  const [rx,rz]=r.things.recorder
  for(const side of [g,image]){
   box(side,w-.6,.05,.05,0,1.02,-d/2+.32,0x6b4a2f)
   box(side,.4,.46,.4,3.3,.23,-2.9,0x5a4636);box(side,.5,.28,.3,-3.6,.14,-3.2,0x2a2d30)
   // The tape recorder on its stool.
   box(side,.4,.46,.4,rx,.23,rz,0x5a4636);box(side,.34,.1,.22,rx,.51,rz,0x22272b);box(side,.1,.02,.06,rx-.06,.565,rz,0x8b9297);box(side,.04,.025,.04,rx+.1,.57,rz+.05,0xd8453a)
  }
  // The mannequin and her image, the player's own image, and the dancers only the mirror has.
  const figure=(parent,options)=>{const f=createDancer(options);parent.add(f.figure);return f}
  g.userData.lead=figure(g);g.userData.leadImage=figure(image)
  for(const f of [g.userData.lead,g.userData.leadImage])box(f.figure,.36,.03,.36,0,.015,0,0x2a2d30)
  g.userData.self=figure(image,{color:0xd9c9b8,body:0x27314a});g.userData.self.figure.visible=false
  g.userData.ghosts=r.things.mirrored.map(()=>{const f=figure(image,{color:0xc9cfcc,body:0x343c40});f.figure.visible=false;return f})
  const item=new T.Group();g.add(item);g.userData.item=item
  sheet(item,3.3,.47,-2.9,.3)
 },
 office(g,r){
  table(g,-2.7,-.1,1.4,2.4,.76,0x6d5540);table(g,2.55,0,1.7,1,.76,0x6d5540)
  box(g,.5,.5,.5,-2.7,1.04,-.8,0x22272b);box(g,.3,.04,.42,-2.6,.81,.4,0xe9e2cc)
  box(g,.9,1.9,.45,3.0,.95,-2.6,0x5b6468);box(g,.9,1.9,.45,-3.0,.95,-2.6,0x5b6468)
  // The calendar whiteboard on the back wall. It swings aside on one edge.
  const board=new T.Group();board.position.set(-1.1,1.5,-r.d/2+.08);g.add(board);g.userData.board=board
  box(board,2.2,1.3,.04,1.1,0,0,0xf1f3ef)
  for(let i=1;i<7;i++)box(board,.012,1.1,.045,i*2.2/7,-.06,0,0x8b9297)
  for(let i=0;i<5;i++)box(board,2.1,.012,.045,1.1,.42-i*.24,0,0x8b9297)
  box(board,2.2,.12,.045,1.1,.58,0,0x27496b)
  for(const [a,b] of [[.5,.3],[1.4,.06],[1.9,-.2],[.8,-.42]])box(board,.16,.1,.046,a,b,0,0xd8453a)
  const key=new T.Group();key.position.set(0,1.35,-r.d/2+.04);g.add(key);g.userData.key=key
  box(key,.05,.05,.03,0,.12,0,0x5b6468);box(key,.07,.1,.02,0,0,0,0xb08a3a);box(key,.02,.16,.02,0,-.12,0,0xb08a3a)
 }
}

// Builds every room and its door on the campus. height(deck,x,z) is the floor
// height there. Returns, per room id, the world origin of its floor centre
// and the pieces the story moves.
export function buildRooms(world,height){
 const built={}
 rooms.forEach((r,i)=>{
  const g=new T.Group(),{w,d,h}=r
  g.position.set(-80+i*40,depth,0)
  const shell=side=>{
   box(side,w,.1,d,0,-.05,0,r.floor);box(side,w,.1,d,0,h+.05,0,shade(r.wall,.55))
   box(side,w,h,.1,0,h/2,d/2+.05,shade(r.wall,.78))
   box(side,.1,h,d,-w/2-.05,h/2,0,shade(r.wall,.88));box(side,.1,h,d,w/2+.05,h/2,0,shade(r.wall,.7))
   if(!r.mirror){box(side,w,h,.1,0,h/2,-d/2-.05,r.wall);box(side,w,.12,.02,0,.06,-d/2+.01,shade(r.wall,.5))}
   // The way out, on the wall behind the player as they come in.
   box(side,1,2.1,.06,0,1.05,d/2-.03,0x5b4632);box(side,.06,.06,.08,.36,1.02,d/2-.08,0xd9b44c)
   const exit=sign('出口',.5,.18,'#0f3d2a','#9dffc0');exit.position.set(0,2.3,d/2-.02);exit.rotation.y=Math.PI;side.add(exit)
  }
  shell(g)
  if(r.mirror){const image=new T.Group();image.position.z=-d;image.scale.z=-1;g.add(image);g.userData.image=image;shell(image)}
  furnish[r.id](g,r)
  world.add(g);g.updateMatrixWorld(true)
  // The door on the corridor: frame, leaf, handle and a lit name plate.
  const out=new T.Group(),{deck,x,z,turn}=r.door
  box(out,1.24,2.26,.1,0,1.13,-.02,0x2b2f33);box(out,1,2.1,.08,0,1.05,.02,r.locked?0x4a4238:0x6b5a44);box(out,.06,.06,.08,.36,1.02,.07,0xd9b44c)
  if(r.locked){box(out,.16,.24,.05,.36,1.3,.08,0x22272b);out.userData.led=box(out,.03,.03,.02,.36,1.45,.11,0xd8453a)}
  const plate=sign(r.name,.7,.2);plate.position.set(0,1.72,.065);out.add(plate)
  out.position.set(x,height(deck,x+Math.sin(turn),z+Math.cos(turn)),z);out.rotation.y=turn
  world.add(out);out.updateMatrixWorld(true)
  built[r.id]={room:r,group:g,origin:g.position,parts:g.userData,door:out}
 })
 return built
}
