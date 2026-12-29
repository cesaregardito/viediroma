"use strict";
const $=id=>document.getElementById(id);
const proj=(lat,lon)=>[(lon-12.5)*82950,(41.9-lat)*111075];
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const distance=(x,y,a,b)=>Math.hypot(x-a,y-b);
const distText=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.max(1,Math.round(d))+' m';
const mapView=(()=>{
 const cv=$('map'),c=cv.getContext('2d',{alpha:false}),grid=new Map(),big=[],local=new Map(),pointers=new Map();
 let tiles,places,stories,ways,onPick,manual,world,storyIds=[],current=0,pin,fix,hit=[],cx=-2477,cy=-53,z=.56,ox,oy,w,h,dpr,frame=0,lastTap=null,gesture,move=false,metrics=new Map();
 const project=(x,y)=>[ox+(x-cx)*z,oy+(y-cy)*z];
 const unproject=(x,y)=>[cx+(x-ox)/z,cy+(y-oy)/z];
 const bounds=(p,s=1)=>{
   let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
   for(let j=s;j<p.length;j+=2){const x=p[j],y=p[j+1];l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
   return [l,t,r,b];
 };
 function add(p,id){
   const b=bounds(p),g={p,id,b};let [l,t,r,u]=b.map(i=>Math.floor(i/300));
   if((r-l+1)*(u-t+1)>45){big.push(g);return}
   for(let x=l;x<=r;x++)for(let y=t;y<=u;y++){let k=x*10000+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(g)}
 }
 function box(l,t,r,b,onlyRoads){
   const found=[],id=++box.tick;
   function accept(g){
    if(g.n===id||(onlyRoads&&!g.id))return;g.n=id;
    if(g.b[0]<=r&&g.b[1]<=b&&g.b[2]>=l&&g.b[3]>=t)found.push(g);
   }
   big.forEach(accept);
   for(let x=Math.floor(l/300);x<=Math.floor(r/300);x++)for(let y=Math.floor(t/300);y<=Math.floor(b/300);y++){
     const a=grid.get(x*10000+y);if(a)a.forEach(accept)
   }
   return found
 }
 box.tick=0;
 function calc(x,y,p){
   let best=Infinity,px,py,inside=false;
   for(let j=3;j<p.length;j+=2){
    let ax=p[j-2],ay=p[j-1],bx=p[j],by=p[j+1],dx=bx-ax,dy=by-ay;
    const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
    const a=ax+t*dx,b=ay+t*dy,d=(x-a)**2+(y-b)**2;
    if(d<best){best=d;px=a;py=b}
    if(p[0]===7&&(ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
   }
   return inside?{d:0,px:x,py:y,inside:true}:{d:Math.sqrt(best),px,py}
 }
 function nearby(x,y,m=90){
   const by=new Map();
   for(const g of box(x-m,y-m,x+m,y+m,true)){
    let a=calc(x,y,g.p);
    if(a.d<=m&&(!by.has(g.id)||by.get(g.id).d>a.d))by.set(g.id,{id:g.id,...a})
   }
   return Array.from(by.values()).sort((a,b)=>a.d-b.d)
 }
 function request(){if(!frame)frame=requestAnimationFrame(draw)}
 function tile(k){
  if(local.has(k))return local.get(k);
  if(!tiles.has(k))return;
  if(local.size>=36)local.delete(local.keys().next().value);
  const shape=archivio.tile(k).map(p=>({p,b:bounds(p,p.length%2)}));
  local.set(k,shape);
  return shape;
 }
 function trace(p,s=1,closed=false){
   c.moveTo(p[s],p[s+1]);
   for(let j=s+2;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);
   if(closed)c.closePath()
 }
 function paint(list,color,width=0){
  if(!list||!list.length)return;
  c.beginPath();for(const p of list)trace(p,p.length%2,!width);
  if(width){c.strokeStyle=color;c.lineWidth=width/z;c.stroke()}else{c.fillStyle=color;c.fill('nonzero')}
 }
 const art=[
  // Ogni monumento apre la scheda della via o della piazza collegata.
  ['Castel Sant’Angelo',41.90305,12.46632,'castle',591],['Piazza Navona',41.8989,12.4731,'obelisk',7683],
  ['Pantheon',41.89861,12.47687,'temple',9528],['Colosseo',41.8902,12.4923,'coliseum',3009],
  ['San Pietro',41.90218,12.4539,'dome',8672],['Piazza del Popolo',41.91088,12.47635,'obelisk',8893],
  ['Fontana di Trevi',41.90091,12.48331,'temple',10736],['Arco di Costantino',41.88977,12.49061,'arch',3009],
  ['San Giovanni',41.8859,12.5056,'temple',5254],['Piazza di Spagna',41.90594,12.4823,'obelisk',10132],
  ['San Paolo',41.8588,12.4776,'temple',8190],['Santa Maria Maggiore',41.8976,12.49846,'dome',6899],
  ['Piazza Venezia',41.89556,12.48292,'temple',11139],['Piazza del Quirinale',41.89945,12.4864,'obelisk',9169],
  ['Piramide Cestia',41.87645,12.4812,'pyramid',8700]
 ].map(([t,a,b,k,id])=>[t,...proj(a,b),k,id]);
 // Architectural symbols, original line drawings in a 48-unit frame.
 function monument(x,y,type){
   c.save();c.translate(x,y);let s=clamp(z*1.6,.68,1.15);c.scale(s,s);c.lineJoin='round';c.lineCap='round';
   const tone='#865137',wall='#fff1cd',shadow='#d79a66';
   function path(d,col){let p=new Path2D(d);if(col){c.fillStyle=col;c.fill(p)}c.lineWidth=1.45;c.strokeStyle=tone;c.stroke(p)}
   path('M-21 16H21M-17 19H17');
   if(type==='castle'){
    path('M-13 6V-8Q0 -13 13 -8V6Z',wall);
    path('M-14 -7v-4h3v2h3v-3h3v2h3v-3h4v3h3v-2h3v3h3v-2h3v4Q0 -10 -14 -7Z',shadow);
    path('M-6 -12V-17H6V-12M0 -17V-22M-4 -21L0 -19L4 -21',wall);
    path('M-19 16L-17 4H17L19 16Z',wall);
    path('M-19 7H19M-4 16V13A4 4 0 0 1 4 13V16M-8 -4V0M-3 -5V-1M3 -5V-1M8 -4V0M-14 10V12M14 10V12',shadow)
   }else if(type==='obelisk'){
    path('M-3 7L-1.6 -16L0 -20L1.6 -16L3 7Z',wall);path('M0 -14V6M-6 7H6V11H-6Z',shadow);
    path('M-16 16L-13 13L-13 10L-7 11L-3 9L3 12L9 9L16 16Z',wall);path('M-17 15Q-10 11 -7 15M4 13L8 16');
   }else if(type==='pyramid'){path('M-17 16L0 -16L17 16ZM0 -16L5 16',wall)}
   else if(type==='coliseum'){
    path('M-20 14V-5Q3 -7 18 -17L20 14Q0 18 -20 14Z',wall);
    for(let i=-16;i<=17;i+=6){for(let j of [3,11])path('M'+i+' '+j+'v-3a1.7 2 0 0 1 3.4 0v3Z',shadow)}
    path('M-20 5H20M0 -7L17 -13')
   }else if(type==='arch'){path('M-16 16V-12H16V16H6V6A6 6 0 0 0 -6 6V16ZM-18 -6H18',wall)}
   else{
    if(type==='dome')path('M-13 -6Q-12 -20 0 -20Q12 -20 13 -6M0 -19V-24M-3 -22H3M-5 -9Q-4 -18 0 -19',wall);
    else path('M-18 2Q-18 -15 0 -15Q18 -15 18 2Z',shadow);
    path('M-15 15V0H15V15Z',shadow);
    for(let i=-14;i<=14;i+=6)path('M'+i+' 15v-15h3v15Z',wall);
    path('M-19 -1L0 -10L19 -1V2H-19ZM-10 -2H10M-18 13H18',wall);
   }
   c.restore()
 }
 const district=[['PONTE',41.90012,12.4687],['PARIONE',41.8971,12.4716],['REGOLA',41.89412,12.47204],['PIGNA',41.8964,12.4789],['TRASTEVERE',41.8884,12.4699],['PRATI',41.907,12.464],['BORGO',41.903,12.460],['TREVI',41.9019,12.4847],['MONTI',41.8947,12.4944],['CAMPO MARZIO',41.9074,12.478],['TESTACCIO',41.879,12.475],['ESQUILINO',41.895,12.505],['CELIO',41.886,12.497],['OSTIENSE',41.865,12.482],['SAN LORENZO',41.896,12.515],['PIGNETO',41.888,12.532],['EUR',41.83,12.47],['PARIOLI',41.925,12.497],['FLAMINIO',41.928,12.469],['OSTIA',41.73,12.28],['NOMENTANO',41.91,12.518],['GARBATELLA',41.861,12.493],['TOR PIGNATTARA',41.88,12.55]].map(([n,a,b])=>[n,...proj(a,b)]);
 function draw(){
  frame=0;if(!world||!w||(!current&&!fix))return;
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#efe9da';c.fillRect(0,0,w,h);
  c.save();c.translate(ox-cx*z,oy-cy*z);c.scale(z,z);c.lineJoin=c.lineCap='round';
  let [l,t]=unproject(-45,-45),[r,b]=unproject(w+45,h+45);
  const items=box(l,t,r,b,false),layers=Array.from({length:18},()=>[]),homes=[];
  if(z>.175)for(let i=Math.floor((l-220)/1500);i<=Math.floor((r+220)/1500);i++)for(let j=Math.floor((t-220)/1500);j<=Math.floor((b+220)/1500);j++){
    const block=tile(i+'_'+j);if(!block)continue;
    for(const a of block){
     if(a.b[0]>r||a.b[1]>b||a.b[2]<l||a.b[3]<t)continue;
     if(a.p.length%2)layers[a.p[0]].push(a.p);else homes.push(a.p)
    }
  }
  let labels=[];
  for(const g of items){
   if(g.id){let k=g.p[0];layers[k===7?7:10+k].push(g.p);if(g.id!==current)labels.push(g)}
   else layers[g.p[0]].push(g.p);
  }
  paint(layers[2],'#c4d7b6');paint(layers[1],'#94c9ca');paint(layers[3],'#e8dfc7');
  if(homes.length){
   c.beginPath();for(const p of homes)trace(p,0,true);
   c.fillStyle='#dfd5c3';c.fill('evenodd');c.strokeStyle='#d5c9b4';c.lineWidth=.55/z;c.stroke()
  }
  paint(layers[7],'#fff9e9');paint(layers[4],'#bdb6a9',1.25);
  let min=z<.052?4:z<.105?3:z<.23?2:z<.38?1:0;
  let widths=[.95,2.1,3.8,5.5,7.5,9,10].map((n,i)=>n*clamp(Math.pow(z*2,.68),.2,3));
  for(let k=min;k<=6;k++)paint(layers[10+k],'#cfc4b0',widths[k]+(k>=3?1.8:1));
  for(let k=min;k<=6;k++)paint(layers[10+k],k>4?'#fff5d0':'#fffcf3',widths[k]);
  if(ways[current]){
    for(let p of ways[current])if(p[0]===7)paint([p],'#f4af8b');
    paint(ways[current],'#fff7e2',8);paint(ways[current],'#cf522e',4.6)
  }
  c.restore();
  const index=new Map();let visibleH=Math.min(h,$('sheet').offsetTop),hh=(w>710||w>h)?h:visibleH;
  let sx,sy;
  const reserve=(x,y,a,d,force=false)=>{
   const A=x-a/2,B=y-d/2,C=x+a/2,D=y+d/2;
   const first=Math.floor(A/64),last=Math.floor(C/64),up=Math.floor(B/64),down=Math.floor(D/64);
   if(!force){
    if(A<0||C>w||D>hh||B<0)return false;
    for(let i=first;i<=last;i++)for(let j=up;j<=down;j++){
     const set=index.get(i*1000+j);
     if(set&&set.some(q=>A<q[2]&&C>q[0]&&B<q[3]&&D>q[1]))return false;
    }
   }
   const rect=[A,B,C,D];
   for(let i=first;i<=last;i++)for(let j=up;j<=down;j++){
    const k=i*1000+j;
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(rect);
   }
   return true;
  };
  if(pin){[sx,sy]=project(...pin);reserve(sx,sy-19,51,59,true)}
  for(const id of ['bar','sheet','ref','locate','zoom']){
   const el=$(id),b=el.getBoundingClientRect();
   if(!b.height||!b.width||getComputedStyle(el).visibility==='hidden')continue;
   reserve(b.left+b.width/2,b.top+b.height/2,b.width+9,b.height+9,true);
  }
  function type(text,x,y,font,color,angle=0,halo='#fffbee'){
   c.save();c.font=font;c.translate(x,y);c.rotate(angle);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle=halo;c.lineWidth=3.1;c.strokeText(text,0,0);c.fillStyle=color;c.fillText(text,0,0);c.restore()
  }
  hit=[];let printed=new Set();
  if(z>.26){
   const riv=[[-2592,-202,-.16],[-2196,-348,-.75],[-2020,-903,-1.44],[-2716,670,.66]];
   for(let [a,b,ang] of riv){
    let [x,y]=project(a,b);if(!reserve(x,y,55,17))continue;
    type('Tevere',x,y,'italic bold 11.5px DM','#387678',ang,'#94c9ca');break;
   }
  }
  if(z>.23)for(let [n,a,d,k,dest] of art){
   const [x,y]=project(a,d);if(!reserve(x,y,46,43))continue;
   monument(x,y,k);printed.add(n);
   if(places[dest])hit.push({x,y,id:dest,r:24});
   const width=n.length*5.7+5;
   if(reserve(x,y+30,width,16)){
    type(n,x,y+30,'bold 10px DM','#795438');
    if(places[dest])hit.push({x,y:y+30,id:dest,width,angle:0});
   }
  }
  if(z<=.44)for(let [name,a,d] of district){
   let [x,y]=project(a,d);if(reserve(x,y,name.length*8.6,22))type(name,x,y,'bold 12px DM','#746959')
  }
  if(z>.08){
   labels.sort((a,b)=>(b.p[0]-a.p[0])||((b.b[2]-b.b[0]+b.b[3]-b.b[1])-(a.b[2]-a.b[0]+a.b[3]-a.b[1])));
   const done=new Set();
   for(let g of labels){
    if(done.has(g.id)||g.p[0]<min)continue;
    let [a,d,A,D]=g.b,len=Math.hypot(A-a,D-d)*z,n=places[g.id][0];
    if(printed.has(n)||len<45||len<n.length*(z<.32?5.3:4.1))continue;
    let sq=g.p[0]===7||/^Piazz|^Largo/.test(n),important=g.p[0]>=3;
    const font=(important?'bold ':'')+(sq?11.4:important?11.7:10.8)+'px DM';
    let sz=metrics.get(font+n);if(!sz){c.font=font;sz=c.measureText(n).width;metrics.set(font+n,sz)}
    const p=g.p,m=Math.max(1,Math.floor((p.length-3)/4))*2-1;
    let ax=p[m],ay=p[m+1],bx=p[m+2],by=p[m+3],angle=sq?0:Math.atan2(D-d,A-a);
    if(!sq)angle=Math.atan2(p[p.length-1]-p[2],p[p.length-2]-p[1]);
    if(angle>Math.PI/2)angle-=Math.PI;if(angle<-Math.PI/2)angle+=Math.PI;
    let [x,y]=project(sq?(a+A)/2:(ax+bx)/2,sq?(d+D)/2:(ay+by)/2);
    if(!reserve(x,y,Math.abs(Math.cos(angle))*sz+14,Math.abs(Math.sin(angle))*sz+15))continue;
    type(n,x,y,font,sq?'#755740':important?'#6c6459':'#70685d',angle);done.add(g.id);
    // Il rettangolo segue l'inclinazione del nome, anche se la via curva.
    hit.push({x,y,id:g.id,width:sz+8,angle,road:true})
   }
  }
  for(const id of storyIds){
   if(id===current)continue;const a=places[id];
   if(a[1]<l||a[1]>r||a[2]<t||a[2]>b)continue;
   let [x,y]=project(a[1],a[2]);if(!reserve(x,y,z<.2?44:52,z<.2?40:45))continue;
   hit.push({x,y,id,r:18});c.beginPath();c.arc(x,y,z<.2?3.5:5,0,Math.PI*2);c.fillStyle='#bf4b2d';c.fill();c.strokeStyle='#fff9ef';c.lineWidth=2;c.stroke();
  }
  if(fix){
   let [x,y]=project(...fix);c.beginPath();c.arc(x,y,Math.min(160,fix[2]*z),0,Math.PI*2);c.fillStyle='#168fc72a';c.fill();
   c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fillStyle='#197db3';c.fill();c.strokeStyle='white';c.lineWidth=2.5;c.stroke()
  }
  if(pin&&Number.isFinite(sx)){
   c.save();c.translate(sx,sy);c.fillStyle='#68331945';c.beginPath();c.ellipse(0,3,7,2.7,0,0,Math.PI*2);c.fill();
   const marker=new Path2D('M0 0 C-3 -5 -19 -18 -19 -29 A19 19 0 1 1 19 -29 C19 -18 3 -5 0 0Z');
   c.fillStyle=current?'#b64123':'#156f9e';c.shadowColor='#5d2c2166';c.shadowBlur=6;c.shadowOffsetY=3;c.fill(marker);c.shadowColor='transparent';c.lineWidth=2.4;c.strokeStyle='#fff9e9';c.stroke(marker);
   c.lineWidth=1.8;c.lineJoin=c.lineCap='round';
   if(!current){c.beginPath();c.arc(0,-29,6,0,Math.PI*2);c.fillStyle='white';c.fill()}
   else c.stroke(new Path2D('M0 -21 Q-4 -24 -10 -23 V-36 Q-5 -37 0 -34 Q5 -37 10 -36 V-23 Q4 -24 0 -21 V-34'));
   c.restore()
  }
  let m=[10,20,50,100,200,500,1000,2000,5000].find(v=>v*z>40)||5000;
  $('scale').style.width=m*z+'px';$('scale').dataset.scale=distText(m)
 }
 function resize(){
  dpr=Math.min(window.devicePixelRatio||1,2.25);w=cv.clientWidth;h=cv.clientHeight;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const sh=$('sheet').offsetHeight;
  let wide=window.matchMedia('(min-width:710px),(orientation:landscape) and (max-height:520px)').matches;

  ox=wide?(w+$('sheet').offsetWidth)/2:w/2;
  const top=$('bar').getBoundingClientRect().bottom;
  if(wide)oy=h*.49;
  else if(!$('sheet').classList.contains('open')||!oy)oy=top+(h-sh-top)*.5+5;
  document.documentElement.style.setProperty('--sheetH',sh+'px');request()
 }
 function start(){
  const q=Array.from(pointers.values());if(!q.length)return;
  const a=q[0],b=q[1]||a,x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
  gesture={x,y,z,at:unproject(x,y),size:distance(...a,...b)||1};
 }
 function targetAt(x,y){
  if(pin&&current){
   const [px,py]=project(...pin);
   if(distance(x,y,px,py-24)<27)return {id:current,at:pin,expand:true};
  }
  for(const item of hit){
   const dx=x-item.x,dy=y-item.y;
   if(item.r){
    if(dx*dx+dy*dy<=item.r*item.r)return item;
   }else{
    const cs=Math.cos(item.angle),sn=Math.sin(item.angle);
    if(Math.abs(dx*cs+dy*sn)<=item.width/2 && Math.abs(dy*cs-dx*sn)<=10)return item;
   }
  }
  return null;
 }
 function tap(x,y){
  if(!world)return;
  const item=targetAt(x,y);
  if(item){
   lastTap=null;
   if(!item.expand)manual();
   // Mantieni in vista il tratto indicato, anche sulle strade molto lunghe.
   let point=null;
   if(item.road){
    const [a,b]=unproject(x,y);
    const g=nearby(a,b,clamp(50/z,30,300)).find(g=>g.id===item.id);
    if(g)point=[g.px,g.py];
   }
   onPick(item.id,item.expand?pin:point,!!item.expand);
   return;
  }
  const [a,b]=unproject(x,y),now=Date.now();
  if(lastTap&&now-lastTap.time<320&&distance(x,y,lastTap.x,lastTap.y)<15){
   z=Math.min(3,z*1.8);cx=a;cy=b;manual();request();lastTap=null;return
  }
  lastTap={x,y,time:now};
  const g=nearby(a,b,clamp(22/z,12,100))[0];
  if(g){manual();onPick(g.id,[g.px,g.py],false)}
  else onPick(0);
 }
 function position(e){
  const r=cv.getBoundingClientRect();
  return [(e.clientX-r.left)*w/(r.width||w),(e.clientY-r.top)*h/(r.height||h)];
 }
 let lastEnd=null;
 function clearGesture(){
  pointers.clear();gesture=null;move=false;lastTap=null;lastEnd=null;
  cv.classList.remove('moving');
 }
 function finish(e,cancelled){
  if(!pointers.has(e.pointerId))return;
  const [x,y]=position(e);
  const isTap=!cancelled&&!move&&pointers.size===1&&gesture&&
    distance(x,y,gesture.x,gesture.y)<(e.pointerType==='touch'?12:7);
  pointers.delete(e.pointerId);
  lastEnd={x,y,time:Date.now()};
  if(!pointers.size){gesture=null;move=false;cv.classList.remove('moving')}
  else{move=true;start()}
  if(isTap)tap(x,y);
 }
 cv.onpointerdown=e=>{
  if(!world||e.button>0)return;
  if(e.isPrimary&&pointers.size)clearGesture();
  lastEnd=null;
  pointers.set(e.pointerId,position(e));
  if(pointers.size>1){move=true;lastTap=null}
  start();
  try{cv.setPointerCapture?.(e.pointerId)}catch(_){/* Il rilascio è ascoltato anche sulla finestra. */}
 };
 cv.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  if(e.pointerType==='mouse'&&e.buttons===0){finish(e,true);return}
  pointers.set(e.pointerId,position(e));
  const q=Array.from(pointers.values()),a=q[0],b=q[1]||a;
  const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
  if(!move&&distance(x,y,gesture.x,gesture.y)<(e.pointerType==='touch'?12:7))return;
  if(!move||pointers.size>1)manual();
  move=true;lastTap=null;cv.classList.add('moving');
  if(q.length>1)z=clamp(gesture.z*distance(...a,...b)/gesture.size,.03,3);
  cx=clamp(gesture.at[0]-(x-ox)/z,-22800,29550);cy=clamp(gesture.at[1]-(y-oy)/z,-26800,27200);request()
 };
 cv.onpointerup=e=>finish(e,false);
 cv.onpointercancel=cv.onlostpointercapture=e=>finish(e,true);
 window.addEventListener('pointerup',e=>finish(e,true));
 window.addEventListener('pointercancel',e=>finish(e,true));
 window.addEventListener('blur',clearGesture);
 document.addEventListener('visibilitychange',clearGesture);
 cv.onclick=e=>{
  if(!world||e.button>0||pointers.size)return;
  const [x,y]=position(e);
  // Un tap può generare anche un click. Attiva il bersaglio una volta sola.
  const prev=lastEnd;lastEnd=null;
  if(prev&&Date.now()-prev.time<850&&distance(x,y,prev.x,prev.y)<24)return;
  tap(x,y);
 };
 cv.onwheel=e=>{
  e.preventDefault();manual();lastTap=null;
  const [x,y]=position(e),a=unproject(x,y);
  z=clamp(z*Math.exp(-e.deltaY*.002),.03,3);
  cx=a[0]-(x-ox)/z;cy=a[1]-(y-oy)/z;request()
 };
 return {
  init(data,s,roads,t,keys,cb,gestureCb){
   places=data;stories=s;ways=roads;tiles=new Set(keys);onPick=cb;manual=gestureCb;
   for(let row of t)add(row,0);
   for(let i of Object.keys(ways))for(let row of ways[i])add(row,+i);
   storyIds=Object.keys(stories).map(Number);world=true;
   window.addEventListener('resize',resize);
   if(window.ResizeObserver)new ResizeObserver(resize).observe($('sheet'));
   document.fonts.ready.then(()=>{metrics.clear();resize()});resize()
  },
  select(i,p,center=true,reset=false){
   current=i;pin=p;
   if(p&&center){[cx,cy]=pin;if(reset||z<.25)z=clamp(innerWidth/870,.36,.66)}
   resize()
  },
  zoom(factor){manual();z=clamp(z*factor,.03,3);request()},
  setFix(f){fix=f;request()},
  xy:()=>[cx,cy],resize,nearby,project
 }
})();
