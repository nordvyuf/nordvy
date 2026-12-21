const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],header=$('header'),menu=$('#menu'),book=$('#book'),gallery=$('#gallery'),inside=$('#inside'),motion=matchMedia('(prefers-reduced-motion: reduce)')
function nav(on){header.classList.toggle('active',on);menu.setAttribute('aria-expanded',on)}
menu.onclick=()=>nav(!header.classList.contains('active'))
all('header a').forEach(a=>a.onclick=()=>nav(false))
function scrollState(){header.classList.toggle('down',scrollY>60)}
addEventListener('scroll',scrollState,{passive:true});scrollState()
const appear=new IntersectionObserver(items=>items.forEach(item=>{if(item.isIntersecting){item.target.classList.remove('defer');appear.unobserve(item.target)}}),{threshold:.08})
all('.rise').forEach(el=>{el.classList.add('defer');appear.observe(el)})
const photos=['Bastun i kvällsljus','Ett dopp från bryggan','Vedvärme och ånga','Te på bryggan']
let current=0
function show(n){
 current=(n+4)%4
 $('#large').className='pic '+'abcd'[current]
 $('#caption').textContent=photos[current]
 if(!motion.matches)$('#large').animate([{opacity:.42},{opacity:1}],{duration:320})
}
$('#openGallery').onclick=()=>{show(0);gallery.showModal()}
$('#prev').onclick=()=>show(current-1);$('#next').onclick=()=>show(current+1)
let startX
gallery.ontouchstart=e=>startX=e.touches[0].clientX
gallery.ontouchend=e=>{let dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>50)show(current-Math.sign(dx))}
document.addEventListener('keydown',e=>{if(e.key==='Escape')nav(false);if(gallery.open&&['ArrowRight','ArrowLeft'].includes(e.key))show(current+(e.key==='ArrowRight'?1:-1))})
all('dialog').forEach(d=>{d.querySelector('.close').onclick=()=>d.close();d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom||e.clientY<r.top)d.close()}}})
const story=[$('#story').textContent,'Nerför stegen väntar öppet saltvatten. Stanna på bryggan om du hellre vill svalka dig i vinden.',null,'Slå in er i varsin handduk och häll upp en kopp örtte. Bryggan är er tills tiden är slut.']
all('#ritual button').forEach(b=>b.onclick=()=>{
 const n=+b.dataset.photo,el=$('.photo');el.className='photo pic '+'abcd'[n];el.setAttribute('aria-label',photos[n]);$('#story').textContent=story[n]
 all('#ritual button').forEach(o=>o.setAttribute('aria-pressed',o===b))
 if(!motion.matches)el.animate([{opacity:.4,transform:'scale(.978)'},{opacity:1,transform:'none'}],{duration:520})
})
let ctx,volume,playing=false
$('#audio').onclick=async()=>{
 if(!ctx){
 ctx=new AudioContext();volume=ctx.createGain();volume.gain.value=0;volume.connect(ctx.destination)
 const buffer=ctx.createBuffer(2,ctx.sampleRate*8,ctx.sampleRate)
 for(let c=0;c<2;c++){let a=buffer.getChannelData(c),x=0;for(let i=0;i<a.length;i++){x=.982*x+.018*(Math.random()*2-1);a[i]=x+.018*(Math.random()-.5)}}
 const sea=ctx.createBufferSource(),wave=ctx.createGain(),lfo=ctx.createOscillator(),amp=ctx.createGain()
 sea.buffer=buffer;sea.loop=true;wave.gain.value=.45;amp.gain.value=.26;lfo.frequency.value=.13
 lfo.connect(amp);amp.connect(wave.gain);sea.connect(wave);wave.connect(volume);sea.start();lfo.start()
 }
 await ctx.resume();playing=!playing;volume.gain.setTargetAtTime(playing?.85:0,ctx.currentTime,.25)
 $('#audio').classList.toggle('on',playing);$('#audio').setAttribute('aria-pressed',playing);$('#audio span:last-child').textContent=playing?'Stäng av ljud':'Lyssna på havet'
}
const slots=[['Morgon','08.00–10.00',1290],['Dag','13.00–15.00',1490],['Kväll','18.00–20.00',1890]]
const money=v=>v.toLocaleString('sv-SE')+' kr'
$('.options').innerHTML=slots.map(([name,time,cost],i)=>'<button class="choice" data-book="'+i+'"><strong>'+name+'</strong><span>'+time+'</span><b>'+money(cost)+'</b></button>').join('')
let day=0,offset=0,slot=0,guests=2,base
const date=i=>new Date(base.getFullYear(),base.getMonth(),base.getDate()+i+1,12)
const fmt=(i,o)=>date(i).toLocaleDateString('sv-SE',o)
const long=i=>fmt(i,{weekday:'long',day:'numeric',month:'long'})
const closed=i=>{const d=date(i);return d.getMonth()===11&&(d.getDate()===24||d.getDate()===25)}
function step(stage,focus){
 const [name,time,price]=slots[slot],label='<div class="eyebrow">Saltö · Demobokning</div>'
 const summary='<h3>'+name+' på Saltö</h3><p>'+long(day)+' kl. '+time+'<br>'+guests+' '+(guests===1?'gäst':'gäster')+' · Privat bastu och brygga</p>'
 const total='<div class="total row"><span>Totalt för hela sällskapet</span><strong>'+money(price)+'</strong></div>'
 let html
 if(stage===0){
 if(closed(day)){let f=day;while(closed(f))f++;if(f>offset+4){f=day;while(closed(f))f--}day=f}
 const days=Array.from({length:5},(_,i)=>offset+i)
 html='<h2>Välj er stund</h2><div class="row"><span>Antal gäster</span><div class="count"><button id="minus" aria-label="Ta bort en gäst" '+(guests===1?'disabled':'')+'>−</button><span>'+guests+'</span><button id="plus" aria-label="Lägg till en gäst" '+(guests===8?'disabled':'')+'>+</button></div></div><div class="row"><span>'+fmt(offset,{month:'long',year:'numeric'})+'</span><div class="arrows"><button id="back" aria-label="Fem dagar bakåt" '+(!offset?'disabled':'')+'>‹</button><button id="forward" aria-label="Fem dagar framåt" '+(offset===85?'disabled':'')+'>›</button></div></div><div class="days">'+days.map(i=>'<button id="d'+i+'" aria-pressed="'+(i===day)+'" aria-label="'+long(i)+(closed(i)?', stängt':'')+'" data-day="'+i+'"'+(closed(i)?' disabled':'')+'>'+fmt(i,{weekday:'short'})+'<b>'+date(i).getDate()+'</b></button>').join('')+'</div><div>'+long(day)+'</div><div class="times">'+slots.map(([n,t,p],i)=>'<button id="s'+i+'" data-time="'+i+'" aria-pressed="'+(i===slot)+'">'+n+'<small>'+t+'</small></button>').join('')+'</div>'+total+'<button class="pill dark" id="review">Granska bokning</button><div class="note">Testa fritt. Inget skickas eller debiteras.</div>'
 }else if(stage===1)html='<h2>Stämmer allt?</h2>'+summary+'<p>Handdukar, te och ved ingår. Du har valt en provtid i en fiktiv kalender.</p>'+total+'<button class="pill dark" id="finish">Slutför provbokning</button><button class="link" id="edit">Ändra mina val</button>'
 else html='<h2>Provet är klart.</h2>'+summary+'<p>Det här var en demo av Nordvy UF. Ingen tid har reserverats och ingen betalning har gjorts.</p><button class="pill dark" id="done">Tillbaka till Saltö</button><a class="link" href="https://nordvyuf.se/intervju">Få ett gratis utkast från Nordvy</a>'
 inside.innerHTML=label+html
 if(stage===0){
 const bind=(id,act)=>$('#'+id).onclick=()=>{act();step(0,id)}
 bind('minus',()=>guests--);bind('plus',()=>guests++);bind('back',()=>{offset-=5;day-=5});bind('forward',()=>{offset+=5;day+=5})
 all('[data-day]').forEach(b=>bind(b.id,()=>day=+b.dataset.day));all('[data-time]').forEach(b=>bind(b.id,()=>slot=+b.dataset.time))
 $('#review').onclick=()=>step(1)
 }else if(stage===1){$('#edit').onclick=()=>step(0);$('#finish').onclick=()=>step(2)}
 else $('#done').onclick=()=>book.close()
 if(focus)$('#'+focus).focus({preventScroll:true});else{book.scrollTop=0;let h=inside.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true})}
}
all('[data-book]').forEach(b=>b.onclick=()=>{
 nav(false);base=new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Stockholm'}));day=offset=0;guests=2;slot=b.dataset.book===''?2:+b.dataset.book;step(0);book.showModal()
})
const canvas=$('canvas'),pen=canvas.getContext('2d')
function fit(){canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight}
fit();addEventListener('resize',fit)
function glitter(now){
 if(!motion.matches&&scrollY<canvas.height){
 const w=canvas.width,h=canvas.height;pen.clearRect(0,0,w,h)
 if(w>630)for(let i=1;i<=86;i++){
 let t=now/1400+i*13.9,x=w*(.676+.098*Math.sin(i*37)+.009*Math.cos(t)),y=h*(.68+.289*((i*17)%87)/87)
 pen.fillStyle='rgba(255,215,145,'+(.34*Math.pow(Math.max(0,Math.sin(t*1.73)),5))+')';pen.beginPath();pen.ellipse(x,y,2+(i%14),.7,0,0,Math.PI*2);pen.fill()
 }}
 requestAnimationFrame(glitter)
}
requestAnimationFrame(glitter)
const mist=$('#mist'),glass=$('#mist canvas'),fog=glass.getContext('2d'),clearGlass=$('#clear')
let last=null,cleared=false
function prepare(){
 const w=glass.width=mist.clientWidth,h=glass.height=mist.clientHeight
 fog.globalCompositeOperation='source-over'
 fog.fillStyle='#ded9cc69';fog.fillRect(0,0,w,h)
 let seed=315;const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<w*h/210;i++){
  const x=rand()*w,y=rand()*h,r=.4+rand()**5*3
  fog.fillStyle='rgba(65,49,32,.14)';fog.beginPath();fog.ellipse(x,y,r,r*(1+rand()),0,0,Math.PI*2);fog.fill()
  fog.fillStyle='rgba(255,255,255,.55)';fog.beginPath();fog.arc(x-r*.22,y-r*.53,r*.35,0,Math.PI*2);fog.fill()
 }
 const photo=new Image();photo.onload=()=>{
 if(cleared||w!==glass.width||h!==glass.height)return
 const ratio=Math.max(w/photo.width,h/photo.height),iw=ratio*photo.width,ih=ratio*photo.height
 fog.save();fog.globalCompositeOperation='destination-over';fog.filter='blur(19px)';fog.drawImage(photo,(w-iw)*(w<=630?.72:.5)-30,(h-ih)*(w<=630?.5:.63)-30,iw+60,ih+60);fog.restore()
 };photo.src='sea.webp'
 mist.classList.remove('wiped');clearGlass.textContent='Visa hela utsikten';cleared=false;last=null
}
function wipe(x,y){
 if(cleared)return
 mist.classList.add('wiped')
 const r=Math.max(65,glass.width*.085),[a,b]=last||[x,y],steps=Math.ceil(Math.hypot(x-a,y-b)/12)||1
 fog.globalCompositeOperation='destination-out'
 for(let i=1;i<=steps;i++){
 let xx=a+(x-a)*i/steps,yy=b+(y-b)*i/steps
 const g=fog.createRadialGradient(xx,yy,r*.54,xx,yy,r);g.addColorStop(0,'black');g.addColorStop(1,'transparent');fog.fillStyle=g;fog.fillRect(xx-r,yy-r,2*r,2*r)
 }
 last=[x,y]
}
glass.onpointerdown=e=>{last=null;wipe(e.offsetX,e.offsetY)}
glass.onpointermove=e=>{if(e.buttons||e.pointerType==='touch')wipe(e.offsetX,e.offsetY)}
glass.onpointerleave=glass.onpointerup=()=>last=null
clearGlass.onclick=()=>{if(cleared)return prepare();mist.classList.add('wiped');cleared=true;clearGlass.textContent='Imma igen';const end=()=>fog.clearRect(0,0,glass.width,glass.height);if(motion.matches)end();else glass.animate([{opacity:1},{opacity:0}],{duration:570}).finished.then(()=>{if(cleared)end()})}
prepare();new ResizeObserver(()=>{if(glass.width!==mist.clientWidth||glass.height!==mist.clientHeight)prepare()}).observe(mist)
