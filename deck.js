(() => {
  const $=s=>document.querySelector(s);
  const device=$('#deck'), strip=$('#strip'), box=$('#screenBox');
  const paused=()=>document.documentElement.classList.contains('paused');
  const feedback=$('#feedback'), follow=$('#follow'), run=$('#run');
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  let manual=false, playing=false, raf=0, progress=1;
  $('.playBar').hidden=false;
  // One sample per display cell. The same affine transform positions the lid
  // and each cell's starting point, even when the user reverses direction.
  const canvas=$('#pixels'), ctx=canvas.getContext('2d');
  canvas.width=1550;canvas.height=1400;
  ctx.scale(2,2);ctx.translate(77.5,70);
  const cells=[];
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  let seed=371;
  function rand(){return (seed=seed*16807%2147483647)/2147483647}
  const art=$('#console rect[fill="#d8ff72"]').nextElementSibling;

  {
    const tmp=document.createElement('canvas');
    tmp.width=74;tmp.height=55;
    const c=tmp.getContext('2d');
    c.scale(1/3,1/3);
    c.translate(111,96);
    c.fillStyle='#d8ff72';c.fillRect(-111,-96,222,165);
    for(const path of art.querySelectorAll('path')){
      c.fillStyle=path.getAttribute('fill');
      c.fill(new Path2D(path.getAttribute('d')));
    }
    const data=c.getImageData(0,0,74,55).data;
    for(let row=0;row<55;row++)for(let col=0;col<74;col++){
      const k=(row*74+col)*4;
      const x=col*3-109.5,y=row*3-94.5;
      const a=Math.atan2(y+15,x)+rand()*.88-.44;
      const distance=30+rand()**1.35*220;
      const rank=bayer[(row%4)*4+col%4]/16;
      cells.push({x,y,dx:Math.cos(a)*distance,dy:Math.sin(a)*distance*.77,
        delay:.06+rank*.32+rand()*.09, color:'rgb('+data[k]+','+data[k+1]+','+data[k+2]+')',
        size:1+rand()*4.6, twist:(rand()-.5)*1.8});
    }
  }
  window.disperse=gap=>{
    progress=gap;
    $('#phase').textContent=playing?'Sky Run':gap<.2?'Assembled':gap<.78?'Pixel burst':'Exploded view';
    ctx.clearRect(-78,-71,777,702);
    const phase=Math.sin(Math.PI*gap);
    if(phase<.06||paused()||playing||!cells.length)return;
    const y0=256-102*gap;
    ctx.save();
    ctx.transform(.94,.32,-.61,.69,310,y0);
    ctx.fillStyle='#0f2143';
    ctx.fillRect(-111,-96,222,165);
    for(const cell of cells){
      if(cell.delay<phase)continue;
      ctx.fillStyle=cell.color;
      ctx.fillRect(cell.x-1.7,cell.y-1.7,3.45,3.45);
    }
    ctx.restore();
    for(const cell of cells){
      if(cell.delay>=phase)continue;
      const d=(phase-cell.delay)/(1-cell.delay);
      const a=d*cell.twist;
      const x=310+.94*cell.x-.61*cell.y+d*(cell.dx*Math.cos(a)-cell.dy*Math.sin(a));
      const y=y0+.32*cell.x+.69*cell.y+d*(cell.dx*Math.sin(a)+cell.dy*Math.cos(a))+d*68;
      const size=3+(cell.size-3)*d;
      ctx.fillStyle=cell.color;
      ctx.fillRect(Math.round(x)-size/2,Math.round(y)-size/2,size,size);
    }
  };

  let seen=false
  const hand=()=>{manual=true;cancelAnimationFrame(raf)}
  function replay(){
    if(playing||paused()||box.hidden)return
    cancelAnimationFrame(animation);cancelAnimationFrame(raf)
    const start=performance.now(),initial=slider.valueAsNumber
    const ease=x=>x*x*(3-2*x)
    function step(now){
      if(paused()||playing||box.hidden)return
      const t=Math.max(0,now-start)
      slider.value=t<420?initial*(1-ease(t/420)):100*ease(clamp((t-520)/1880,0,1))
      positionParts()
      if(t<2400)raf=requestAnimationFrame(step)
    }
    raf=requestAnimationFrame(step)
  }
  for(const event of ['input','pointerdown','keydown','click'])device.querySelector('figcaption').addEventListener(event,hand,true)
  follow.onclick=replay
  const show=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting||entry.intersectionRatio<.21)return
    show.disconnect();seen=true
    if(!manual)replay()
  },{threshold:.22})
  show.observe(device)
  function motionChanged(){
    if(paused()&&playing)$('#arcade').close()
    follow.hidden=paused()
    $('#launch').disabled=paused()
    if(paused()){cancelAnimationFrame(animation);cancelAnimationFrame(raf)}
    if(!manual&&!seen){slider.value=paused()?100:0;positionParts()}
    window.disperse(progress)
  }
  new MutationObserver(motionChanged).observe(document.documentElement,{attributeFilter:['class']})
  motionChanged()
  function end(){
    playing=false
    if(run.isConnected)run.focus({preventScroll:true})
  }
  run.onclick=()=>{
    cancelAnimationFrame(animation);cancelAnimationFrame(raf)
    playing=true
    window.openSkyRun(end)
  }
  // Each tile row has a low and high bit plane, most significant pixel first.
  const edit=document.createElement('button'),panel=document.createElement('div')
  edit.textContent='Draw a tile'
  $('.playBar').append(edit)
  panel.className='tilePanel';panel.hidden=true
  panel.innerHTML=`<div class="tileGrid" role="group" aria-label="8 by 8 tile"></div>
    <div class="inks" role="group" aria-label="Ink"></div>
    <output></output><div class="tileActions"><button>Clear</button><button>Load on deck</button></div>`
  box.after(panel)
  const palette=['#d8ff72','#88bd59','#30766a','#102849']
  const pixels=Array.from('0003300000322300032112303211112333322333003223000323323003300330',Number)
  const grid=panel.querySelector('.tileGrid'),inks=panel.querySelector('.inks')
  let pen=3,dragging=false
  const one=(where,name,color)=>{
    const el=document.createElement('button')
    el.setAttribute('aria-label',name)
    el.style.backgroundColor=palette[color];where.append(el)
    return el
  }
  function stamp(i){
    pixels[i]=pen
    grid.children[i].style.backgroundColor=palette[pen]
    const y=i>>3
    const bytes=[0,1].map(bit=>pixels.slice(y*8,y*8+8).reduce((n,v)=>n*2+((v>>bit)&1),0).toString(16).toUpperCase().padStart(2,'0'))
    panel.querySelector('output').textContent='Row '+(y+1)+'  ·  Low $'+bytes[0]+'  ·  High $'+bytes[1]
  }
  pixels.forEach((v,i)=>{
    const b=one(grid,'Row '+(1+(i>>3))+', column '+(i%8+1),v)
    b.onclick=()=>stamp(i)
    b.onpointerdown=e=>{dragging=true;stamp(i);if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId)}
    b.onpointerenter=e=>{if(dragging&&e.buttons)stamp(i)}
  })
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,()=>dragging=false)
  palette.forEach((_,i)=>{
    const b=one(inks,['Paper','Light','Mid','Dark'][i],i)
    b.onclick=()=>{
      pen=i
      Array.from(inks.children).forEach((el,k)=>el.setAttribute('aria-pressed',k===i))
    }
  })
  inks.lastChild.click()
  const [clear,load]=panel.querySelectorAll('.tileActions button')
  clear.onclick=()=>{const old=pen;pen=0;pixels.forEach((_,i)=>stamp(i));pen=old}
  edit.onclick=()=>{
    cancelAnimationFrame(animation);hand()
    slider.value=0;positionParts()
    box.hidden=slider.parentElement.hidden=$('.playBar').hidden=true
    panel.hidden=false;$('#phase').textContent='8 × 8  /  2 bits per pixel'
    panel.querySelector('output').textContent='Draw a row to see its two bytes.'
    feedback.textContent='Pick an ink and paint. Eight rows use just 16 bytes.'
    grid.firstChild.focus({preventScroll:true})
  }
  load.onclick=()=>{
    const tile=document.createElementNS('http://www.w3.org/2000/svg','g')
    tile.id='customTile';tile.setAttribute('stroke','none')
    tile.innerHTML=pixels.map((v,i)=>'<rect x="'+(i%8*18-72)+'" y="'+((i>>3)*18-86)+'" width="18.1" height="18.1" fill="'+palette[v]+'"/>').join('')
    $('#customTile')?.remove()
    $('#tileMount').replaceChildren(tile)
    for(const cell of cells){
      const u=Math.floor((cell.x+72)/18),v=Math.floor((cell.y+86)/18)
      if(u>=0&&u<8&&v>=0&&v<8)cell.color=palette[pixels[v*8+u]]
    }
    panel.hidden=true;box.hidden=slider.parentElement.hidden=$('.playBar').hidden=false
    feedback.textContent='Tile loaded. Pull the slider to scatter your pixels.'
    positionParts();slider.focus({preventScroll:true})
  }
})();
