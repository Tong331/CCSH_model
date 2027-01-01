// Arrow-key look, photo portal and jump, driven through the shipped bundle with real key events.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 require('node:fs').mkdirSync('references/portal',{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:960,height:600}})
 const errors=[]
 p.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram|feedback loop/i.test(m.text()))errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('file://'+process.cwd()+'/index.html',{timeout:90000})
 await p.waitForFunction(()=>window.__campus)
 const at=()=>p.evaluate(()=>{const c=window.__campus;return {x:c.x,z:c.z,y:c.y,yaw:c.yaw,deck:c.deck,holding:c.holding,portal:c.portal,jumping:c.jumping,topView:c.topView}})
 const frames=(n=2)=>p.evaluate(n=>new Promise(done=>{const step=()=>n--?requestAnimationFrame(step):done();step()}),n)
 const held=()=>p.evaluate(()=>document.body.classList.contains('photo-held'))
 const court=p.locator('footer button',{hasText:'操場'})

 // Arrow keys look around without moving; the view stays where it is left.
 const rest=await p.evaluate(()=>({...(({x,z,yaw,pitch})=>({x,z,yaw,pitch}))(window.__campus)}))
 await p.keyboard.down('ArrowLeft');await frames(12);await p.keyboard.up('ArrowLeft');await frames()
 await p.keyboard.down('ArrowUp');await frames(12);await p.keyboard.up('ArrowUp');await frames()
 const looked=await p.evaluate(()=>({...(({x,z,yaw,pitch})=>({x,z,yaw,pitch}))(window.__campus)}))
 assert.ok(looked.yaw>rest.yaw+.05&&looked.pitch>rest.pitch+.03,'left turns left and up tilts up: '+JSON.stringify([rest,looked]))
 assert.ok(looked.x===rest.x&&looked.z===rest.z,'arrow keys do not move the walker')
 await frames(6)
 assert.equal((await p.evaluate(()=>window.__campus.yaw)),looked.yaw,'the view stays put after the keys are released')
 await p.keyboard.down('ArrowRight');await frames(12);await p.keyboard.up('ArrowRight')
 await p.keyboard.down('ArrowDown');await frames(12);await p.keyboard.up('ArrowDown');await frames()
 await p.evaluate(()=>0)
 // F takes a photo, right click puts it away.
 const gate=await at()
 await p.keyboard.press('f');await frames()
 assert.ok(await held()&&(await at()).holding,'F should hold a photo')
 await p.mouse.click(480,300,{button:'right'});await frames()
 assert.ok(!await held()&&!(await at()).holding,'right click should drop the photo')

 // Jump rises and lands back on the same height. No jump in bird view.
 await p.keyboard.press('Space')
 let top=gate.y
 for(let i=0;i<40&&(await at()).jumping;i++){top=Math.max(top,(await at()).y);await frames(1)}
 await p.waitForFunction(()=>!window.__campus.jumping);await frames()
 assert.ok(top>gate.y+.3,'jump should lift the camera, peak '+top)
 assert.ok(Math.abs((await at()).y-gate.y)<1e-6,'jump should land on the starting height')
 await p.keyboard.press('m');await frames()
 assert.ok((await at()).topView)
 await p.keyboard.press('Space');await frames()
 assert.ok(!(await at()).jumping,'no jump in bird view')
 await p.keyboard.press('m');await frames()

 // Photograph the gate, stand the picture on the court.
 await p.keyboard.press('f');await frames()
 await court.click();await frames()
 const placed=await at()
 await p.keyboard.press('e');await frames()
 const open=await at()
 assert.ok(open.portal&&!open.holding&&!await held(),'E should place the portal')
 assert.ok(Math.abs(open.portal[0]-placed.x)<.01&&Math.abs(open.portal[2]-(placed.z-2.3))<.01,'portal stands 2.3 m ahead')
 await frames(3);await p.screenshot({path:'references/portal/placed.jpg',quality:85})

 // Walking past the side of the picture must not teleport.
 await p.keyboard.down('d')
 await p.waitForFunction(x=>window.__campus.x>x+1.6,placed.x)
 await p.keyboard.up('d');await p.keyboard.down('w')
 await p.waitForFunction(z=>window.__campus.z<z-1||window.__campus.z>60,open.portal[2])
 await p.keyboard.up('w')
 const beside=await at()
 assert.ok(beside.z<open.portal[2]-1&&beside.z>0,'passing beside the portal keeps walking on the court: '+JSON.stringify(beside))

 // Walking into the picture returns to where the photo was taken.
 await court.click();await frames()
 await p.keyboard.down('w')
 await p.waitForFunction(()=>window.__campus.z>60,{},{timeout:30000})
 await p.keyboard.up('w');await frames()
 const back=await at()
 assert.ok(Math.abs(back.x-gate.x)<.01&&Math.abs(back.z-gate.z)<.01,'exit is the capture spot: '+JSON.stringify(back))
 assert.equal(back.yaw,gate.yaw);assert.equal(back.deck,gate.deck)
 assert.ok(Math.abs(back.y-gate.y)<1e-6)
 // Still able to walk after arriving.
 await p.keyboard.down('s')
 await p.waitForFunction(z=>window.__campus.z>z+.5,back.z)
 await p.keyboard.up('s')
 await p.screenshot({path:'references/portal/returned.jpg',quality:85})
 assert.deepEqual(errors,[])
 console.log('Photo capture, cancel, jump, portal placement, side pass and return passed')
 }finally{await browser.close()}
})()
