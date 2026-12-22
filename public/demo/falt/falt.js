(()=>{
'use strict';
const $=id=>document.getElementById(id);
const hero=$('start'), light=$('light'), halo=$('halo'), toggle=$('switch');
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=clamp(t);return t*t*(3-2*t)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let film=null,frame=0,on=false,wave=0,strength=0,target=0,x=.5,y=.6,tx=x,ty=y,prev=0;
function draw(w,s,u,v,pressed){
 const a=hero.clientWidth,b=hero.clientHeight;
 const cx=a*.5,cy=b*.85;
 const d=Math.hypot(cx,cy),r=w*d*1.25,edge=d*.23;
 const rad=Math.min(a*.43,b*.31)*s,px=u*a,py=v*b;
  const mask=[],glow=[];
 if(film===null){
  for(const [h,k] of lit){
   const radius=Math.min(.35*a,.24*b);
   mask.push('radial-gradient(circle '+radius+'px at '+(h*100)+'% '+(k*100)+'%,black 24%,transparent 98%)');
  }
 }
 if(w>0){
  mask.push('radial-gradient(circle at '+cx+'px '+cy+'px,black '+Math.max(0,r-edge)+'px,transparent '+r+'px)');
  const alpha=.24*Math.sin(w*Math.PI);
  glow.push('radial-gradient(circle at '+cx+'px '+cy+'px,transparent '+Math.max(0,r-edge)+'px,rgba(255,176,77,'+alpha+') '+Math.max(0,r-edge*.5)+'px, transparent '+r+'px)');
 }
 if(s>.001){
  const pos='circle '+rad+'px at '+px+'px '+py+'px,';
  mask.push('radial-gradient('+pos+'black 28%,#000e 45%,transparent 100%)');
  glow.push('radial-gradient('+pos+'#ffc77940 0%,#ffb55418 48%,transparent 94%)');
 }
 light.style.maskImage=mask.join(',')||'linear-gradient(transparent,transparent)';
 halo.style.background=glow.join(',')||'none';
 toggle.style.setProperty('--press',1-.082*Math.sin(w*2*Math.PI)*Math.pow(1-w,2)+.066*Math.sin(w*Math.PI));
 toggle.style.setProperty('--angle',w*117+'deg');
 if(toggle.getAttribute('aria-pressed')!==String(pressed)){
  toggle.setAttribute('aria-pressed',String(pressed));
  toggle.querySelector('span').textContent=pressed?'Släck trädgården':'Tänd trädgården';
 }
}
function tick(t){
 frame=0;if(film!==null)return;
 const dt=prev?Math.min(50,t-prev):16;prev=t;
 const ease=reduced.matches?1:1-Math.exp(-dt/66);
 const move=(a,b)=>Math.abs(a-b)<.001?b:a+(b-a)*ease;
 x=move(x,tx);y=move(y,ty);strength=move(strength,target);
 wave=reduced.matches?+on:clamp(wave+(on?1:-1)*dt/1450);
 draw(smooth(wave),strength,x,y,on);
 if(wave!==+on||strength!==target||x!==tx||y!==ty)wake();else prev=0;
}
function wake(){if(!frame&&film===null)frame=requestAnimationFrame(tick)}
const lit=new Set();
const lamps=[[.43,.43,'Vänster fasadlampa'],[.66,.43,'Höger fasadlampa'],[.14,.44,'Träd'],[.91,.6,'Gräs'],[.16,.74,'Yttre gångljus'],[.69,.63,'Mittenljus på gången'],[.43,.58,'Gångljus vid dörren']];
const spots=lamps.map(([h,k,name])=>{
 const button=document.createElement('button');
 button.className='spot';
 button.setAttribute('aria-label',name);
 button.setAttribute('aria-pressed','false');
 button.addEventListener('click',()=>{
  const point=button.point;
  if(lit.has(point))lit.delete(point);else lit.add(point);
  button.setAttribute('aria-pressed',String(lit.has(point)));
  fade();
 });
 hero.insertBefore(button,hero.querySelector('.controls'));
 return {h,k,button};
});
function place(){
 const a=hero.clientWidth,b=hero.clientHeight;
 const width=Math.max(a,b*2/3),height=width*1.5;
 lit.clear();
 for(const {h,k,button} of spots){
  const u=width*(h-.5)+a*.5,v=height*(k-.54)+b*.54;
  button.point=[u/a,v/b];
  button.style.left=u+'px';
  button.style.top=v+'px';
  button.hidden=on||u<8||u>a-8||v<110||v>b*.81;
  button.setAttribute('aria-pressed','false');
 }
}
place();
function aim(e){
 if(film!==null||on||e.target.closest('#switch,a'))return fade();
 const box=hero.getBoundingClientRect();
 tx=(e.clientX-box.left)/box.width;ty=(e.clientY-box.top)/box.height;
 if(!strength){x=tx;y=ty}
 target=1;wake();
}
function fade(){target=0;wake()}
hero.addEventListener('pointermove',aim);
hero.addEventListener('pointerdown',aim);
for(const event of ['pointerleave','pointercancel'])hero.addEventListener(event,fade);
hero.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')fade()});
toggle.addEventListener('click',()=>{if(film===null){on=!on;place();fade()}});

const ctx=document.querySelector('canvas').getContext('2d'),beam=$('beams').getContext('2d');
ctx.scale(3,3);beam.scale(3,3);
let seed=312;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function rect(x,y,w,h,fill,stroke){
 if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
 if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h)}
}
function line(points,color,weight=.6){
 ctx.beginPath();ctx.lineWidth=weight;ctx.strokeStyle=color;
 points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke();
}
function circle(x,y,r,fill,stroke){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.6;ctx.stroke()}
}
function tree(x,y,r){
 circle(x+4,y+6,r,'#061b1599');
 circle(x,y,r,'#28463b','#a89e7466');
 for(let i=0;i<56;i++){
  const n=rand()*6.28,dx=Math.sin(n),dy=Math.cos(n),d=(.45+rand()*.5)*r;
  const X=x+d*dx,Y=y+d*dy;
  circle(X,Y,r*(rand()*.16+.055),['#365743','#244638','#3b5842','#183f31'][i%4],'#a2b17d66');
  if(i%3===0)line([[x,y],[x+dx*d*.43,y+dy*d*.6],[X,Y]],'#b9bb8d7a');
 }
 circle(x,y,r*1.14,null,'#d0bc8266');circle(x,y,1.8,'#bbc18d');
}
function blueprint(){
 rect(0,0,400,410,'#173629');
 for(let i=0;i<410;i+=20){
  line([[i,0],[i,410]],'#e0efbd15');line([[0,i],[400,i]],'#e0efbd15');
 }
 rect(13,13,374,384,null,'#e6d3a088');
 for(let i=0;i<4500;i++)circle(24+rand()*352,30+rand()*350,rand()*.7,'#ede6b32c');
 for(let i=0;i<29;i++){
  const x=i*12+30;
  if(x<176||x>225)tree(x,376,7);
  tree(x,35,7);
 }
 for(let i=0;i<23;i++){
  tree(29,55+i*14,7);tree(370,55+i*14,7);
 }
 rect(75,72,267,112,'#071f18');
 rect(65,62,270,112,'#45554a','#f7e6bd');
 for(let i=66;i<335;i+=4)line([[i,63],[i,173]],'#bcb79966');
 line([[65,62],[121,118],[65,174]],'#ffecba',1);
 line([[335,62],[279,118],[335,174]],'#ffecba',1);
 line([[121,118],[279,118]],'#fff4d3',1.5);
 rect(154,174,92,27,'#677164','#e7d8af');
 for(let i=0;i<5;i++)line([[154,180+i*5],[246,180+i*5]],'#d4cda2');
 for(let i=0;i<13;i++){
  const x=200+19*Math.sin(i*.52);
  rect(x-18,204+i*14,36,11,'#647365','#b7bda0');
  line([[x-12+i%4*5,204+i*14],[x-12+i%4*5,215+i*14]],'#284133');
 }
 for(let i=0;i<18;i++){
  tree(51+rand()*48,180+rand()*159,6+rand()*9);
  tree(305+rand()*45,180+rand()*159,6+rand()*9);
 }
 for(let [x,y,r] of [[74,84,38],[332,79,31],[109,198,21],[280,199,17],[99,267,50],[136,315,24],[303,252,31],[284,315,44],[64,344,17]])tree(x,y,r);
 ctx.fillStyle='#ffefc9';ctx.font='12px Georgia';ctx.fillText('N',350,26);
 line([[366,28],[370,17],[374,28],[370,25],[366,28]],'#ffefc9',1);
}
blueprint();
const zones=[
 {name:'Entré',price:1200,xy:[200,150],lights:[[151,179,59],[249,179,59]]},
 {name:'Gång',price:1500,xy:[218,246],lights:[[183,219,43],[246,261,40],[162,309,42],[218,356,42]]},
 {name:'Träd',price:1900,xy:[94,263],lights:[[116,258,76],[274,318,66],[317,242,48],[80,85,50]]}
];
let selections=[0,0,0],visual=[0,0,0],animation=0;
function paint(values){
 beam.clearRect(0,0,400,410);
 beam.globalCompositeOperation='lighter';
 zones.forEach(({lights},i)=>{
  lights.forEach(([x,y,r])=>{
   const f=values[i];
   if(!f)return;
   beam.globalAlpha=f;
   const g=beam.createRadialGradient(x,y,0,x,y,r*(.5+.5*f));
   g.addColorStop(0,'#fffadc');g.addColorStop(.08,'#ffb747');g.addColorStop(.4,'#e489287f');g.addColorStop(1,'#da781100');
   beam.fillStyle=g;beam.fillRect(x-r,y-r,r*2,r*2);
   beam.fillStyle='#fff9cd';beam.beginPath();beam.arc(x,y,3,0,7);beam.fill();
  });
 });
}
function money(n){return n.toLocaleString('sv-SE')+' kr'}
let lastChoice='';
function update(values){
 if(lastChoice===values.join())return;
 lastChoice=values.join();
 let total=3500;
 const rows=[['Grundplan',total]];
 zones.forEach(({name,price,controls},i)=>{
  controls.forEach(button=>button.setAttribute('aria-pressed',String(!!values[i])));
  if(values[i]){total+=price;rows.push([name,price])}
 });
 document.querySelector('output').value=$('total').textContent=money(total);
 $('lines').innerHTML=rows.map(([name,price])=>'<div class="line"><span>'+name+'</span><span>'+money(price)+'</span></div>').join('');
 $('summary').textContent='Jag vill beställa en ljusplan för min trädgård i Skåne.\n\n'+rows.map(([name,price])=>name+' · '+money(price)).join('\n')+'\n\nTotalt inkl. moms '+money(total)+'\n\n';
}
zones.forEach((zone,i)=>{
 zone.controls=['zones','map'].map(id=>{
  const button=document.createElement('button');
  if(id==='map'){
   button.className='pin';button.style.left=zone.xy[0]/4+'%';button.style.top=zone.xy[1]/4.1+'%';button.setAttribute('aria-label',zone.name);
  }else button.textContent=zone.name;
  button.onclick=()=>{
   if(film!==null)return;
   selections[i]=1-selections[i];update(selections);
   cancelAnimationFrame(animation);
   const from=[...visual],start=performance.now();
   function step(now){
    if(film!==null)return;
    const k=reduced.matches?1:smooth((now-start)/510);
    visual=selections.map((v,j)=>from[j]+(v-from[j])*k);
    paint(visual);if(k<1)animation=requestAnimationFrame(step);
   }
   animation=requestAnimationFrame(step);
  };
  $(id).append(button);return button;
 });
});
update(selections);
$('request').onclick=()=>$('preview').parentElement.showModal();
const chapters=['start','studio','wall','plan','quote'].map($);
const closeup=document.querySelector('#studio .lens'),wall=document.querySelector('#wall .lens');
function macro(a,b){
 closeup.style.setProperty('--dim',1-smooth(a*1.95));
 closeup.style.backgroundSize=(205+a*47)+'% auto';
 closeup.style.backgroundPosition=(83-a*3)+'% '+(68+a*2)+'%';
 wall.style.setProperty('--dim',1-smooth(b*2.15));
 wall.style.backgroundSize='max('+(165+b*18)+'%, '+(122+b*14)+'vh) auto';
 wall.style.backgroundPosition=(innerWidth>innerHeight?90-b*5:75-b*3)+'% '+(46-b*2)+'%';
}
function live(){
 if(film!==null)return;
 const p=chapter=>clamp((innerHeight-chapter.getBoundingClientRect().top)/(innerHeight+chapter.offsetHeight));
 macro(reduced.matches?1:p($('studio'))*1.5,reduced.matches?1:p($('wall'))*1.5);
}
window.addEventListener('scroll',live,{passive:true});
live();
function seek(seconds){
 film=clamp(seconds/30)*30;
 document.documentElement.classList.add('film');
 const t=film,e=(a,b)=>smooth((t-a)/(b-a));
 const w=e(2.5,4.7),s=(.75+.34*e(0,.5))*(1-e(2.65,3.8));
 draw(w,s,.32+.43*e(.35,2.4),.62-.2*e(0,1.55)+.21*e(1.6,2.95),t>=2.68);
 macro(e(6.7,11.8),e(11.9,17.4));
 const values=[18.8,20.45,22.1].map(start=>e(start,start+.9));
 update(values.map(v=>Number(v>0)));paint(values);
  document.querySelector('.photo').style.setProperty('--zoom',1+.13*(1-e(24.8,30)));
 document.querySelectorAll('.invoice .line,.invoice .price').forEach((row,n)=>{
  row.style.setProperty('--enter',e(25.55+.24*n,26.24+.24*n));
 });
 const index=e(5.6,7.35)+e(10.65,12.58)+e(16.05,18.05)+e(24.45,26.5);
 const i=Math.min(3,Math.floor(index)),top=chapters[i].offsetTop+(chapters[i+1].offsetTop-chapters[i].offsetTop)*(index-i);
 window.scrollTo({top,behavior:'instant'});
}
function reset(){
 document.documentElement.classList.remove('film');
 document.querySelector('.photo').style.removeProperty('--zoom');film=null;on=false;place();wave=target=strength=prev=0;
 draw(0,0,.5,.5,false);
 update(selections);visual=[...selections];paint(visual);window.scrollTo({top:0,behavior:'instant'});live();
}
window.nordvyFilm={duration:30,seek,reset};
window.addEventListener('resize',()=>{place();if(film===null){wake();live()}else seek(film)});
})();

