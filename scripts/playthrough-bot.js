// Appended to src/main.js by tests/escape.cjs and scripts/record-playthrough.cjs.
// A walker that plays the escape with the same keys a person would hold:
// it plans a route with the real collision rules, then steers along it.
window.bot=(()=>{
 const step=.4
 // Breadth-first search over 0.4 m moves from the player's position.
 function route(goal){
  // Cells are counted from where the walk starts, so a start on a cell edge cannot collide with its neighbour.
  const ox=x,oz=z,id=(d,a,u,v)=>d+'|'+a+'|'+Math.round((u-ox)/step)+'|'+Math.round((v-oz)/step)
  const nodes=[[deck,active,x,z,-1]],seen=new Set([id(deck,active,x,z)])
  for(let head=0;head<nodes.length;head++){
   const [d0,a0,x0,z0]=nodes[head]
   if(goal(d0,x0,z0)){
    const path=[]
    for(let i=head;i>=0;i=nodes[i][4])path.push([nodes[i][2],nodes[i][3],nodes[i][0]])
    return path.reverse()
   }
   for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
    let d=d0,a=a0,u=x0,v=z0,ok=true
    for(let i=0;i<5&&ok;i++){
     const nu=u+dx/5,nv=v+dz/5,r=walker.resolve(d,a,u,v,nu,nv)
     if(!r||!escape.allowed(r.deck,nu,nv))ok=false
     else{d=r.deck;a=r.active;u=nu;v=nv}
    }
    const k=ok&&id(d,a,u,v)
    if(!ok||seen.has(k))continue
    seen.add(k);nodes.push([d,a,u,v,head])
   }
  }
  return null
 }
 let path=null,at=0,target=null,idle=0,careful=0
 const turn=(from,to,most)=>{const diff=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+Math.max(-most,Math.min(most,diff))}
 const reach=(i,radius)=>path[i][2]===deck&&Math.hypot(path[i][0]-x,path[i][1]-z)<radius
 // True when the player can walk from where it stands to (tx,tz) in a straight line on this deck.
 const clear=(tx,tz)=>{
  const far=Math.hypot(tx-x,tz-z),n=Math.ceil(far/.2);let a=active,u=x,v=z
  for(let i=1;i<=n;i++){
   const nu=x+(tx-x)*i/n,nv=z+(tz-z)*i/n,r=walker.resolve(deck,a,u,v,nu,nv)
   if(!r||r.deck!==deck||!escape.allowed(deck,nu,nv))return false
   a=r.active;u=nu;v=nv
  }
  return true
 }
 return {
  // Plans a route to the first place where goal(deck,x,z) holds.
  go(goal){target=goal;path=route(goal);at=0;idle=0;careful=0;return path?path.length:0},
  // Hold Shift while walking.
  run:false,
  get walking(){return !!path},
  stop(){path=null;keys={}},
  // Call once per frame before the frame runs. Returns true on arrival.
  drive(dt){
   if(!path)return true
   // Normally the walker looks a few nodes ahead and rounds its corners.
   // Doorways and ramp mouths are only as wide as the planned line, so when
   // progress stops it follows the line node by node, and if that fails it
   // plans again from where it actually stands.
   const before=at,radius=careful>0?.22:.7
   if(careful<=0)for(let j=Math.min(path.length-1,at+3);j>at;j--)if(reach(j,radius)){at=j;break}
   if(at<path.length-1&&reach(at,radius))at++
   if(at>=path.length-1&&reach(at,.45)){this.stop();return true}
   idle=at===before?idle+dt:0
   careful-=dt
   if(idle>.6&&careful<=0)careful=4
   if(idle>3){path=route(target);at=0;idle=0;careful=5;if(!path)return true}
   // Where the way is open it walks straight at the farthest node it can
   // reach in a line, as a person cuts across a courtyard.
   let aim=-1
   if(careful<=0)for(let j=Math.min(path.length-1,at+60);j>=at;j--)if(path[j][2]===deck&&clear(path[j][0],path[j][1])){aim=j;break}
   if(aim>at){at=aim;idle=0}
   const [tx,tz]=path[aim>=0?aim:Math.min(path.length-1,at+(careful>0?0:3))]
   const want=Math.atan2(x-tx,z-tz),off=Math.abs(Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw)))
   yaw=turn(yaw,want,dt*(careful>0?8:3.4));pitch+=(0-pitch)*Math.min(1,dt*3)
   // Stand still while facing the wrong way, as a person turning would.
   keys=off<(careful>0?.25:1.1)?(this.run?{KeyW:true,ShiftLeft:true}:{KeyW:true}):{}
   return false
  },
  // Walks a plan in the head, without moving the player, and returns where
  // it would be every 0.05 s as [deck,x,z]. A plan is a list of goals,
  // seconds to stand still, 'E' (press the action key) and 'hold's: pauses
  // whose length is decided later. `marks` are the indexes in the track where the holds fall.
  preview(plan){
   const keep=[deck,active,x,z,yaw,pitch,keys,lookout,path,at,target,idle,careful],track=[],dt=.05
   let ok=true;const marks=[]
   for(const leg of plan){
    if(leg==='hold'){marks.push(track.length);continue}
    if(leg==='E')continue
    if(typeof leg==='number'){for(let t=0;t<leg;t+=dt)track.push([deck,x,z]);continue}
    if(!this.go(leg)){ok=false;break}
    for(let t=0;ok&&!this.drive(dt);t+=dt){
     const far=dt*(keys.KeyW?keys.ShiftLeft?10:4.8:0),dx=-far*Math.sin(yaw),dz=-far*Math.cos(yaw),steps=Math.max(1,Math.ceil(far/.075))
     for(let i=0;i<steps*2;i++)move(i%2?x:x+dx/steps,i%2?z+dz/steps:z)
     track.push([deck,x,z]);if(t>200)ok=false
    }
    if(!ok)break
   }
   ;[deck,active,x,z,yaw,pitch,keys,lookout,path,at,target,idle,careful]=keep
   return ok?{track,marks}:null
  },
  // Inside a room: turn toward a spot and walk at it. True on arrival.
  indoor(tx,tz,dt){
   const at=escape.state.inside,far=Math.hypot(tx-at.x,tz-at.z)
   if(far<.25){keys={};return true}
   const want=Math.atan2(at.x-tx,at.z-tz),off=Math.abs(Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw)))
   yaw=turn(yaw,want,dt*3.4);pitch+=(-.12-pitch)*Math.min(1,dt*3)
   keys=off<.5?{KeyW:true}:{}
   return false
  },
  look(toYaw,toPitch,dt){yaw=turn(yaw,toYaw,dt*1.6);pitch+=(toPitch-pitch)*Math.min(1,dt*2.5)},
  state(){return {x,z,deck,yaw,pitch,locked,escape:JSON.parse(JSON.stringify(escape.state)),sealed:gateSealed}}
 }
})()
