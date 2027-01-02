import {applyWestGrade} from './environment/west-grade.js'
import {bikeShutter} from "./buildings/parking/shutter.js"
import {yanxiangCourt} from './buildings/west/yanxiang.js'
import {westMove,westY,westStair,southRunOffset} from './buildings/zhongxiao/west-stair.js'
import {siwei} from './buildings/west/siwei.js'
import * as T from 'three'
import {daylight,surfaces} from './materials/finishes.js'
import campus from '../data/campus.json'
import buildings from '../data/buildings/roofs.json'
import {office} from './buildings/zhongxiao/east-return.js'
import {wingPlan} from './buildings/zhongxiao/zhongxiao.js'
import {screens,tower} from './environment/entrance.js'
import {installCore,coreX,coreZ,slab,stairStep,tread,floorY,floorName} from './routes/stairway.js'
import {galleryFree,bridgeZ} from './buildings/zhongxiao/gallery.js'
import {streetWalk,pavingHeight,westStreetFacade} from './environment/walk-details.js'
import {garage,garageFree} from './buildings/parking/garage.js'
import {openings,eastFree,eastRise} from './routes/east-route.js'
import {ramps,rampAt,rampY,entryFree,entranceGeometry} from './buildings/parking/vehicle-entry.js'
import {linkHeight,linkFree} from './routes/west-link.js'
import {eastWash,doorCut} from './buildings/zhongxiao/east-wash.js'
import {outside,sharedMove,sharedY} from './routes/shared-stair.js'
import {galleryLean} from "./buildings/renai/renai-gallery.js"
import {railLean,tourHeight,tourMove} from './routes/dec18-route.js'
import {buildCampusScene} from './core/renderer.js'
import {controls} from './controls/gestures.js'
import {navigation} from './core/navigation.js'
import {buildPrimitives} from './core/primitives.js'
import {buildLayout} from './core/layout.js'
import {buildFacades} from './buildings/facades.js'
import {buildGalleries} from './routes/galleries.js'
import {buildFrontage} from './buildings/zhongxiao/frontage.js'
import {buildCourt} from './environment/court.js'
import {buildLibrary} from './buildings/north/library.js'
import {buildLandscape} from './environment/landscape.js'
import {buildViews} from './controls/viewpoints.js'
import {buildPassages} from './routes/passages.js'
import {buildViewList} from './controls/tour-views.js'
import {buildFinalize} from './core/finalize.js'
import {runIntro} from './game/intro.js'
import {createBroadcast} from './game/broadcast.js'
import {createSound} from './game/sound.js'
import {createEscape,startView} from './game/escape.js'

// ?game=1 starts the night escape; without it the page is the free tour.
const game=new URLSearchParams(location.search).has('game')

const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.06,600),r=new T.WebGLRenderer({antialias:true})
document.body.append(r.domElement)
function resize(){cam.fov=innerWidth<innerHeight?69:55;r.setPixelRatio(Math.min(1.6,devicePixelRatio));r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
onresize=resize;resize()
daylight(scene,r)
const finish=surfaces()
const {batches,walls,block,box,cube}=buildPrimitives({finish,scene})
const {westShift,roofs,X,Z,wings,scale,stone,cream,white,light,metal,red,glass,originX,solar,placeWest}=buildLayout()
buildFacades({roofs,wings,X,scale,Z,block,box,stone,cream,white,scene,light,metal,red,glass,originX,solar})
const {lowGallery,covers,slopingRun,rampStart,rampEnd}=buildGalleries({scale,X,Z,box,metal,stone,block,light,elevation:(x,z)=>elevation(x,z),cream})
const {gate,deckBox,front,upperSteps}=buildFrontage({box,block,X,scene,Z,light,stone,white,metal,glass,wings,batches,cube,finish,placeWest,westShift})
const {apron,goals,elevation,fieldX,fieldZ,straightWest,radius,trackBand,straightEast,stadium,courtCenters,fieldW,sideHalf,shortGap,pz,courtHalf,terrace,grade,drop,fieldD,track,laneCount,laneWidth,outerMargin,sx0,sx1,tangent,px}=buildCourt({deckBox,scene,front,light,box,white,block,plazaHeight:(x,z)=>plazaHeight(x,z),metal,stone})
const {plazaHeight,apronBeds,L}=buildLibrary({finish,cube,box,walls,glass,white,metal,cream,scene,stone,light,terrace,block,slopingRun,rampStart,rampEnd})
const {parking,foliage,crown,branch}=buildLandscape({box,batches,finish,block,grade,scene,light})
// In the game the main gate is shut and chained for the night.
let gateSealed=false,sealGate=null
if(game){
 const bars=new T.Group(),iron=new T.MeshStandardMaterial({color:0x958968,roughness:.7}),rail=new T.MeshStandardMaterial({color:0x3a3d40,roughness:.6})
 const add=(material,w,h,d,u,y,v)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),material);b.position.set(gate+u,y,v);b.castShadow=true;bars.add(b)}
 for(let i=-12;i<=12;i++)add(iron,.032,2.95,.045,i*.18,1.475,58)
 for(const y of [.2,.62,1.73,2.92])add(rail,4.5,.065,.12,0,y,58)
 // Chain and padlock across the middle.
 add(rail,.62,.05,.06,0,1.14,57.9);add(rail,.05,.2,.06,-.3,1.06,57.9);add(rail,.05,.2,.06,.3,1.06,57.9)
 add(new T.MeshStandardMaterial({color:0xd9b44c,roughness:.4}),.13,.17,.07,0,1.02,57.86)
 scene.add(bars);bars.updateMatrixWorld(true)
 sealGate=()=>{
  if(gateSealed)return
  gateSealed=true
  block(gate,58,4.7,.12)
 }
 sealGate()
}
let deck=0,active=null
const routeHint=document.querySelector('#routeHint')
const {views}=buildViews({gate,wings,westShift})
const {hitsHall}=buildPassages({upperSteps,batches,cube,finish,scene,box,block,grade,foliage})
const {tourStart}=buildViewList({views,westShift})
const picker=document.querySelector('select')
// Preserve the saved numeric view IDs while putting the new route first.
for(const i of [...views.keys()].slice(tourStart).concat([109,110,111,107,108,100,101,102,103,104,105,106,95,96,97,98,99,85,86,87,88,89,90,91,92,93,94,81,82,83,84,78,79,80,74,75,76,77,72,73,66,67,68,44,52,53,54,55,...views.keys()]).filter((v,i,a)=>a.indexOf(v)===i))picker.add(new Option(views[i][0],i))
function goToView(index){
 const [title,a,b,c,d,h,level=0,upper=false]=views[index]
 deck=level?-level:upper?Math.round((h-1.65)/3.7):0
 active=null
 lookout=upper?0:h||0
 x=level?coreX+a:a;z=level?coreZ+b:b;yaw=c;pitch=d
 if(topView)toggle()
 input.home()
}
picker.onchange=()=>{goToView(+picker.value);picker.selectedIndex=0;picker.blur()}
buildFinalize({crown,apronBeds,batches,finish,walls})
const shutter=bikeShutter(scene)
applyWestGrade(batches,scene)
const campusScene=buildCampusScene(scene,batches,finish,westShift,r,roofs,X,Z)
const drawCampus=campusScene.draw
const mode=document.querySelector('#mode'),map=document.querySelector('#map').getContext('2d')
let lookout=0,x=gate,z=77,yaw=0,pitch=.27,topView=false,keys={}
let heldPhoto=null,portal=null,portalTarget=null,portalExit=null
let jumpTime=-1,locked=false
const jumpDuration=.62,jumpHeight=1.05
const overhead=new T.OrthographicCamera(-1,1,1,-1,.1,500)
const portalCamera=new T.PerspectiveCamera(55,512/768,.06,600)
const labels=document.querySelector('#names')
const tags=[...roofs.map(([name,l,t,b,e,n])=>[name,X((l+b)/2),n*3.7,Z((t+e)/2)]),['機踏車停車棚',74,8,7],['圖書館入口',30,1,-17]].map(([name,u,h,v])=>{
 const tag=document.createElement('span')
 tag.textContent=name;tag.className='tag';document.body.append(tag)
 return [tag,new T.Vector3(u,h,v)]
})
labels.onclick=()=>{const off=document.body.classList.toggle('noNames');labels.textContent=off?'顯示樓名':'隱藏樓名'}
const angle=document.querySelector('#angle')
let tilted=false
angle.onclick=()=>{tilted=!tilted;angle.textContent=tilted?'切換正俯視':'切換斜視'}
function toggle(){topView=!topView;input.switchMode();document.body.classList.toggle('air',topView);mode.textContent=topView?'回到步行':'鳥瞰'}
mode.onclick=toggle
document.querySelectorAll('footer button:not(#mode)').forEach((b,i)=>b.onclick=()=>{
 deck=0;active=null;lookout=0;[x,z,yaw,pitch]=[[gate,77,0,.27],[-2,26,0,.04],[0,-15,0,.25],[36,4,-Math.PI/2,.23]][i]
 if(topView)toggle()
 input.home()
})
onkeydown=e=>{
 if(e.target===picker||locked)return
 if(e.code==='Space'){
  e.preventDefault()
  if(!e.repeat&&!topView&&!lookout&&jumpTime<0)jumpTime=0
 }
 if(e.code.startsWith('Arrow'))e.preventDefault()
 keys[e.code]=true
 // No bird's-eye view from inside a room.
 if(e.code==='KeyM'&&!e.repeat&&!escape?.state.room)toggle()
 if(e.code==='KeyH'&&!e.repeat)document.body.classList.toggle('quiet')
 // In the game E is the one action key: doors, papers, things to pick up.
 if(e.code==='KeyF'&&!e.repeat&&!game)capturePhoto()
 if(e.code==='KeyE'&&!e.repeat)game?escape.interact():placePhoto()
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={};jumpTime=-1}
const input=controls(r.domElement,()=>({active:topView,tilted}),(dx,dy)=>{
 yaw-=dx*.005/cam.zoom
 pitch=T.MathUtils.clamp(pitch-dy*.005/cam.zoom,-1.3,1.3)
},factor=>{
 cam.zoom=T.MathUtils.clamp(cam.zoom*factor,1,4)
 cam.updateProjectionMatrix()
 return cam.zoom
})
const nav=input.view
const walker=navigation({shutter,westShift,hitsHall,wings,lowGallery,walls,elevation})
function free(u,v){return walker.resolve(deck,active,x,z,u,v)!==null}
const startIndex=views.findIndex(v=>v[0]===startView)
const quick=new URLSearchParams(location.search).has('quick')
const broadcast=game?createBroadcast({quick}):null
// Browsers only start audio inside a user gesture, so every click or key tries again.
const sound=game?createSound({quick}):null
if(sound)for(const type of ['pointerdown','keydown','touchend'])addEventListener(type,()=>sound.unlock(),true)
const escape=game?createEscape({scene,gate,audio:broadcast,sound,height:(level,u,v)=>walker.height(level,null,u,v),
 // The instructors walk their floor under the same rules as the player.
 canWalk:(level,a,b,u,v)=>{const to=walker.resolve(level,null,a,b,u,v);return !!to&&to.deck===level&&escape.allowed(level,u,v)},
 canStand:(level,u,v)=>!!walker.resolve(level,null,u,v,u,v)&&escape.allowed(level,u,v),
 getYaw:()=>yaw,setLook(toYaw,toPitch){yaw=toYaw;pitch=toPitch},
 respawn(){goToView(startIndex);keys={};jumpTime=-1;previousFrame=undefined},
 lock(value){locked=value;if(value){keys={};jumpTime=-1}}}):null
function capturePhoto(){
 // A high lookout is not a place the walker can stand, so it cannot be an exit.
 if(topView||lookout||heldPhoto)return
 const target=new T.WebGLRenderTarget(512,768,{depthBuffer:true})
 const aspect=cam.aspect
 cam.aspect=target.width/target.height;cam.updateProjectionMatrix()
 r.setRenderTarget(target);r.clear();drawCampus(cam);r.setRenderTarget(null)
 cam.aspect=aspect;cam.updateProjectionMatrix()
 heldPhoto={target,position:new T.Vector3(x,cam.position.y,z),yaw,pitch,deck,active}
 document.body.classList.add('photo-held')
}
function placePhoto(){
 if(!heldPhoto||topView||lookout)return
 const distance=2.3,px=x-Math.sin(yaw)*distance,pz=z-Math.cos(yaw)*distance
 if(!free(px,pz))return
 if(portal){scene.remove(portal);portal.geometry.dispose();portal.material.dispose();portalTarget?.dispose()}
 portal=new T.Mesh(new T.PlaneGeometry(1.55,2.15),new T.MeshBasicMaterial({map:heldPhoto.target.texture,side:T.DoubleSide}))
 portal.position.set(px,walkHeight()+1.1,pz);portal.rotation.y=yaw;scene.add(portal);portal.updateMatrixWorld(true)
 portalTarget=heldPhoto.target
 portalExit={position:heldPhoto.position.clone(),yaw:heldPhoto.yaw,pitch:heldPhoto.pitch,deck:heldPhoto.deck,active:heldPhoto.active,
  entryPosition:new T.Vector3(x,cam.position.y,z),entryYaw:yaw,entryPitch:pitch,entryDeck:deck,entryActive:active}
 heldPhoto=null;document.body.classList.remove('photo-held');previousFrame=undefined
}
function cancelPhoto(){
 if(!heldPhoto)return
 heldPhoto.target.dispose();heldPhoto=null;document.body.classList.remove('photo-held')
}
function mapPortalPose(position){
 const delta=portalExit.yaw-portalExit.entryYaw
 return portalExit.position.clone().add(position.clone().sub(portalExit.entryPosition).applyAxisAngle(new T.Vector3(0,1,0),delta))
}
function renderPortalView(){
 if(!portal||!portalExit||!portalTarget)return
 portalCamera.fov=cam.fov;portalCamera.aspect=portalTarget.width/portalTarget.height
 portalCamera.near=cam.near;portalCamera.far=cam.far
 portalCamera.position.copy(mapPortalPose(cam.position))
 portalCamera.rotation.set(portalExit.pitch+(pitch-portalExit.entryPitch),portalExit.yaw+(yaw-portalExit.entryYaw),0,'YXZ')
 portalCamera.updateProjectionMatrix();portalCamera.updateMatrixWorld(true)
 portal.visible=false
 try{r.setRenderTarget(portalTarget);r.clear();drawCampus(portalCamera)}
 finally{r.setRenderTarget(null);portal.visible=true}
}
addEventListener('contextmenu',e=>{if(heldPhoto){e.preventDefault();cancelPhoto()}})
function move(u,v){
 const next=walker.resolve(deck,active,x,z,u,v)
 if(!next||escape&&!escape.allowed(next.deck,u,v))return
 deck=next.deck
 active=next.active
 x=u;z=v
}
function walkHeight(){return walker.height(deck,active,x,z)}
// Radians per second turned while an arrow key is held.
const lookRate=2.2
let last=performance.now(),previousFrame
function frame(now){
 const dt=Math.max(0,Math.min(.075,(now-last)/1000));last=now
 if(jumpTime>=0){jumpTime+=dt;if(jumpTime>=jumpDuration)jumpTime=-1}
 const jumpOffset=jumpTime<0?0:Math.sin(Math.PI*jumpTime/jumpDuration)*jumpHeight
 const f=locked?0:nav.forward+Number(!!keys.KeyW)-Number(!!keys.KeyS),s=locked?0:nav.right+Number(!!keys.KeyD)-Number(!!keys.KeyA)
 // Arrow keys look around: left and right turn, up and down tilt. The view stays where it is left.
 if(!locked&&!topView){
  const turn=Number(!!keys.ArrowLeft)-Number(!!keys.ArrowRight),tilt=Number(!!keys.ArrowUp)-Number(!!keys.ArrowDown)
  yaw+=turn*dt*lookRate/cam.zoom
  pitch=T.MathUtils.clamp(pitch+tilt*dt*lookRate*.7/cam.zoom,-1.3,1.3)
 }
 const speed=dt*(keys.ShiftLeft||keys.ShiftRight?10:4.8)/Math.max(1,Math.hypot(f,s))
 const dx=speed*(s*Math.cos(yaw)-f*Math.sin(yaw)),dz=speed*(-f*Math.cos(yaw)-s*Math.sin(yaw))
 shutter.update(deck,x,z,topView||lookout)
 // The game world keeps moving while the player stands still.
 if(escape){
  if(!escape.state.started&&window.__campus.intro?.done)escape.begin()
  escape.update(dt,{x,z,deck,running:!topView&&!!(keys.ShiftLeft||keys.ShiftRight)&&!!(f||s),time:now/1000})
  if(escape.state.started&&!escape.state.escaped)previousFrame=undefined
  sound.update(dt,{moving:!locked&&!topView&&jumpTime<0&&!!(f||s),running:!!(keys.ShiftLeft||keys.ShiftRight),...escape.state.audio})
 }
 const state=[shutter.closed,gateSealed,deck,active,x,z,yaw,pitch,lookout,topView,tilted,nav.x,nav.z,nav.zoom,cam.zoom,innerWidth,innerHeight,portal?.position.x,portal?.position.z,jumpTime].join(',')
 if((topView||(!f&&!s&&jumpTime<0))&&state===previousFrame){requestAnimationFrame(frame);return}
 previousFrame=state
 const shake=escape?.state.shake||0,jolt=shake&&Math.sin(now*.09)*.05*shake
 if(!topView&&escape?.inside()){
  // Rooms are boxes of their own (src/game/rooms.js); the walker waits at the door.
  escape.walk(dx,dz)
  const at=escape.inside()
  cam.position.set(at.x+jolt,at.y+1.65+jumpOffset,at.z)
  cam.rotation.set(pitch+jolt,yaw,jolt*1.4,'YXZ')
 }
 else if(!topView){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075))
 const inverse=portal?.matrixWorld.clone().invert()
 // Move along x, then z. Each axis starts from the position the previous one reached.
 for(let i=0;i<steps*2;i++){
  const u=i%2?x:x+dx/steps,v=i%2?z+dz/steps:z
  const before=portal&&new T.Vector3(x,0,z).applyMatrix4(inverse),after=portal&&new T.Vector3(u,0,v).applyMatrix4(inverse)
  // Only a step through the picture itself counts, not one past its side.
  const crossed=portal&&portalExit&&deck===portalExit.entryDeck&&active===portalExit.entryActive&&
   before.z>.22&&after.z<=.22&&Math.abs(after.x)<.78
  if(crossed){
   x=portalExit.position.x;z=portalExit.position.z;deck=portalExit.deck;active=portalExit.active
   yaw=portalExit.yaw;pitch=portalExit.pitch;lookout=0;jumpTime=-1;previousFrame=undefined
  }
  else move(u,v)
 }
 if(f||s)lookout=0
 const lean=lookout?0:railLean(deck,x,z,yaw,pitch)
 cam.position.set(x-(lookout?0:galleryLean(deck,x,z,yaw,pitch)),lookout||1.65+walkHeight()+jumpOffset,z-lean)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 }
 else{
  const unit=input.scale()
  const w=innerWidth*unit/2,h=innerHeight*unit/2
  Object.assign(overhead,{left:-w,right:w,top:h,bottom:-h})
  overhead.position.set(nav.x,160,nav.z+(tilted?79:0))
  overhead.rotation.set(tilted?-Math.atan2(160,79):-Math.PI/2,0,0)
  overhead.updateProjectionMatrix()
  overhead.updateMatrixWorld()
  for(const [tag,pt] of tags){
   const q=pt.clone().project(overhead)
   tag.style.left=(1+q.x)*50+'%'
   tag.style.top=(1-q.y)*50+'%'
  }
 }
 map.setTransform(.9,0,0,.9,104,80);map.clearRect(-116,-90,232,180)
 map.fillStyle='#93b89d';for(const [,l,t,b,e] of roofs)map.fillRect(X(l),Z(t),(b-l)*scale,(e-t)*scale)
 for(const [l,t,b,e] of covers)map.fillRect(X(l),Z(t),(b-l)*scale,(e-t)*scale)
 map.fillRect(68,50.4,9.9,9.7)
 map.fillRect(X(465)-3,Z(90),6,1.6)
 map.fillStyle='#ffc447';map.beginPath();map.moveTo(39,-28.7);map.lineTo(48,-28.7);map.lineTo(48,-19.7);map.fill()
 map.fillStyle='#93b89d'
 map.fillRect(X(601),Z(281),43*scale,82*scale)
 for(const [cz,d] of parking)map.fillRect(70.5,cz-d/2,7,d)
 map.strokeStyle='#eda482';map.save();map.translate(fieldX,fieldZ);map.fillStyle=map.strokeStyle;map.fillRect(straightWest-fieldX,radius-trackBand,straightEast-straightWest,trackBand);map.lineWidth=trackBand;stadium(map,trackBand/2);map.stroke();map.restore()
 map.strokeStyle='#b7e6cc';map.lineWidth=.7
 for(const cx of courtCenters){
  const u=fieldX+(cx-1024)*fieldW/2048
  if(cx===courtCenters[2]){for(const side of [-1,1])map.strokeRect(u-.8*sideHalf,fieldZ+side*shortGap,1.6*sideHalf,side*210/pz)}
  else map.strokeRect(u-sideHalf,fieldZ-courtHalf,2*sideHalf,2*courtHalf)
 }
 map.fillStyle='white';map.textAlign='center';map.font='10px sans-serif'
 for(const [name,u,v] of [['操場',-30,9],['校門',2,62],['信義樓',4,-30],['仁愛樓',55,5],['圖書館',33,-16],['北 ↑',68,-54]])map.fillText(name,u,v)
 const near=Math.abs(x-coreX)<5&&Math.abs(z-coreZ)<6
 const floor=deck===-2?'B2':floorName(deck)
 routeHint.hidden=topView||(!near&&deck===0)
 routeHint.textContent=active!==null?
  floorName(active)+' ↔ '+floorName(active+1)+'　'+(z<coreZ-2.93?
    (Math.abs(x-coreX)<1.36?'中段階梯 · 往西上樓，往東下樓':x>coreX?'往西轉彎上樓 · 往南下樓':'往南上樓 · 往東轉彎下樓'):
    (x>coreX?'往北上階':'往南上階')):
  floor+'　'+(near?(deck===4?'五樓 · 左側下樓':deck===3?'右上五樓 · 左下三樓':deck===-2?'面向電梯，右側上 B1':deck===-1?'左下 B2 · 右上 1F':'面向電梯，右上左下'):deck<0?'地下停車區':'沿廊可走往連橋')
 if(x-westShift< -56&&(deck===1||deck===2))routeHint.textContent=(z<32.16?'操場側白磚梯':z>34.52?'健康路側方孔牆梯':'永福路端 · 往北白磚梯，往南方孔牆梯')+'　2F ↔ 3F · 位置推估'
 if(tourHeight(deck,x,z)!==undefined){
  routeHint.hidden=topView
  routeHint.textContent=(deck===0?'西棟一樓 · 往西上二樓':z< -41.19?'教資中心 · 往上走請循扶手轉彎':floor+' · '+(z>12?'木坡道與白磚走廊':x< -42?'西側連廊與木橋':x<6?'四維樓與信義樓外廊':'教資中心'))+' · 高差推估'
 }
 // The toilet landing belongs to the grille stair, not the timber ramp.
 if(deck===0&&x>=-59.19&&x<=-49.2&&z>=41.72&&z<=45.51&&tourHeight(deck,x,z)!==undefined){
  routeHint.hidden=topView
  routeHint.textContent='西棟方格牆梯 · 1F ↔ 2F ↔ 3F'
 }else if((deck===1||deck===2)&&x>=westShift-64.2&&x<=-51.64&&z>=(deck===1?35.9:35.52+southRunOffset)&&z<=39.52+southRunOffset){
  routeHint.textContent=deck===1&&x>westShift-59?'方格牆梯 · 二樓平台｜從木櫃面向健康路，左上三樓、右下一樓':'西棟方格牆梯 · 1F ↔ 2F ↔ 3F'
 }
 if(deck<0&&active===null){
  const aisle=coreZ+(deck===-1?13:6)
  const ramp=ramps[-deck-1]
  if(x<ramp.end)routeHint.textContent=floor+'　往西上坡至永福路 · 往東下坡至停車區'
  map.beginPath();map.moveTo(coreX,coreZ);map.lineTo(coreX,aisle)
  map.moveTo(ramp.start,aisle);map.lineTo(coreX+15,aisle)
  map.strokeStyle='#ffdd74';map.lineWidth=2;map.stroke()
 }
 if(deck===2&&active===null&&x>office.end&&z>office.wall)
  routeHint.textContent=x>office.screenBack-2?'3F　方孔牆側 · 接點待確認，請原路折返':'3F　健康路側 · 格柵後通行範圍為推估'
 if((deck===1||deck===2)&&x>11.73&&x<48.18&&z>=-29.4&&z< -23.39)
  routeHint.textContent=floor+'　仁愛樓 ↔ 信義樓 ↔ 教資中心 · 平接，尺寸推估'
 if(deck===2&&x>46.03&&x<48.18&&z>=-23.39&&z<30)routeHint.textContent="3F　仁愛樓 · 北往信義樓，南往忠孝樓"
 if(deck===3&&active===null&&z<30)routeHint.textContent=z>25?'4F　東南轉角 · 高差推估':x>45?'4F　仁愛樓 · 操場在西側':z< -30?'4F　教資中心往南 · 接點推估':'4F　北側連廊往東'
 if(deck===3&&active===null){
  map.beginPath()
  for(const [u,v] of [[coreX,coreZ+1.45],[coreX,bridgeZ],[13,bridgeZ],[13,wings.east.aisle],[44.94,wings.east.aisle],[44.94,29.37],[47.12,29.37],[47.12,-26.58],[12.88,-26.58],[12.88,-50.58]])map.lineTo(u,v)
  map.strokeStyle='#ffdd74';map.lineWidth=2.3;map.stroke()
 }
 map.translate(x,z);map.rotate(-yaw);map.beginPath();map.moveTo(0,-8);map.lineTo(-5,5);map.lineTo(5,5);map.closePath();map.fillStyle='#ffda55';map.fill()
 renderPortalView()
 drawCampus(topView?overhead:cam)
 if(r.shadowMap.autoUpdate)r.shadowMap.autoUpdate=false
 requestAnimationFrame(frame)
}
// Read-only view of the walker for tests and debugging.
window.__campus={
 get x(){return x},get z(){return z},get y(){return cam.position.y},get yaw(){return yaw},get pitch(){return pitch},get keys(){return Object.keys(keys).filter(k=>keys[k])},
 get deck(){return deck},get active(){return active},get lookout(){return lookout},get topView(){return topView},
 get locked(){return locked},get jumping(){return jumpTime>=0},get holding(){return !!heldPhoto},get portal(){return portal?[portal.position.x,portal.position.y,portal.position.z]:null},
 get game(){return game},get gateSealed(){return gateSealed},intro:null,escape:null
}
if(game){
 document.body.classList.add('game')
 goToView(startIndex)
 window.__campus.escape=escape.state
 window.__campus.sound=sound
 window.__campus.voices=()=>broadcast.voices()
 const restPitch=pitch
 window.__campus.intro=runIntro({lock(value){locked=value;if(value){keys={};jumpTime=-1}},setPitch(value){pitch=value},pitch:restPitch},{quick,broadcast})
}
requestAnimationFrame(frame)
