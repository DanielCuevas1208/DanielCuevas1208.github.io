// Uses the local Three.js build. Keep the illustration when WebGL is unavailable.
(() => {
const T = window.WorkshopTools;
const {mergeGeometries} = T;
const host=document.querySelector('#world');
const scene=new T.Scene(), camera=new T.OrthographicCamera(-5,5,5,-5,.1,80);
const surface=document.createElement('canvas');
const gl=surface.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
if(!gl) return;
const renderer=new T.WebGLRenderer({canvas:surface,context:gl,antialias:true,alpha:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
const canvas=renderer.domElement;
const {sin,cos,PI}=Math;
const ink=0x203350,cream=0xffefbe,red=0xf04821,orange=0xffae22,wood=0x974322,brass=0xe18a29,teal=0x077679;
let seed=324;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function put(parent,object,x=0,y=0,z=0){
  parent.add(object);object.position.set(x,y,z);return object;
}
const group=(p,...pos)=>put(p,new T.Group(),...pos);
const ship=group(scene),fixed=group(ship),moving=group(ship);
const materials=new Map(),lit=new T.MeshBasicMaterial({color:0xffdb72});
function mesh(p,g,c,...pos){
  if(!materials.has(c))materials.set(c,c===lit?lit:new T.MeshStandardMaterial({color:c,...properties[finish(c)]}));
  const m=put(p,new T.Mesh(g,materials.get(c)),...pos);
  m.receiveShadow=m.castShadow=true;return m;
}
function box(p,c,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z)}
function tube(p,c,x,y,z,r,b,h,n=16){return mesh(p,new T.CylinderGeometry(r,b,h,n),c,x,y,z)}
function ball(p,c,x,y,z,r,h=r,d=r,detail=0){
 const m=mesh(p,new T.DodecahedronGeometry(1,detail),c,x,y,z);m.scale.set(r,h,d);return m;
}
function rod(p,c,a,b,r=.03){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
 const m=tube(p,c,...u.lerp(v,.5).toArray(),r,r,dir.length(),7);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
}
function ring(p,c,x,y,z,r,t){return mesh(p,new T.TorusGeometry(r,t,6,r<.23?16:32),c,x,y,z)}
function wire(p,c,points,r){
 const path=new T.CatmullRomCurve3(points.map(pt=>new T.Vector3(...pt)));
 mesh(p,new T.TubeGeometry(path,Math.max(8,points.length*4),r,6),c);return path;
}
// Turn a profile of [height, radius] pairs around the local Y axis.
// Each row keeps its own radius, so rolled edges catch a narrow highlight.
function turned(parent,color,x,y,z,profile,n=32){
 const rows=profile.length;
 const geom=new T.CylinderGeometry(1,1,1,n,rows-1,true);
 const a=geom.attributes.position;
 for(let row=0;row<rows;row++){
  const [height,r]=profile[rows-row-1];
  for(let j=0;j<=n;j++){
   const u=j*PI*2/n;
   a.setXYZ(row*(n+1)+j,r*sin(u),height,r*cos(u));
  }
 }
 geom.computeVertexNormals();
 // Weld normals at the texture seam, retaining the original index buffer.
 const normals=geom.attributes.normal;
 for(let r=0;r<rows;r++){
  const i=r*(n+1);
  const v=new T.Vector3().fromBufferAttribute(normals,i)
   .add(new T.Vector3().fromBufferAttribute(normals,i+n)).normalize();
  normals.setXYZ(i,v.x,v.y,v.z);normals.setXYZ(i+n,v.x,v.y,v.z);
 }
 return mesh(parent,geom,color,x,y,z);
}
function oval(p,c,x,y,z,rx,ry=rx,rz=rx,n=16){
 const m=mesh(p,new T.SphereGeometry(1,n,Math.max(4,n/2)),c,x,y,z);
 m.scale.set(rx,ry,rz);return m;
}
function rimBand(p,c,y,r,width,depth=1){
 const m=ring(p,c,0,y,0,r,width);m.rotation.x=PI/2;m.scale.y=depth;return m;
}
function boltCircle(p,r,n,size,c,z){
 for(let i=0;i<n;i++)oval(p,c,r*sin(2*PI*i/n),r*cos(2*PI*i/n),z,size,size,size*.64,8);
}
const copper=0xbd571d, enamel=0x0d5363, gold=0xffb43e, cherry=0xc8371a;
const metals=new Set([brass,orange,copper,gold,0xffbc55]);
const lacquer=new Set([enamel,teal,red,cherry,0x17415c]);
const glass=new Set([0x168ebb,0x0c375d,0x69d6ff]);
function finish(color){
 return metals.has(color)?'metal':lacquer.has(color)?'enamel':glass.has(color)?'glass':'matte';
}
const properties={
 matte:{roughness:.88},metal:{roughness:.32,metalness:.32},
 enamel:{roughness:.38,metalness:.06},glass:{roughness:.16,metalness:.16}
};
function contact(x,z,w,d){
 // Nested ovals keep the miniature grounded even in the shaded half.
 oval(fixed,0x8daf32,x,.062,z,w,.012,d,20);
 oval(fixed,0x688d29,x,.071,z,w*.82,.012,d*.83,20);
}


const sun=put(scene,new T.DirectionalLight(0xffedd1,2.65),-5,9,5);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:25});
sun.shadow.normalBias=.013;sun.shadow.bias=-.00034;
const sky=put(scene,new T.HemisphereLight(0xc8e7ff,0xffdcbc,1.85));
const rim=put(scene,new T.DirectionalLight(0xfff7d7,1.4),3,3,-6);
// Keel, double gunwale, inset portholes and a hanging navigation lamp.
const hull=group(fixed);hull.scale.z=.81;
turned(hull,enamel,0,0,0,[[-2.09,0],[-2.08,.64],[-1.99,1.02],[-1.76,1.64],[-1.48,2.19],[-1.3,2.44],[-1.06,2.69],[-.78,2.91],[-.58,3.02],[-.43,3.1],[-.4,0]],64);
turned(hull,wood,0,0,0,[[-.53,0],[-.53,3.01],[-.47,3.14],[-.23,3.19],[-.17,3.13],[-.17,0]],64);
turned(hull,0x98c939,0,0,0,[[-.27,0],[-.26,3.12],[-.205,3.24],[-.094,3.27],[.032,3.16],[.06,3.04],[.06,0]],64);
for(const [y,r,s,c] of [[-.25,3.18,.034,copper],[-.47,3.127,.07,brass],[-.565,3.055,.04,gold],[-1.317,2.44,.052,brass],[-1.42,2.304,.044,copper],[-1.8,1.57,.043,gold],[-2,1,.092,ink]]){
 rimBand(hull,c,y,r,s);
}
for(let i=0;i<18;i++){
 const t=(i+.5)*PI/9,x=sin(t),z=cos(t);
 const port=group(hull,x*2.827,-.913,z*2.827);
 port.rotation.order='YXZ';port.rotation.y=t;port.rotation.x=.674;
 ring(port,copper,0,0,0,.158,.055);
 ring(port,gold,0,0,.044,.15,.026);
 oval(port,ink,0,0,.03,.135,.135,.045);
 oval(port,lit,0,0,.068,.112,.112,.034);
 oval(port,cream,-.041,.05,.097,.035,.018,.01,8);
 const rib=group(hull);rib.rotation.y=t-PI/18;
 wire(rib,i%2?0x216878:brass,[[0,-.59,3.04],[0,-.92,2.837],[0,-1.3,2.45],[0,-1.58,2.04],[0,-1.85,1.43],[0,-2.09,.66]],i%2?.023:.036);
 oval(rib,brass,0,-.355,3.17,.044,.044,.032,8);
}
for(let i=0;i<65;i++){
 const t=i*2*PI/65;
 const patch=group(hull,3.1*sin(t),-.016,3.1*cos(t));
 patch.rotation.y=t;
 oval(patch,[0x77a221,0x94be29,0x8cba36,0xaccd41][i%4],0,0,0,.25,.095+rand()*.094,.14+rand()*.071,10);
 if(i%3===1){
   const length=2+Math.floor(rand()*4);
   for(let j=0;j<length;j++){
    const leaf=oval(patch,j%2?0x489339:0x428044,j%2?.048:-.045,-.07-j*.094,.174-Math.max(0,j-2)*.05,.076,.113,.037,8);
    leaf.rotation.z=j%2?.48:-.48;
   }
 }
}
turned(fixed,ink,0,-2,0,[[-.43,0],[-.42,.246],[-.32,.33],[-.26,.33],[-.19,.47],[-.1,.65],[0,.7]],32);
for(let j=0;j<3;j++)rimBand(fixed,gold,-2.15-j*.11,.564-j*.132,.039);
oval(fixed,lit,0,-2.51,0,.224,.263,.224);
for(let i=0;i<4;i++){
 const g=group(fixed);g.rotation.y=i*PI/2;
 wire(g,brass,[[0,-2.33,.207],[0,-2.59,.22],[0,-2.73,.09]],.023);
}
rimBand(fixed,brass,-2.698,.147,.035);
oval(fixed,copper,0,-2.76,0,.094);
const fans=[];
for(const s of [-1,1]){
 const x=s*4.015;
 rod(fixed,ink,[s*2,-1.4,0],[x,-.81,0],.132);
 rod(fixed,brass,[s*2.76,-.53,0],[x,-.81,0],.072);
 const pod=group(fixed,x,-.75,0);
 turned(pod,cherry,0,0,0,[[-.47,0],[-.47,.146],[-.375,.235],[-.14,.36],[.08,.419],[.22,.38],[.238,0]],24);
 for(const [y,r,c] of [[.18,.4,gold],[.064,.414,brass],[-.36,.253,ink]])rimBand(pod,c,y,r,.036);
 tube(pod,ink,0,.326,0,.108,.14,.25);
 const fan=group(moving,x,-.324,0);fans.push(fan);
 for(let j=0;j<3;j++){
   const arm=group(fan);arm.rotation.y=2*PI*j/3;
   const wing=group(arm,0,0,.14);wing.rotation.z=.27;
   oval(wing,ink,0,0,.406,.127,.045,.467);
   oval(wing,cream,0,0,.804,.071,.038,.085);
   oval(wing,orange,0,0,.719,.096,.04,.044);
 }
 oval(fan,gold,0,.043,0,.175,.162,.175);
}

// The tower tapers into a glazed lantern room.
const mill=group(fixed,-.63,0,-.26);
contact(-.63,-.26,1.26,1.16);
turned(mill,0xffe5ad,0,0,0,[[0,0],[0,1.065],[.24,1.04],[.46,1.02],[1.92,.865],[2.38,.824],[2.39,0]],40);
for(const [y,r,h,c] of [[.2,1.07,.28,0xb65029],[2.37,.91,.13,wood],[3.08,.91,.2,wood],[3.19,1.04,.11,cherry]]){
 tube(mill,c,0,y,0,r,r,h,32);
}
for(const [y,r,c] of [[.35,1.045,copper],[2.43,.923,gold],[3.02,.863,brass],[3.14,1.035,brass]])rimBand(mill,c,y,r,.032);
tube(mill,lit,0,2.73,0,.791,.791,.62,32);
tube(mill,0xbd391a,0,3.76,0,.06,1.044,1.12,40);
oval(mill,orange,0,4.34,0,.129);
rod(mill,ink,[0,4.3,0],[0,5.184,0]);
oval(mill,brass,0,5.202,0,.061);
// A tapered pennant with a fixed luff. Deform only the free end.
const bunting=group(moving,-.63,4.99,-.26);
const fabric=box(bunting,red,-.495,0,0,.99,.373,.038);
const cloth=new T.BoxGeometry(.99,.373,.038,14,2,1);
fabric.geometry.dispose();fabric.geometry=cloth;
const flagRest=cloth.attributes.position.array.slice();
function flutter(t){
 const a=cloth.attributes.position;
 for(let i=0;i<a.count;i++){
   const x=flagRest[i*3],u=.5-x/.99;
   a.setXYZ(i,x,flagRest[3*i+1]*(1-.54*u)+u*(.066*sin(6*u-t*3)-.062),flagRest[3*i+2]+u*.124*sin(8*u-t*4));
 }
 a.needsUpdate=true;cloth.computeVertexNormals();
}
for(let j=0;j<12;j++){
 const g=group(mill);g.rotation.y=j*PI/6;
 box(g,wood,0,2.72,.81,.082,.72,.085);
 box(g,wood,0,2.83,.802,.41,.036,.053);
 if(j%2===0){
   box(g,wood,0,1.665,.917,.383,.526,.102);
   oval(g,wood,0,1.917,.917,.191,.149,.054);
   box(g,lit,0,1.67,.976,.298,.444,.04);
   oval(g,lit,0,1.886,.972,.152,.136,.024);
   box(g,wood,0,1.705,1,.033,.566,.047);
   box(g,wood,0,1.792,1,.33,.032,.041);
   box(g,wood,0,1.417,1,.483,.059,.171);
   for(const side of [-1,1]){
     const shutter=group(g,.238*side,1.692,.925);
     shutter.rotation.y=side*.319;
     box(shutter,teal,0,0,0,.107,.485,.062);
     for(const dy of [-.154,.154])box(shutter,enamel,0,dy,.036,.116,.047,.023);
   }
 }
}
box(mill,wood,0,.612,1,.65,1.17,.195);
for(let i=-2;i<=2;i++)box(mill,i%2?teal:enamel,.101*i,.59,1.1,.099,1.07,.071);
ring(mill,brass,0,.869,1.15,.098,.02);
oval(mill,lit,0,.869,1.141,.085,.085,.014);
oval(mill,gold,.16,.57,1.17,.047);
const wheel=group(moving,-.63,2.88,1.344);
rod(fixed,wood,[-.63,2.88,.36],[-.63,2.88,1.42],.15);
for(let j=0;j<4;j++){
 const sail=group(wheel);sail.rotation.z=j*PI/2;
 box(sail,wood,0,1.089,0,.085,2.197,.087);
 const frame=group(sail);frame.rotation.y=.183;
 // Slats are fitted on both faces; the spars taper toward the axle.
 for(let k=0;k<6;k++){
   const l=.23+k*.004;
   const y=.718+.242*k;
   box(frame,k===5||k===0?red:0xfff0cc,l,y+.115,.016,l*2,.237,.045);
   box(frame,wood,l,y,0,l*2+.025,.027,.079);
 }
 for(const face of [-1,1]){
   rod(frame,brass,[.036,.96,face*.048],[.47,1.923,face*.048],.012);
   box(frame,cream,.244,2.08,face*.052,.463,.039,.016);
 }
 rod(frame,wood,[.45,.692,0],[.508,2.17,0],.027);
 box(frame,wood,.254,2.161,0,.564,.051,.078);
 rod(frame,wood,[0,.347,0],[.45,.708,0],.028);
}
ring(wheel,wood,0,0,0,.25,.095);
tube(wheel,cherry,0,0,.055,.297,.297,.139,24).rotation.x=PI/2;
ring(wheel,gold,0,0,.136,.277,.032);
boltCircle(wheel,.219,8,.021,cream,.133);
oval(wheel,brass,0,0,.127,.16,.16,.135);
oval(wheel,ink,0,0,.245,.071,.071,.031);


// Observatory and brass telescope
contact(1.05,-.11,1.11,1.092);const lab=group(fixed,1.05,0,-.11);
tube(lab,0xffc35b,0,.79,0,.83,.88,1.53);
tube(lab,wood,0,1.48,0,.98,.98,.15);
mesh(lab,new T.SphereGeometry(.89,16,8,0,2*PI,0,PI/2),teal,0,1.53,0);
for(let i=0;i<8;i++){
 const part=group(lab);part.rotation.y=i*PI/4;
 box(part,wood,0,.86,.84,.42,.64,.1);box(part,lit,0,.86,.9,.31,.5,.06);
 box(part,ink,0,.87,.94,.035,.55,.03);
 mesh(part,new T.TorusGeometry(.9,.024,5,16,0.5*PI),brass,0,1.54,0);
}
const scope=group(lab,0,1.98,0);scope.rotation.z=-.96;scope.rotation.y=-.25;
for(const [y,r,h,c] of [[.75,.22,1.35,ink],[1.55,.3,.85,brass],[1.97,.35,.24,ink],[2.1,.29,.04,0x43b8d9],[1.2,.33,.12,orange]]){
 tube(scope,c,0,y,0,r,r,h);
}
// Flue and its masonry footing carry through to the rear deck.
const chimney=group(fixed,.565,0,-1.065);
tube(chimney,0xa44924,0,1.49,0,.151,.225,2.98,14);
for(const [y,r,c] of [[.26,.239,wood],[1.63,.211,copper],[2.35,.19,brass],[2.83,.178,brass],[3,.219,cherry],[3.102,.244,red]]){
 tube(chimney,c,0,y,0,r,r,.112);
}
rimBand(chimney,brass,3.146,.209,.026);
tube(chimney,ink,0,3.164,0,.172,.17,.013);
const smoke=[];
for(let i=0;i<7;i++){
 const m=oval(moving,cream,0,0,0,.16,.15,.15,12);
 m.material=new T.MeshBasicMaterial({color:0xfffaf0,transparent:true,depthWrite:false});
 m.material.onBeforeCompile=fadeEdges;
 m.castShadow=false;smoke.push(m);
}

for(const [x,z,h] of [[-2.22,-1.04,1.97],[-2.51,-.14,.923],[-2.1,.84,1.66],[-1.84,1.35,.8],[1.7,-1.4,1.94],[2.33,-.77,1.42],[2.59,.31,1.19],[2.13,1.05,.83],[.61,-1.77,1.45],[-1.881,-1.43,1.48]]){
 contact(x,z,h*.257,h*.183);const tree=group(fixed,x,.04,z);tree.scale.setScalar(h);
 tube(tree,wood,0,.23,0,.055,.08,.46);
 for(let j=0;j<4;j++){
  const y=.17+j*.161,w=.277-j*.038;
  const crown=turned(tree,[0x06564b,0x06725a,0x1b885d,0x489e54][j],0,y,0,[[0,0],[0,w],[.05,w*.884],[.176,w*.54],[.355,0]],16);
  const points=crown.geometry.attributes.position;
  // Staggered boughs break up the outline at miniature scale.
  for(let i=0;i<points.count;i++){
    const r=Math.hypot(points.getX(i),points.getZ(i));
    if(r>w*.9)points.setY(i,(i%17)%2?-.044:.042);
  }
  points.needsUpdate=true;crown.geometry.computeVertexNormals();crown.rotation.y=.47*j+x;
 }
}

for(let i=0;i<7;i++)box(fixed,cream,-.63+i*.1,.092,1.04+i*.22,.54,.061,.153).rotation.y=.31;
for(let i=0;i<62;i++){
 const x=rand()*5-2.5,z=rand()*3.9-1.95;
 if((Math.abs(x)<.49&&z>0)||Math.hypot(x,z*1.2)<1.55)continue;
 ball(fixed,[cream,red,orange][i%3],x,.148,z,.062,.094,.062);
}
for(const side of [-1,1]){
 const pole=[side*2.35,1.64,1.27];
 rod(fixed,wood,[side*2.35,0,1.27],pole,.04);
 ball(fixed,orange,...pole,.088);
 const path=wire(fixed,ink,[pole,[side*1.38,1.08,1.89],[0,.9,2.12]],.017);
 for(let i=0;i<6;i++){
  const pos=path.getPoint((i+.45)/6);
  const pennant=tube(fixed,[red,orange,cream,teal][i%4],pos.x,pos.y-.127,pos.z,.152,0,.27,3);
  pennant.scale.z=.11; pennant.rotation.y=side*.48;
 }
}
for(let i=-4;i<=4;i++){
 if(!i)continue;
 const x=i*.46,z=2.36-.14*x*x;
 box(fixed,wood,x,.29,z,.09,.51,.09);
 if(Math.abs(i)>1)rod(fixed,wood,[x,.42,z],[x-Math.sign(i)*.46,.42,2.36-.14*(Math.abs(x)-.46)**2],.043);
}
// Copper flashings, scalloped roof tiles and a maintenance gallery.
for(let row=0;row<7;row++){
 const n=32-row*4, radius=1.002-row*.134;
 for(let j=0;j<n;j++){
   const t=(j+row*.5)*2*PI/n;
   const tile=group(mill,sin(t)*radius,3.278+.1515*row,cos(t)*radius);
   tile.rotation.y=t;
   const shingle=oval(tile,[0xd9371d,0xf14920,0xda3b1a,0xf45120][Math.floor(rand()*4)],
      0,0,0,radius*3.92/n,.041,.149,10);
   shingle.rotation.x=.834;
 }
}
rimBand(mill,copper,3.172,1.073,.04);

for(const y of [2.06,2.38]){
  ring(mill,y>2.1?brass:wood,0,y,0,1.04,.043).rotation.x=PI/2;
}
for(let j=0;j<24;j++){
  const post=group(mill);
  post.rotation.y=j*PI/12;
  box(post,wood,0,2.02,.953,.24,.07,.29);
  rod(post,wood,[0,2.02,1.036],[0,2.38,1.036],.021);
  if(!(j%3))rod(post,wood,[0,1.78,.865],[0,2,1.04],.04);
}

for(let i=0;i<5;i++)box(mill,i%2?cream:red,-.4+.2*i,1.214,1.169,.2,.068,.42).rotation.x=.29;
for(const side of [-1,1]){
  rod(mill,wood,[side*.4,.91,1],[side*.4,1.16,1.34],.027);
  ball(mill,lit,side*.414,.97,1.146,.082,.109,.081);
  tube(mill,ink,side*.414,1.08,1.146,.04,.104,.083,8);
}

for(let i=0;i<8;i++){
  const arc=group(lab);arc.rotation.y=(i+.5)*PI/4;
  box(arc,0x904123,0,.79,.823,.105,1.32,.09);
  for(let j=0;j<3;j++)ball(arc,brass,0,.34+j*.45,.89,.047);
}
for(const r of [.28,.47,.64]){
  tube(lab,0x035158,0,1.53+Math.sqrt(.89**2-r**2),0,r,r+.024,.048,32);
}
for(let i=0;i<6;i++)tube(scope,0xffbc55,0,1.42+i*.084,0,.311,.311,.02);
// Rear mail hatch with a little sorting counter and stacked parcels.
const hatch=group(mill,0,0,0);hatch.rotation.y=PI;
box(hatch,wood,0,.771,.99,1.14,.819,.16);
box(hatch,teal,0,.764,1.084,1.02,.703,.052);
for(let i=-1;i<=1;i++){
 box(hatch,lit,i*.294,.786,1.121,.227,.49,.051);
 box(hatch,wood,i*.294,.862,1.155,.24,.037,.024);
}
box(hatch,wood,0,.451,1.165,1.267,.087,.493);
for(let i=-3;i<=3;i++){
 box(hatch,i%2?cream:teal,i*.192,1.264,1.19,.191,.057,.625).rotation.x=.263;
 oval(hatch,i%2?cream:teal,i*.192,1.154,1.479,.095,.09,.043);
}
for(const s of [-1,1]){
 rod(hatch,wood,[s*.561,.157,1.36],[s*.561,1.204,1.36],.042);
 rod(hatch,wood,[s*.561,.832,1.36],[s*.561,1.169,1.027],.033);
}
for(const [x,y,z,c] of [[-.253,.646,1.267,0xde8b35],[.164,.647,1.271,red],[.161,.924,1.268,orange],[.64,.229,1.59,brass]]){
 const parcel=group(hatch,x,y,z);
 box(parcel,c,0,0,0,.353,.276,.32);
 box(parcel,cream,0,0,0,.056,.282,.329);
 box(parcel,cream,0,0,0,.36,.046,.331);
}
// Brass sight finder, focusing wheels and a convex, coated lens.
const finder=group(scope,.246,1.216,.229);
tube(finder,ink,0,0,0,.062,.063,.68);
for(let s of [-1,1])tube(finder,gold,0,.286*s,0,.073,.073,.081);
for(const s of [-1,1]){
 tube(scope,brass,s*.283,.851,0,.101,.101,.147,12).rotation.z=PI/2;
 oval(scope,ink,s*.362,.851,0,.025,.061,.061);
}
tube(scope,enamel,0,1.997,0,.378,.352,.274,32);
for(const y of [1.895,2.129])rimBand(scope,gold,y,.359,.035);
oval(scope,0x0c375d,0,2.127,0,.329,.105,.329,32);
oval(scope,0x168ebb,.036,2.18,.04,.244,.066,.24,24);
oval(scope,0x69d6ff,.076,2.213,.083,.147,.04,.15,24);
oval(scope,0xfffee4,-.086,2.245,.087,.083,.016,.038).rotation.y=.69;
oval(scope,cream,-.146,2.239,-.021,.023);


for(let i=0;i<7;i++){
 const t=i*.72;
 const shrub=group(fixed,2.11*sin(t),.105,1.74*cos(t));
 if(!i)continue;
 for(let j=0;j<12;j++){
  const x=rand()*.41-.23,z=rand()*.48-.24,y=rand()*.18+.14;
  ball(shrub,0x588630,x,y*.36,z,.08,y*.66,.079);
  ball(shrub,[cream,orange,red][j%3],x,y,z,.049,.061,.047);
 }
}
// Engine nacelles and the clockwork under the deck.
for(const s of [-1,1]){
 wire(fixed,brass,[[s*1.32,-1.6,1.26],[s*1.53,-1.53,1.61],[s*2.54,-.85,1.41],[s*3.27,-.76,.71],[s*3.95,-.78,.17]],.044);
 for(let j=0;j<10;j++){
  const fin=group(fixed,s*4.015,-.876,0);
  fin.rotation.y=j*PI/5;
  box(fin,brass,0,0,.314,.06,.36,.044).rotation.x=.19;
 }
 }
const cog=group(moving,0,-1.05,2.325);
cog.rotation.order="YXZ";cog.rotation.x=.56;
ring(cog,brass,0,0,0,.329,.085);
for(let i=0;i<12;i++){
 const tooth=group(cog);tooth.rotation.z=i*PI/6;
 box(tooth,orange,0,.411,0,.108,.117,.104);
 if(!(i%2))box(tooth,brass,0,.141,0,.047,.299,.084);
}
ball(cog,red,0,0,.03,.146,.146,.1);

// Mail biplane. The wings have camber, rounded tips and painted bands.
const craft=group(scene), fuselage=group(craft),prop=group(craft,.831,0,0);
const body=turned(fuselage,red,0,0,0,[[-.972,0],[-.95,.049],[-.798,.086],[-.4,.147],[-.03,.209],[.24,.237],[.55,.253],[.667,.234],[.68,0]],24);
body.rotation.z=-PI/2;
for(const [x,r,w,c] of [[.546,.258,.075,cream],[.695,.253,.163,ink],[.771,.242,.045,orange],[-.616,.122,.047,cream],[-.527,.14,.038,cream]]){
 tube(fuselage,c,x,0,0,r,r,w,24).rotation.z=PI/2;
}
for(let i=0;i<9;i++){
 const strut=group(fuselage,.677,0,0);
 strut.rotation.x=i*2*PI/9;
 box(strut,brass,0,.251,0,.091,.021,.027);
}
oval(fuselage,cherry,-.814,.115,0,.165,.274,.04).rotation.z=.35;
oval(fuselage,red,-.78,.037,0,.199,.035,.448);
for(const s of [-1,1]){
 oval(fuselage,cream,-.825,.216,.032*s,.073,.076,.012);
 oval(fuselage,red,-.825,.216,.046*s,.037,.039,.011);
}
for(const [y,shift] of [[-.13,0],[.398,.092]]){
 const wing=group(fuselage,.151+shift,y,0);
 for(const sign of [-1,1]){
   const half=group(wing);half.rotation.x=-.044*sign;
   for(const [z,w,c] of [[.379,.758,red],[.806,.094,cream],[.881,.057,red],[.94,.063,cream],[1.009,.075,red]]){
    const panel=tube(half,c,0,0,sign*z,1,1,w,16);
    panel.rotation.x=PI/2;panel.scale.set(.261,1,.045);
   }
   oval(half,red,0,0,sign*1.046,.261,.045,.099);
   rod(half,cherry,[-.176,.031,sign*.37],[-.176,.031,sign*.995],.01);
 }
}
for(const s of [-1,1]){
 const z=s*.688;
 rod(fuselage,ink,[-.013,-.1,z],[.386,.429,z],.018);
 rod(fuselage,ink,[.298,-.1,z],[.106,.429,z],.017);
 rod(fuselage,wood,[.278,.132,s*.108],[.31,.401,s*.31],.022);
 rod(fuselage,ink,[.35,-.116,0],[.249,-.361,s*.191],.025);
 rod(fuselage,ink,[.016,-.134,0],[.249,-.361,s*.191],.018);
 ring(fuselage,ink,.249,-.361,s*.191,.093,.037);
 tube(fuselage,brass,.249,-.361,s*.191,.066,.066,.055,14).rotation.x=PI/2;
 oval(fuselage,cream,.249,-.361,s*.225,.033,.034,.017);
}
oval(fuselage,ink,-.235,.156,0,.22,.076,.158);
oval(fuselage,wood,-.247,.272,0,.145,.165,.148);
oval(fuselage,0xffbf79,-.169,.269,0,.095,.119,.138);
for(const s of [-1,1]){
 oval(fuselage,ink,-.126,.324,s*.086,.067,.08,.087);
 oval(fuselage,0x69d6ff,-.087,.33,s*.104,.051,.053,.058);
 oval(fuselage,brass,-.264,.268,s*.151,.061,.077,.031);
}
wire(fuselage,orange,[[-.217,.183,0],[-.41,.238,.046],[-.601,.262,.13],[-.931,.41,.16]],.044);
oval(prop,ink,0,0,0,.029,.578,.053);
for(const s of [-1,1])oval(prop,gold,0,s*.51,0,.021,.069,.033);
oval(prop,cherry,.027,0,0,.162,.12,.12);
const trail=[];
for(let i=0;i<10;i++) trail.push(oval(scene,cream,0,0,0,.06,.06,.06,8));
let orbit=3.06,wind=0,engine=0,boost=0,yaw=0,pitch=0,mx=0,my=0;
let planeHot=false, lastFly=-Infinity;
function flyBy(){
 if(root.classList.contains('paused')){
   orbit-=PI/3;render();return;
 }
 if(performance.now()-lastFly<1800)return;
 lastFly=performance.now();
 boost=2.35;
}

// Duck below the telescope in ship space, even while the island turns.
function flyPosition(obj,t){
 const approach=t+ship.rotation.y-.14;
 const dip=1.245*Math.exp((cos(approach)-1)*7);
 obj.position.set(3.84*cos(t),3+.29*sin(t*2+.9)-dip,3.84*sin(t));
}
function tickAircraft(t){
 flyPosition(craft,orbit);
 craft.rotation.order='YXZ';
 craft.rotation.y=PI/2-orbit;
 const approach=orbit+ship.rotation.y-.14;
 craft.rotation.z=-.15*cos(orbit*2+.9)-2.27*sin(approach)*Math.exp((cos(approach)-1)*7);
 const bankWeight=1-Math.exp((cos(approach)-1)*4);
 craft.rotation.x=-.22+bankWeight*(.51+.17*sin(t*1.54)+.24*boost);
 prop.rotation.x=t*24+wind;
 for(let i=0;i<trail.length;i++){
   const puff=trail[i];
   const f=i/trail.length;
   flyPosition(puff,orbit+.272+f*(.41+boost*.19));
   puff.scale.setScalar((1-f)*(.043+boost*.016));
 }
}


// Group static geometry by finish. The same mesh coordinates are used for picking.
// Bake a gentle occlusion gradient into recesses below each eave and under the hull.
function batch(source,destination,bake=false){
 const batches=new Map();
 source.updateWorldMatrix(true,true);
 const inverse=destination.matrixWorld.clone().invert();
 source.traverse(m=>{
   if(!m.isMesh) return;
   const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
   geo.applyMatrix4(m.matrixWorld).applyMatrix4(inverse);
   geo.deleteAttribute('uv');
   const pos=geo.attributes.position, colors=new Float32Array(pos.count*3);
   const key=m.material===lit?'window':finish(m.material.color.getHex());
   if(!batches.has(key)) batches.set(key,[]);
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     let weight=1;
     if(bake && key!=='window'){
       if(y<.37&&y>=.054)weight=.71+.29*Math.min(1,(y-.054)/.305);
       if(y<-.53)weight*=.73+.27*Math.min(1,Math.abs(y+.53)*4);
       if(y<3.14 && Math.hypot(x+.63,z+.26)<1.04){
         weight*=1-.39*Math.exp((y-3.14)*6);
         if(y<2)weight*=1-.35*Math.exp((y-2)*5);
       }
       if(y<1.5 && Math.hypot(x-1.05,z+.11)<.94)weight*=1-.45*Math.exp((y-1.5)*7);
     }
     const col=m.material.color;
     colors[i*3]=col.r*weight;colors[i*3+1]=col.g*weight;colors[i*3+2]=col.b*weight;
   }
   geo.setAttribute('color',new T.BufferAttribute(colors,3));
   batches.get(key).push(geo);
   m.geometry.dispose();
 });
 source.clear();
 for(const [key,parts] of batches){
   const material=key==='window'?lit:new T.MeshStandardMaterial({vertexColors:true,...properties[key]});
   const part=put(destination,new T.Mesh(mergeGeometries(parts),material));
   part.castShadow=part.receiveShadow=key!=='window';
 }
}
// A clock and window box reward a look around the west wall.
const clock=group(mill);clock.rotation.y=-PI/2;
const bezel=group(clock,0,.947,1.02);
ring(bezel,wood,0,0,0,.345,.059);
ring(bezel,gold,0,0,.04,.317,.035);
tube(bezel,0xffedb7,0,0,.017,.314,.314,.055,36).rotation.x=PI/2;
for(let i=0;i<12;i++){
 const tick=group(bezel);tick.rotation.z=i*PI/6;
 box(tick,ink,0,.261,.053,.018,i%3?.037:.063,.016);
}
const hands=group(moving,-1.65,.947,-.26);
hands.rotation.y=-PI/2;
const hour=group(hands),minute=group(hands);
rod(hour,ink,[0,0,.076],[0,.151,.076],.023);
rod(minute,ink,[0,0,.089],[0,.212,.089],.017);
function setClock(){
 const now=new Date();
 minute.rotation.z=-now.getMinutes()*PI/30;
 hour.rotation.z=-(now.getHours()+now.getMinutes()/60)*PI/6;
}
setClock();
oval(bezel,red,0,0,.101,.038);
box(clock,wood,0,.415,1.069,.933,.16,.263);
for(let i=-3;i<=3;i++){
 const blossom=group(clock,i*.12,.476,1.068);
 const y=.078+.045*cos(i*4);
 oval(blossom,0x458744,0,.023,0,.113,.067,.086,8);
 oval(blossom,i%2?red:orange,0,y,.04,.067,.066,.063,10);
 oval(blossom,cream,0,y+.017,.086,.027);
}
// Tie the vent and the side engines into the hull with flared brackets.
for(const side of [-1,1]){
 const bracket=group(fixed,side*3.42,-.984,0);
 bracket.rotation.z=side*.24;
 for(let step=-1;step<=1;step++){
  const collar=tube(bracket,brass,step*.129,0,0,.15,.15,.043,12);
  collar.rotation.z=PI/2;
 }
}


const shell=group(ship);
batch(fixed,shell,true);
ship.remove(fixed);
for(const assembly of [wheel,cog,...fans,fuselage,prop])batch(assembly,assembly);


// Only the architecture casts shadows. Smoke and flight trails stay weightless.
let shadowTime=0;
for(const m of [...trail,craft])m.traverse(p=>p.castShadow=false);
const lamps=group(ship);
for(let i=0;i<6;i++){
 const a=i*PI/3;
 oval(lamps,cream,-.63+sin(a)*.994,1.72,-.26+cos(a)*.994,.46,.54,.46);
}
for(let i=0;i<8;i++){
 const a=i*PI/4;
 oval(lamps,cream,1.05+sin(a)*.945,.85,-.11+cos(a)*.945,.47,.51,.47);
}
oval(lamps,cream,-.63,2.75,-.26,1.31,.69,1.31,28);
oval(lamps,cream,0,-2.51,0,.46);
batch(lamps,lamps);
const glow=lamps.children[0];
glow.material.dispose();
glow.material=new T.MeshBasicMaterial({color:0xff9a32,transparent:true,depthWrite:false});
glow.castShadow=glow.receiveShadow=false;
// Fade to zero at the silhouette to keep the glow contained in model space.
glow.material.onBeforeCompile=fadeEdges;
function fadeEdges(shader){
 shader.vertexShader='varying float faceGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nfaceGlow=pow(max(0.0,normalize(normalMatrix*normal).z),3.0);');
 shader.fragmentShader='varying float faceGlow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
  'diffuseColor.a*=faceGlow;\n#include <opaque_fragment>');
};

let lastClock=-1;
let time=0,last=0,angle=0,target=0,drag=null,active=true;

const root=document.documentElement;
function render(){
 const night=root.classList.contains('night');
 sun.intensity=night?.9:2.59;sky.intensity=night?.62:1.45;rim.intensity=night?4:1.75;
 sky.color.set(night?0x8fbbff:0xe2f1ff);rim.color.set(night?0x79bdff:0xffebba);
 lit.color.set(night?0xffba4b:0xffe5a1);
 glow.visible=night;
 if(night)glow.material.opacity=.33+.04*sin(time*1.75);
 // Rebuild only the local light view while parts are moving.
 if(active && time-shadowTime>.065){
  renderer.shadowMap.needsUpdate=true;
  shadowTime=time;
 }
 const t=time;
 if(lastClock!==Math.floor(Date.now()/60000)){
   lastClock=Math.floor(Date.now()/60000);
   setClock();
 }
 flutter(t);
 cog.rotation.z=wind*1.4;
 const paused=root.classList.contains('paused');
 ship.rotation.x=paused?0:pitch*.068;
 ship.rotation.y=paused?0:-yaw*.145;

 ship.position.y=.095*sin(t*1.3);
 ship.rotation.z=.018*sin(t*1.1)+(paused?0:yaw*.039);
 tickAircraft(t);wheel.rotation.z=-.785-wind;
 fans.forEach((m,i)=>m.rotation.y=(i?-1:1)*wind*10+i);
 smoke.forEach((m,i)=>{
  const f=(i/smoke.length+t*.245)%1;
  m.position.set(.565+f*f*1.24+sin(t*1.9+i)*.086,3.295+f*1.58,-1.065+.084*sin(f*6+t));
  const size=.087+.326*sin(PI*f);
  m.scale.set(size*1.16,size*1.25,size*1.08);
  m.material.opacity=(night?.47:.9)*(1-f*f);
  m.material.color.set(night?0x9ab8ed:0xfffdf8);
 });
 const a=angle+.36;
 camera.position.set(14*sin(a),5.85,14*cos(a));camera.lookAt(0,1.22,0);
 renderer.render(scene,camera);
}
function resize(){
 const w=host.clientWidth,h=host.clientHeight;
 if(!w||!h)return;
 const half=Math.max(4.48,5.09*h/w);
 camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;
 camera.updateProjectionMatrix();
 renderer.setPixelRatio(Math.min(2,Math.max(devicePixelRatio,1.36),1350/w));renderer.setSize(w,h);
 renderer.shadowMap.needsUpdate=true;render();
}
function frame(now){
 requestAnimationFrame(frame);
 if(!active||document.hidden)return;
 const dt=Math.min(.06,(now-last)/1000);
 const paused=root.classList.contains('paused');
 if((dt<.025||paused)&&Math.abs(target-angle)<.0005&&lastClock===Math.floor(Date.now()/60000))return;
 last=now;
 if(!paused){
   time+=dt;
   const follow=1-Math.exp(-5*dt);
   yaw+=(mx-yaw)*follow;
   pitch+=(my-pitch)*follow;

   boost*=Math.exp(-1.22*dt);
   engine+=((host.classList.contains('windy')?1.8:0)-engine)*follow;
   wind+=dt*(.54+engine+boost*1.55);
   orbit-=dt*(.34+boost*1.8);
 }
 angle+=(target-angle)*(paused?1:Math.min(1,dt*12));
 render();
}
let moved=false;
const ray=new T.Raycaster();
function hitTest(e){
 const rect=host.getBoundingClientRect();
 ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height),camera);
 const hit=ray.intersectObjects([craft,wheel,shell],true)[0];
 if(!hit)return '';
 let parent=hit.object;
 while(parent){
  if(parent===craft)return 'plane';
  if(parent===wheel)return 'wheel';
  parent=parent.parent;
 }
 const local=ship.worldToLocal(hit.point.clone());
 if(local.distanceTo(new T.Vector3(2.29,2.89,.2))<.81)return 'lens';
 return '';
}
let hoverFrame,previousPointer;
host.addEventListener('pointermove',e=>{
 if(drag){if(Math.abs(e.clientX-drag.x)>5)moved=true;return;}
 if(e.pointerType==='touch')return;
 cancelAnimationFrame(hoverFrame);
 hoverFrame=requestAnimationFrame(()=>{
  if(drag)return;
  const part=hitTest(e);
  if(!planeHot&&!root.classList.contains('paused')&&performance.now()-lastFly>1800){
    let crossed=part==='plane';
    if(previousPointer&&!crossed&&e.timeStamp-previousPointer.timeStamp<110){
      const dx=e.clientX-previousPointer.clientX,dy=e.clientY-previousPointer.clientY;
      const steps=Math.min(6,Math.ceil(Math.hypot(dx,dy)/24));
      for(let i=1;!crossed&&i<steps;i++)crossed=hitTest({clientX:e.clientX-dx*i/steps,clientY:e.clientY-dy*i/steps})==='plane';
    }
    if(crossed)flyBy();
  }
  previousPointer=e;
  planeHot=part==='plane';
  host.classList.toggle('windy',part==='wheel');
  host.classList.toggle('hot',!!part);
 });
});
host.addEventListener('pointerleave',()=>{
 previousPointer=null;planeHot=false;cancelAnimationFrame(hoverFrame);host.classList.remove('windy','hot');
});
document.querySelector('.hero').addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||drag)return;
 mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1;
});
document.querySelector('.hero').addEventListener('pointerleave',()=>{mx=my=0;});
host.addEventListener('pointerdown',e=>{
 if(e.button)return;
 previousPointer=null;cancelAnimationFrame(hoverFrame);moved=false;drag={x:e.clientX,start:target};host.setPointerCapture(e.pointerId);
});
host.addEventListener('pointermove',e=>{
 if(drag)target=drag.start-(e.clientX-drag.x)*6/host.clientWidth;
});
host.addEventListener('lostpointercapture',()=>drag=null);
host.addEventListener('keydown',e=>{
 if(e.key.toLowerCase()==='f'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)flyBy();
 if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){
  e.preventDefault();target=e.key==='Home'?0:target+(e.key==='ArrowLeft'?-1:1)*PI/6;
 }
});

new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['class']});
new ResizeObserver(resize).observe(host);
new IntersectionObserver(([e])=>active=e.isIntersecting).observe(host);
host.addEventListener('click',e=>{
 if(moved)return;
 const part=hitTest(e);
 if(part==='lens')document.querySelector('#scope').click();
 if(part==='plane'||part==='wheel')flyBy();
});
resize();host.append(canvas);host.classList.add('ready');host.tabIndex=0;
requestAnimationFrame(frame);

canvas.addEventListener('webglcontextlost',()=>{
 host.classList.remove('ready');host.tabIndex=-1;
 canvas.hidden=true;
 active=false;
});
canvas.addEventListener('webglcontextrestored',()=>{
 canvas.hidden=false;
 active=true;
 resize();
 host.classList.add('ready');host.tabIndex=0;
});



})();
