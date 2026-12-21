//# Drawing, part 1: how the land looks through the year in each climate, and
//# trees.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $, clamp } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { yearPh } from '../sim/weather.js';
import { hexC, mixC, kfAt, lookOf } from '../sim/season-looks.js';

// ---------- drawing ----------
export const map=$('map'),mx=map.getContext('2d');export let bg=null,scale=1,dpr=1,eco=false;try{eco=localStorage.getItem('colonyEco')==='1'}catch(e){}
// setters for bg, scale, dpr, eco,
// which other files change (a module cannot assign another module's variable)
export function setBg(value){bg=value}export function setScale(value){scale=value}export function setDpr(value){dpr=value}export function setEco(value){eco=value}
// a color as CSS text, optionally see-through
export const rgbC=(c,al)=>{c=typeof c==='string'?hexC(c):c;return al==null?`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`:`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${al})`};
const AUTC=['#d08a2e','#c0482b','#e0b13a','#b3652a'];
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
