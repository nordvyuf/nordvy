const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const still=()=>reduce.matches||new URLSearchParams(location.search).has('utan-rorelse');
function motion(){document.documentElement.classList.toggle('still',still())}
motion();reduce.addEventListener('change',motion);
const money=n=>n.toLocaleString('sv-SE')+' kr';
const blind=$('.blind'),cord=$('#cord'),scene=$('.scene');
let value=still()?1:0,goal=value,v=0,grab=null,raf;
function paint(){
  blind.style.height=(100-value*95)+'%';
  scene.style.setProperty('--light',value);
  blind.classList.toggle('open',value>.58);
  cord.setAttribute('aria-expanded',value>.5);
  cord.querySelector('span').textContent=value>.58?'Dra ner gardinen':'Dra upp gardinen';
}
function move(){
  v=(v+(goal-value)*.115)*(grab?.65:.78);value+=v;
  if(still()||Math.abs(value-goal)+Math.abs(v)<.001){value=goal;v=0;raf=null}
  else raf=requestAnimationFrame(move);
  value=Math.max(-.012,Math.min(1.015,value));paint();
}
function set(n){goal=Math.min(1,Math.max(0,n));if(!raf)raf=requestAnimationFrame(move)}
paint();
cord.onpointerdown=e=>{grab={y:e.clientY,n:value};cord.setPointerCapture(e.pointerId)};
cord.onpointermove=e=>{if(grab)set(grab.n+(grab.y-e.clientY)/$('.window').offsetHeight/.95)};
cord.onpointerup=e=>{if(grab&&Math.abs(e.clientY-grab.y)<5)set(value>.5?0:1);grab=null};
cord.onpointercancel=()=>grab=null;
cord.onclick=e=>{if(!e.detail)set(value>.5?0:1)};
cord.onkeydown=e=>{if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();set(e.key==='Home'?0:e.key==='End'?1:goal+(e.key==='ArrowUp'?.15:-.15))}};
blind.onclick=e=>{if(!cord.contains(e.target))set(value>.5?0:1)};
const room=$('#room'),from=$('#from'),to=$('#to'),form=$('form'),result=$('#fraga div');
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const next=s=>new Date(Date.parse(s)+86400000).toISOString().slice(0,10);
from.min=iso(new Date());from.value=next(from.min);to.value=next(next(from.value));
function update(){
  if(from.value){to.min=next(from.value);if(to.value&&to.value<to.min)to.value=to.min}
  const n=(to.valueAsNumber-from.valueAsNumber)/86400000;
  $('output').textContent=n>0?n+(n===1?' natt':' nätter')+' · '+money(n*[1450,1250,1350][room.selectedIndex]):'Välj datum';
}
function choose(i){
  room.selectedIndex=i;
  all('.rooms button').forEach((b,j)=>{b.setAttribute('aria-expanded',i===j);b.nextElementSibling.hidden=i!==j});
  const img=$('#rum img');img.src='gard'+i+'.webp';img.alt=room.value;
  form.hidden=false;result.hidden=true;update();
}
all('.rooms button').forEach((b,i)=>b.onclick=()=>choose(i));
room.onchange=()=>choose(room.selectedIndex);form.oninput=update;choose(0);
form.onsubmit=e=>{
  e.preventDefault();result.hidden=false;form.hidden=true;
  $('#fraga div p').textContent=room.value+', '+$('#guests').value+' '+($('#guests').value==='1'?'gäst':'gäster')+', '+from.value+' till '+to.value+'. '+$('output').textContent;
};
$('#fraga div button').onclick=()=>choose(room.selectedIndex);
