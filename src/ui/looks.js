//# Drawing, part 1: how the land looks through the year in each climate, and
//# trees.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $, clamp } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { climName, yearPh } from '../sim/weather.js';

// ---------- drawing ----------
export const map=$('map'),mx=map.getContext('2d');export let bg=null,scale=1,dpr=1,eco=false;try{eco=localStorage.getItem('colonyEco')==='1'}catch(e){}
// setters for bg, scale, dpr, eco,
// which other files change (a module cannot assign another module's variable)
export function setBg(value){bg=value}export function setScale(value){scale=value}export function setDpr(value){dpr=value}export function setEco(value){eco=value}
// ---------- the look of the land through the year, by climate ----------
// keyframes are [time of year, value] and wrap around the year; colors blend smoothly between them
const hexC=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
export const mixC=(a,b,t)=>{a=typeof a==='string'?hexC(a):a;b=typeof b==='string'?hexC(b):b;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
export const rgbC=(c,al)=>{c=typeof c==='string'?hexC(c):c;return al==null?`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`:`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${al})`};
const kfAt=(K,yp)=>{let i=K.length-1;for(let j=0;j<K.length;j++)if(K[j][0]<=yp)i=j;const a=K[i],b=K[(i+1)%K.length];let span=b[0]-a[0];if(span<=0)span+=1;let t=yp-a[0];if(t<0)t+=1;t=clamp(t/span,0,1);
  return typeof a[1]==='number'?a[1]+(b[1]-a[1])*t:mixC(a[1],b[1],t)};
// ever: share of trees that keep their leaves; evc: their color; grass: the ground; leaf/den: deciduous leaves' color and how full they are;
// aut: how far into autumn color; flw: wildflowers in the meadows; sand: a desert floor instead of grass
const LOOKS={
  'New England':{ever:.35,evc:'#1f3d2a',grass:[[0,'#6c6a48'],[.08,'#5d7a3e'],[.18,'#4a7a3a'],[.3,'#3f6a37'],[.45,'#4d6a37'],[.55,'#5f6b3c'],[.65,'#757048'],[.75,'#7a7253'],[.95,'#76704f']],
    leaf:[[0,'#a7c96f'],[.12,'#a7c96f'],[.18,'#5c9442'],[.3,'#2f5c33'],[.55,'#335c33']],den:[[0,0],[.07,0],[.12,.45],[.18,1],[.6,1],[.66,.7],[.7,.25],[.73,0]],aut:[[0,0],[.53,0],[.59,1],[.71,1],[.74,0]],flw:[[0,0],[.13,0],[.2,1],[.45,1],[.55,.3],[.62,0]]},
  'Midwest':{ever:.2,evc:'#22402c',grass:[[0,'#706c48'],[.1,'#5a7a3c'],[.2,'#4a7a3a'],[.35,'#476b35'],[.48,'#60703a'],[.58,'#727046'],[.7,'#7c7452'],[.95,'#7a7350']],
    leaf:[[0,'#a7c96f'],[.13,'#a7c96f'],[.19,'#5c9442'],[.3,'#305d33'],[.55,'#3a5f33']],den:[[0,0],[.08,0],[.13,.45],[.19,1],[.58,1],[.64,.7],[.69,.2],[.72,0]],aut:[[0,0],[.52,0],[.58,1],[.69,1],[.72,0]],flw:[[0,0],[.14,0],[.21,1],[.47,1],[.56,.3],[.62,0]]},
  'Mid-Atlantic':{ever:.3,evc:'#21422d',grass:[[0,'#5f7343'],[.08,'#4f7a3c'],[.3,'#3f6a37'],[.5,'#4f6c3a'],[.62,'#626f40'],[.75,'#6d7150'],[.95,'#66704b']],
    leaf:[[0,'#a7c96f'],[.09,'#a7c96f'],[.15,'#5c9442'],[.3,'#2f5c33'],[.58,'#335c33']],den:[[0,0],[.04,0],[.09,.45],[.15,1],[.62,1],[.68,.7],[.73,.2],[.76,0]],aut:[[0,0],[.56,0],[.62,1],[.73,1],[.76,0]],flw:[[0,0],[.1,0],[.17,1],[.47,1],[.57,.3],[.64,0]]},
  'Mediterranean':{ever:.85,evc:'#4a5f3e',grass:[[0,'#4f7a3a'],[.15,'#5a7c3c'],[.28,'#8a8a4c'],[.38,'#b0a062'],[.55,'#b8a668'],[.65,'#8f8f55'],[.72,'#5d7a40'],[.85,'#4c7a3a']],
    leaf:[[0,'#9cc46a'],[.06,'#9cc46a'],[.12,'#5a9142'],[.3,'#3c6a35'],[.6,'#4a6a35']],den:[[0,.3],[.04,.6],[.1,1],[.68,1],[.74,.6],[.8,.15],[.84,0],[.97,0]],aut:[[0,0],[.64,0],[.7,1],[.8,1],[.84,0]],flw:[[0,.7],[.12,1],[.22,.5],[.3,0],[.78,0],[.9,.4]]},
  'Pacific Northwest':{ever:.75,evc:'#1b3524',grass:[[0,'#4c7a3e'],[.25,'#3f6e38'],[.38,'#6f7a45'],[.5,'#8a8650'],[.6,'#5f7a42'],[.7,'#45753c'],[.9,'#4a7840']],
    leaf:[[0,'#a7c96f'],[.08,'#a7c96f'],[.14,'#5c9442'],[.3,'#2f5c33'],[.55,'#335c33']],den:[[0,0],[.04,0],[.09,.45],[.15,1],[.6,1],[.66,.7],[.71,.2],[.74,0]],aut:[[0,0],[.55,0],[.6,1],[.71,1],[.74,0]],flw:[[0,0],[.1,.2],[.18,1],[.38,.8],[.48,.1],[.55,0]]},
  'Gulf South':{ever:.65,evc:'#36583a',grass:[[0,'#4f7f3d'],[.3,'#3f6f36'],[.6,'#4a7038'],[.75,'#6b7148'],[.88,'#6e7049'],[.97,'#5a7842']],
    leaf:[[0,'#9cc46a'],[.04,'#5c9442'],[.2,'#2f5c33'],[.65,'#3a6034']],den:[[0,.5],[.03,1],[.72,1],[.78,.7],[.84,.2],[.87,0],[.96,0]],aut:[[0,0],[.68,0],[.74,1],[.84,1],[.87,0]],flw:[[0,.5],[.06,1],[.3,.6],[.45,.3],[.6,.3],[.75,0],[.95,.2]]},
  'Desert Southwest':{ever:.9,evc:'#6f7f45',sand:1,grass:[[0,'#b8a67a'],[.2,'#c2aa78'],[.4,'#c9ad76'],[.5,'#bba878'],[.6,'#bfa778'],[.8,'#b0a479'],[.95,'#aca77c']],
    leaf:[[0,'#a5c46a'],[.05,'#7ea04a'],[.3,'#6f8a40'],[.7,'#7a8a42']],den:[[0,.5],[.03,1],[.75,1],[.8,.6],[.85,.1],[.88,0],[.97,0]],aut:[[0,0],[.74,0],[.79,1],[.85,1],[.88,0]],flw:[[0,.4],[.05,1],[.15,.6],[.22,0],[.42,0],[.48,.5],[.56,0]]}};
const AUTC=['#d08a2e','#c0482b','#e0b13a','#b3652a'];
const lookOf=()=>LOOKS[climName()]||LOOKS['New England'];
// how much the woods hide a cat or a mouse: the evergreens plus whatever leaves the rest have on
export const woodsCover=()=>{if(!S)return 1;if(S._wcT===S.tick)return S._wc;const yp=yearPh(),L=lookOf();S._wcT=S.tick;return S._wc=yp<0?1:L.ever+(1-L.ever)*kfAt(L.den,yp)};
// everything paintGround needs for this moment in the year (null with seasons off: the original fixed colors)
export function seasonLook(){const yp=yearPh();if(yp<0)return null;const L=lookOf(),gr=kfAt(L.grass,yp),den=kfAt(L.den,yp),aut=kfAt(L.aut,yp),leaf=kfAt(L.leaf,yp),sn=Math.round((S.snow||0)*8)/8;
  const green=mixC('#4a7a3a',gr,.0);
  return{yp,L,den,aut,leaf,snow:sn,sand:!!L.sand,g0:gr,g1:mixC(gr,[0,0,0],.12),sp1:mixC(gr,'#a8c080',.25),sp2:mixC(gr,[0,0,0],.3),
    lawn:L.sand?'#5f9a48':mixC(gr,'#5f9a48',.55),pasture:mixC(gr,'#4a7a3a',.35),meadow:L.sand?mixC(gr,'#9a9a58',.4):mixC(gr,'#5a8a3e',.35),flw:kfAt(L.flw,yp),
    hedge0:mixC(L.evc,leaf,.5*den),hedgeA:mixC(mixC(L.evc,leaf,den),[0,0,0],.05),hedgeB:mixC(mixC(L.evc,leaf,den),[255,255,255],.08),
    floor:mixC(mixC('#1f3a24','#4a3f2c',(1-den)*(1-L.ever)),'#e8eef3',.7*sn),
    crop:S.harvested?mixC('#a39a74','#8b8466',clamp((yp-.5)/.25,0,1)):kfAt([[0,'#7a6a48'],[.08,'#7a6a48'],[.14,'#879a52'],[.24,'#6f9a3e'],[.38,'#a9a04c'],[.48,'#b9a24f'],[.6,'#b9a24f'],[.75,'#7a6a48']],yp)}}
// one tree, seen from above: an evergreen keeps its color; a deciduous tree goes from buds to full green to autumn color to bare branches
export function drawTree(g,x,y,s,u,v,SL,ev){
  if(!SL){g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(x+5,y+6,s,0,7);g.fill();g.fillStyle=u<.5?'#24492b':'#2c5733';g.beginPath();g.arc(x,y,s,0,7);g.fill();g.fillStyle='rgba(120,170,100,.25)';g.beginPath();g.arc(x-s*.3,y-s*.3,s*.45,0,7);g.fill();return}
  const sn=SL.snow;
  if(ev){g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(x+5,y+6,s,0,7);g.fill();g.fillStyle=rgbC(mixC(SL.L.evc,[0,0,0],u*.15));g.beginPath();g.arc(x,y,s,0,7);g.fill();
    g.fillStyle='rgba(140,180,120,.2)';g.beginPath();g.arc(x-s*.3,y-s*.3,s*.45,0,7);g.fill();
    if(sn>0){g.fillStyle=`rgba(244,247,250,${.45*sn})`;for(let k=0;k<7;k++){const a=k*.9+u*6,q=s*(.25+.35*((k*5+u*7)%1));g.beginPath();g.ellipse(x+Math.cos(a)*q,y+Math.sin(a)*q,s*.22,s*.14,a,0,7);g.fill()}}return}
  const den=SL.den;
  if(den<.75){g.strokeStyle=`rgba(75,58,42,${.9-.6*den})`;g.lineCap='round';for(let k=0;k<6;k++){const a=k*1.05+u*3,L=s*(.7+.25*((k*7+v*10)%3)/2);g.lineWidth=k<3?2.2:1.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*L,y+Math.sin(a)*L);g.stroke();
      g.lineWidth=1;g.beginPath();g.moveTo(x+Math.cos(a)*L*.55,y+Math.sin(a)*L*.55);g.lineTo(x+Math.cos(a+.5)*L*.85,y+Math.sin(a+.5)*L*.85);g.stroke()}
    g.fillStyle='#4b3a2a';g.beginPath();g.arc(x,y,2.6,0,7);g.fill();if(sn>0){g.strokeStyle=`rgba(244,247,250,${.6*sn})`;g.lineWidth=1.2;for(let k=0;k<3;k++){const a=k*2.1+u*3;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*s*.6,y+Math.sin(a)*s*.6);g.stroke()}}}
  if(den>.02){const col=mixC(SL.leaf,AUTC[Math.floor(v*AUTC.length)%AUTC.length],SL.aut),r=s*(.55+.45*den);
    g.fillStyle=`rgba(0,0,0,${.25*den})`;g.beginPath();g.arc(x+5,y+6,r,0,7);g.fill();
    if(den>=.7){g.fillStyle=rgbC(mixC(col,[0,0,0],u*.12));g.beginPath();g.arc(x,y,r,0,7);g.fill()}
    else{g.fillStyle=rgbC(col,.35+.65*den);for(let k=0;k<7;k++){const a=k*.9+u*5,q=r*.5;g.beginPath();g.arc(x+Math.cos(a)*q,y+Math.sin(a)*q,r*.45,0,7);g.fill()}}
    g.fillStyle=`rgba(255,255,220,${.18*den})`;g.beginPath();g.arc(x-r*.3,y-r*.3,r*.42,0,7);g.fill()}}
