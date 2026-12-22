const $=s=>document.querySelector(s), art=$('#art'), dialog=$('dialog')
const recipes=[['Klassikern','Smashat nötkött',109,[0,0,0]],['Elddonet','Smashat nötkött',109,[0,1,1]],['Bönan','Svartbönsbiff',99,[0,0,1]]]
const extras=['Dubbel','Bacon','Jalapeño'],cost=[35,15,10]
let idx=0,opt=[0,0,0],bag=[],frame,opened=false,film=false
const price=()=>recipes[idx][2]+opt.reduce((s,n,i)=>s+n*cost[i],0)
$('#options').innerHTML=extras.map((n,i)=>`<button data-index="${i}"><svg aria-hidden="true" viewBox="${i===2?'30 -32 280 128':'0 -95 600 275'}" stroke-linejoin="round">${[pieces.meat+'<g transform="translate(0 -65)">'+pieces.lower+'</g>'+cheese,bacon,jalapeno.split('</g>').slice(0,2).join('</g>')+'</g>'][i]}</svg>${n}<small>+ ${cost[i]} kr</small></button>`).join('')
function update(){
$('h1').textContent=recipes[idx][0]
$('#desc').textContent=recipes[idx][1]+', cheddar, tomat, sallad och husets dressing i rostat briochebröd.'
$('.price').textContent=price()+':–'
$('#add').innerHTML='Lägg i påsen <span>'+price()+' kr</span>'
$('#options').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',!!opt[i]))
$('#layers span').textContent=opened?'Stäng burgaren':'Visa lager'
art.setAttribute('aria-pressed',opened)
}
const clamp=v=>Math.min(1,Math.max(0,v)),ease=t=>clamp(t)**2*(3-2*clamp(t))
function draw(open,drop=0,fly=0){
let [a,b,c]=opt
let list=[['base',89],['lower',a*59],['cheese2',a*18],['meat',idx!==2?58:0],['bean',idx===2?58:0],['cheese',26],['bacon',b*46],['tomato',39],['jalapeno',c*39],['lettuce',43],['sauce',22],['topBun',157]]
let size=list.reduce((s,e)=>s+e[1],0),count=list.filter(e=>e[1]).length
let y=size/2,i=0
let scale=(1-open)*Math.min(1,462/size)+open*Math.min(.81,535/(size+46*count))
for(let [name,h] of list){
let el=$('#'+name)
el.style.display=h?'':'none'
if(!h)continue
let j=i/(count-1),d=clamp(drop*1.6-.6*j),v=Math.sin(d*Math.PI)*((1.1-j)*93+16)+Math.abs(Math.sin(d*Math.PI*3))*20*(1-d)
y-=h
let f=['lower','cheese2','bacon','jalapeno'].includes(name)?fly:0
el.setAttribute('transform',`translate(${300+open*Math.sin(i*9)*33+f*(i%2?-680:680)} ${350+scale*(y+(0.5-j)*46*count)-scale*(1-open)*(0.5-j)*46*count-v-f*130}) scale(${scale} ${scale*(1-.09*Math.sin(2*Math.PI*d))}) rotate(${open*Math.cos(i*7)*6+v*.085+f*72}) translate(-300 0)`)
i++
}
$('#shade').setAttribute('transform',`translate(0 ${scale*(size/2+open*23*count)-214})`)
}
function animate(fn,ms=730){
cancelAnimationFrame(frame)
const start=performance.now()
function tick(now){let t=clamp((now-start)/ms);fn(t);if(t<1)frame=requestAnimationFrame(tick)}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)fn(1)
else frame=requestAnimationFrame(tick)
}
function choose(n){idx=(n+3)%3;opt=[...recipes[idx][3]];opened=false;update();animate(t=>draw(0,t))}
$('#prev').onclick=()=>choose(idx-1)
$('#next').onclick=()=>choose(idx+1)
function toggle(){opened=!opened;update();animate(t=>draw(opened?ease(t):1-ease(t)),440)}
$('#layers').onclick=toggle
let startY
art.onpointerdown=e=>{cancelAnimationFrame(frame);startY=e.clientY;art.setPointerCapture(e.pointerId)}
art.onpointermove=e=>{if(startY!=null)draw(clamp(+opened+(startY-e.clientY)/130))}
art.onpointerup=e=>{let dy=startY-e.clientY;startY=null;if(Math.abs(dy)<8)toggle();else{let from=clamp(+opened+dy/130);opened=dy>0;update();animate(t=>draw(from+(+opened-from)*ease(t)),240)}}
art.onpointercancel=()=>{startY=null;draw(+opened)}
art.onclick=e=>{if(!e.detail)toggle()}
$('#options').onclick=e=>{
let btn=e.target.closest('button');if(!btn)return
let i=+btn.dataset.index;opt[i]=1-opt[i];update();animate(t=>draw(+opened,t,opt[i]?1-ease(t*2.6):0))
}

const svg=(v,s)=>'<svg viewBox="'+v+'" stroke-linejoin="round" stroke-linecap="round">'+s+'</svg>'
const cream='#fff4cb',tom='#f34429',gr='#0a7858'
const face=oval(180,217,14,26,ink)+oval(224,217,14,26,ink)+oval(184,207,5,8,cream)+oval(228,207,5,8,cream)+path('M157 242Q200 272 249 242C237 301 170 297 157 242',ink,5)+path('M182 272Q202 254 227 273Q205 291 182 272','#ff7969')+path('M149 248l12-15m81-1 14 15','none',6)
const limbs=path('M103 203Q43 190 44 259M298 214Q366 237 361 156M172 315Q159 365 123 362M230 317Q263 337 282 338','none',15)+path('M141 354Q85 316 73 368Q65 385 131 385L149 377ZM263 341Q288 298 309 307C350 329 288 385 282 375Z',cream,7)+path('M26 259Q-1 286 27 293Q47 316 65 288Q91 287 61 255Z M346 159Q308 134 335 127Q312 85 346 103Q358 62 370 109Q403 96 385 139L375 163Z',cream,7)
const fry=loop(12,i=>`<g transform="translate(${105+i%6*34} ${22+rand()*67}) rotate(${(i%6-2.5)*7} 10 150)">`+path('M0 0L28 2L33 183L1 184Z','#ffcb32',6)+path('M7 11L16 10L10 122Z',cream)+'</g>')+path('M71 123Q203 195 333 123L296 319Q198 344 105 319Z',tom,7)+path('M88 151L116 308L141 315L113 163M318 151L288 309L265 314L294 163','#b62419')+path('M109 295Q199 319 291 295L288 309Q199 332 112 309Z',cream)
const pop=path('M178 138L211 21L301 3L307 25L232 40L205 143Z',tom,6)+path('M84 94L119 320Q210 349 283 320L318 95Z',gr,8)+path('M90 105L314 105L309 140L97 149ZM119 298L285 277L284 310L121 320Z',cream)+oval(201,101,132,27,cream,0,6)+oval(201,86,117,25,'#fffdf2',0,6)+path('M190 82L207 31L234 38L217 86',tom,6)+dots(35,119,150,161,39,'#9cc734')
const dip=path('M55 160L95 306Q207 354 308 304L345 160Z','#ff9eae',7)+oval(200,153,148,46,cream,0,7)+path('M72 154C85 101 148 140 188 38Q274 71 237 97Q328 100 328 156Q208 210 72 154Z','#ffb433',6)+path('M96 148Q192 147 239 95M160 112Q235 91 206 57','none',5)+dots(54,130,130,129,33,ink)
const friends=[fry,pop,dip].map(x=>svg('0 0 400 400',limbs+x+face))
$('#wheel').innerHTML=friends.join('')
$('#cast').innerHTML=friends.join('')
$('#combo').innerHTML=svg('0 0 400 400',fry+face)+svg('0 0 400 400',pop+face)+svg('0 0 600 500', [['base',366],['meat',314],['cheese',290],['tomato',250],['lettuce',204],['sauce',169],['topBun',20]].map(([k,y])=>'<g transform="translate(0 '+y+')">'+pieces[k]+'</g>').join(''))
const sides=[['Pommes','Dubbelfriterade med flingsalt.',35],['Citronläsk','Syrlig, bubblig och iskall. 33 cl.',29],['Chilidipp','Rostad chili, lime och en nypa salt.',15]]
let side=0,spinning,done=false,toastTimer
$('.dots').innerHTML=sides.map(([n],i)=>'<button data-side="'+i+'" aria-label="'+n+'"></button>').join('')
document.querySelectorAll('.ticker').forEach((el,i)=>el.innerHTML='<span>'+(i?' &nbsp; HÄMTAS PÅ TORGET 7 &nbsp; ✦ &nbsp; MALMÖ &nbsp; ✦ ':' &nbsp; KORN BURGERS &nbsp; ✦ &nbsp; PÅ SIDAN &nbsp; ✦ ').repeat(18)+'</span>')
function rotateSide(n,t=1,dir=1){
side=(n+3)%3;$("#sides b").textContent="0"+(side+1)+" / 03"
let [name,d,p]=sides[side]
$('#sides h3').textContent=name;$('#sides p').textContent=d
$('#extra').innerHTML='Lägg i påsen <span>'+p+' kr</span>'
document.querySelectorAll('#wheel svg').forEach((el,i)=>{
let dist=(i-side+4)%3-1+(1-ease(t))*dir
el.style.transform='translateX('+dist*119+'%) rotate('+(dist*95-6)+'deg) scale('+(1-.42*Math.abs(dist))+')'
el.style.opacity=clamp(1-Math.abs(dist))
$('.dots').children[i].classList.toggle('selected',i===side)
})
}
function turn(n){cancelAnimationFrame(spinning);let dir=n>side?1:-1,start=performance.now()
function tick(now){let t=clamp((now-start)/580);rotateSide(n,t,dir);if(t<1)spinning=requestAnimationFrame(tick)}
spinning=requestAnimationFrame(tick)}
$('#back').onclick=()=>turn(side-1);$('#forth').onclick=()=>turn(side+1)
function go(id){$('#'+id).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function receipt(){
let total=bag.reduce((s,r)=>s+r.q*r.price,0)
$('#bag span').textContent=bag.reduce((s,r)=>s+r.q,0)
$('#ticket').innerHTML='<b>KORN &nbsp; / &nbsp; MALMÖ</b>'+(done?'<h2>Tack!</h2><strong>ORDER #042</strong><p>Din testbeställning är klar. Ingen betalning eller order har skickats.</p><button class="primary" data-go="home">Ny burgare ↑</button>':'<h2>Din påse</h2>'+(total?bag.map((r,i)=>`<div class="line"><span>${r.name}<small>${r.price*r.q} kr</small></span><button aria-label="Minska" data-dec="${i}">−</button>${r.q}<button aria-label="Öka" data-inc="${i}">+</button></div>`).join('')+`<p>Avhämtning på Torget 7. Endast demo, ingen betalning.</p><button data-done="1" class="primary">Testbeställ <span>${total} kr</span></button>`:'<p>Påsen är tom.</p><button class="primary" data-go="home">Välj burgare ↑</button>'))
}
function buy(name,p){done=false;let r=bag.find(x=>x.name===name);if(r)r.q++;else bag.push({name,price:p,q:1});receipt();clearTimeout(toastTimer);$('#toast').innerHTML='<button data-go="order">Tillagt! &nbsp; Visa påsen ↓</button>';toastTimer=setTimeout(()=>$('#toast').replaceChildren(),3500)}
$('#add').onclick=()=>buy([recipes[idx][0],...extras.filter((_,i)=>opt[i])].join(' + '),price())
$('#extra').onclick=()=>buy(sides[side][0],sides[side][2])
$('#deal').onclick=()=>{buy('Lunchrusch',139);go('order')}
document.addEventListener('click',e=>{
let btn=e.target.closest('button');if(!btn)return
let {go:id,inc,dec,side:n,done:finish}=btn.dataset
if(n!=null)turn(+n)
if(id){$('#toast').replaceChildren();go(id)}
if(inc!=null||dec!=null){bag[inc??dec].q+=inc!=null?1:-1;bag=bag.filter(r=>r.q);receipt()}
if(finish){done=true;bag=[];receipt()}
})

function motion(t){
document.querySelectorAll('.ticker span').forEach(el=>el.style.transform='translateX('+(-85*t)+'px)')
document.querySelectorAll('#cast svg').forEach((el,i)=>el.style.transform='translateY('+(-9*Math.sin(5*t+i*3))+'%) rotate('+(12*Math.cos(4*t+i*2))+'deg)')
$('#wheel').style.transform='translateY('+(3*Math.sin(t*5))+'%)'
}
function lunchMotion(t){
document.querySelectorAll('#combo svg').forEach((el,i)=>{
const v=clamp(t-.35*i),u=1-ease(v)
el.style.transform='translate('+((i===0?-1:1)*u*160)+'%,'+(-u*130-10*Math.sin(v*3*Math.PI))+'%) rotate('+([-16,14,-4][i]+u*50)+'deg)'
})}
function scrollMotion(){if(film)return;lunchMotion(2.4*(1-$('#tray').getBoundingClientRect().top/innerHeight))}
addEventListener('scroll',scrollMotion)
function seek(t){
film=true;cancelAnimationFrame(frame);cancelAnimationFrame(spinning);document.documentElement.classList.add('record')
let step=(a,d=1)=>ease((t-a)/d),beat=(a)=>Math.sin(Math.PI*clamp((t-a)/.68))
idx=+(t>=2.1);opt=[+(t>=4.5),idx,idx];opened=t>.4&&t<3.6
update();draw(step(0,.85)-step(3.2,.95),clamp(t-3.95),1-step(2.1,.65))
art.style.rotate=3*Math.sin(t*3)+'deg'
motion(t);lunchMotion((t-14.4)*1.12)
rotateSide(t<10.5?0:t<12.5?1:2,t<10.5?1:t<12.5?(t-10.5)/.83:(t-12.5)/.83)
for(let [s,time] of [['add',6.3],['extra',13.5],['deal',18.5]]){
let btn=$('#'+s);btn.style.transform='scale('+(1-.1*beat(time))+')'
if(s==='deal')btn.innerHTML='Lägg i påsen <span>139 kr</span>'
if(t>=time+.25)btn.innerHTML='✓ &nbsp; Tillagd i påsen'
}
done=t>=23
bag=[['Elddonet + Dubbel',169,6.55],['Chilidipp',15,13.75],['Lunchrusch',139,18.75]].filter(r=>t>=r[2]&&!done).map(([name,price])=>({name,price,q:1}))
receipt()
$('#ticket').style.transform='translateY('+((1-step(19.8,1.3))*50)+'px) rotate('+((-3+step(20,1.2)*3)+beat(23)*6)+'deg) scale('+(1-.13*beat(22.7))+')'
$('#sign').style.transform='skew(-8deg) scale('+(step(25.8,1)+.07*beat(26.65))+')'
let pos=0,previous=0
for(let [id,time] of [['sides',7.4],['lunch',14.3],['order',19.3],['visit',25.1]]){
let y=$('#'+id).offsetTop;pos+=(y-previous)*step(time,1.5);previous=y}
window.scrollTo({top:pos,behavior:'instant'})
}
window.nordvyFilm={duration:30,seek,reset(){
film=false;document.documentElement.classList.remove('record')
for(let s of ['#ticket','#sign','#art','#wheel','#deal','#add','#extra','.ticker span','#cast svg'])document.querySelectorAll(s).forEach(el=>el.removeAttribute('style'))
idx=0;opt=[0,0,0];opened=done=false;bag=[];update();draw(0);rotateSide(0);receipt();$('#deal').innerHTML='Lägg i påsen <span>139 kr</span>';scrollTo(0,0);scrollMotion()
}}
window.nordvyFilm.reset()

