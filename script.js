const slider = document.querySelector("#assembly");
slider.parentElement.hidden = false;
function positionParts() {
  document.querySelector("#shadow").setAttribute("transform", "translate(0 " + (52 + slider.valueAsNumber * .9) + ")");
  const gap = slider.valueAsNumber / 100;
  window.disperse?.(gap);
  document.querySelector("#lid").setAttribute("transform", "translate(0 " + (-24 - 102 * gap) + ")");
  document.querySelector("#base").setAttribute("transform", "translate(0 " + (10 + 90 * gap) + ")");
  document.querySelector("#guides").style.opacity = gap * .55;
  slider.setAttribute("aria-valuetext", gap ? slider.value + "% apart" : "Assembled");
}
let animation;
slider.addEventListener("input", () => {
  cancelAnimationFrame(animation);
  positionParts();
});
positionParts();

const search = document.querySelector("[type=search]");
const list = document.querySelector("#list");
const statusLine = document.querySelector("#index [role=status]");
const features = [...document.querySelectorAll(".feature")];


function addProject(name, language, description, title = name) {
  const link = document.createElement("a");
  link.href = "https://github.com/DanielCuevas1208/" + encodeURIComponent(name);
  for (const [tag, text] of [["b", title + " ↗"], ["small", language], ["span", description]]) {
    const el = document.createElement(tag);
    el.textContent = text;
    link.append(el);
  }
  list.append(link);

}

for (const feature of features) {
  addProject(feature.id, feature.querySelector("small").textContent,
    feature.querySelector("p").textContent, feature.querySelector("h3").textContent);
}

function filterIndex() {
  const query = search.value.trim().toLowerCase();
  let count = 0;
  for (const link of list.children) {
    link.hidden = !(link.textContent + " " + link.pathname.split("/").pop()).toLowerCase().includes(query);
    if (!link.hidden) count++;
  }
  statusLine.textContent = count ? count + (count === 1 ? " project" : " projects") : "No matches. Try a language like Zig or clear your search.";
}

function sortIndex() {
  list.append(...[...list.children].sort((a,b) => a.firstChild.textContent.localeCompare(b.firstChild.textContent)));
  filterIndex();
}

search.hidden = false;
search.addEventListener("input", filterIndex);
sortIndex();

for (const button of document.querySelectorAll("figcaption button")) {
  button.addEventListener("click", () => {
    cancelAnimationFrame(animation);
    const from = slider.valueAsNumber;
    const to = Number(button.value);
    const start = performance.now();
    const reduced = document.documentElement.classList.contains('paused');
    function move(now) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 420);
      slider.value = from + (to - from) * t * t * (3 - 2 * t);
      positionParts();
      if (t < 1) animation = requestAnimationFrame(move);
    }
    move(start);
  });
}

// A snapshot keeps navigation usable if GitHub is offline.
// Reconcile it only after a successful, complete public listing.
async function refreshIndex() {
  const response = await fetch("https://api.github.com/users/DanielCuevas1208/repos?type=public&per_page=100", {credentials:"omit"});
  if (!response.ok || response.headers.get("Link")?.includes('rel="next"')) return;
  const repos = await response.json();
  if (!Array.isArray(repos)) return;
  const visible = new Set(repos.filter(r => !r.fork && !r.private && r.topics?.includes("portfolio")
    && r.name !== "DanielCuevas1208.github.io").map(r => r.name));
  const existing = new Set();
  for (const link of [...features, ...list.children]) {
    const name = link.pathname.split("/").pop();
    if (!visible.has(name)) (link.closest(".exhibit") || link).remove();
    else existing.add(name);
  }
  for (const repo of repos) {
    if (visible.has(repo.name) && !existing.has(repo.name)) {
      addProject(repo.name, repo.language || "Software", repo.description || "");
    }
  }
  if (!repos.some(r => r.name === "toybox" && !r.private)) document.querySelector(".toy").remove();
  if (list.contains(document.activeElement)) filterIndex();
  else sortIndex();
}
refreshIndex().catch(() => {});

const root = document.documentElement;
const motion = document.querySelector('#motion');
const light = document.querySelector('#light');
function labelSwitch(button, name, icon) {
  button.title = name;
  button.setAttribute('aria-label', name);
  button.textContent = icon;
}
function setMotion(paused) {
  root.classList.toggle('paused', paused);
  labelSwitch(motion, paused ? 'Play motion' : 'Pause motion', paused ? '▶' : 'Ⅱ');
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
setMotion(reducedMotion.matches);
reducedMotion.addEventListener('change', () => setMotion(reducedMotion.matches));
motion.onclick = () => setMotion(!root.classList.contains('paused'));
light.onclick = () => {
  const night = root.classList.toggle('night');
  labelSwitch(light, night ? 'Switch to day' : 'Switch to night', night ? '☀' : '☾');
};
const network = document.querySelector('.network');
const toggle = document.querySelector('#linkToggle');
// Each tree holds a set of unique fruit. Reconnecting takes the union.
const sites = [new Set(), new Set()];
const places = [[-9,-151],[51,-111],[-45,-85],[18,-132],[-10,-90],[6,-113]];
const growButtons=[...network.querySelectorAll('[data-side]')];
let harvest=0
const historyBar=document.createElement('label')
historyBar.className='harvestLog'
historyBar.innerHTML='<span>Rewind the merge</span><input aria-label="Replay orchard events" type="range" min="0" max="0" value="0">'
historyBar.hidden=true
network.append(historyBar)
const historyRange=historyBar.querySelector('input')
const events=[{fruit:[[],[]],cut:false,count:0,message:'Both servers have the same fruit.'}]
function recordEvent(message){
  const cut=network.classList.contains('cut')
  events.splice(historyRange.valueAsNumber+1)
  events.push({fruit:sites.map(set=>[...set]),cut,count:harvest,message})
  if(events.length>32)events.shift()
  historyRange.max=events.length-1
  historyRange.value=events.length-1
  historyRange.setAttribute('aria-valuetext',message)
  if(!cut&&events.some(e=>e.cut))historyBar.hidden=false
}
historyRange.oninput=()=>{
  const event=events[historyRange.valueAsNumber]
  harvest=event.count
  event.fruit.forEach((list,i)=>sites[i]=new Set(list))
  network.classList.toggle('cut',event.cut)
  toggle.textContent=event.cut?'Reconnect servers':'Cut the connection'
  historyRange.setAttribute('aria-valuetext',event.message)
  showHarvest(event.message,false)
}

function showHarvest(message,record=true) {
  if(record)recordEvent(message);
  sites.forEach((set,i)=>{
    const tree=document.querySelector('#crop'+i);
    tree.replaceChildren();
    for(const id of set) {
      const fruit=document.createElementNS('http://www.w3.org/2000/svg','use');
      fruit.setAttribute('href','#citrus');
      fruit.setAttribute('x',places[id][0]);
      fruit.setAttribute('y',places[id][1]);
      tree.append(fruit);
    }
    growButtons[i].disabled=harvest===places.length && network.classList.contains('cut');
    growButtons[i].textContent=harvest===places.length?'Harvest '+(i?'B':'A'):'Grow on '+(i?'B':'A');
  });
  network.dispatchEvent(new CustomEvent('harvest',{detail:sites.map(set=>[...set])}))
  document.querySelector('#sync').textContent=message;
}
function grow(i){
  if(harvest===places.length) {
    sites.forEach(set=>set.clear());harvest=0;
    showHarvest('Harvest collected. Both trees are ready again.');
    return;
  }
  const cut=network.classList.contains('cut');
  sites[i].add(harvest);
  if(!cut)sites[1-i].add(harvest);
  harvest++;
  showHarvest(cut ? 'Only '+(i?'B':'A')+' got that update. A has '+(sites[0].size+2)+' fruit and B has '+(sites[1].size+2)+'.' :
    'Update delivered. Both trees have '+(harvest+2)+' fruit.');
}
growButtons.forEach((button,i)=>button.onclick=()=>grow(i));
toggle.onclick=()=>{
  const cut=network.classList.toggle('cut');
  toggle.textContent=cut?'Reconnect servers':'Cut the connection';
  if(cut){
    if(harvest===places.length){sites.forEach(set=>set.clear());harvest=0;}
    sites[0].add(harvest++);
    showHarvest('A grew a new fruit. B hasn’t heard yet. Try growing one on B.');
  }else{
    for(const id of new Set([...sites[0],...sites[1]]))sites.forEach(set=>set.add(id));
    showHarvest('Both trees match. Each has '+(harvest+2)+' fruit after merging the updates.');
  }
};
const copy = document.querySelector('#copy');
const contact = document.querySelector('a[href^="mailto"]');
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(contact.textContent);
    copy.textContent = 'Copied!';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(contact);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    copy.textContent = 'Email selected';
  }
};
function topic(subject) {
  contact.href = 'mailto:' + contact.textContent + '?subject=' + encodeURIComponent(subject);
}
toggle.addEventListener('click', () => topic('A question about Signal Garden'));
slider.addEventListener('input', () => topic('A question about Dot Matrix Deck'));


// The sky chart draws from the same public links as the index.
const chart = document.querySelector('#chart');
const skyMap = document.querySelector('#map');
const chartDetail = document.querySelector('#chartDetail');
function pickStar(index) {
  const stars = [...skyMap.querySelectorAll('button')];
  if (!stars.length) return;
  const selected = stars[(index + stars.length) % stars.length];
  stars.forEach(star => star.setAttribute('aria-pressed', String(star === selected)));
  const link = [...list.children].find(item => item.href === selected.dataset.url);
  if (!link) return;
  chartDetail.href = link.href;
  chartDetail.replaceChildren(...[...link.children].map(child => child.cloneNode(true)));
  topic('About ' + link.firstChild.textContent.replace(' ↗',''));
}
function drawChart() {
  skyMap.replaceChildren();
  const points = [];
  [...list.children].forEach((link,i) => {
    const angle = i * 2.4;
    const radius = 10 + 34 * Math.sqrt(i / list.children.length);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius;
    points.push([x,y]);
    const star = document.createElement('button');
    star.dataset.url = link.href;
    star.style.left = x + '%';
    star.style.top = y + '%';
    star.title = link.firstChild.textContent.replace(' ↗','');
    star.setAttribute('aria-label',star.title);
    star.textContent = i % 3 ? '✦' : '✧';
    star.onclick = () => pickStar(i);
    skyMap.append(star);
  });
  const lines = document.createElementNS('http://www.w3.org/2000/svg','svg');
  lines.setAttribute('viewBox','0 0 100 100');
  lines.setAttribute('aria-hidden','true');
  points.forEach(([x,y],i) => {
    if (!i) return;
    const [a,b] = points[i < 5 ? 0 : i - 5];
    const path = document.createElementNS(lines.namespaceURI,'path');
    path.setAttribute('d','M'+x+' '+y+' L'+a+' '+b);
    lines.append(path);
  });
  skyMap.prepend(lines);
  pickStar(0);
}
function openChart(){
  drawChart();
  chart.showModal();
}
document.querySelector('#scope').onclick = openChart;
document.querySelector('#dismiss').onclick = () => chart.close();
document.querySelector('#nextStar').onclick = () => {
  const stars = [...skyMap.querySelectorAll('button')];
  pickStar(stars.findIndex(s => s.getAttribute('aria-pressed') === 'true')+1);
};
new MutationObserver(() => { if (chart.open) drawChart(); }).observe(list,{childList:true});
