(function gallery(){
  const $ = s => document.querySelector(s)
  const paused = () => document.documentElement.classList.contains('paused')
  const work = $('#work'), strip = $('#strip'), garden = $('.network')
  const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('')
  const group = (x,y,svg,attr='') => `<g transform="translate(${x} ${y})" ${attr}>${svg}</g>`
  const rect = (x,y,w,h,r,color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`
  const circle = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  const path = (d,fill,stroke='none',w=1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
  const line = (d,c,w) => path(d,'none',c,w)
  const ink='#153451',cream='#fff4cf',gold='#ffc342',red='#ed4926',mint='#58ebbf'
  const label = (x,y,t,c=cream,size=17) => `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="middle" font-weight="700">${t}</text>`
  const sky = (color) => repeat(6,i=>group(35+i*103,58+(i*71)%140,
    `<g opacity=".48">${circle(0,0,15,color)+circle(20,-9,24,color)+rect(-22,-7,78,22,11,color)}</g>`,'class="vapor"'))
  const stars=repeat(48,i=>group((i*147)%596,18+(i*i*31)%309,
    i%6?circle(0,0,i%3+1,cream):path('M0-9L2-2 8 0 2 2 0 9-2 2-8 0-2-2Z',gold),'class="spark"'))
  const screw = circle(0,0,5,ink)+circle(0,-1,4,cream)+line('M-2 1l4-4',ink,2)
  const clamp = n => Math.min(1,Math.max(0,n))
  const ease = n => clamp(n)**2*(3-2*clamp(n))
  const tracks=[]
  function scene(id,title,bg,art,controls,right=false){
    const link=$('#'+id)
    if(!link) return
    const row=document.createElement('div')
    row.className='exhibit installation'+(right?' reverse':'')
    row.id='show-'+id
    row.innerHTML=`<figure style="background:${bg}" aria-label="${title}">
      <svg viewBox="0 0 600 365" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${art}</svg>
      <div class="controlRack">${controls}</div><output aria-live="polite"></output></figure>`
    row.append(link)
    work.append(row)
    const find=s=>row.querySelector(s)
    const output=find('output')
    const say=t=>{if(output.textContent!==t)output.textContent=t}
    const set=(s,x,y,r=0,k=1)=>find(s).setAttribute('transform',`translate(${x} ${y}) rotate(${r}) scale(${k})`)
    const entrance=fn=>tracks.push([find('figure'),fn])
    const burst=(x,y)=>spray(find('svg'),x,y)
    return {find,set,say,entrance,burst}
  }
  function spray(svg,x,y){
    if(paused())return
    for(let i=0;i<36;i++){
      const dot=document.createElementNS(svg.namespaceURI,'rect')
      const a=i*2.4,d=48+i*3.8
      dot.setAttribute('width',5+i%7)
      dot.setAttribute('height',6+i%5)
      dot.setAttribute('fill',[mint,gold,cream,red][i%4])
      dot.style.transformOrigin=x+'px '+y+'px'
      dot.setAttribute('x',x);dot.setAttribute('y',y)
      dot.classList.add('shard');svg.append(dot)
      dot.animate([{}, {transform:`translate(${d*Math.sin(a)}px,${d*Math.cos(a)-36}px) rotate(${i*37}deg) scale(.1)`,opacity:0}],
        {duration:550+i*11,easing:'cubic-bezier(.14,.67,.34,1)'}).onfinish=()=>dot.remove()
    }
  }
  function tween(duration,draw,done=()=>{}){
    const start=performance.now()
    let frame
    function run(now){
      const p=paused()?1:clamp((now-start)/duration)
      draw(p)
      if(p<1) frame=requestAnimationFrame(run)
      else done()
    }
    run(start)
    return ()=>cancelAnimationFrame(frame)
  }
  const sliderControl=(name,max)=>`<input type="range" min="0" max="${max}" aria-label="${name}">`
  const button=(name)=>`<button type="button">${name}</button>`
  // Flight recorder. Both paths share the same initial calls.
  function recorder(){
    const plane=c=>path('M-42-22H-31L-19-5 27-9Q46-5 39 5L-32 9Z',c,ink,3)+
      path('M-14-6L-26-31H-11L16-5M-14 4L-26 29H-11L16 4',c,ink,3)+
      line('M-16-25l10 17M-16 23l10-15',cream,5)+circle(17,-3,8,ink)+circle(19,-5,4,'#89e0ff')+
      line('M43-18V18',cream,4)+circle(43,0,5,gold)
    // Bathymetric contours are deterministic so the same route can be replayed.
    function coast(x,y,r){
      return group(x,y,repeat(16,j=>{
        const d=repeat(100,i=>{
          const a=i*Math.PI/50
          const radius=r*(1.5-j*.073+.11*Math.sin(5*a+j*.12)+.07*Math.cos(11*a)+.04*Math.sin(23*a))
          return (i?'L':'M')+(radius*Math.cos(a)*1.32).toFixed(1)+' '+(radius*Math.sin(a)).toFixed(1)
        })
        return path(d+'Z',j===6?'#15495a':j===10?'#155760':'none',j===6?'#61cbb0':'#27717a',j===6?2:.85)
      }))
    }
    const base=coast(8,2,104)+coast(104,368,87)+coast(590,167,69)+
      repeat(17,i=>line(`M${i*40} 0v365M0 ${i*40}h600`,'#80c8cc30',1))+
      repeat(4,i=>`<circle cx="264" cy="181" r="${50+i*53}" fill="none" stroke="#98e9ed" opacity=".31"/>`)+
      repeat(72,i=>`<g transform="translate(264 181) rotate(${5*i})">${line('M0-151v'+(i%3?5:13),'#83c4bc',i%3?1:2)}</g>`)+
      label(264,21,'N',cream,14)+label(264,354,'S',cream,14)+
      group(264,181,path('M0 0L175-119A213 213 0 0 1 213 0Z','#80ffe928')+line('M0 0H211','#6bf6c0',2),'class="sweep"')+
      group(0,0,'','class="tracks"')+
      group(0,0,plane('#22dbc0'),'class="alpha"')+group(0,0,plane('#ff6b24'),'class="beta"')
    const {find,set,say,entrance,burst}=scene('agent-trace-workbench','Compare two agent runs','linear-gradient(145deg,#0c2237,#103754)',base,sliderControl('Replay both runs',100)+button('Replay')+button('Next case'))
    const range=find('input')
    const cases=[
      ['Read','Plan','Search','Edit','One agent edits before searching.'],
      ['Open','Query','Cache','API','Same query, different data sources.'],
      ['Read','Test','Retry','Stop','Only one run retries a failed test.']
    ]
    let manual=false,cancel,split=false,index=0,legs
    function chart(){
      const [a,b,c,d]=cases[index]
      find('.tracks').innerHTML=[75,287].map((y,i)=>{
        const route=`M66 181H265C360 181 352 ${y} 511 ${y}`
        return `<path d="${route}" stroke="#aacce0" fill="none" stroke-width="3" stroke-dasharray="6 10"/>
          <path class="course${i}" d="${route}" stroke="${i?gold:mint}" fill="none" stroke-width="5" pathLength="1"/>`+
          rect(426,i?314:11,159,38,19,'#071d30')+label(505,i?340:37,(i?'B  /  '+d:'A  /  '+c),i?gold:mint,21)
      }).join('')+[66,161,265].map((x,i)=>circle(x,181,10,cream)+circle(x,181,5,ink)+rect(x-37,205,74,32,15,'#091e32')+label(x,227,[a,b,'Fork'][i])).join('')
      legs=[0,1].map(i=>{
        const route=find('.course'+i)
        return {route,len:route.getTotalLength()}
      })
    }
    function draw(p){
      range.value=Math.round(p*100)
      legs.forEach(({route,len},i)=>{
        const at=route.getPointAtLength(len*p),next=route.getPointAtLength(len*p+2)
        route.style.strokeDasharray=p+' 1'
        set(i?'.beta':'.alpha',at.x,at.y+(i?1:-1)*32*(1-ease((p-.50)*4)),Math.atan2(next.y-at.y,next.x-at.x)*57.3)
      })
      const fork=p*legs[0].len>199
      if(fork&&!split&&manual)burst(265,181)
      split=fork
      say(fork?'Call 3 · '+cases[index][4]:p*legs[0].len>95?'Call 2 · Both choose '+cases[index][1]+'.':'Call 1 · Both start with '+cases[index][0]+'.')
    }
    chart()
    entrance(p=>{if(!manual)draw(paused()?.87:ease(p*1.43))})
    range.oninput=()=>{manual=true;cancel?.();draw(range.value/100)}
    function replay(){manual=true;cancel?.();cancel=tween(2500,draw)}
    find('button').onclick=replay
    find('button:last-child').onclick=()=>{index=(index+1)%cases.length;chart();replay()}
  }
  function bridge(){
    const pier=path('M-18 0H18L35 122H-35Z','#994438')+rect(-25,-4,50,18,4,ink)+
      path('M-14 16H5L12 109H-27Z','#e87b49')+repeat(4,i=>rect(-18-i*2,29+i*21,34+i*4,4,1,'#792f2c'))
    const rail='M70 232L147 130H453L530 232H70L147 130 224 232 300 130 376 232 453 130'
    const car=rect(-49,-52,98,47,7,ink)+rect(-46,-49,92,31,5,red)+
      rect(-42,-45,45,12,3,'#fc8760')+rect(-45,-15,90,7,2,gold)+
      label(0,-25,'12 kN')+[-30,30].map(x=>circle(x,0,12,ink)+circle(x,0,6,cream)).join('')+
      path('M-5-104H5V-76H16L0-57-16-76H-5Z',red,ink,3)
    const art=circle(409,96,72,'#ffe783')+sky('#fffaf1')+
      path('M0 219L111 96 181 205 265 140 369 235 512 110 600 193V360H0Z','#b08683')+
      path('M65 147L111 96 141 143 111 130 93 148 90 132ZM476 142L512 110 547 143 516 134 504 146Z',cream)+
      path('M0 195Q80 116 210 280Q475 266 600 183V365H0Z','#408586')+
      rect(0,301,600,65,0,'#218098')+repeat(26,i=>rect((i*87)%580,310+i*i%52,12+i%24,3,2,'#8dddd8'))+
      group(70,231,pier)+group(530,231,pier)+
      group(0,0,line(rail,ink,15)+line(rail,'#e84c21',10)+line(rail,'#ff9752',3)+
      repeat(7,i=>group(70+460*i/6,i%2?130:232,screw)),'class="truss"')+
      rect(35,222,530,16,5,ink)+rect(35,221,530,5,2,gold)+
      group(0,0,car,'class="truck"')+
      `<path class="moment" fill="#ffdc55bf" stroke="${cream}" stroke-width="3"/>`+
      rect(183,305,234,46,23,ink)+`<text class="reading" x="300" y="335" text-anchor="middle" fill="${cream}" font-weight="bold" font-size="22"/>`
    const {set,say,find,entrance}=scene('engineer-mcp','Move the truck or turn the steel beam','linear-gradient(#ffbd80,#ffe6af)',art,sliderControl('Truck position on the 3 metre span',100)+button('Turn beam'),true)
    const model=window.miniatures?.(find('svg'),'bridge')
    const range=find('input'),flip=find('button'),fig=find('figure')
    const gauge=document.createElement('div')
    gauge.className='gauge';find('svg').after(gauge)
    flip.className='beamTurn'
    let manual=false,side=false,position=.5,drag
    const L=3000,P=20000,E=210000
    const strong=(150*300**3-142*276**3)/12
    const weak=(24*150**3+276*8**3)/12
    function draw(p){
      position=p
      const a=L*p,b=L-a,I=side?weak:strong
      const moment=P*a*b/L,stress=moment*(side?75:150)/I
      const delta=P*a*a*b*b/(3*E*I*L)
      const m=moment/1e6,sag=delta*.046
      model?.(p,manual?0:1-ease(p*2.7),20,.046*P*L**3/(48*E*I))
      set('.truck',70+460*p,210+sag*44)
      set('.truss',0,manual?0:-114*(1-ease(p*2.7)))
      find('.moment').setAttribute('d',`M70 244L${70+460*p} ${244+m*3}L530 244Z`)
      gauge.textContent=`${delta.toFixed(3)} mm ↓  ·  ${stress.toFixed(1)} MPa`
      range.value=p*100
      range.setAttribute('aria-valuetext',(a/1000).toFixed(2)+' metres')
      find('.reading').textContent=`M = ${m.toFixed(2)} kN·m`
      find('.truck text').textContent='20 kN'
      fig.dataset.calculation=`P = 20 kN = 20,000 N · L = 3,000 mm · a = ${a.toFixed(0)} mm · b = ${b.toFixed(0)} mm\nI = ${Math.round(I).toLocaleString('en-US')} mm⁴ · E = 210,000 MPa\nM = Pab/L = ${m.toFixed(3)} kN·m\nσ = Mc/I = ${stress.toFixed(2)} MPa · c = ${side?75:150} mm\nδ = Pa²b²/(3EIL) = ${delta.toFixed(4)} mm\nYield ratio 355/σ = ${stress>0?(355/stress).toFixed(2):'—'}`
      say(side?`Same steel, ${(strong/weak).toFixed(1)}× more flexible. Bend exaggerated 20×.`:'Drag the truck or turn the beam. Bend exaggerated 20×.')
    }
    entrance(p=>{if(!manual)draw(paused()?.5:ease(p))})
    range.oninput=()=>{manual=true;draw(range.value/100)}
    flip.onclick=()=>{
      manual=true;side=!side
      flip.setAttribute('aria-pressed',String(side))
      flip.textContent=side?'Stand upright':'Turn beam'
      draw(position)
    }
    const locate=e=>{
      const r=(find('canvas')||find('svg')).getBoundingClientRect()
      return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]
    }
    fig.addEventListener('pointerdown',e=>{
      if(e.button||drag!=null||e.target.closest('button,input'))return
      const [x,y]=locate(e)
      if(y<.18||y>.71||x<.1||x>.9)return
      manual=true;drag=e.pointerId;fig.setPointerCapture(drag);draw(clamp((x-.21)/.58))
    })
    fig.addEventListener('pointermove',e=>{if(drag===e.pointerId)draw(clamp((locate(e)[0]-.21)/.58))})
    fig.addEventListener('lostpointercapture',()=>drag=null)
  }
  // Keep a pinned version visible as new writes land.
  function archive(){
    const disk=(i,c)=>group(0,0,
      `<ellipse cy="18" rx="172" ry="45" fill="${ink}"/>`+rect(-172,0,344,18,0,ink)+
      `<ellipse rx="172" ry="45" fill="${c}" stroke="${ink}" stroke-width="4"/>
       <ellipse cy="-3" rx="149" ry="34" fill="none" stroke="${cream}" stroke-width="3"/>
       <ellipse cy="-3" rx="98" ry="24" fill="#122c4a50"/>`+
      repeat(9,j=>rect(-70+j*17,46-Math.abs(4-j)**2*.29,10,7,2,j%3?mint:gold))+
      `<text class="version" text-anchor="middle" y="10" fill="${cream}" font-size="20" font-weight="bold"/>`,'class="platter"')
    const art=stars+
      `<ellipse cx="300" cy="311" rx="208" ry="40" fill="#10113188"/>`+
      [94,506].map(x=>group(x,38,rect(-12,0,24,265,9,ink)+rect(-8,4,7,253,3,'#8cbdff')+
        repeat(9,i=>rect(-15,19+i*26,30,8,2,ink))+circle(0,0,15,ink)+circle(0,-1,9,gold))).join('')+
      ['#435ccd','#6774e9','#a289fa','#f86638'].map((c,i)=>disk(i,c)).join('')+
      group(0,0,path('M-28 0H22L48 18 22 36H-28Z',gold,ink,3)+label(2,24,'PIN',ink),'class="pin"')
    const {find,set,say,entrance,burst}=scene('cinderstore','Pin and read a snapshot','linear-gradient(#201d4c,#62429c 58%,#8c4574)',art,
      button('Write value')+button('Pin snapshot')+button('Read pin'))
    const model=window.miniatures?.(find('svg'),'archive')
    const disks=[...find('svg').querySelectorAll('.platter')]
    const [write,pin,read]=find('.controlRack').children
    const fig=find('figure')
    const lamp=document.createElement('button')
    lamp.className='power';lamp.textContent='⏻'
    lamp.title='Cut power to the demo drive'
    lamp.setAttribute('aria-label',lamp.title)
    fig.append(lamp)
    let version=4n,snapshot=3n,manual=false,cancel,pending=null,held=false,timer,repeatCount=0,ignoreClick=false,offline=false
    const compact=n=>n>99999n?'…'+String(n).slice(-4):String(n)
    function draw(p,drop=1,read=0){
      const current=pending??version
      const slot=Number(3n-(current-snapshot>3n?3n:current-snapshot))
      const ids=[0n,1n,2n,3n].map(i=>i===0n&&slot===0?snapshot:current-3n+i)
      const labels=ids.map(compact)
      model?.(p,drop,labels,slot,read)
      disks.forEach((disk,i)=>{
        const y=300-i*(19+60*p)-(i===3?150*(1-drop):0)
        disk.setAttribute('transform',`translate(300 ${y})`)
        disk.querySelector('text').textContent='v'+labels[i]
      })
      set('.pin',108,284-slot*(19+60*p))
    }
    entrance(p=>{if(!manual)draw(paused()?1:ease(p*1.85))})
    const status=()=>`Live v${version} · pinned v${snapshot}`
    function commit(){
      if(pending===null)return
      const rollover=version<10000n&&pending>=10000n
      version=pending;pending=null
      fig.classList.remove('saving')
      draw(1)
      say(status()+(rollover?' · Five digits! The pin survived.':' · Old unpinned data compacted.'))
      if(rollover||!held)burst(300,64)
    }
    function save(count=1n){
      if(offline)return
      manual=true;cancel?.();commit()
      pending=version+count
      fig.classList.add('saving')
      say(`Writing v${pending} · Cut power before sync to test recovery.`)
      // Keep the power-loss window available even with motion paused.
      const duration=held?155:1100
      if(paused()){
        draw(1)
        const sync=setTimeout(commit,duration)
        cancel=()=>clearTimeout(sync)
      }else cancel=tween(duration,t=>draw(1,ease(t)),commit)
    }
    function release(){
      clearTimeout(timer);held=false
    }
    write.onpointerdown=e=>{
      if(e.button||offline)return
      write.setPointerCapture(e.pointerId)
      ignoreClick=false;repeatCount=0
      function batch(){
        held=true;ignoreClick=true
        const count=[1n,10n,100n,1000n][Math.min(3,repeatCount++)]
        const current=pending??version
        save(current<9999n&&current+count>9999n?9999n-current:current===9999n?1n:count)
        if(pending===10000n||version===10000n){release();return}
        timer=setTimeout(batch,205)
      }
      timer=setTimeout(batch,460)
    }
    write.onlostpointercapture=release
    write.onpointercancel=release
    write.onclick=e=>{if(!ignoreClick||!e.detail)save();ignoreClick=false}
    write.onkeydown=e=>{
      if(e.shiftKey&&e.key==='Enter'){e.preventDefault();const n=pending??version;save(n<10000n?10000n-n:10000n)}
    }
    write.title='Hold for a burst of writes, or press Shift + Enter'
    write.setAttribute('aria-keyshortcuts','Shift+Enter')
    pin.onclick=()=>{
      manual=true;cancel?.();commit();snapshot=version;draw(1)
      say(status()+' · Write again to move the live value.');burst(135,63)
    }
    read.onclick=()=>{
      manual=true;cancel?.();commit();cancel=tween(1050,p=>draw(1,1,Math.sin(p*Math.PI)))
      say(`Snapshot reads v${snapshot}. ${snapshot===version?'Write a new value, then read again.':'Live reads return v'+version+'.'}`)
      burst(270,300-Number(version-snapshot<3n?3n-version+snapshot:0n)*79)
    }
    lamp.onclick=()=>{
      release();manual=true;cancel?.()
      offline=!offline
      fig.classList.toggle('offline',offline)
      lamp.title=offline?'Restart the demo drive':'Cut power to the demo drive'
      lamp.setAttribute('aria-label',lamp.title)
      write.disabled=pin.disabled=read.disabled=offline
      if(offline){
        const lost=pending
        pending=null;fig.classList.remove('saving');draw(1)
        say(lost===null?'Power lost after sync. Restart to check the log.':`Power lost before sync. v${lost} was never acknowledged.`)
      }else{
        cancel=tween(930,t=>draw(ease(t)))
        say(`Log replayed. ${status()}.`)
      }
    }
    say(status()+' · Hold Write value to fill the drive.')
  }
  function conveyor(){
    const gear=repeat(10,i=>`<g transform="rotate(${36*i})">${rect(-7,-38,14,20,3,ink)}</g>`)+circle(0,0,30,ink)+circle(0,0,23,gold)+
      repeat(5,i=>circle(15*Math.sin(i*1.257),15*Math.cos(i*1.257),5,ink))+screw
    const gantry=rect(0,0,42,226,6,ink)+rect(6,0,30,226,3,'#267580')+repeat(6,i=>group(21,20+36*i,screw))
    const art=sky(cream)+path('M0 313V184L80 138V184L160 138V217H414V186L512 138V183L600 143V331Z','#ee8662')+
      repeat(12,i=>rect(i*52,221,27,55,4,'#ffc570'))+group(150,55,gantry)+group(408,55,gantry)+
      rect(126,28,348,56,12,ink)+rect(136,36,328,34,6,'#2c8991')+repeat(13,i=>rect(148+i*24,42,10,20,3,ink))+
`<rect x="205" y="14" width="190" height="65" fill="#153451" rx="12"/><text x="300" y="55" class="state" fill="${mint}" font-size="23" font-weight="bold" text-anchor="middle"/>`+
      rect(18,258,564,78,39,ink)+rect(26,266,548,62,31,'#369599')+
      repeat(7,i=>group(66+i*78,297,`<g class="wheel">${gear}</g>`))+
      group(0,0,rect(-47,-91,94,90,8,ink)+rect(-43,-87,86,80,5,'#e78934')+rect(-43,-87,86,18,4,gold)+
        rect(-10,-87,20,35,1,cream)+rect(-31,-46,62,28,4,cream)+label(0,-26,'JOB 01',ink,15),'class="boxJob"')+
      group(0,0,rect(-10,-145,20,145,8,ink)+rect(-5,-145,7,138,2,'#9fd3da')+
        line('M-51 55L-65 31-37 0H37L65 31 51 55',ink,18)+line('M-51 55L-65 31-37 0H37L65 31 51 55',gold,10)+
        circle(0,0,25,ink)+circle(0,0,17,red)+screw,'class="claw"')
    const {find,set,say,entrance,burst}=scene('local-first-job-queue','Recover a parcel after a worker failure','linear-gradient(#ff9b86,#ffdda9)',art,button('Stop worker'),true)
    const model=window.miniatures?.(find('svg'),'factory')
    let num=1
    const action=find('button')
    const stale=document.createElement('button')
    stale.hidden=true;stale.textContent='Return old worker'
    action.after(stale)
    stale.onclick=()=>{
      draw(522,0,'REJECTED')
      say('Worker A returned with token 1. Token 2 already finished the job. No second delivery.')
      if(!paused())find('figure').animate([{translate:'0'},{translate:'-6px'},{translate:'5px'},{translate:'0'}],{duration:245})
    }
    find('svg').append(find('.state').previousElementSibling,find('.state'))
    let manual=false,stage=0
    function draw(x,lift,state){
      model?.(x,lift,state,num)
      find('.boxJob text').textContent='JOB '+String(num).padStart(2,'0')
      set('.boxJob',x,258-lift)
      set('.claw',300,Math.max(85,155-lift-Math.min(70,Math.abs(300-x))))
      find('.state').textContent=state
      find('.state').setAttribute('fill',state==='OFFLINE'?'#ff9276':mint)
      find('svg').querySelectorAll('.wheel').forEach(w=>w.setAttribute('transform',`rotate(${x*1.8})`))
    }
    entrance(p=>{if(!manual)draw(78+222*ease(p*2.7),49*ease((p-.33)*5),'RUNNING')})
    say('Stop the worker mid-lift. Can you save the parcel?')
    action.onclick=()=>{
      manual=true
      action.disabled=true;stale.hidden=true
      const next=(text,msg)=>{action.textContent=text;say(msg);action.disabled=false;stage=(stage+1)%3}
      if(stage===0){
        burst(300,143)
        tween(600,p=>draw(300,50*(1-ease(p*1.6))+12*Math.abs(Math.sin(p*10))*(1-p),'OFFLINE'),
          ()=>next('Retry job','Worker A lost its lease. Retry with worker B.'))
      }else if(stage===1){
        tween(1350,p=>draw(300+222*ease((p-.49)*2),54*Math.sin(Math.PI*clamp(p*2)),'RETRYING'),()=>{
          draw(522,0,'DELIVERED');burst(515,186)
          stale.hidden=false;next('Run again','Worker B delivered the parcel. What if A comes back?')
        })
      }else {num++;tween(850,p=>draw(78+222*ease(p*1.5),49*ease((p-.66)*3),'RUNNING'),()=>next('Stop worker','Stop the worker mid-lift. Can you save the parcel?'))}
    }
  }
  const orchard=garden.closest('.exhibit')
  recorder()
  bridge()
  work.append(strip,orchard)
  archive()
  conveyor()
  // Direct interaction mirrors the keyboard controls.
  function explore(figure,act){
    figure.addEventListener('click',e=>{
      if(e.target.closest('button,input'))return
      const art=figure.querySelector('canvas')||figure.querySelector('svg')
      const r=art.getBoundingClientRect()
      const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
      if(x>=0&&y>=0&&x<=1&&y<=1)act(x,y)
    })
  }
  explore(garden,(x,y)=>{
    if(y>.8)return
    if(Math.abs(x-.5)<.095)$('#linkToggle').click()
    else garden.querySelectorAll('[data-side]')[x>.5?1:0].click()
  })
  explore($('#show-agent-trace-workbench figure'),(x,y)=>{
    const controls=$('#show-agent-trace-workbench .controlRack')
    controls.querySelectorAll('button')[x>.64?1:0].click()
  })
  explore($('#show-local-first-job-queue figure'),()=>$('#show-local-first-job-queue .controlRack button').click())
  explore($('#show-cinderstore figure'),(x,y)=>{
    if(y>.075&&y<.92)$('#show-cinderstore .controlRack button:last-child').click()
  })
  // The same control that drives each scene also updates its field note.
  const notes={
    'agent-trace-workbench':['How the replay works','An extra call in one run can make every later step look wrong. The workbench matches calls by identity, so one detour stays one detour. The flights here are sample traces.',()=>$('.tracks')?.parentElement.parentElement.querySelector('output').textContent],
    'engineer-mcp':['Check the calculation','The project’s example uses a 300 × 150 mm S355 I-beam with 12 mm flanges and an 8 mm web. This demo extends the centered load to any position. Deflection is measured under the truck. Simple supports, small elastic bends, no self-weight or twisting.',()=>$('#show-engineer-mcp figure').dataset.calculation],
    'dot-matrix-deck':['How a tile fits in 16 bytes','Four shades take two bits per pixel. Each row stores the low bits of eight pixels in the first byte and their high bits in the second. Try painting just the top left pixel with the darkest ink.',()=>$('.tilePanel output').textContent||'8 × 8 pixels × 2 bits = 128 bits'],
    'signal-garden':['Follow the merge','Each new fruit has its own ID. The miniature merges the two sets of IDs, so a fruit that both trees already have only counts once. Cut the link, grow on B, then reconnect.',()=>['A','B'].map((letter,i)=>letter+' · '+(2+crop[i].length)+' fruit').join('    /    ')],
    'cinderstore':['Look inside a snapshot','A write goes into a log before it reaches a sorted table. A snapshot keeps an earlier view readable. This four-slot model keeps the pinned value during compaction. Hold Write value to fast-forward, or press Shift + Enter. The power switch simulates a crash.',()=>$('#show-cinderstore output').textContent],
    'local-first-job-queue':['Why a late result fails','A worker claims a job for a limited time. On retry the queue gives its replacement a new token. Only the current token can mark the job complete. Try bringing the first worker back.',()=>$('#show-local-first-job-queue .state').textContent]
  }
  const directions={
    'agent-trace-workbench':'Turn a failed step into a redacted test case, then replay it across paired experiments.',
    'engineer-mcp':'Show every substitution, unit conversion and warning. Check the same beam in metric and imperial units.',
    'dot-matrix-deck':'Run a set of test ROMs and pinpoint the first instruction where two runs disagree.',
    'signal-garden':'Scrub through a network partition one event at a time and see what each replica knew.',
    'cinderstore':'Crash the database at specific points in a write and compare the recovered keys with the acknowledged ones.',
    'local-first-job-queue':'Trace two workers through a simulated failure and see exactly when the lease changes hands.'
  }
  const readers=[]

  for(const [id,[title,body,value]] of Object.entries(notes)){
    const link=$('#'+id)
    if(!link)continue
    const wrap=document.createElement('div')
    wrap.className='storyText'
    link.before(wrap);wrap.append(link)
    const toggle=document.createElement('button')
    toggle.className='fieldToggle';toggle.textContent=title
    toggle.setAttribute('aria-expanded','false')
    const note=document.createElement('div')
    note.className='fieldBody';note.id=id+'-note';note.hidden=true
    toggle.setAttribute('aria-controls',note.id)
    const live=document.createElement('code')
    const next=document.createElement('p'),plan=document.createElement('a')
    plan.href=link.href+'/blob/HEAD/DIRECTION.md'
    plan.textContent='Development plan ↗'
    next.append('Planned next · '+directions[id]+' ',plan)
    note.append(body,live,next);wrap.append(toggle,note)
    const read=()=>{if(!note.hidden&&live.textContent!==value())live.textContent=value()}
    readers.push(read)
    toggle.onclick=()=>{
      note.hidden=!note.hidden;toggle.setAttribute('aria-expanded',String(!note.hidden));read()
      if(!note.hidden&&!paused())note.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:225})
    }
  }
  const trees=garden.querySelectorAll('svg>g[transform]')
  const grove=window.miniatures?.(garden.querySelector('svg'),'orchard')
  let crop=[[],[]],distance=0
  const redraw=()=>grove?.(crop,garden.classList.contains('cut'),distance)
  garden.addEventListener('harvest',e=>{crop=e.detail;redraw()})
  tracks.push([garden,p=>{
    distance=1-ease(p*2.4)
    redraw()
    trees.forEach((tree,i)=>tree.style.translate=`${(i?1:-1)*75*(1-ease(p*2.4))}px ${55*(1-ease(p*2.4))}px`)
  }])
  garden.querySelector('#linkToggle').addEventListener('click',()=>{
    if(!garden.classList.contains('cut'))[105,395].forEach(x=>spray(garden.querySelector('svg'),x,105))
  })
  const updateNotes=()=>readers.forEach(read=>read())
  const monitor=new MutationObserver(updateNotes)
  work.querySelectorAll('output,#sync,.state,.gauge').forEach(el=>monitor.observe(el,{childList:true,subtree:true,characterData:true}))
  // Each scene plays one entrance. Scroll position never determines its pose.
  for(const [element,update] of tracks){
    const id=element.closest('.exhibit').id
    const endPose=id==='show-engineer-mcp' ? .5 : 1
    update(matchMedia('(prefers-reduced-motion: reduce)').matches?endPose:0)
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting||entry.intersectionRatio<.17)return
      observer.disconnect()
      const [duration,end]=({
        'show-agent-trace-workbench':[2600,.7],
        'show-engineer-mcp':[2100,.5],
        'show-cinderstore':[1350,.55],
        'show-local-first-job-queue':[1700,.54]
      })[id]||[1350,.46]
      tween(duration,p=>update(end*p))
    },{threshold:.18})
    observer.observe(element)
  }
})();
