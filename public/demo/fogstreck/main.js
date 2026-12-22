const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const still=()=>reduce.matches||new URLSearchParams(location.search).has('utan-rorelse');
function motion(){document.documentElement.classList.toggle('still',still())}
motion();reduce.addEventListener('change',motion);
const board=$('.board'),plane=$('#plane'),canvas=$('canvas'),ctx=canvas.getContext('2d');
let pos=0,goal=0,cut=still()?1:0,speed=0,hold=null,frame=0,auto=false,returning=false;
let curls=[],tick=0;
plane.disabled=still();
function edge(){
  const blade=(16+pos*span()+plane.offsetWidth*.64)/canvas.width;
  return Math.min(blade,pos*3)+Math.max(0,(pos-.9)*10)*(1-blade);
}
function size(){
  canvas.width=board.clientWidth;canvas.height=board.clientHeight;paint();
}
const span=()=>board.clientWidth-plane.offsetWidth-32;
function paint(){
  plane.style.transform='translateX('+pos*span()+'px) rotate('+Math.max(-5,Math.min(4,-speed*80))+'deg)';
  board.style.setProperty('--cut',cut*100+'%');
  $('#hint').firstChild.textContent=cut>.98?'Hyvla igen ':pos>.15?'Fortsätt hyvla ':'Dra hyveln åt höger ';
}
function animate(){if(!frame)frame=requestAnimationFrame(step)}
function step(){
  frame=0;tick++;
  const prev=pos;
  speed=(speed+(goal-pos)*(auto?.014:.14))*(auto?.74:.55);
  pos=Math.min(1,Math.max(0,pos+speed));
  if(Math.abs(pos-goal)+Math.abs(speed)<.002){pos=goal;speed=0}
  if(!returning)cut=Math.max(cut,edge());
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const x=16+span()*pos+plane.offsetWidth*.67,y=canvas.height*.755;
  if(!returning&&(pos>prev || (hold&&pos>0))){
    const len=Math.min(1,pos*4);
    ribbon(x,y,len,0,1);
    if(pos>prev&&tick%7===0)curls.push({x:x+65,y:y-49,vx:Math.random()*7-2,vy:-3-Math.random()*6,r:0,spin:Math.random()*.23-.1,s:.3+Math.random()*.6});
  }
  curls=curls.filter(c=>c.y<canvas.height+140);
  for(const c of curls){
    c.x+=c.vx;c.y+=c.vy;c.vy+=.32;c.r+=c.spin;
    ribbon(c.x,c.y,.68,c.r,c.s);
  }
  paint();
  if(!hold && pos===1 && !returning){goal=0;returning=true;auto=true}
  if(pos===0&&returning)returning=auto=false;
  if(pos!==goal||curls.length||speed)animate();
}
function ribbon(x,y,length,angle,scale){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const s=Math.min(1.3,canvas.width/890+.22)*scale;
  ctx.scale(s,s);ctx.lineCap='round';
  let px=0,py=0;
  for(let j=1;j<=100*length;j++){
    const t=j/100,a=t*18.85,r=37-t*18;
    const u=165*t+Math.sin(a)*r,v=-126*t+(Math.cos(a)-1)*r;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(u,v);
    ctx.lineWidth=5+13*Math.abs(Math.cos(a));ctx.strokeStyle='hsl(37 69% '+(60+28*Math.sin(a+.4))+'%)';ctx.stroke();
    px=u;py=v;
  }
  ctx.restore();
}
function push(){
  if(still())return;
  if(cut>.98){cut=pos=speed=0}
  returning=false;auto=true;goal=1;animate();
}
plane.onpointerdown=e=>{
  if(still())return;
  hold={x:e.clientX,p:pos};plane.setPointerCapture(e.pointerId);
  goal=pos;auto=returning=false;if(cut>.98)cut=0;
};
plane.onpointermove=e=>{if(hold){goal=Math.min(1,Math.max(0,hold.p+(e.clientX-hold.x)/span()));animate()}};
plane.onpointerup=e=>{if(hold&&Math.abs(e.clientX-hold.x)<4)push();hold=null;animate()};
plane.onpointercancel=()=>{hold=null;animate()};
plane.onclick=e=>{if(!e.detail)push()};
$('#hint').onclick=push;
plane.onkeydown=e=>{
  if(still()||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();
  returning=auto=false;if(cut===1)cut=0;goal=Math.min(1,Math.max(0,goal+(e.key==='ArrowRight'?.2:-.2)));animate();
};
window.addEventListener('resize',size);size();
reduce.addEventListener('change',()=>{plane.disabled=still();if(still()){hold=null;goal=pos=speed=0;curls=[];cancelAnimationFrame(frame);frame=0;cut=1;size()}});
const work=[
 ['Vita luckor i det gamla köket','Nya luckor och lådor i ek','Släta luckor i ek och breda lådor under arbetsbänken.'],
 ['Mörk trappa','Ljus asktrappa med räcke','Nya steg och ett lättare räcke i ask.'],
 ['Tom vägg i vardagsrummet','Inbyggd bokhylla med skåp','En bokhylla från vägg till vägg med stängd förvaring längst ner.']
];
const range=$('figure input');
range.oninput=()=>$('figure').style.setProperty('--split',range.value+'%');
all('.jobs button').forEach((b,i)=>b.onclick=()=>{
  all('.jobs button').forEach(el=>el.setAttribute('aria-pressed',el===b));
  all('figure img').forEach((img,j)=>{img.src='jobb'+(i*2+j)+'.webp';img.alt=work[i][j]});
  $('#caption').textContent=work[i][2];range.value=44;range.oninput();
});
$('.jobs button').click();
const form=$('form'),thanks=$('[role=status]');
all('form input,textarea').forEach(el=>el.oninput=()=>el.setCustomValidity(!el.value.trim()?'Fyll i fältet':el.type==='tel'&&el.value.replace(/\D/g,'').length<6?'Ange ditt telefonnummer':''));
form.onsubmit=e=>{e.preventDefault();form.hidden=true;thanks.hidden=false;form.reset()};
$('[role=status] button').onclick=()=>{thanks.hidden=true;form.hidden=false};
