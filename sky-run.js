(() => {
  const $=s=>document.querySelector(s)
  const dialog=$('#arcade'), canvas=$('#flight'), c=canvas.getContext('2d')
  const launch=$('#startFlight'),pause=$('#pauseFlight'),pulse=$('#pulseFlight'),note=$('#flightNote')
  const W=480,H=320,tau=2*Math.PI,{sin,cos,PI}=Math
  const ink='#101636',paper='#fff5cd',amber='#ffca39',red='#ff4d60',aqua='#60ffe1'
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  const keys=new Set()
  let state='ready',raf,last,carry,done,drag,time,age,ship,score,wave,shots,foes,bullets,sparks,stars,boss,shock,laser,best=0
  try{best=Number(localStorage.getItem('skyRun1'))||0}catch{}
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
  const dot=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  function text(str,x,y,size,color=paper,align='center'){
    c.textAlign=align;c.font='bold '+size+'px monospace';c.fillStyle=ink;c.fillText(str,x,y+2)
    c.fillStyle=color;c.fillText(str,x,y)
  }
  function sprite(rows){
    const bmp=document.createElement('canvas'),g=bmp.getContext('2d')
    bmp.width=Math.max(...rows.map(r=>r.length));bmp.height=rows.length
    const colors={x:ink,w:paper,r:'#f34326',o:'#ff8526',y:amber,b:'#4063a8',a:aqua,d:'#1c3456',s:'#a6d3ed',p:'#c557cc'}
    rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(colors[v]){g.fillStyle=colors[v];g.fillRect(i,j,1,1)}}))
    return (x,y,z=1)=>c.drawImage(bmp,Math.round(x-bmp.width*z/2),Math.round(y-bmp.height*z/2),bmp.width*z,bmp.height*z)
  }
  const plane=sprite([
    '.....xxxx........','.....xrrrx.......','......xwwrx..x...','xx....xrrrx..s...',
    'xrx...xaaaaxxw...','xrxxxxxdddxwwxx..','xwrrrrrrrrooowxyx','xrrwwwwwwrrrrwxyx',
    '.xxdddddddbbbxx..','.....xxrrrx..w...','....xrrwwx...s...','...xrrrrx....x...','...xxxxx.........'
  ])
  const drone=sprite(['...xxx....xxx...','..xrrx....xrrx..','.xyrrxxxxxxrryx.','xyrxxbddddbxxryx','xxxdbwaaaawbxxxx','..xdbbddddbbdx..','..xxrroooorrxx..','...xxxyyyxxx....','......xxx.......'])
  const star=sprite(['....y....','...ywy...','...ywy...','yyywwwyyy','.ywwwwwy.','..ywwwy..','..ywyyy..','.yyy.yyy.','.y.....y.'])
  const cloud=sprite(['........wwwww..........','......wwwwwwwww........','...wwwwwwwwwwwww.......','..wwwwwwwwwwwwwwwwwww..','wwwwwwwwwwwwwwwwwwwwwww','..sssssssssssssssssss..'])
  function landscape(t){
    const dusk=clamp((time-10)/17,0,1)
    const sky=c.createLinearGradient(0,0,0,H)
    sky.addColorStop(0,'#10193f');sky.addColorStop(.53,'#304d94');sky.addColorStop(1,'#ff9980')
    rect(0,0,W,H,sky)
    rect(0,0,W,H,'rgba(19,8,56,'+dusk*.48+')')
    for(let i=0;i<74;i++){
      const x=((i*113-t*(5+i%14))%W+W)%W,y=(i*41)%230
      rect(x,y,1+i%2,1+i%2,i%4?'#6199d1':paper)
    }
    const sunY=148+104*dusk
    dot(334,sunY,47,'#ffce84')
    for(let i=0;i<7;i++)rect(286,sunY+i*7,96,1+i*.56,'#705a99')
    for(let i=0;i<8;i++){
      c.globalAlpha=.24
      cloud(540-((i*159+t*(11+i%3*6))%610),46+i*31,2+i%3)
      c.globalAlpha=1
    }
    if(dusk>.05){
      c.globalAlpha=dusk*.86
      for(let i=0;i<4;i++){
        const x=510-((t*19+i*157)%580)
        const y=75+(i%3)*55
        rect(x-22,y,44,4,'#171d47');rect(x-17,y+4,33,6,'#171d47')
        rect(x-8,y-12,14,12,'#171d47')
        rect(x-4,y-9,3,4,'#ffce84')
        rect(x-1,y-22,2,11,'#171d47')
        rect(x+1,y-21,8,4,'#cc5261')
      }
      c.globalAlpha=1
    }
    for(let layer=0;layer<3;layer++){
      for(let x=0;x<W;x+=4){
        const u=x+t*(14+layer*17)+layer*197
        const y=231+layer*33+20*sin(.032*u)+15*sin(.057*u)+6*sin(.14*u)
        rect(x,y,4,330-y,['#555397','#253f76','#142349'][layer])
      }
    }
    for(let i=0;i<2;i++){
      const x=566-((t*46+i*345)%690),y=280+20*i
      rect(x-6,y-51,12,90,'#161f46');rect(x-2,y-40,4,7,amber)
      c.save();c.translate(x,y-51);c.rotate(t*.64)
      for(let k=0;k<4;k++){rect(-2,-35,5,35,'#161f46');rect(-5,-34,3,23,'#161f46');c.rotate(PI/2)}
      c.restore()
    }
  }
  function aircraft(x,y,z){
    const length=(7+sin(age*31)*3)*z
    rect(x-8*z-length,y-1.2*z,length,2.4*z,'#ff7337');rect(x-8*z-length*.66,y,length*.66,z,amber)
    plane(x,y,z)
    dot(x,y,2.9*z,ink);dot(x,y,1.8*z,aqua);dot(x,y,.86*z,'white')
  }
  // Gale, an armoured airborne dreadnought. Draw along integer scanlines so moving parts
  // retain the same pixel grid as the aircraft at every turret position.
  const soot='#0c112a',steel='#29345a',slate='#506291',ice='#9cbdd6'
  const bronze='#9d4228',copper='#e47a29',gold='#ffbd46',glint='#fff2ac'
  function plate(color,...v){
    let top=Infinity,bottom=-Infinity
    for(let i=1;i<v.length;i+=2){top=Math.min(top,v[i]);bottom=Math.max(bottom,v[i])}
    for(let y=Math.floor(top);y<bottom;y++){
      const xs=[]
      for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
        const a=v[i+1],b=v[j+1]
        if((a>y+.5)!==(b>y+.5))xs.push(v[i]+(v[j]-v[i])*(y+.5-a)/(b-a))
      }
      xs.sort((a,b)=>a-b)
      for(let i=0;i<xs.length;i+=2)rect(xs[i],y,Math.round(xs[i+1])-Math.round(xs[i]),1,color)
    }
  }
  function disc(x,y,r,color){
    for(let j=-r;j<=r;j++){
      const n=Math.round(Math.sqrt(r*r-j*j))
      rect(x-n,y+j,2*n+1,1,color)
    }
  }
  function flare(x,y,r,color){
    rect(x-r,y,2*r+1,1,color);rect(x,y-r,1,2*r+1,color)
    disc(x,y,Math.ceil(r*.35),paper)
  }
  function joint(x,y,r){
    disc(x,y,r,soot);disc(x,y,r-2,copper);disc(x,y-1,r-3,gold)
    disc(x,y,r-4,steel);rect(x-1,y-2,3,3,ice)
  }
  const enamel='#d8e3e5',white='#fff7de',orange='#ff6325',rust='#a73221'
  function turbine(x,y,r,t,heat){
    disc(x,y,r+3,soot);disc(x,y,r+1,slate);disc(x,y,r,ice)
    disc(x,y,r-2,steel);disc(x,y,r-4,soot)
    for(let i=0;i<10;i++){
      const a=i*tau/10+t
      const point=(rad,angle)=>[Math.round(x+cos(angle)*rad),Math.round(y+sin(angle)*rad)]
      plate(i%2?slate:ice,...point(3,a),...point(r-5,a+.2),...point(r-5,a+.52),...point(4,a+.32))
    }
    disc(x,y,6,soot);disc(x,y,4,heat);disc(x,y,2,white)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      rect(x+cos(a)*(r-1)-1,y+sin(a)*(r-1)-1,2,2,steel)
    }
  }
  function gunPod(side,reach,charge,recoil,hue){
    c.save();c.translate(-23,side*reach)
    // Hydraulic slide, barrel, muzzle brake and segmented mantlet.
    rect(-2,-6,30,14,soot);rect(1,-4,26,9,slate)
    rect(6,-4,19,3,ice)
    for(let j=0;j<4;j++)rect(6+j*5,0,2,5,steel)
    rect(-42+recoil,-5,40,11,soot);rect(-40+recoil,-3,30,6,slate)
    rect(-39+recoil,-3,29,2,enamel)
    rect(-45+recoil,-7,13,15,soot);rect(-43+recoil,-5,9,11,rust)
    rect(-43+recoil,-5,9,4,orange);rect(-38+recoil,-5,2,10,white)
    rect(-31+recoil,-1,19,2,hue)
    plate(soot,-24,-5,-16,-12,4,-12,12,-4,12,6,6,12,-17,12,-24,6)
    plate(slate,-21,-4,-15,-9,3,-9,9,-3,9,5,4,9,-15,9,-21,4)
    plate(enamel,-21,-4,-15,-9,3,-9,9,-3,-16,-3,-21,1)
    rect(-17,-2,8,8,rust);rect(-17,-2,8,4,orange)
    joint(1,0,7)
    if(charge>0)flare(-46+recoil,0,Math.ceil(9*charge),hue)
    c.restore()
  }
  function dreadnought(x,y,t,b=null){
    const phase=b?.phase||0,hue=[aqua,'#ef95ff','#ff8642'][phase]
    const open=b?phase-clamp(b.deploy/.7,0,1):0
    const reach=32+Math.round(open*8)
    const charging=b&&laser?clamp((1.52-laser.t)/1.18,0,1):0
    const kick=b?Math.round(7*clamp(b.kick/.18,0,1)**2):0
    c.save();c.translate(Math.round(x),Math.round(y))
    // Split stabilizers and afterburners.
    for(const d of [-1,1]){
      c.save();c.scale(1,d)
      plate(soot,18,14,45,22,64,53,50,53,12,31)
      plate(rust,25,19,43,24,59,50,51,50,20,31)
      plate(orange,24,22,42,24,54,42,43,39)
      plate(white,43,40,54,42,57,46,49,46)
      const plume=Math.round(14+phase*4+3*sin(33*t+d))
      plate(hue,56,4,62+plume,9,59+plume/2,11,64+plume,14,56,18)
      plate(white,54,6,58+plume*.7,11,54,15)
      rect(37,0,23,20,soot);rect(42,4,16,12,slate)
      for(let j=0;j<3;j++){rect(43+j*5,2,3,16,steel);rect(43+j*5,4,3,3,ice)}
      rect(58,5,2,11,hue)
      c.restore()
    }
    // Offset command tower, aerials and observation deck.
    rect(8,-54,4,38,soot);rect(10,-52,1,24,ice)
    rect(16,-46,2,16,soot);rect(-1,-46,17,2,steel)
    rect(8,-55,4,3,red)
    if(sin(t*5)>.4)flare(10,-54,4,red)
    plate(soot,-16,-20,-19,-38,-8,-43,13,-43,21,-33,22,-19)
    plate(slate,-12,-20,-15,-37,10,-40,17,-33,17,-21)
    rect(-15,-36,31,10,soot);rect(-16,-39,28,3,white)
    for(let j=0;j<5;j++){
      rect(-13+5*j,-34,3,5,hue);rect(-13+5*j,-34,3,2,white)
    }
    for(const d of [-1,1]){
      rect(-20,Math.min(0,d*reach),12,reach,soot)
      rect(-17,Math.min(0,d*reach),5,reach,ice)
      rect(-15,Math.min(0,d*reach),3,reach,slate)
      gunPod(d,reach,b&&!laser?clamp(1-b.fire/.27,0,1):0,kick,hue)
    }
    // Keel, riveted hull, inset hangar doors.
    plate(soot,-51,-14,-34,-26,27,-26,52,-13,54,13,32,28,-5,34,-33,26,-51,13)
    plate(steel,-48,-11,-32,-23,28,-23,49,-10,49,11,27,25,-5,30,-31,22,-48,11)
    plate(slate,-48,-11,-32,-23,28,-23,49,-10,22,6,-44,13)
    plate(ice,-48,-11,-32,-23,23,-23,38,-16,-20,-13,-40,-3)
    plate(white,-47,-11,-32,-23,23,-23,29,-19,-31,-19)
    plate(orange,-32,-23,-19,-23,-30,-10,-44,-6)
    plate(rust,-44,11,-24,14,20,17,30,24,-4,28,-34,20)
    plate(orange,-44,11,-21,12,18,15,25,20,-26,18)
    for(let j=0;j<5;j++)rect(-16+j*5,21,3,3,j===phase?white:gold)
    rect(-22,-10,25,18,soot);rect(-20,-8,21,14,steel)
    for(let j=0;j<4;j++){
      rect(-18+j*5,-7,3,11,soot);rect(-18+j*5,-6,3,4,hue)
      rect(-18+j*5,-18,2,2,steel)
    }
    // One broadside turbine, with retracting heat shields.
    turbine(23,0,19,t*(2+phase),hue)
    for(const d of [-1,1]){
      c.save();c.translate(23,d*Math.round(open*5));c.scale(1,d)
      plate(soot,-21,9,-12,15,12,15,21,9,17,20,8,24,-9,24,-17,19)
      plate(d<0?white:slate,-17,14,-10,17,10,17,17,14,14,19,7,22,-8,22)
      rect(-6,18,12,3,orange)
      c.restore()
    }
    // The main gun pivots toward its locked firing line.
    c.save();c.translate(-35,0)
    if(b&&laser)c.rotate(Math.atan2(-laser.dy,-laser.dx))
    const kickback=b&&laser&&laser.t<.34?Math.round(laser.t*21):0
    c.translate(kickback,0)
    rect(-40,-7,43,15,soot);rect(-36,-4,35,9,slate)
    rect(-34,-4,26,2,enamel);rect(-34,1,21,2,hue)
    for(let i=0;i<3;i++){rect(-29+i*5,-7,3,14,steel);rect(-29+i*5,-6,3,3,ice)}
    rect(-44,-10,14,21,soot);rect(-42,-8,10,17,steel)
    rect(-42,-7,10,3,ice);rect(-38,-8,4,17,orange)
    if(charging)flare(-45,0,3+Math.round(charging*12),hue)
    c.restore()
    joint(-35,0,13)
    disc(-35,0,7,soot);disc(-35,0,5,hue);disc(-36,-1,2,paper)
    if(b?.hit>0)flare(-45,-9,5,white)
    c.restore()
  }
  const focus=$('#focusFlight'),sound=$('#flightSound'),pad=$('#flightPad')
  const touch=matchMedia('(pointer: coarse)').matches
  const maxHP=144
  let target,locked,slow,stats,tags,notice,flash,ending,audio,soundOn=false
  // Short feedback effects only. Keep audio opt-in.
  function chirp(from,to,duration,level=.025,shape='triangle'){
    if(!soundOn||!audio)return
    const osc=audio.createOscillator(),amp=audio.createGain(),at=audio.currentTime
    osc.type=shape;osc.frequency.setValueAtTime(from,at)
    osc.frequency.exponentialRampToValueAtTime(to,at+duration)
    amp.gain.setValueAtTime(.0001,at)
    amp.gain.exponentialRampToValueAtTime(level,at+.006)
    amp.gain.exponentialRampToValueAtTime(.0001,at+duration)
    osc.connect(amp);amp.connect(audio.destination);osc.start(at);osc.stop(at+duration+.01)
  }
  sound.onclick=()=>{
    if(!window.AudioContext)return
    audio??=new AudioContext()
    audio.resume();soundOn=!soundOn
    sound.setAttribute('aria-pressed',String(soundOn))
    sound.textContent=soundOn?'Sound on':'Sound off'
    chirp(340,970,.14)
    if(state==='play')canvas.focus({preventScroll:true})
  }
  function start(){
    time=0;age=0;score=0;wave=0;shock=0;laser=null;flash=0;ending=0
    stats={graze:0,kills:0,stars:0,charge:0,best:false}
    ship={x:72,y:163,life:5,pulses:3,inv:1.5,cool:0,power:0,bank:0}
    shots=[];foes=[];bullets=[];sparks=[];stars=[];boss=null;tags=[];notice=null
    setState('play');chirp(115,820,.35)
  }
  function syncPulse(){
    pulse.disabled=state!=='play'||!ship.pulses
    pulse.textContent='Pulse × '+ship.pulses
  }
  function release(){
    drag=null;target=null;keys.clear();locked=false;slow=false
    focus.setAttribute('aria-pressed','false')
    canvas.classList.remove('piloting')
  }
  function setState(next){
    state=next;release()
    const active=state==='play'||state==='paused'
    launch.hidden=active||state==='outro'
    launch.textContent=state==='ready'?'Launch':'Fly again'
    focus.hidden=pulse.hidden=pause.hidden=!active
    pad.hidden=!active||!touch
    pause.textContent=state==='paused'?'Resume':'Pause'
    focus.disabled=state!=='play'
    syncPulse()
    note.textContent=state==='paused'?'Flight paused. Resume when ready.':
      state==='outro'?'':state==='lost'||state==='won'?'Best score  '+best.toLocaleString():
      touch?'Swipe to fly. Protect the white dot. Tap Pulse to clear bullets.':
      'Mouse or WASD / arrows to fly · Shift for precision · Space for pulse · P to pause'
    if(state==='play')canvas.focus({preventScroll:true})
    else if(state==='paused')pause.focus({preventScroll:true})
    else if(!launch.hidden)launch.focus({preventScroll:true})
  }
  function finish(won){
    if(state!=='play')return
    stats.best=score>best;best=Math.max(best,score)
    try{localStorage.setItem('skyRun1',String(best))}catch{}
    ending=won?1.8:.72;setState('outro')
    chirp(won?160:320,won?1190:38,.6,.07,'sawtooth')
  }
  function scatter(x,y,n,color){
    for(let i=0;i<n;i++){
      const a=tau*i/n,r=22+Math.random()*80
      sparks.push({x,y,vx:cos(a)*r,vy:sin(a)*r,life:.18+Math.random()*.42,color})
    }
  }
  function tag(label,x,y,color=amber){
    tags.push({label,x:clamp(x,41,439),y:clamp(y,70,304),color,life:.8})
  }
  function particles(dt){
    for(const s of sparks){s.x+=dt*s.vx;s.y+=dt*s.vy;s.life-=dt}
    sparks=sparks.filter(s=>s.life>0)
    for(const tag of tags){tag.life-=dt;tag.y-=dt*29}
    tags=tags.filter(tag=>tag.life>0)
  }
  function clearBurst(){
    if(state!=='play'||!ship.pulses)return
    ship.pulses--;ship.inv=Math.max(1.05,ship.inv);shock=.5
    for(const b of bullets)scatter(b.x,b.y,2,aqua)
    score+=bullets.length*5;bullets=[];laser=null
    syncPulse();chirp(920,64,.38,.06)
    canvas.focus({preventScroll:true})
  }
  function charge(n){
    stats.charge=Math.min(12,stats.charge+n)
    if(stats.charge===12&&ship.pulses<3){
      stats.charge=0;ship.pulses++;syncPulse()
      tag('+1 PULSE',ship.x,ship.y-20,aqua);chirp(580,1500,.23)
    }
  }
  function fan(f,n,angle,step,speed,type=0){
    for(let i=0;i<n;i++){
      const a=angle+(i-(n-1)/2)*step
      bullets.push({x:f.x-9,y:f.y,vx:speed*cos(a),vy:speed*sin(a),type})
    }
  }
  function hurt(){
    if(ship.inv>0||state!=='play')return
    ship.life--;ship.inv=1.65;flash=.31
    scatter(ship.x,ship.y,26,amber);chirp(196,42,.27,.07,'sawtooth')
    bullets=bullets.filter(b=>Math.hypot(b.x-ship.x,b.y-ship.y)>72)
    if(ship.life<=0)finish(false)
  }
  function steer(dt){
    const axis=(a,b)=>Number(keys.has(a)||keys.has(b))
    let dx=axis('arrowright','d')-axis('arrowleft','a')
    let dy=axis('arrowdown','s')-axis('arrowup','w')
    slow=locked||keys.has('shift')
    let speed=slow?91:232
    if(dx||dy)target=null
    if(target){
      dx=target.x-ship.x;dy=target.y-ship.y
      speed=slow?185:1180
    }
    const distance=Math.hypot(dx,dy)
    const step=Math.min(speed*dt,distance)
    const factor=distance?step/distance:0
    ship.x=clamp(ship.x+dx*factor,13,466)
    ship.y=clamp(ship.y+dy*factor,39,308)
    ship.bank+=(clamp(dy*factor/dt/208,-1,1)-ship.bank)*.19
    if(target&&distance<=step)target=null
  }
  function fire(){
    ship.cool=slow?.094:.11
    // Small aim correction rewards lining up while leaving room to dodge.
    const enemy=boss||foes.filter(f=>f.x>ship.x).sort((a,b)=>Math.abs(a.y-ship.y)-Math.abs(b.y-ship.y))[0]
    const slope=enemy&&enemy.x>ship.x+20?clamp((enemy.y-ship.y)/(enemy.x-ship.x),-.095,.095):0
    shots.push({x:ship.x+10,y:ship.y,vy:slope*500,damage:1})
    if(ship.power)for(const s of [-1,1]){
      shots.push({x:ship.x+3,y:ship.y+6*s,vy:slope*500+s*(slow?6:ship.power===1?54:34),damage:ship.power===1?.18:.3})
    }
    chirp(640,209,.069,.009)
  }
  const formations=[
    [0,0,0],[1,0,1],[2,2,2,2],[1,0,0,1],[2,1,2,1],[0,1,2,1,0]
  ]
  function enemies(dt){
    if(wave<6&&time>.65+wave*3.45){
      const group=formations[wave]
      group.forEach((kind,i)=>{
        const lane=wave%2?group.length-1-i:i
        foes.push({x:493+i*33,y:0,base:73+lane*(202/(group.length-1)),phase:i*.6+wave,hp:kind===1?4:3,
          cool:1.28+i*.34,kind,age:0,hit:0})
      })
      wave++
    }
    if(!boss&&time>=22){
      boss={x:565,y:160,flight:0,deploy:0,kick:0,hp:maxHP,fire:1.9,spin:0,beam:3.5,round:0,phase:0,hit:0}
      bullets=[];foes=[];ship.life=Math.min(5,ship.life+1)
      ship.pulses=Math.min(3,ship.pulses+1);syncPulse()
      chirp(80,265,.6,.04,'sawtooth')
    }
    for(const f of foes){
      f.age+=dt;f.hit-=dt
      f.x-=(f.kind===1?73:f.kind===2?106:87)*dt
      f.y=f.base+[26*sin(f.age*2.15+f.phase),16*cos(f.age*1.55),41*sin(f.age*2.7+f.phase)][f.kind]
      f.cool-=dt
      if(f.cool<=0&&f.x>114){
        const aim=Math.atan2(ship.y-f.y,ship.x-f.x)
        if(Math.hypot(ship.x-f.x,ship.y-f.y)>49){
          if(f.kind===0)fan(f,3,aim,.24,107)
          if(f.kind===1)fan(f,12,time,tau/12,76,1)
          if(f.kind===2)fan(f,4,PI+.31*cos(f.age*2),.21,119,2)
        }
        f.cool=f.kind===1?1.25:1.62
      }
      if(Math.hypot(f.x-ship.x,f.y-ship.y)<13)hurt()
    }
    if(!boss)return
    const b=boss,t=time-22
    b.kick=Math.max(0,b.kick-dt);b.fire-=dt;b.beam-=dt;b.hit-=dt;b.deploy=Math.max(0,b.deploy-dt)
    const phase=b.hp>96?0:b.hp>48?1:2
    if(phase!==b.phase){
      b.phase=phase;b.round=0;b.fire=1.1;b.beam=2.25;b.deploy=.7
      laser=null;bullets=[]
      for(const dir of [-1,1])scatter(b.x+dir*42,b.y,25,amber)
      notice={label:phase===1?'02   /   CROSSFIRE':'03   /   TEMPEST',until:time+1.05}
      chirp(84,450,.35,.05)
    }
    // Halt in midair to lock the sights. The beam and its collision
    // line share a fixed origin and direction for the entire warning.
    if(!laser){
      b.flight+=dt
      b.x=Math.max(378,565-t*135)+7*sin(b.flight*1.7)
      b.y=173+62*sin(b.flight*.95)
      if(b.beam<=0&&ship.x<b.x-105){
        const x=b.x-35,y=b.y
        const angle=Math.atan2(ship.y-y,ship.x-x)
        laser={x,y,t:1.52,dx:cos(angle),dy:sin(angle)}
        b.beam=phase===2?4.6:6
        b.fire=1.98
        chirp(260,810,.9,.027)
      }
    }
    if(laser){
      const l=laser,dx=ship.x-l.x,dy=ship.y-l.y
      if(l.t>.34&&l.t-dt<=.34)chirp(870,70,.34,.06,'sawtooth')
      l.t-=dt
      if(l.t>0&&l.t<.34&&dx*l.dx+dy*l.dy>43&&Math.abs(dy*l.dx-dx*l.dy)<9)hurt()
      if(l.t<=0)laser=null
    }else if(b.fire<=0){

      const x=b.x-68,reach=32+b.phase*8
      for(const d of [-1,1]){
        const port={x:x+9,y:b.y+d*reach}
        const aim=Math.atan2(ship.y-port.y,ship.x-x)
        if(phase===0)fan(port,4,aim+d*.075,.215,104)
        else if(phase===1)fan(port,5,PI+d*.47+.29*sin(b.spin),.22,90,1)
        else if(b.round%4<2)fan(port,4,aim,.25,129,2)
        else fan(port,5,PI+.36*sin(b.spin+d),.29,102,1)
      }
      b.spin+=.76;b.fire=[.79,.49,.42][phase];b.kick=.18;b.round++
    }
    if(Math.hypot((b.x-ship.x)/49,(b.y-ship.y)/30)<1)hurt()
  }

  function update(dt){
    time+=dt;age+=dt;shock=Math.max(0,shock-dt);flash=Math.max(0,flash-dt)
    ship.inv-=dt;ship.cool-=dt
    steer(dt)
    if(ship.cool<=0)fire()
    enemies(dt)
    if(state!=='play')return
    for(const s of shots){
      s.x+=dt*500;s.y+=dt*s.vy
      const f=foes.find(f=>f.hp>0&&Math.abs(f.x-s.x)<15&&Math.abs(f.y-s.y)<13)
      if(f){
        s.spent=true;f.hp-=s.damage;f.hit=.085
        if(f.hp<=0){
          scatter(f.x,f.y,17,amber);score+=100;stats.kills++
          stars.push({x:f.x,y:f.y});chirp(240,55,.18,.05,'sawtooth')
        }
        else scatter(f.x,f.y,3,paper)
      }else if(boss&&Math.hypot((boss.x-s.x)/52,(boss.y-s.y)/31)<1){
        s.spent=true;boss.hp-=s.damage;score+=10;boss.hit=.055
        scatter(s.x,s.y,3,amber)
        if(boss.hp<=0){
          score+=2500+ship.life*250;bullets=[];laser=null
          shots=[];sparks=[];scatter(boss.x,boss.y,88,amber);finish(true);return
        }
      }
    }
    for(const b of bullets){
      b.x+=b.vx*dt;b.y+=b.vy*dt
      const d=Math.hypot(b.x-ship.x,b.y-ship.y)
      if(d<5){hurt();if(state!=='play')return}
      else if(!b.grazed&&d<14&&ship.inv<=0){
        score+=15;b.grazed=true;stats.graze++
        scatter(b.x,b.y,3,aqua);charge(1)
      }
    }
    for(const s of stars){
      const d=Math.hypot(s.x-ship.x,s.y-ship.y)
      s.x-=75*dt
      if(d<77){s.x+=(ship.x-s.x)*dt*9;s.y+=(ship.y-s.y)*dt*9}
      if(d<16){
        s.spent=true;score+=75;stats.stars++
        if(ship.power<2){ship.power++;tag(ship.power===1?'SPREAD':'TWIN WING',ship.x,ship.y-15)}
        else charge(2)
        scatter(s.x,s.y,12,amber);chirp(530,1320,.135)
      }
    }
    particles(dt)
    const visible=p=>p.x>-12&&p.x<498&&p.y>23&&p.y<330&&!p.spent
    shots=shots.filter(visible);bullets=bullets.filter(visible);stars=stars.filter(visible)
    foes=foes.filter(f=>f.hp>0&&f.x>-25)
  }
  const iris=sprite(['.....xxx.....','...xxpppxx...','..xpswwwspx..','.xpsdddddspx.','xpsddaaaddspx','xwsdawwwadswx','xwsdawwwadswx','xpsddaaaddspx','.xpsdddddspx.','..xpswwwspx..','...xxpppxx...','.....xxx.....'])
  const dart=sprite(['.........xxxxx','......xxxyyox.','....xxwwyoxx..','..xxddxxox....','xyaaawwwwyyxxx','..xxddxxox....','....xxwwyoxx..','......xxxyyox.','.........xxxxx'])
  function enemyArt(f){
    c.save();c.translate(Math.round(f.x),Math.round(f.y))
    if(f.kind===1){
      c.rotate(f.age*2.1)
      for(let i=0;i<4;i++){rect(-2,-18,5,9,ink);rect(-1,-17,3,7,'#ff81dd');c.rotate(PI/2)}
      iris(0,0,2)
    }else if(f.kind===2){
      rect(6,-1,8+sin(age*24)*4,3,amber);dart(0,0,2)
    }else drone(0,0,2)
    c.restore()
    if(f.cool<.35&&f.x>114)dot(f.x-10,f.y,2+(.35-f.cool)*8,amber)
    if(f.hit>0)dot(f.x,f.y,6,'#fff6b1be')
  }
  function hud(){
    rect(0,0,W,28,'#0a1231');rect(0,27,W,1,'#46618b')
    for(let i=0;i<5;i++){
      const col=i<ship.life?red:'#364363',x=9+i*13
      rect(x,8,4,7,col);rect(x+6,8,4,7,col);rect(x+2,11,6,6,col);rect(x+4,17,2,2,col)
    }
    text('ϟ',81,19,15,aqua)
    for(let i=0;i<12;i++)rect(89+i*4,10,3,7,i<stats.charge?aqua:'#304466')
    if(boss){
      text('GALE '+(boss.phase+1),182,18,12,amber)
      rect(212,10,112,7,'#4a3567');rect(212,10,112*clamp(boss.hp/maxHP,0,1),7,red)
      for(const x of [249,287])rect(x,9,2,9,ink)
    }else text('WAVE  0'+Math.max(1,wave)+' / 06',236,19,13)
    text('G '+stats.graze,377,18,12,aqua,'right')
    text(String(score).padStart(6,'0'),471,19,15,amber,'right')
  }
  function title(){
    dreadnought(388,174,age)
    aircraft(77,165+sin(age*3)*5,3)
    for(let i=0;i<11;i++){
      const x=140+i*14,y=165+22*sin(age*2+i*.49)
      dot(x,y,5,ink);dot(x,y,4,i%2?red:amber);dot(x,y,2,paper)
    }
    c.save();c.transform(1,0,-.15,1,15,0)
    c.font='900 58px monospace';c.textAlign='center'
    c.lineWidth=7;c.strokeStyle=ink;c.strokeText('SKY RUN',240,88)
    for(let n=5;n>=0;n--){c.fillStyle=n?'#e45431':paper;c.fillText('SKY RUN',240,88+n)}
    c.restore()
    rect(166,100,148,20,ink);text('DREADNOUGHT',240,115,15,amber)
    rect(72,230,336,64,'#0b1438ed')
    text('DODGE  •  COLLECT  •  OVERCHARGE',240,250,14,paper)
    text('GRAZE BULLETS TO REFILL YOUR PULSE',240,266,12,aqua)
    text('BEST  '+String(best).padStart(6,'0'),240,283,13,amber)
  }
  function draw(){
    c.imageSmoothingEnabled=false
    landscape(age)
    if(state==='ready'){title();return}
    if(boss&&boss.hp<=0&&state==='outro'){
      const dt=1.8-ending
      for(const d of [-1,1]){
        c.save();c.translate(boss.x-36*dt,boss.y+d*88*dt+110*dt*dt)
        c.rotate(d*dt*3);gunPod(d,36,0,0,amber);c.restore()
      }
      c.save();c.translate(boss.x+18-76*dt,boss.y-92*dt+124*dt*dt)
      turbine(0,0,19,dt*13,red);c.restore()
      if(dt<.66){
        for(let i=0;i<7;i++){
          const life=dt-i*.05
          if(life<0||life>.35)continue
          const x=boss.x+cos(i*4)*32,y=boss.y+sin(i*4)*18
          disc(x,y,Math.round(25*sin(PI*life/.35)),orange)
          disc(x,y,Math.round(17*sin(PI*life/.35)),glint)
        }
      }
    }
    if(boss&&boss.hp>0){
      dreadnought(boss.x,boss.y,age,boss)

    }
    foes.forEach(enemyArt)
    for(const s of shots){
      rect(s.x-8,s.y-1,11,3,'#35b5fd');rect(s.x-5,s.y,9,1,aqua)
    }
    for(const s of stars)star(s.x,s.y+1,2)
    for(const s of sparks)rect(s.x,s.y,s.life*7,s.life*7,s.color)
    if(laser){
      const l=laser,charge=clamp((1.52-l.t)/1.18,0,1)
      c.save();c.translate(l.x,l.y);c.rotate(Math.atan2(l.dy,l.dx));c.translate(44,0)
      if(l.t>.34){
        rect(0,-9,600,18,'#ff506744')
        for(let i=0;i<600;i+=14)rect(i-(age*70)%14,0,9,1,paper)
        for(const dir of [-1,1])rect(0,dir*(20-12*charge),600,2,red)
      }else{
        rect(0,-11,600,22,'#ff456395');rect(0,-8,600,16,red)
        rect(0,-5,600,10,amber);rect(0,-3,600,6,paper)
        flare(0,0,20,amber)
      }
      c.restore()
    }
    if(shock&&state==='play'){
      c.beginPath();c.arc(ship.x,ship.y,620*(1-shock*2),0,tau);c.strokeStyle=aqua;c.lineWidth=4;c.stroke()
    }
    if(ship.life>0&&(ship.inv>0||slow)){
      c.beginPath();c.arc(ship.x,ship.y,ship.inv>0?17+sin(age*14)*2:13,0,tau)
      c.strokeStyle=ship.inv>0?aqua:paper;c.lineWidth=1;c.stroke()
    }
    if(ship.life>0){
      c.save();c.translate(Math.round(ship.x),Math.round(ship.y));c.rotate(ship.bank*.25)
      aircraft(0,0,1.5)
      c.restore()
      if(slow){dot(ship.x,ship.y,5,ink);dot(ship.x,ship.y,3,paper)}
    }
    for(const b of bullets){
      dot(b.x,b.y,5,ink);dot(b.x,b.y,4,['#ff4134','#fa66eb','#ff9d06'][b.type]);dot(b.x,b.y,2,paper)
    }
    if(target&&slow&&Math.hypot(target.x-ship.x,target.y-ship.y)>12){
      c.strokeStyle='#b7fff5';c.lineWidth=1
      c.beginPath();c.arc(target.x,target.y,4,0,tau);c.stroke()
    }
    for(const s of tags)text(s.label,s.x,s.y,11,s.color)
    if(flash>0&&state==='play'){
      c.strokeStyle=red;c.lineWidth=7;c.strokeRect(1,28,W-2,H-29)
    }
    hud()
    if(state==='play'&&time>20.7&&time<22.5)text('!   GALE APPROACHING   !',240,68,17,amber)
    if(state==='play'&&notice&&notice.until>time)text(notice.label,240,53,14,amber)
    if(['paused','won','lost'].includes(state)){
      rect(0,0,W,H,'#0b102898');rect(64,79,352,176,ink)
      rect(64,79,352,3,amber);rect(64,252,352,3,amber)
      text({paused:'PAUSED',won:'SKY CLEAR!',lost:'FLIGHT DOWN'}[state],240,126,31)
      if(state==='paused'){
        text('Only the white dot takes damage.',240,156,14)
        text('Stars upgrade your guns.',240,179,14,amber)
        text('12 grazes refill one pulse.',240,202,14,aqua)
        text('Resume when ready',240,230,12)
      }else{
        text((stats.best?'NEW BEST   ':'SCORE   ')+score,240,156,18,amber)
        text(stats.kills+' DOWN   /   '+stats.graze+' GRAZES',240,182,14,aqua)
        text((boss?'GALE 0'+(boss.phase+1):'WAVE 0'+wave)+'   ·   '+time.toFixed(1)+' s',240,205,14)
        text(state==='won'?'GALE DEFEATED':'FLY AGAIN?',240,233,13,amber)
      }
    }
  }

  function frame(now){
    const dt=Math.min(.085,(now-last)/1000)
    last=now
    if(state==='play'){
      carry+=dt
      while(carry>=1/120&&state==='play'){update(1/120);carry-=1/120}
    }else if(state==='ready'&&!document.documentElement.classList.contains('paused'))age+=dt
    else if(state==='outro'){
      particles(dt);ending-=dt;age+=dt
      if(ending<=0)setState(ship.life>0?'won':'lost')
    }
    draw()
    if(dialog.open&&(state==='play'||state==='outro'||(state==='ready'&&!document.documentElement.classList.contains('paused'))))raf=requestAnimationFrame(frame)
  }
  function schedule(){cancelAnimationFrame(raf);last=performance.now();carry=0;raf=requestAnimationFrame(frame)}
  launch.onclick=()=>{start();schedule()}
  pause.onclick=()=>{
    if(state==='play'||state==='paused'){setState(state==='play'?'paused':'play');schedule()}
  }
  pulse.onclick=clearBurst
  focus.onclick=()=>{
    locked=!locked;focus.setAttribute('aria-pressed',String(locked));canvas.focus({preventScroll:true})
  }
  $('#exitFlight').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    cancelAnimationFrame(raf);release();done?.()
  }
  function blur(){if(dialog.open&&state==='play')pause.click()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
  window.addEventListener('blur',blur)
  dialog.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase()
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(k==='p'){if(!e.repeat)pause.click();return}
    if(k===' '&&state==='play'&&e.target===canvas){e.preventDefault();if(!e.repeat)clearBurst()}
    if(k==='f'&&state==='play'){if(!e.repeat)focus.click();return}
    if(state==='play'&&['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','shift'].includes(k)){
      e.preventDefault();keys.add(k)
      if(k!=='shift'){target=null;canvas.classList.remove('piloting')}
    }
  })
  dialog.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  const aim=(x,y)=>{target={x:clamp(x,13,466),y:clamp(y,39,308)}}
  function follow(e){
    if(state!=='play'||e.pointerType!=='mouse'||drag||[...keys].some(k=>k!=='shift'))return
    const r=canvas.getBoundingClientRect()
    aim((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height)
    canvas.classList.add('piloting')
  }
  for(const area of [canvas,pad]){
    area.oncontextmenu=e=>e.preventDefault()
    area.onpointerdown=e=>{
      if(state!=='play'||drag)return
      canvas.focus({preventScroll:true})
      if(e.pointerType==='mouse'&&area===canvas){
        if(e.button===2)clearBurst()
        else follow(e)
        return
      }
      area.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:ship.x,y:ship.y,px:e.clientX,py:e.clientY}
      target=null
    }
    area.onpointermove=e=>{
      if(!drag){if(area===canvas)follow(e);return}
      if(drag.id!==e.pointerId)return
      const scale=W/canvas.getBoundingClientRect().width*(slow?.58:1.15)
      const vertical=area===pad?Math.max(scale,slow?1.05:2.65):scale
      aim(drag.x+(e.clientX-drag.px)*scale,drag.y+(e.clientY-drag.py)*vertical)
      drag.x=target.x;drag.y=target.y;drag.px=e.clientX;drag.py=e.clientY
    }
    // Preserve the endpoint after lift so even a one-frame swipe is fully applied.
    area.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  }
  window.openSkyRun=onClose=>{
    done=onClose;time=age=0;ship={pulses:3}
    dialog.showModal();setState('ready');schedule()
  }

})();
