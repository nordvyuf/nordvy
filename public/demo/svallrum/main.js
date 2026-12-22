const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fixed = new URLSearchParams(location.search).has('utan-rorelse');
const still = () => fixed || reduced.matches;
const shades = [
  ['Honungsblond','blond','#e4ba78'],
  ['Kastanj','brun','#693821'],
  ['Koppar','koppar','#b84010'],
  ['Körsbär','bar','#951335'],
  ['Lakrits','svart','#211f29']
];
const canvas = $('canvas'), ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
let selected = 2, base = 2, start = 0, frame = 0, last = 0;
let target = 0, x = 0, velocity = 0, grip = .6;
const images = shades.map(([,file]) => {
  const img = new Image();
  img.onload = animate;
  img.src = file+'.webp';
  return img;
});
function animate(){
  if(!frame) frame = requestAnimationFrame(draw);
}
function draw(now){
  frame = 0;
  if(!images[selected].naturalWidth)return;
  const dt = Math.min(2,(now-last)/16.67);
  last = now;
  if(still()){x=target=velocity=0;base=selected}
  velocity += (target-x)*.049*dt;
  velocity *= (down===null?.904:.71)**dt;
  x += velocity*dt;
  const moving = Math.abs(x-target)+Math.abs(velocity)>.1;
  if(!moving){x=target;velocity=0}
  const progress = (now-start)/1050;
  if(progress>=1 || !images[base].naturalWidth)base=selected;
  ctx.clearRect(0,0,W,H); if(mobile.matches)canvas.style.setProperty('--pull',x*.19+'px');
  // The root stays anchored. Lower sections lag behind the point being pulled.
  function layer(index){
    const img=images[index];
    if(still()){ctx.drawImage(img,410,0,H,H);return}
    for(let y=0;y<H;y+=2){
      const t=y/H, weight=.19+.81*Math.exp(-((t-grip)**2)/.115);
      const drift=down===null?32*Math.sin(now*.00145-t*4)*Math.sin(t*2.7):0;
      const dx=weight*(x-velocity*(t-grip)*4)+drift;
      if(mobile.matches){
        const offset=dx*Math.min(1,t*5,(1-t)*5);
        ctx.drawImage(img,0,y,H,2,410+dx*.32,y-offset*.81,H,4.4);
      }else ctx.drawImage(img,0,y,H,2,410+dx*Math.min(1,t*7),y,H,2);
    }
  }
  layer(base);
  if(base!==selected){
    const y=H*(progress*1.35-.13);
    ctx.save();
    ctx.beginPath();ctx.moveTo(0,-200);ctx.lineTo(W,-200);
    for(let u=W;u>=0;u-=5)ctx.lineTo(u,y+65*Math.sin(u/225+progress*6)-u*.05);
    ctx.closePath();ctx.clip();layer(selected);ctx.restore();
    const gloss=ctx.createLinearGradient(0,y-140,0,y+100);
    gloss.addColorStop(0,'#fff0');gloss.addColorStop(.52,'#fff5');gloss.addColorStop(1,'#fff0');
    ctx.fillStyle=gloss;ctx.fillRect(0,y-140,W,240);
  }
  if(!still() && strand.getBoundingClientRect().bottom>0)animate();
}
function choose(i){
  if(selected!==i){base=selected;selected=i;start=performance.now()}
  const [name,,tone]=shades[i];
  [...$('.shades').children].forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
  $('#shade').textContent=name;
  $('.sample span').textContent='Din nyans: '+name;
  $('.booking').style.setProperty('--tone',tone);
  $('.booking').style.setProperty('--on',i===0?'#22141e':'white');
  canvas.setAttribute('aria-label','Vågig hårslinga i färgen '+name.toLowerCase());
  if(!$('#done').hidden)resetBooking();
  animate();
}
shades.forEach(([name,,tone],i)=>{
  const button=document.createElement('button');
  button.setAttribute('aria-label',name);
  button.title=name;
  button.style.setProperty('--texture','url('+shades[i][1]+'.webp)');
  button.style.setProperty('--tone',tone);
  button.onclick=()=>choose(i);
  $('.shades').append(button);
});
choose(2);
function motion(){
  document.documentElement.classList.toggle('still',still());
  $('.drag').hidden=still();
  animate();
}
reduced.addEventListener('change',motion);
motion();
const mobile=matchMedia('(max-width:700px)');
const strand=$('.strand');
new IntersectionObserver(([entry])=>{if(entry.isIntersecting)animate()}).observe(strand);
let down=null;
strand.onpointerdown=e=>{
  if(still()||!e.isPrimary)return;
  down=e.clientX;
  grip=mobile.matches ? 1-(e.clientX-strand.getBoundingClientRect().left)/strand.clientWidth : (e.clientY-strand.getBoundingClientRect().top)/strand.clientHeight;
  strand.setPointerCapture(e.pointerId);
};
strand.onpointermove=e=>{
  if(still()||!e.isPrimary)return;
  const box=strand.getBoundingClientRect();
  if(down!==null)target=mobile.matches ? 226*Math.tanh((e.clientX-down)*4/box.width) : 394*Math.tanh((e.clientX-down)*3.9/box.width);
  else if(e.pointerType==='mouse')target=60*((e.clientX-box.left)/box.width-.5);
  animate();
};
function release(){down=null;target=0;animate()}
strand.onpointerup=e=>{
  if(down!==null && Math.abs(e.clientX-down)<4)velocity=48;
  release();
};
strand.onpointercancel=release;
strand.onpointerleave=release;
$('.drag').onclick=e=>{if(!e.detail){velocity=48;animate()}};

const services=[
  ['Klippning',45,590],['Klippning av lockar',60,750],['Färg i botten',90,1090],
  ['Helfärg',120,1490],['Slingor',150,1890],['Klippning och färg',165,2090]
];
const team=[
  ['Liv','Jag klipper gärna kort, särskilt en bob med skarp kant och mjuk lugg.'],
  ['Noor','Jag jobbar mest med färg, från varm koppar till ljusa, tunna slingor.'],
  ['Sam','Jag klipper lockar i torrt hår så att jag ser hur varje lock faller.']
];
const form=$('form'),service=$('#service'),stylist=$('#stylist'),day=$('#day'),done=$('#done');
services.forEach(([name,min,price],i)=>{
  service.add(new Option(name+' · '+min+' min · '+price.toLocaleString('sv-SE')+' kr',i));
  const link=document.createElement('a');
  link.href='#boka';link.className='row';
  link.innerHTML='<strong>'+name+'</strong><span>'+min+' min</span><span>'+price.toLocaleString('sv-SE')+' kr</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h19m-8-8 8 8-8 8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  link.onclick=()=>{resetBooking();service.value=i;times()};
  $('.list').append(link);
});
service.value=3;
function showPerson(i){
  document.querySelectorAll('.person').forEach((b,j)=>{
    b.setAttribute('aria-expanded',i===j);
    b.lastChild.textContent=i===j?'−':'+';
    b.nextElementSibling.hidden=i!==j;
    $('.gallery').children[j].classList.toggle('active',i===j);
  });
}
team.forEach(([name,bio],i)=>{
  stylist.add(new Option(name,i));
  const b=document.createElement('button'),p=document.createElement('p');
  b.className='person';b.innerHTML=name+'<span aria-hidden="true"></span>';
  p.textContent=bio;
  b.onclick=()=>{
    if(b.getAttribute('aria-expanded')==='true'){showPerson(-1);return}
    showPerson(i);stylist.value=i;resetBooking();times();
  };
  $('.people').append(b,p);
});
showPerson(1);stylist.value=1;
const gallery=$('.gallery');
let origin;
gallery.onpointerdown=e=>{origin=e.clientX;gallery.setPointerCapture(e.pointerId)};
gallery.onpointerup=e=>{
  const delta=e.clientX-origin;
  const current=[...gallery.children].findIndex(im=>im.classList.contains('active'));
  const i=Math.abs(delta)>25?(current+(delta<0?1:2))%3:
    [...gallery.children].findIndex(im=>im.getBoundingClientRect().right>=e.clientX);
  if(i>=0 && i!==current) $('.people').querySelectorAll('button')[i].click();
};
const date=new Date(), dates=[];
const closed=d=>!d.getDay() || ['12-24','12-25','12-26','12-31','1-1','1-6'].includes((d.getMonth()+1)+'-'+d.getDate());
let chosen=0;
while(dates.length<18){
  date.setDate(date.getDate()+1);
  if(closed(date))continue;
  const i=dates.length,d=new Date(date);
  dates.push(d);
  const b=document.createElement('button');
  b.type='button';
  b.innerHTML=d.toLocaleDateString('sv-SE',{weekday:'short'})+'<b>'+d.getDate()+'</b>'+d.toLocaleDateString('sv-SE',{month:'short'});
  b.setAttribute('aria-pressed',!i);
  b.onclick=()=>{
    day.children[chosen].setAttribute('aria-pressed',false);
    chosen=i;b.setAttribute('aria-pressed',true);
    b.scrollIntoView({block:'nearest',inline:'center',behavior:still()?'instant':'smooth'});
    times();
  };
  day.append(b);
}
function times(){
  const sat=dates[chosen].getDay()===6,end=(sat?15:18)*60;
  const slots=$('.times');slots.replaceChildren();
  for(let m=(sat?600:540)+Number(stylist.value)*15;m+services[service.value][1]<=end;m+=90){
    const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    const label=document.createElement('label');
    label.innerHTML='<input required type="radio" name="time" value="'+time+'"><span>'+time+'</span>';
    if((slots.children.length+chosen+Number(stylist.value))%3===2)label.firstChild.disabled=true;
    slots.append(label);
  }
}
service.onchange=stylist.onchange=times;
times();
function resetBooking(){done.hidden=true;form.hidden=false;$('.sample a').hidden=false}
form.onsubmit=e=>{
  e.preventDefault();
  const [name,,price]=services[service.value];
  $('#done p').textContent=name+' hos '+team[stylist.value][0]+', '+dates[chosen].toLocaleDateString('sv-SE',{weekday:'long',day:'numeric',month:'long'})+' kl. '+form.querySelector('input:checked').value+'. Pris: '+price.toLocaleString('sv-SE')+' kr.';
  form.hidden=true;done.hidden=false;$('.sample a').hidden=true;
  $('#done button').focus({preventScroll:true});
  done.scrollIntoView({block:'nearest'});
};
$('#done button').onclick=()=>{resetBooking();times();service.focus()};
