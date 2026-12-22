const ink='#4b1d13'
let seed=389
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const loop=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const path=(d,c='none',w=0)=>`<path d="${d}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`
const oval=(x,y,a,b,c,r=0,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" transform="rotate(${r} ${x} ${y})" stroke="${ink}" stroke-width="${w}"/>`
function dots(n,x,y,w,h,c){return loop(n,()=>oval(x+rand()*w,y+rand()*h,rand()*3+.6,rand()*2+.4,c,rand()*100))}
const gradients=Object.entries({roll:['#ffd263','#f39929','#c55112'],meat:['#a24623','#76321d','#421812'],cheese:['#ffed68','#ffbf13','#ff8414'],leaf:['#c0de43','#70b32a','#188443'],red:['#ff6944','#f33818','#b82010'],pickle:['#d8e044','#80b629','#367f27'],bean:['#bf6633','#883526','#541b22']}).map(([k,c])=>`<linearGradient id="grad-${k}" x2="0" y2="1">${c.map((v,i)=>`<stop offset="${i/2}" stop-color="${v}"/>`).join('')}</linearGradient>`).join('')
const cap='M54 119C61 31 152 3 295 4C447 4 530 39 547 117Q558 153 526 158C455 171 169 176 77 161Q45 156 54 119Z'
const topBun=path(cap,'url(#grad-roll)',7)+path('M57 123Q72 154 134 153C368 156 502 141 526 116Q538 102 521 73Q571 146 523 155C418 170 183 173 77 158Q52 155 57 123','#b64514')+path('M71 105C97 19 211 9 325 14Q163 21 112 83Q64 132 71 105','#ffe491')+path('M76 134Q127 146 215 145Q100 154 76 134','#ffda7c')+dots(155,113,70,380,72,'#91351944')+loop(47,i=>{
const x=112+(i%10)*40+rand()*22,y=21+Math.floor(i/10)*21+rand()*11+(x-300)**2/1010,r=rand()*125-65
return oval(x+2,y+2,9,4,'#a94b1c',r)+oval(x,y,8,3.8,'#fff4bf',r,1.3)})
const base=path('M62 15Q52 92 101 99C193 118 412 114 498 98Q542 93 535 13Z','url(#grad-roll)',7)+path('M64 44Q171 82 531 48L534 18H65Z','#ab4219')+dots(108,105,66,388,26,'#902f1466')+oval(299,21,236,30,'#ffcb71',0,6)+path('M75 54Q82 90 170 94Q77 97 75 54','#ffde79')
function patty(veg){
let d='M50 32'+loop(20,i=>'Q'+(56+i*24)+' '+(rand()*14)+' '+(74+i*24)+' '+(10+rand()*12))+' Q560 16 548 41 Q569 82 521 78'+loop(19,i=>'Q'+(510-i*24)+' '+(94+rand()*8)+' '+(497-i*24)+' '+(75+rand()*14))+'Q28 90 50 32Z'
return path(d,veg?'url(#grad-bean)':'url(#grad-meat)',7)+loop(110,i=>oval(63+rand()*470,28+rand()*46,3+rand()*10,2+rand()*5,veg?['#451c24','#ca7044','#e7b058','#79252b'][i%4]:['#32120d','#ad5227','#ec8948','#632819'][i%4],rand()*70-35))+dots(140,67,29,456,45,'#230d0d80')}
const cheese=path('M37 18L267 3L565 19Q548 43 500 46L458 75Q447 84 429 70L387 48Q366 39 354 59C346 74 351 94 334 94S322 59 305 58L218 55L149 90Q141 93 134 84L96 47Q55 47 37 18Z','url(#grad-cheese)',6)+path('M60 26L300 18L518 25L370 32L149 72L113 38Z','#fff17b')+oval(334,80,4,8,'#fff395')
const lettuce=path('M62 18C18 27 5 66 64 58C15 104 118 103 141 69C136 115 207 104 233 73Q259 124 308 77C343 51 366 128 413 76C446 130 513 86 484 64C568 103 603 44 546 31Q554 0 495 12Z','url(#grad-leaf)',6)+path('M53 51Q144 15 125 67Q178 20 203 77Q268 20 286 71Q379 6 405 74Q422 33 481 50L516 28L93 20Z','#cde95c')+path('M58 60Q99 59 108 39M144 67Q165 43 190 58M231 74Q247 46 264 58M307 77Q333 35 361 66M413 76Q441 57 463 74M484 64Q508 47 534 63','none',4)
const tomato=loop(2,i=>`<g transform="translate(${55+218*i} 0) rotate(${i?5:-5} 140 30)">`+path('M0 19L270 20V43C263 74 14 78 0 42Z','url(#grad-red)',6)+oval(135,18,135,20,'#ff7450',0,5)+oval(136,19,105,12,'#e42916')+oval(51,48,29,4,'#ffa675',5)+'</g>')
const jalapeno=loop(4,i=>`<g transform="translate(${129+i*115} 31) rotate(${i%2?10:-12})">`+oval(0,10,75,29,'#237630',0,6)+oval(0,0,75,28,'url(#grad-pickle)',0,5)+oval(0,0,45,15,'#2b671a',0,4)+loop(6,j=>oval(Math.cos(j)*43,Math.sin(j)*13,7,3,'#fff3ae',j*68))+'</g>')
const bacon=loop(2,i=>`<g transform="translate(0 ${i*14}) rotate(${i?-6:5} 300 30)">`+path('M28 0C141 58 154 -18 261 8S398 -20 570 10L553 55C386 23 379 77 268 53S131 94 40 48Z','#b1331e',6)+path('M42 13C132 66 184 0 251 20S419 -3 557 19L551 34C398 13 358 63 254 35S154 92 42 13','#ffba89')+dots(68,61,23,472,15,'#ff844f')+'</g>')
const sauce=path('M66 21Q59 67 114 44Q149 31 156 62C162 94 187 82 190 58Q194 36 221 52C275 81 309 25 349 47S406 30 460 53Q537 80 534 18Q315 -11 66 21Z','#fff1c8',6)+dots(62,99,21,406,17,'#d67042')
const pieces={base,lower:patty(false),cheese2:cheese,meat:patty(false),bean:patty(true),cheese,bacon,tomato,jalapeno,lettuce,sauce,topBun}
const spark='M0 -33Q3 -3 23 0Q3 3 0 33Q-3 3 -23 0Q-3 -3 0 -33'
document.querySelector('#art').innerHTML=`<svg viewBox="0 0 600 700" stroke-linejoin="round" stroke-linecap="round"><defs>${gradients}</defs><g id="shade">${oval(300,563,221,24,'#df9f45',0)+oval(300,558,186,19,'#9b4726')}</g><g fill="#cc291c"><path transform="translate(47 216)" d="${spark}"/><path transform="translate(546 481) scale(.8)" d="${spark}"/><path transform="translate(572 456) scale(.43)" d="${spark}"/></g><path d="M66 270l-35-16m52-4-20-26M518 507l20 20" fill="none" stroke="#146142" stroke-width="8"/>${Object.entries(pieces).map(([k,v])=>'<g id="'+k+'">'+v+'</g>').join('')}</svg>`

