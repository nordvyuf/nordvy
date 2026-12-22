const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const still=()=>reduce.matches||new URLSearchParams(location.search).has('utan-rorelse');
function motion(){document.documentElement.classList.toggle('still',still())}
motion();reduce.addEventListener('change',motion);
const money=n=>n.toLocaleString('sv-SE')+' kr';
const panel=$('.light'),ctx=$('canvas').getContext('2d');
const texture=ctx.createImageData(500,500);
for(let i=0;i<texture.data.length;i+=4){
  const n=Math.random()*255;texture.data.set([n,n,n,255],i);
}
ctx.putImageData(texture,0,0);
let x=.2,y=.33,tx=x,ty=y,manual=false,visible=true;
function shine(t){
  if(!manual){tx=.5-.33*Math.cos(t*.00078);ty=.5-.22*Math.sin(t*.00156+.6)}
  x+=(tx-x)*.24;y+=(ty-y)*.24;
  panel.style.setProperty('--x',100*x+'%');panel.style.setProperty('--y',100*y+'%');
  if(visible&&!still())requestAnimationFrame(shine);
}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)shine(performance.now())}).observe(panel);
reduce.addEventListener('change',()=>{if(!still())shine(performance.now())});
panel.onpointermove=panel.onpointerdown=e=>{
  const r=panel.getBoundingClientRect();manual=true;
  tx=(e.clientX-r.left)/r.width;ty=(e.clientY-r.top)/r.height;
};
panel.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;e.preventDefault();manual=true;
  tx=Math.max(.08,Math.min(.92,tx+.15*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))));
  ty=Math.max(.08,Math.min(.92,ty+.15*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
};
const products=[['Stjärna',59],['Hjärta',49],['Blixt',39],['Blomma',69],['Måne',59],['Smiley',79]];
const count=products.map(()=>0),form=$('form'),statusBox=$('[role=status]');
function button(label,aria,fn){
  const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',aria);b.onclick=fn;return b;
}
products.forEach(([name,price],i)=>{
  const row=document.createElement('div');
  row.innerHTML='<i></i><b>'+name+'</b><span>'+money(price)+'</span>';
  row.firstChild.style.backgroundPosition=i%3*50+'% '+(i<3?0:100)+'%';
  const add=button('+','Lägg till '+name,()=>{count[i]++;render();add.textContent='✓';setTimeout(()=>add.textContent='+',650)});
  row.append(add);$('#list').append(row);
});
function render(){
  const n=count.reduce((a,b)=>a+b,0);
  all('.bag span').forEach(el=>el.textContent=n);
  statusBox.hidden=true;form.hidden=!n;$('#empty').hidden=!!n;
  $('#items').replaceChildren();let total=0;
  count.forEach((q,i)=>{
    if(!q)return;
    const [name,price]=products[i],row=document.createElement('div');
    total+=q*price;row.innerHTML='<b>'+name+'</b>';
    for(const delta of [-1,1]){
      const b=button(delta===1?'+':'−',(delta===1?'Öka ':'Minska ')+name,()=>{
        count[i]+=delta;render();
        ($('#items [aria-label="'+b.getAttribute('aria-label')+'"]')||$('#items button')||$('#empty')).focus({preventScroll:true});
      });
      row.append(b);if(delta===-1)row.append(String(q));
    }
    $('#items').append(row);
  });
  $('#total').textContent=n?'Summa '+money(total):'Påsen är tom.';
}
form.onsubmit=e=>{
  e.preventDefault();statusBox.hidden=false;form.hidden=true;
  $('#items').replaceChildren();$('h3').textContent='Tack, '+$('form input').value.trim()+'!';
  $('[role=status] p').textContent=count.map((q,i)=>q?q+' × '+products[i][0]:'').filter(Boolean).join(', ')+'. '+form.elements.way.value+'.';
  count.fill(0);all('.bag span').forEach(el=>el.textContent=0);form.reset();
};
$('[role=status] button').onclick=render;render();
