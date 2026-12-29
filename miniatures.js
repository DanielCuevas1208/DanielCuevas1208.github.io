window.miniatures = (()=>{
  const T=window.WorkshopTools
  if(!T)return
  const surface=document.createElement('canvas')
  const gl=surface.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)return
  let lost=false
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    document.querySelectorAll('figure.modeled').forEach(fig=>{
      fig.classList.remove('modeled')
      fig.querySelector('.miniature').hidden=true
    })
  })
  const renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const {sin,cos,PI}=Math, tau=PI*2
  const iron=0x183453,red=0xf3471e,ochre=0xffaf22,ivory=0xfff2cb,navy=0x0b203c,sea=0x038486,steel=0x6991ac,blue=0x4166da
  const mats=new Map()
  function add(parent,o,x=0,y=0,z=0){parent.add(o);o.position.set(x,y,z);return o}
  const group=(p,...args)=>add(p,new T.Group(),...args)
  function mesh(p,g,c,...xyz){
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.57,metalness:c===steel?.36:.06}))
    const m=add(p,new T.Mesh(g,mats.get(c)),...xyz)
    m.castShadow=m.receiveShadow=true
    return m
  }
  const box=(p,c,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z)
  const disc=(p,c,x,y,z,r,h,b=r,n=32)=>mesh(p,new T.CylinderGeometry(r,b,h,n),c,x,y,z)
  const ring=(p,c,x,y,z,r,w)=>{const m=mesh(p,new T.TorusGeometry(r,w,6,48),c,x,y,z);m.rotation.x=PI/2;return m}
  function rod(p,c,a,b,w){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u)
    const obj=disc(p,c,...u.lerp(v,.5).toArray(),w,dir.length(),w,8)
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
    return obj
  }
  // Collapse static scenery and keep moving subassemblies independent.
  function batch(p){
    const sets=new Map()
    for(const child of [...p.children]){
      if(!child.isMesh)continue
      child.updateMatrix()
      const g=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone()
      g.applyMatrix4(child.matrix)
      if(!sets.has(child.material))sets.set(child.material,[])
      sets.get(child.material).push(g)
      p.remove(child);child.geometry.dispose()
    }
    for(const [mat,parts] of sets){
      const m=add(p,new T.Mesh(T.mergeGeometries(parts),mat))
      m.castShadow=m.receiveShadow=true
      parts.forEach(g=>g.dispose())
    }
  }
  function placard(p,x,y,z,w,h){
    // Raised lettering on the instrument panels.
    const font={
      '0':'75557','1':'26227','2':'71747','3':'71717','4':'55711','5':'74717','6':'74757','7':'71111','8':'75757','9':'75717',
      '…':'00005',A:'25755',B:'65656',C:'74447',D:'65556',E:'74647',F:'74644',G:'74557',H:'55755',I:'72227',J:'11157',K:'55655',
      L:'44447',M:'57755',N:'57775',O:'75557',P:'75744',R:'75655',S:'74717',T:'72222',U:'55557',V:'55552',Y:'55222','#':'57575'
    }
    const plate=group(p,x,y,z+.015)
    let prev
    return (title,fg='#fff5d5',bg='#122740')=>{
      if(prev===title+fg+bg)return
      prev=title+fg+bg
      plate.children.forEach(m=>m.geometry.dispose());plate.clear()
      box(plate,bg,0,0,0,w,h,.028)
      const unit=Math.min(h/6.5,w/(4*title.length+1))
      Array.from(title.toUpperCase()).forEach((ch,i)=>{
        Array.from(font[ch]||'').forEach((bits,j)=>{
          for(let k=0;k<3;k++)if(bits&(4>>k))box(plate,fg,unit*(4*i-2*title.length+1+k),unit*(2-j),.021,unit,unit,.021)
        })
      })
      batch(plate)
    }
  }
  const live=new Set()
  const paused=()=>document.documentElement.classList.contains('paused')
  let frame,then=0,time=0
  const arcade=document.querySelector('#arcade')
  arcade.addEventListener('close',request)
  function request(){if(!arcade.open&&!lost&&!frame&&live.size)frame=requestAnimationFrame(render)}
  function render(now){
    frame=0
    if(arcade.open||lost||gl.isContextLost())return
    const dt=Math.min(70,now-then)
    if(!paused()&&dt<32){request();return}
    then=now
    if(!paused())time+=dt*.001
    for(const stage of live)stage(time)
    if(!paused())request()
  }
  new MutationObserver(request).observe(document.documentElement,{attributeFilter:['class']})
  function mount(host,type){
    const fig=host.closest('figure'),canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')
    let dirty=true,lastShadow=-1,visible=false
    let model,draw,camera,state,x=0,y=0,view=0
    const scene=new T.Scene()
    const sun=add(scene,new T.DirectionalLight(0xffebc8,2.55),-5,10,5)
    sun.castShadow=true
    sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-6,top:6,near:.1,far:26})
    sun.shadow.normalBias=.025;sun.shadow.bias=-.00025
    add(scene,new T.HemisphereLight(0xe1eeff,0xffd0b8,1.78))
    add(scene,new T.DirectionalLight(0xdaf9ff,1.95),4,6,-6)
    const stage=t=>{
      if(!state||!fig.isConnected){if(!fig.isConnected)live.delete(stage);return}
      if(model&&!visible&&!dirty)return
      if(model&&type==='factory'&&!dirty&&Math.abs(view-x)<.002&&Math.abs(model.rotation.x-y*.12)<.002&&!paused())return
      if(!model){
        model=group(scene)
        const setup={bridge,archive,factory,orchard}[type](model)
        draw=setup.draw
        const d=setup.width/2
        camera=new T.OrthographicCamera(-d,d,d*.72,-d*.72,.1,65)
        camera.position.set(0,setup.rise,18);camera.lookAt(0,0,0)
        canvas.className='miniature';canvas.setAttribute('aria-hidden','true')
        host.before(canvas);fig.classList.add('modeled',type)
      }
      const width=Math.min(1024,Math.round(fig.clientWidth*Math.min(2,devicePixelRatio*1.35)))
      if(!width)return
      if(canvas.width!==width){canvas.width=width;canvas.height=Math.round(width*.72)}
      if(surface.width!==width)renderer.setSize(width,canvas.height,false)
      view=paused()?0:view+(x-view)*.16
      model.rotation.y=(type==='archive'||type==='orchard'?0:-.24)+view*(type==='orchard'?.15:.34)
      model.rotation.x=paused()?0:model.rotation.x+(y*.12-model.rotation.x)*.14
      draw(t,...state)
      renderer.shadowMap.needsUpdate=dirty||t-lastShadow>.32
      if(renderer.shadowMap.needsUpdate)lastShadow=t
      dirty=false
      renderer.render(scene,camera)
      ctx.clearRect(0,0,width,canvas.height);ctx.drawImage(surface,0,0)
    }
    surface.addEventListener('webglcontextrestored',()=>{
      lost=false
      if(model){
        canvas.hidden=false
        fig.classList.add('modeled')
      }
      dirty=true;request()
    })
    fig.addEventListener('pointermove',e=>{
      const r=fig.getBoundingClientRect()
      x=(e.clientX-r.left)/r.width*2-1;y=(e.clientY-r.top)/r.height*2-1
    })
    fig.addEventListener('pointerleave',()=>{x=y=0})
    new IntersectionObserver(([e])=>{
      if(e.isIntersecting){live.add(stage);request()}else live.delete(stage)
    },{rootMargin:"165px 0px"}).observe(fig)
    new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true;request()}).observe(fig)
    new ResizeObserver(()=>{dirty=true;request()}).observe(fig)
    return (...values)=>{dirty=true;state=values;request()}
  }
  function bridge(p){
    const land=group(p),truck=group(p),span=group(p),water=group(p),balloon=group(p,-2.9,2.35,-1)
    // A ten metre span. The point load acts at the centre of the truck.
    disc(land,navy,0,-2.04,0,4.95,.38,4.66,64).scale.z=.65
    disc(land,0x24b4c5,0,-1.79,0,4.89,.2,4.96,64).scale.z=.65
    for(let i=0;i<58;i++){
      const a=i*2.4,r=.65+3.8*((i*47)%59)/59
      box(water,i%3?0x95ebda:ivory,r*cos(a),-1.68,r*sin(a)*.64,.1+(i%5)*.07,.016,.034)
    }
    for(const side of [-1,1]){
      const x=side*3.78
      for(let j=0;j<9;j++){
        const z=-2+j*.44,h=.75+sin(j*2)*.26
        disc(land,j%2?0x825543:0x9a6544,x+side*.22,-1.89+h*.5,z,.61,h+.38,.77,7)
        disc(land,0x72ac42,x+side*.22,-1.66+h,z,.61,.16,.63,7)
        if(j%2===0){
          const tree=x+side*.47
          disc(land,0x804223,tree,h-1.39,z,.07,.67)
          for(let k=0;k<3;k++)disc(land,[0x075c4b,0x148353,0x53ac4d][k],tree,h-1.07+k*.3,z,.015,.8,.42-k*.07,8)
        }
      }
      for(const z of [-.68,.68]){
        const a=side*3.45
        disc(land,0xac6943,a,-.98,z,.26,1.6,.44,8)
        for(let i=0;i<4;i++)disc(land,i===3?iron:0xe89f6d,a,-1.55+i*.43,z,.41-i*.035,.105,.42-i*.035,8)
      }
      box(land,iron,side*3.45,-.19,0,.85,.29,2.12)
      box(land,ochre,side*3.45,-.03,0,.75,.1,1.97)
    }
    const road=group(p)
    const girder=(parent,c,x,y,z,w,h,d)=>mesh(parent,new T.BoxGeometry(w,h,d,48,1,1),c,x,y,z)
    girder(road,iron,0,.06,0,8.72,.23,1.94)
    girder(road,0x597178,0,.19,0,8.7,.05,1.69)
    for(let i=-8;i<=8;i++)box(road,ivory,i*.5,.23,.59,.23,.025,.055)
    for(const z of [-.92,.92]){
      girder(road,red,0,.14,z,8.72,.18,.13)
      girder(road,ochre,0,.38,z,8.7,.05,.06)
      for(let i=-10;i<=10;i++)box(road,iron,i*.42,.28,z,.052,.26,.07)
    }
    for(let j=0;j<8;j++){
      const x=-3.45+j*.8625
      rod(span,red,[x,j%2?1.9:.18,-.94],[x+.8625,j%2?.18:1.9,-.94],.114)
      rod(road,red,[x,j%2?-.51:.02,.91],[x+.8625,j%2?.02:-.51,.91],.066)
      disc(span,ochre,x,j%2?1.9:.18,-.81,.1,.09).rotation.x=PI/2
    }
    girder(span,red,0,1.9,-.94,5.34,.18,.21)
    girder(span,ochre,0,2,-.94,5.32,.045,.18)
    girder(road,red,0,-.51,.91,5.3,.09,.11)
    box(truck,iron,0,.34,0,1.87,.19,.91)
    box(truck,0xffb620,-.38,.78,0,1.18,.82,1)
    for(let i=0;i<6;i++)box(truck,0xde6b16,-.89+.2*i,.78,0,.045,.82,1.04)
    box(truck,red,.57,.74,0,.72,.8,.95)
    box(truck,0x164965,.57,.93,0,.75,.36,.98)
    box(truck,ivory,.56,1.16,0,.86,.11,1.02)
    box(truck,red,.55,.94,.49,.06,.4,.04)
    for(const z of [-.38,.38]){
      box(truck,ivory,.96,.57,z,.11,.14,.15)
      for(const x of [-.71,-.26,.63]){
        disc(truck,navy,x,.21,z,.212,.31).rotation.x=PI/2
        disc(truck,ivory,x,.21,z*1.42,.114,.05).rotation.x=PI/2
      }
    }
    batch(truck)
    const weight=placard(truck,-.38,.78,.53,1.08,.37)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      mesh(balloon,new T.SphereGeometry(.2,12,10),i%2?ivory:red,.38*cos(a),0,.38*sin(a)).scale.set(1,3.3,1)
    }
    disc(balloon,ochre,0,-.84,0,.16,.2,.13)
    for(const s of [-1,1])rod(balloon,iron,[s*.15,-.76,0],[s*.3,-.41,0],.018)
    ;[land,span,balloon,water].forEach(batch)
    batch(road)
    const flex=[...road.children,...span.children].map(m=>{
      const attr=m.geometry.attributes.position
      return {attr,base:attr.array.slice()}
    })
    let amplitude,previous=-1,oldU=-1,lastTime=0
    const boat=group(p)
    disc(boat,red,0,0,0,.38,.19,.27,10).scale.z=.53
    box(boat,ivory,0,.14,0,.34,.19,.26);box(boat,iron,0,.26,0,.41,.05,.32)
    return {width:11.55,rise:7.8,draw(t,u,unbuilt,force,peak){
      // Only the beam orientation is eased. Position and deflection share one load coordinate.
      const dt=Math.min(.08,t-lastTime);lastTime=t
      amplitude=paused()||amplitude===undefined?peak:peak+(amplitude-peak)*Math.exp(-dt*10)
      const bend=16*amplitude*u*u*(1-u)*(1-u)
      if(Math.abs(previous-amplitude)>.00001||u!==oldU){
        previous=amplitude;oldU=u
        for(const {attr,base} of flex){
          for(let i=0;i<base.length;i+=3){
            const x=Math.max(0,Math.min(1,base[i]/6.9+.5))
            const b=x<u?1-u:u,r=x<u?x:1-x
            attr.array[i+1]=base[i+1]-8*amplitude*b*r*(1-b*b-r*r)
          }
          attr.needsUpdate=true
        }
      }
      weight(force+" kN")
      truck.scale.y=.85+force/80
      truck.position.set(6.9*(u-.5),.226-bend,0)
      truck.rotation.z=16*amplitude*u*(1-u)*(2*u-1)/6.9
      span.position.y=unbuilt*1.66
      water.position.x=.093*sin(t*1.3)
      boat.position.set(sin(t*.54)*1.95,-1.59+.038*sin(t*3),2.22)
      boat.rotation.z=.09*sin(t*2)
      balloon.position.y=2.4+.14*sin(t)
      balloon.position.x=-2.96+.46*sin(t*.49)
    }}
  }
  function archive(p){
    const frame=group(p),layers=[]
    const colors=[0x5145ae,0x7357db,0xb966fa,0xff5426]
    for(const sign of [-1,1]){
      const x=sign*2.68
      disc(frame,iron,x,0,-.12,.19,4.65)
      disc(frame,steel,x,0,-.12,.14,4.83)
      for(let i=0;i<16;i++){
        disc(frame,i%4===0?ochre:blue,x,-2.28+i*.3,-.12,.215,.058)
        box(frame,i%2?ivory:ochre,x,-2.28+i*.3,.098,.12,.038,.04)
      }
      for(const y of [-2.32,2.32]){
        disc(frame,iron,x,y,-.12,.34,.34,.34,8)
        disc(frame,ochre,x,y+.14,-.12,.31,.12,.31,8)
      }
      for(let i=0;i<3;i++){
        const line=new T.CatmullRomCurve3([[x,1.95-i*.34,-.1],[x+sign*(.8-i*.1),1.12-i*.32,-.6],[x+sign*.64,-1.7,-.54],[x,-2.1,-.2]].map(a=>new T.Vector3(...a)))
        mesh(frame,new T.TubeGeometry(line,28,.054,7,false),[red,ochre,blue][i])
      }
    }
    disc(frame,navy,0,-2.5,0,2.64,.27,2.36,32)
    disc(frame,steel,0,-2.34,0,2.58,.11)
    ring(frame,0x49f5ef,0,-2.42,0,2.61,.045)
    disc(frame,steel,0,-.13,0,.28,4.42)
    batch(frame)
    for(let i=0;i<4;i++){
      const pod=group(p),rotor=group(pod),c=colors[i]
      disc(rotor,navy,0,0,0,2.14,.33,2.05,64)
      disc(rotor,c,0,.17,0,2.08,.11,2.16,64)
      ring(rotor,0x79eeff,0,-.09,0,2.13,.026)
      for(let k=0;k<6;k++)ring(rotor,k%2?0x242964:ivory,0,.23,0,.52+k*.23,.015)
      disc(rotor,iron,0,.25,0,.56,.095,.61,12)
      disc(rotor,ochre,0,.32,0,.34,.078,.36,12)
      for(let k=0;k<44;k++){
        const a=k*tau/44
        box(rotor,k%4?steel:ivory,1.89*sin(a),.232,1.89*cos(a),.049,.038,.18).rotation.y=a
        box(rotor,[ochre,0x2c99d9,0x64fcda,ivory][(k+i)%4],2.13*sin(a),.04,2.13*cos(a),.16,.095,.042).rotation.y=a
      }
      batch(rotor)
      box(pod,navy,0,.02,2.14,1.68,.52,.18)
      box(pod,c,0,.02,2.24,1.59,.45,.04)
      batch(pod)
      const write=placard(pod,0,.02,2.27,1.47,.39)
      layers.push({pod,rotor,write})
    }
    const head=group(p)
    box(head,red,-2.41,0,1.14,.27,.29,2.55)
    box(head,ochre,-1.94,0,2.39,1.49,.55,.38)
    box(head,ochre,-1.08,0,2.39,.36,.36,.3).rotation.z=PI/4
    placard(head,-1.94,0,2.59,1.25,.42)('PIN','#132143','#ffc32f')
    return {width:10.4,rise:5.8,draw(t,pct,drop,labels,pin,read){
      const gap=.61+.64*pct

      layers.forEach(({pod,rotor,write},i)=>{
        pod.position.y=-1.74+i*gap+(i===3?(1-drop)*2.2:0)
        pod.position.z=i===pin?read*.8:0
        rotor.rotation.y=t*(i%2?-.34:.23)+i*3+pct*1.85
        write('V'+labels[i],i===pin?'#ffd25c':'#ffffff')
      })
      head.position.y=layers[pin].pod.position.y;head.position.z=read*.8
    }}
  }
  function factory(p){
    const base=group(p),load=group(p),arm=group(p),belt=group(p),wheels=[],jaws=[]
    box(base,iron,0,-2.05,0,9.05,.52,2.64)
    box(base,sea,0,-1.83,0,9.22,.16,2.73)
    for(const s of [-1,1]){
      const x=3.61*s
      for(const z of [-1,.92]){
        box(base,navy,x,-2.36,z,.9,.28,.74)
        box(base,ochre,x,-2.23,z,1,.16,.85)
      }
      for(const offset of [-.38,.38])box(base,sea,x+offset,.16,-.95,.21,4.06,.38)
      for(let k=0;k<6;k++){
        rod(base,steel,[x+(k%2?.36:-.36),-1.74+k*.65,-.95],[x+(k%2?-.36:.36),-1.09+k*.65,-.95],.085)
      }
      box(base,iron,x,2.05,-.89,1.31,.64,.96)
      box(base,ochre,x,2.39,-.89,1.38,.14,1.02)
      disc(base,iron,x,2.56,-.89,.21,.21)
      disc(base,red,x,2.76,-.89,.16,.23,.185)
      for(let j=0;j<3;j++)box(base,ivory,x-.34+j*.34,2.08,-.38,.14,.28,.06).rotation.z=-.38
    }
    box(base,sea,0,2,-.9,6.28,.46,.46)
    box(base,steel,0,1.77,-.64,6.4,.16,.12)
    for(let j=0;j<24;j++)box(base,iron,-2.96+j*.255,2,-.64,.117,.22,.06)
    box(base,iron,0,2.56,-.24,3.35,.92,1.91)
    box(base,ochre,0,3.06,-.24,3.51,.16,2.05)
    box(base,navy,0,-1.29,0,8.62,.72,1.99)
    for(let j=0;j<13;j++){
      const x=-3.96+j*.66
      disc(base,steel,x,-.96,0,.31,2,.31,16).rotation.x=PI/2
      const wheel=group(belt,x,-1.26,1.08)
      for(const [z,r,c] of [[0,.322,iron],[.07,.267,ochre],[.15,.112,iron]]){
        disc(wheel,c,0,0,z,r,.11,r,12).rotation.x=PI/2
      }
      for(let i=0;i<5;i++)box(wheel,iron,.19*cos(i*tau/5),.19*sin(i*tau/5),.13,.067,.067,.026)
      batch(wheel);wheels.push(wheel)
    }
    box(base,red,0,-1.72,1.22,8.8,.12,.17)
    for(let i=0;i<30;i++)box(base,ochre,i*.294-4.28,-2,1.33,.124,.28,.05).rotation.z=-.46
    box(load,0xd98734,0,0,0,1.53,1.35,1.32)
    box(load,0xffb74e,0,.49,0,1.61,.38,1.4)
    for(const x of [-.55,.55])box(load,ivory,x,0,0,.125,1.4,1.43)
    box(arm,steel,0,.69,0,.33,1.47,.35)
    box(arm,iron,0,0,0,.87,.41,.63)
    disc(arm,ochre,0,0,.33,.32,.13).rotation.x=PI/2
    disc(arm,iron,0,0,.41,.13,.08, .13,6).rotation.x=PI/2
    for(const s of [-1,1]){
      const jaw=group(arm,s*.3,0,0)
      box(jaw,ochre,s*.36,-.23,0,.96,.22,.39).rotation.z=-s*.58
      box(jaw,ochre,s*.69,-.65,0,.23,.68,.39)
      box(jaw,iron,s*.6,-1,0,.36,.28,.46)
      batch(jaw);jaws.push(jaw)
    }
    ;[base,load,arm].forEach(batch)
    const sign=placard(base,0,2.56,.73,3.12,.75)
    const tag=placard(load,0,-.08,.672,.93,.46)
    return {width:11.5,rise:4.2,draw(t,x,lift,state,num){
      const dx=(x-300)*.015,up=lift*.016
      load.position.set(dx,.043+up,0)
      arm.position.y=1.02+Math.min(.89,up+Math.abs(dx)*.64)
      const opened=state==='OFFLINE'||Math.abs(dx)>.06||up<.07
      jaws.forEach((jaw,i)=>jaw.rotation.z=(i?1:-1)*(opened?.57:.04))
      wheels.forEach(w=>w.rotation.z=-dx*3.1)
      sign(state,['OFFLINE','REJECTED'].includes(state)?'#ff6749':'#70ffbb')
      tag('#'+String(num).padStart(2,'0'),'#122d40','#fff0bf')
    }}
  }
  function orchard(p){
    const trees=[],fruit=[],falls=[],posts=[],mail=group(p),route=group(p),fault=group(p)
    let seed=98
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    const gem=(o,c,x,y,z,r)=>mesh(o,new T.DodecahedronGeometry(r,0),c,x,y,z)
    function citrus(o,x,y,z,c){
      const f=group(o,x,y,z)
      mesh(f,new T.SphereGeometry(.203,12,9),c)
      box(f,ivory,-.054,.08,.173,.058,.056,.024)
      gem(f,0x9bda34,.086,.217,0,.106).scale.set(1.35,.57,.84)
      batch(f)
      return f
    }
    for(const side of [-1,1]){
      const tree=group(p,side*2.91,-.76,0)
      trees.push(tree)
      disc(tree,0x604037,0,-.68,0,1.96,1.18,.78,12)
      disc(tree,0x22714c,0,-.16,0,2.02,.33,1.91,12)
      disc(tree,0x8ec53a,0,.01,0,1.98,.12,2.04,12)
      for(let i=0;i<17;i++){
        const a=tau*i/17
        gem(tree,i%2?0x784b34:0xa2633b,1.41*cos(a),-.61-rnd()*.16,1.41*sin(a),.32+rnd()*.18).scale.y=1.37
        if(i%3!==0){
          const x=1.51*cos(a),z=1.51*sin(a)
          gem(tree,0x32934e,x,.18,z,.24)
          for(let j=0;j<3;j++)gem(tree,j%2?ivory:ochre,x+rnd()*.3-.15,.34+rnd()*.1,z+rnd()*.3-.15,.068)
        }
      }
      for(let i=0;i<3;i++){
        const x=side*(.64+i*.16),z=1.68-i*.06
        box(tree,0x46d8ed,x,.09,z-.62,.172,.052,1.56)
        const fall=box(p,i===1?0xc3ffff:0x41d5f0,0,0,0,.16,1,.137)
        falls.push({fall,tree,x,z,i})
      }
      disc(tree,0x7b381d,0,.91,0,.174,1.81,.37,9)
      for(let i=0;i<6;i++){
        const a=i*tau/6
        rod(tree,0x844020,[0,.57,0],[cos(a)*.88,1.66,sin(a)*.88],.122)
        rod(tree,0x844020,[0,.42,0],[cos(a)*.67,.085,sin(a)*.67],.105)
      }
      for(let j=0;j<3;j++){
        for(let i=0;i<10;i++){
          const a=i*.628+j*.31,r=1-j*.31
          const o=gem(tree,[0x057649,0x098a48,0x26a945,0x5bbc34][j+(i%2)],cos(a)*r,1.81+j*.61+rnd()*.26,sin(a)*r,.69-j*.048)
          o.rotation.y=a
        }
      }
      for(let i=0;i<34;i++){
        const a=rnd()*tau,r=1.45*rnd()
        gem(tree,0xb3df45,cos(a)*r,3.64-r*.76,sin(a)*r,.09).scale.set(1.55,.67,.9)
      }
      citrus(tree,-.86,2.16,1.34,ochre);citrus(tree,.42,2.63,1.29,ochre)
      fruit.push([[-.36,3.24,.91],[1.11,2.11,1.1],[-.44,1.73,1.5],[-.73,2.73,1.12],[.58,1.83,1.53],[.01,2.2,1.64]].map(([x,y,z],i)=>citrus(tree,x,y,z,i%2?red:ochre)))
      batch(tree)
      posts.push(placard(tree,0,-.46,1.98,1.88,.56))
    }
    const arc=u=>[5.76*(u-.5),.48+2.3*sin(PI*u),1.88]
    for(let i=0;i<=40;i++)gem(route,i%2?ivory:iron,...arc(i/40),.046)
    batch(route)
    box(mail,ivory,0,0,0,.67,.45,.13)
    for(const s of [-1,1]){
      rod(mail,red,[s*.32,.2,.08],[0,-.048,.08],.029)
      box(fault,red,0,0,0,.16,.99,.16).rotation.z=s*.79
    }
    fault.position.set(...arc(.5))
    let cutAt=0,old=false
    return {width:11.35,rise:4.85,draw(t,sets,cut,gap){
      if(old!==cut){old=cut;cutAt=t}
      const amount=paused()?1:Math.min(1,(t-cutAt)*2)
      route.visible=mail.visible=!cut;fault.visible=cut
      mail.position.set(...arc(.5+.49*sin(1.7*t)))
      mail.rotation.z=.52*cos(.8*t)
      trees.forEach((tree,i)=>{
        const drift=paused()?0:.084*sin(1.9*t+i*3)
        tree.position.y=-.76+drift-gap*.52
        tree.position.x=(i?1:-1)*(2.71+gap*.72+.31*(cut?amount:1-amount))
        tree.rotation.y=(i?1:-1)*.105
        posts[i]((i?'B ':'A ')+(sets[i].length+2),cut?'#ffd064':'#7affcf')
        fruit[i].forEach((f,k)=>{
          const target=sets[i].includes(k)?1:0
          f.scale.setScalar(paused()?target:f.scale.x+(target-f.scale.x)*.31)
        })
      })
      for(const {tree,fall,x,z,i} of falls){
        const h=1.36+.29*sin(t*4+i*2)
        fall.scale.y=h
        fall.position.set(tree.position.x+x*cos(tree.rotation.y)+z*sin(tree.rotation.y),tree.position.y+.095-h*.5,z*cos(tree.rotation.y)-x*sin(tree.rotation.y))
      }
    }}
  }
  return mount
})();
