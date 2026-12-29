// Flight desk. The list owns all project data, including GitHub updates.
(() => {
  const $ = s => document.querySelector(s);
  const moving = () => !document.documentElement.classList.contains('paused');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const desk = $('#dispatch');
  const slot = $('#pass');
  const handle = $('#handle');
  const counter = $('#dial');
  let queue = [], current = '', paper;
  const pad = n => String(n).padStart(2, '0');
  function print(index, animate = true) {
    if (!queue.length) return;
    const i = (index + queue.length) % queue.length;
    const item = queue[i];
    current = item.href;
    const name = item.querySelector('b').textContent.replace(' ↗','');
    const language = item.querySelector('small').textContent;
    const title = name.includes('-') ? name.split('-').map(w => w === 'gtfs' ? 'GTFS' : w.charAt(0).toUpperCase()+w.slice(1)).join(' ') : name;
    const code = 'DC ' + pad(i+1);
    slot.href = current;
    $('#dest').textContent = title;
    $('#route').textContent = code + '  /  ' + language;
    $('#excerpt').textContent = item.querySelector('span').textContent;
    counter.textContent = pad(i+1)+' / '+pad(queue.length);
    $('#serial').textContent = code;
    desk.style.setProperty('--stamp', ['#ab3221','#105c73','#673675','#17624d'][i%4]);
    if (!animate) return;
    topic('About ' + title);
    paper?.cancel();
    if (!moving()) return;
    paper = slot.animate([
      {transform:'translateY(-103%)',filter:'brightness(.58)'},
      {transform:'translateY(-63%)',offset:.21},
      {transform:'translateY(-61%)',offset:.29},
      {transform:'translateY(-24%)',offset:.51},
      {transform:'translateY(-22%)',offset:.57},
      {transform:'translateY(1.3%) rotate(.7deg)',filter:'brightness(1)',offset:.86},
      {transform:'none'}
    ],{duration:530,easing:'ease-out'});
    counter.animate([{transform:'rotateX(83deg)'},{transform:'rotateX(0)'}],{duration:240});
    $('#engine').animate([{translate:'0 0'},{translate:'0 2px'},{translate:'0 0'}],{duration:85,iterations:4});
  }
  const manifest=$('#manifest');
  manifest.open=false;
  function refresh(){
    queue = [...list.children].filter(a => !a.hidden);
    desk.hidden = !queue.length;
    manifest.hidden = !queue.length;
    if(search.value.trim())manifest.open=true;
    if(!queue.length) {slot.removeAttribute('href');return;}
    const i = queue.findIndex(a=>a.href===current);
    print(Math.max(0,i),false);
    for(const b of desk.querySelectorAll('button')) b.disabled=queue.length<2;
  }
  const indexOfPass = () => queue.findIndex(a => a.href===current);
  function shuffle(){
    if(queue.length<2)return;
    print(indexOfPass()+1+Math.floor(Math.random()*(queue.length-1)));
    if(moving()) $('#grip').animate([{transform:'translateY(0)'},{transform:'translateY(50px)',offset:.35},{transform:'translateY(-5px)',offset:.75},{transform:'none'}],{duration:410});
  }
  $('#prev').onclick=()=>print(indexOfPass()-1);
  $('#next').onclick=()=>print(indexOfPass()+1);
  let pull=null, suppress=false;
  handle.onclick=e=>{ if(!suppress || !e.detail) shuffle(); suppress=false; };
  handle.onpointerdown=e=>{
    if(e.button||handle.disabled)return;
    suppress=false;
    pull=e.clientY;
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove=e=>{
    if(pull===null)return;
    const distance=clamp(e.clientY-pull,0,52);
    $('#grip').style.translate='0 '+distance+'px';
    if(distance>=36){
      suppress=true;pull=null;
      $('#grip').style.translate='';
      shuffle();
    }
  };
  handle.onlostpointercapture=()=>{pull=null;$('#grip').style.translate=''};
  search.addEventListener('input',refresh);
  new MutationObserver(refresh).observe(list,{childList:true});
  refresh();
  // Type reacts locally, including a short ripple through neighbouring letters.
  const title = $('h1');
  title.setAttribute('aria-label','Daniel Cuevas');
  title.innerHTML = ['Daniel','Cuevas.'].map(word => [...word].map(ch=>'<i aria-hidden="true">'+ch+'</i>').join('')).join('<br>');
  const letters = [...title.querySelectorAll('i')];
  let lastLetter=-1;
  title.onpointermove = e => {
    if(!moving()) return;
    const i = letters.indexOf(e.target);
    if(i<0 || lastLetter===i)return;
    lastLetter=i;
    letters.forEach((el,j)=>{
      const distance=Math.abs(i-j);
      if(distance>2 || (j<6)!==(i<6))return;
      const strength=1/(1+distance*1.7);
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{transform:'none'},{transform:'translateY('+(-.15*strength)+'em) rotate('+(i%2?5:-5)*strength+'deg)',offset:.26},{transform:'translateY(.035em) scaleY(.93)',offset:.52},{transform:'translateY(-.025em)',offset:.72},{transform:'none'}],{duration:510,delay:distance*38});
    });
  };
  title.onpointerleave=()=>lastLetter=-1;

  // Pull back the little aircraft, then let go. No message is sent.
  const launch=$('#launch'), aircraft=$('.plane');
  let anchor,flight;
  const arrival=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    arrival.disconnect();
    if(moving()&&!anchor&&!flight)flight=aircraft.animate([
      {transform:'translate(-168px,48px) rotate(-14deg)',opacity:0},
      {transform:'translate(-62px,-20px) rotate(12deg)',opacity:1,offset:.55},
      {transform:'none'}
    ],{duration:1150,easing:'ease-out'});
  },{threshold:.25});
  arrival.observe(launch);
  function fly(x,y){
    if(!moving())return;
    flight?.cancel();
    const distance=clamp(Math.hypot(x,y),0,130);
    const reach=Math.min(innerWidth*.63,440+distance*2);
    flight=aircraft.animate([
      {transform:'translate('+x+'px,'+y+'px) rotate(-8deg)'},
      {transform:'translate(160px,-145px) rotate(-12deg)',offset:.21},
      {transform:'translate(440px,-230px) rotate(-25deg)',opacity:0,offset:.36},
      {transform:'translate(-'+reach+'px,140px) scale(.42) rotate(15deg)',opacity:0,offset:.37},
      {transform:'translate(-'+reach*.7+'px,80px) scale(.65)',opacity:1,offset:.53},
      {transform:'translate(-90px,-30px) rotate(45deg)',offset:.77},
      {transform:'translate(8px,5px) rotate(6deg)',offset:.94},
      {transform:'none'}
    ],{duration:1520-distance*2,easing:'ease-in-out'});
  }
  launch.onpointerdown=e=>{
    if(e.button||!moving())return;
    flight?.cancel();
    anchor=[e.clientX,e.clientY];
    launch.setPointerCapture(e.pointerId);
  };
  launch.onpointermove=e=>{
    if(!anchor)return;
    aircraft.style.translate=clamp(e.clientX-anchor[0],-130,80)+'px '+clamp(e.clientY-anchor[1],-70,110)+'px';
  };
  launch.onpointerup=e=>{
    if(!anchor)return;
    aircraft.style.translate='';
    fly(clamp(e.clientX-anchor[0],-130,80),clamp(e.clientY-anchor[1],-70,110));
    anchor=null;
  };
  launch.onlostpointercapture=()=>{aircraft.style.translate='';anchor=null;};
  launch.onclick=e=>{if(!e.detail)fly(0,0)};
})();
