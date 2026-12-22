(()=>{
const T=THREE,$=s=>document.querySelector(s),cv=$('#gl');
const sw=[...document.querySelectorAll('#colors button')];let color=0
let qty=1
function update(){ $('#count').textContent=qty+' st';$('#minus').disabled=qty<=1;$('#plus').disabled=qty>=10;$('#total').textContent=(qty*2490).toLocaleString('sv-SE')+' kr'}
$('#buy').onclick=()=>{qty=1;update();$('#finish').textContent=sw[color].ariaLabel;$('#order').hidden=false;$('#thanks').hidden=true;$('dialog').showModal()}
$('#plus').onclick=()=>{qty++;update()};$('#minus').onclick=()=>{qty--;update()}
$('#close').onclick=()=>$('dialog').close()
$('#confirm').onclick=()=>{$('#order').hidden=true;$('#thanks').hidden=false}

let R
try{R=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch{
 document.body.classList.add('basic')
 $('#view').innerHTML='<img src="/assets/img/demo/vik.webp" alt="Högtalaren Kust 01" style="max-width:100%;height:auto">'
 document.querySelectorAll('section:not(#shop)').forEach(s=>s.remove());$('#shop').classList.add('active');$('main').style.height='100svh';$('#go').onclick=$('#buy').onclick
 $('#colors').style.display='none'
 return
}
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,80),pi=Math.PI;
camera.position.z=30;
function group(p){let g=new T.Group();p.add(g);return g}
let roll=group(scene),model=group(roll),back=group(model),pcb=group(model),body=group(model),driver=group(model),mask=group(model)
function paint(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex}
let env=paint(512,256,c=>{let g=c.createLinearGradient(0,0,0,256);['#fff','#eaeaea','#363432','#c5c3c0','#6c6862'].forEach((v,i)=>g.addColorStop(i/4,v));c.fillStyle=g;c.fillRect(0,0,512,256);c.fillStyle='#fff';for(let x of [20,150,290,430])c.fillRect(x,10,64,126)})
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
function sun(x,y,z,k){let l=new T.DirectionalLight(0xfffaf4,k);l.position.set(x,y,z);scene.add(l)}
sun(-4,6,3,2);sun(2,4,-5,2.1);sun(4,-2,4,.28);
const mat=(color,metalness=.1,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness}),shell=mat(0xf63603,.32,.49),blk=mat(0x151514),rubber=mat(0x333333,0,.68),steel=mat(0xaaaaa7,.96,.24),dark=mat(0x424240,.77),gold=mat(0xd19841,.82),red=mat(0xed390d);
function mesh(p,geo,m,x,y,z){let a=new T.Mesh(geo,m);p.add(a);a.position.set(x,y,z);return a}
function box(p,m,w,h,d,x,y,z,r=0,b=.015){
let geo;if(!r)geo=new T.BoxGeometry(w,h,d);else{
r=Math.min(r,w/2,h/2);b=Math.min(b,r*.95,d*.49)
let sh=new T.Shape(),a=w/2-r,f=h/2-r;for(let i=0;i<4;i++)sh.absarc(i===0||i===3?a:-a,i<2?f:-f,r-b,i*pi/2,(i+1)*pi/2,false)
geo=new T.ExtrudeGeometry(sh,{depth:d-b*2,bevelSegments:5,bevelSize:b,bevelThickness:b,curveSegments:8});geo.translate(0,0,b-d/2)}
return mesh(p,geo,m,x,y,z)}
function cyl(p,m,r,d,x,y,z,up=false){let a=mesh(p,new T.CylinderGeometry(r,r,d,64),m,x,y,z);if(!up)a.rotation.x=pi/2;return a}
function ring(p,m,r,b,x,y,z){return mesh(p,new T.TorusGeometry(r,b,12,72),m,x,y,z)}
function decal(p,w,h,x,y,z,draw){let tex=paint(512,Math.round(512*h/w),draw);return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true}),x,y,z)}
const logo=c=>{c.scale(5,5);c.fillStyle='#f6f5ee';c.fill(new Path2D('M0 1H14L21 23 28 1H41L28 37H14ZM44 1H56V37H44ZM62 1H74V15L86 1 101 1 85 18 102 37H86L74 22V37H62Z'))}
box(back,shell,4.96,2.4,.28,0,0,-.82,.48,.12)
box(back,blk,4.85,2.33,.06,0,0,-.67,.43)
box(back,rubber,4.5,2,.08,0,0,-.98,.32)
decal(back,1,.375,0,.12,-1.025,logo).rotation.y=pi
box(pcb,mat(0x1b5245),4.56,2,.08,0,0,-.535,.26)
for(let i=-1;i<=1;i++){box(pcb,blk,.84,.68,.12,i*1.35,.2,-.44,.05);for(let j=0;j<9;j++)for(let s of [-1,1])box(pcb,gold,.04,.14,.03,i*1.35+(j-4)*.08,.2+s*.39,-.47)}
for(let i=-7;i<=7;i++){cyl(pcb,steel,.087,.19,i*.26,-.64,-.42)}
box(body,shell,5,2.45,1.34,0,0,.025,.5,.1)
box(body,blk,4.78,2.25,.04,0,0,.69,.42)
let controls=box(body,blk,2.13,.53,.065,-.54,1.236,0,.25);controls.rotation.x=-pi/2
for(let i=0;i<4;i++){let x=-1.28+.49*i;cyl(body,rubber,.197,.05,x,1.28,0,true);decal(body,.29,.29,x,1.309,0,c=>{c.fillStyle='#fff';c.font='320px Arial';c.textAlign='center';c.fillText(['⏻','−','▶','+'][i],256,357)}).rotation.x=-pi/2}
cyl(body,blk,.404,.058,1.48,1.238,0,true)
cyl(body,steel,.355,.19,1.48,1.355,0,true)
cyl(body,dark,.328,.016,1.48,1.453,0,true)
let marker=box(body,red,.036,.012,.16,1.48,1.466,.2)
let ribs=new T.InstancedMesh(new T.BoxGeometry(.012,.148,.014),dark,96);body.add(ribs)
for(let i=0;i<96;i++){let t=i*pi/48;ribs.setMatrixAt(i,new T.Matrix4().makeRotationY(t).setPosition(1.48+.355*Math.sin(t),1.35,.355*Math.cos(t)))}
for(let s of [-1,1]){
let x=s*1.165
box(body,blk,.64,.12,1.1,x*1.35,-1.23,.035,.05)
cyl(body,dark,.92,.16,x,0,.74);cyl(body,blk,.81,.19,x,0,.75)
cyl(driver,steel,.61,.24,x,0,.65);cyl(driver,blk,.91,.14,x,0,.8)
ring(driver,steel,.878,.027,x,0,.876);ring(driver,rubber,.736,.094,x,0,.892)
let cone=mesh(driver,new T.LatheGeometry([[0,.77],[.28,.77],[.63,.88],[.67,.91]].map(v=>new T.Vector2(...v)),80),dark,x,0,0);cone.rotation.x=pi/2;dark.side=T.DoubleSide
let cap=mesh(driver,new T.SphereGeometry(.33,40,18),rubber,x,0,.78);cap.scale.z=.4
ring(driver,shell,.32,.017,x,0,.8)
for(let j=0;j<4;j++){let t=(j+.5)*pi/2;cyl(driver,steel,.035,.032,x+.84*Math.cos(t),.84*Math.sin(t),.889)}
}
box(mask,shell,5,2.45,.23,0,0,.859,.5,.068)
box(mask,blk,4.79,2.245,.075,0,0,.97,.403,.034)
let grid=paint(1536,704,c=>{c.fillStyle='#514f4b';c.fillRect(0,0,1536,704);for(let j=0;j<49;j++)for(let i=0;i<91;i++){let x=i*17+j%2*8.5,y=j*14.8;for(let k=1;k>=0;k--){c.beginPath();c.arc(x,y+k*1.6,6.45,0,pi*2);c.fillStyle=k?'#99958f':'#080808';c.fill()}}})
let grille=box(mask,new T.MeshStandardMaterial({map:grid,metalness:.27,roughness:.52}),4.72,2.17,.045,0,0,1.008,.375,.018)
let uv=grille.geometry.attributes.uv,P=grille.geometry.attributes.position
for(let i=0;i<uv.count;i++)uv.setXY(i,P.getX(i)/4.72+.5,P.getY(i)/2.17+.5)
box(mask,blk,.9,.42,.055,-1.61,-.58,1.046,.045)
decal(mask,.668,.25,-1.61,-.58,1.076,logo)
cyl(mask,new T.MeshBasicMaterial({color:0xff813c}),.035,.035,1.86,-.694,1.032)
let strap=new T.CatmullRomCurve3([[2.44,.48,-.44],[2.98,.49,-.41],[3.32,.19,-.25],[3.23,-.14,-.17],[2.52,-.72,-.06]].map(v=>new T.Vector3(...v)))
mesh(body,new T.TubeGeometry(strap,64,.079,16),rubber,0,0,0)
for(let y of [.48,-.72]){let z=y>0?-.44:-.06;cyl(body,dark,.17,.13,2.51,y,z).rotation.y=pi/2}
let shadow=decal(scene,6.7,1.28,0,-1.7,-5,c=>{c.scale(1,.19);let g=c.createRadialGradient(256,256,0,256,256,255);g.addColorStop(0,'#2c201acc');g.addColorStop(.6,'#39282061');g.addColorStop(1,'#36291f00');c.fillStyle=g;c.fillRect(0,0,512,512)})
let colors=[0xf63603,0x3256ff,0xd4c5ac,0x353639].map(c=>new T.Color(c)),split=0,angle=0,pulsing=false,film=false,w,h,frame=0,target=0
function size(){w=cv.clientWidth;h=cv.clientHeight;R.setPixelRatio(Math.min(window.devicePixelRatio,film?2.5:2));R.setSize(w,h,false)}
let ctx,analyser,data
function sound(on){
 if(ctx){ctx.close();ctx=null;analyser=null}
 if(!on||!window.AudioContext)return
 ctx=new AudioContext()
 const mix=ctx.createGain(),buf=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++){
  let t=i/ctx.sampleRate,u=t%.5,v=t%.25,b=[110,110,146.83,98,110,130.81,164.81,146.83][Math.floor(t*2)]
  samples[i]=.6*Math.sin(2*pi*(63*u+2*(1-Math.exp(-45*u))))*Math.exp(-14*u)+.35*Math.sin(2*pi*b*u)*Math.exp(-8*u)+.08*Math.sin(2*pi*b*4*v)*Math.exp(-16*v)*Math.min(1,50*v)
 }
 mix.gain.value=.18;analyser=ctx.createAnalyser();analyser.fftSize=1024;data=new Uint8Array(analyser.fftSize)
 let src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.connect(analyser).connect(mix).connect(ctx.destination);src.start()
}
function level(t){
 if(!analyser)return Math.pow(.5+.5*Math.sin(t*.013),4)
 analyser.getByteTimeDomainData(data);let peak=0;for(let n of data)peak=Math.max(peak,Math.abs(n-128))
 return Math.min(1,peak/90)
}


const sections=[...document.querySelectorAll('section')],points=[0,5,9,13,18,23],nav=$('nav'),fx=$('#fx'),g=fx.getContext('2d')
let manual=0,prev,time=0,override=null
const go=t=>scrollTo({top:t/25*($('main').offsetHeight-cv.clientHeight),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
points.forEach((v,i)=>{let b=document.createElement('button');b.ariaLabel=sections[i].querySelector('small').textContent;b.onclick=()=>go(v);nav.append(b)})
$('#go').onclick=()=>go(23);$('#discover').onclick=()=>go(5)
$('#split').onclick=()=>{override=override===0?1:0;request()}
$('#pulse').onclick=()=>{pulsing=!pulsing;sound(pulsing);$('#pulse').textContent=pulsing?'Ⅱ Pausa':'▶ Lyssna';request()}
function select(i){sw[color].setAttribute('aria-pressed',false);color=i;sw[i].setAttribute('aria-pressed',true);$('#name').textContent=sw[i].ariaLabel}
sw.forEach((b,i)=>b.onclick=()=>{select(i);request()})
cv.onpointerdown=e=>{prev=e.clientX;cv.setPointerCapture(e.pointerId)}
cv.onpointermove=e=>{if(prev!=null){angle+=(e.clientX-prev)*.013;prev=e.clientX;request()}}
cv.onlostpointercapture=()=>prev=null
cv.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){angle+=e.key==='ArrowLeft'?-.2:.2;request()}}
const mix=(a,b,f)=>a+(b-a)*f,clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
function rgb(a,b,v){return 'rgb('+a.map((n,i)=>Math.round(mix(n,b[i],v))).join(',')+')'}
function render(t,sec){
let desktop=w>=h*1.2,f=(a,b)=>ease((t-a)/(b-a)),steps=[f(2,4.2),f(6.4,8.35),f(10.3,12.25),f(14.55,16.3),f(20,21.8)]
let blend=arr=>steps.reduce((n,k,i)=>mix(n,arr[i+1],k),arr[0])
let weights=sections.map((s,i)=>(i?steps[i-1]:1)-(steps[i]||0)),idx=weights.indexOf(Math.max(...weights))
sections.forEach((s,i)=>{let n=weights[i];s.style.opacity=clamp(2*n-1);s.style.transform='translateY('+((i===0||steps[i-1]>.5?-1:1)*(1-n)*26)+'svh)';s.classList.toggle('active',idx===i);s.inert=idx!==i;nav.children[i].classList.toggle('active',idx===i)})
let day=f(16.2,20),night=ease((day-.52)*2.1),darkMode=idx===2||idx===4
let ink=darkMode?'#fff9e8':'#141515',paper=darkMode?'#191a18':'#f6f2e8'
document.body.style.color=ink;document.body.style.setProperty('--ink',ink);document.body.style.setProperty('--paper',paper)
let bg=[[239,236,227],[163,196,224],[19,20,20],[255,87,36],[44,54,104],[232,229,219]]
$('#stage').style.background='rgb('+[0,1,2].map(j=>Math.round(blend(bg.map(c=>c[j])))).join(',')+')'
if(fx.width!==w*2||fx.height!==h*2){fx.width=w*2;fx.height=h*2;g.scale(2,2)}
g.clearRect(0,0,w,h)
if(weights[1]){
g.globalAlpha=weights[1]*.22;g.strokeStyle='#234161';g.lineWidth=.6;g.beginPath();for(let x=0;x<w;x+=36){g.moveTo(x,0);g.lineTo(x,h)}for(let y=0;y<h;y+=36){g.moveTo(0,y);g.lineTo(w,y)}g.stroke()
}
let beat=pulsing?level(sec*1000):(.5+.5*Math.cos(sec*4*pi))**3
if(weights[3]){
g.globalAlpha=weights[3];g.lineWidth=1;g.strokeStyle='#ffdac0'
for(let j=0;j<39;j++){g.beginPath();for(let i=0;i<=200;i++){let x=i/200,y=.55+(.14+.08*beat)*Math.sin(10*x+sec*3+j*.066)*Math.cos(6*x-j*.04)+.0023*(j-19);g.lineTo(x*w,(desktop?mix(.62,y,ease(x*2.7)):y)*h)}g.stroke()}
}
if(weights[4]){
g.globalAlpha=weights[4];let sky=g.createLinearGradient(0,0,0,h*.65)
sky.addColorStop(0,rgb([35,92,155],[9,9,31],night));sky.addColorStop(.72,rgb([240,158,92],[42,37,97],night));sky.addColorStop(1,rgb([255,204,107],[190,59,80],night))
g.fillStyle=sky;g.fillRect(0,0,w,h*.65)
let sx=w*(.24+.54*day),sy=h*(.62-.147*Math.sin(pi*day)),rad=Math.min(w*.25,h*.18)
g.fillStyle=night>.95?'#ffdab2':'#ffedab';g.beginPath();g.arc(sx,sy,rad,0,pi*2);g.fill()
g.fillStyle=rgb([30,82,111],[13,13,34],night);g.fillRect(0,h*.65,w,h*.35)
for(let i=0;i<630;i++){let x=w*((Math.sin(i*234)*.5+.5+sec*.01)%1),y=i/630;g.globalAlpha=weights[4]*(1-y)*.57;g.fillStyle=Math.abs(x-sx)<rad*Math.abs(Math.sin(i))?'#ffcf80':'#90b4d7';g.fillRect(x,h*(.65+y*.35),w*(.008+y*.06),.5+y*1.7)}
let mins=Math.round(day*1080)+360;$('#clock').textContent=String(Math.floor(mins/60)%24).padStart(2,'0')+'.'+String(mins%60).padStart(2,'0');$('#bat').textContent=Math.round(100-day*100)+' %'
}
g.globalAlpha=1
let turn=f(8.15,10.5),e=weights[1]*(override??1),macro=weights[2],audio=weights[3],shop=weights[5]
marker.position.set(1.48+.2*Math.sin(turn*4.5-2),1.466,.2*Math.cos(turn*4.5-2));marker.rotation.y=turn*4.5-2;$('#vol').textContent=Math.round(turn*100)+' %';$('#split').textContent=override===0?'Dela ↗':'Montera ↗'
let unit=Math.max(blend(desktop?[8.5,17,3.8,7.2,10,11]:[6.9,8.5,2.55,5.6,7.3,7.1])/w,blend(desktop?[7,7.8,3,4.8,7,5.6]:[8.8,21,4,7.7,9,10.6])/h)
camera.right=w*unit/2;camera.left=-camera.right;camera.top=h*unit/2;camera.bottom=-camera.top;camera.updateProjectionMatrix()
model.rotation.set(blend([.32,.48,1.05-.33*turn,.16,.24,.39]),blend([-.76+.54*f(0,2.2),-.98+.22*f(4,6.6),-.54+.66*turn,-.27+.54*f(12,14.7),-.54+.8*day,-.54])+angle+(film?2*pi*f(23.5,25.9):0),0,'XYZ')
roll.rotation.z=blend([.18-.25*f(0,2),desktop?.1:1.2,-.44+.36*turn,.24,-.16+.31*day,.06])
let focus=new T.Vector3(1.48*macro,1.38*macro,.84*audio).applyQuaternion(model.quaternion).applyQuaternion(roll.quaternion)
roll.position.x=w*unit*(desktop?blend([0,.14,.18,.17,.14,.2]):0)-focus.x-.18*(1-macro-audio-e)
roll.position.y=h*unit*(desktop?blend([-.11,-.04,0,0,-.045,0]):blend([-.045,-.04,-.11,-.04,-.045,.02]))-focus.y
back.position.z=-4*e;pcb.position.z=-2.2*e;driver.position.z=1.9*e+beat*.12*audio;mask.position.z=4.23*e+6*audio
for(let item of [back,pcb,body,mask]){item.visible=audio<.999;item.scale.setScalar(1-ease((audio-.12)/.77)*.999)}
shadow.material.opacity=.6*(weights[0]+shop);shadow.position.y=roll.position.y-1.82;shadow.position.x=roll.position.x
if(film)select(t<22.6?0:t<24?2:t<25.5?3:1)
shell.color.copy(colors[color]);if(film)shell.color.copy(colors[0]).lerp(colors[2],f(22.33,22.9)).lerp(colors[3],f(23.7,24.3)).lerp(colors[1],f(25.2,25.8))
R.render(scene,camera)
}
function request(){if(!frame&&!film)frame=requestAnimationFrame(tick)}
function tick(ms){frame=0;if(film)return;time=25*scrollY/Math.max(1,$('main').offsetHeight-h);render(time,ms/1000);if(pulsing||(time>10.3&&time<21.8&&!matchMedia('(prefers-reduced-motion: reduce)').matches))request()}
addEventListener('scroll',()=>{angle=0;override=null;request()})
function seek(t){
if(!film){film=true;angle=0;override=null;if(pulsing)$('#pulse').click();size()}
time=t;render(t,t)
let d=$('dialog');if(d.open)update()
if(t>=26.45){if(!d.open)$('#buy').click();$('#close').blur();d.style.transform='translateY('+(1-ease((t-26.45)/.7))*95+'svh)';$('#order').hidden=t>=28.8;$('#thanks').hidden=t<28.8}
else if(d.open)d.close()
}
window.nordvyFilm={duration:30,seek,reset(){film=false;$('dialog').close();$('dialog').style.transform='';select(0);size();request()}}
addEventListener('resize',()=>{size();film?seek(time):request()});size();render(0,0);request()
})()


