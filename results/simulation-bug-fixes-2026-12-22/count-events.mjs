import {readFileSync,writeFileSync} from 'node:fs';import {buildTestPage} from './lib/test-page.mjs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');const N=process.argv[3];
let h=buildTestPage(readFileSync(process.argv[2],'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,'');
const sub=(a,b)=>{const n=h.split(a).length-1;console.log(N,'patch',n,a.slice(0,50).replace(/\n/g,' '));h=h.replaceAll(a,b)};
sub('prey.gone = 1;\n        c.chase = 0;','prey.gone = 1;c.chase = 0;Z.kill++;if(Math.hypot(prey.x-c.x,prey.y-c.y)>=7)Z.far++;');
sub('chaseChance * 0.6) {','chaseChance * 0.6) {Z.dogchase++;if(guard)Z.guard++;');
sub('gain(kitten, share);','gain(kitten, share);Z.kserv++;if(share<0.01)Z.kzero++;');
sub('neighbor2.c.noise += 2.5','(Z.noise++,neighbor2.c.noise += 2.5)');sub('neighbor.c.noise += 2.5','(Z.noise++,neighbor.c.noise += 2.5)');
sub('cat.ateT = S.tick;','cat.ateT = S.tick;Z.meal++;if(energy<5)Z.small++;');
h=h.replace('<script','<script>window.Z={kill:0,far:0,dogchase:0,guard:0,kserv:0,kzero:0,noise:0,meal:0,small:0}</script><script');
const f='/tmp/w/chk'+N+'.html';writeFileSync(f,h);
const b=await chromium.launch();await Promise.all(['Suburban edge','Industrial lot','Old city','Farmstead'].map(async land=>{const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+f);
console.log(N,land,await p.evaluate(land=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed:3001,tnrMode:'Off'});c.reset();for(const k in Z)Z[k]=0;let perch=0,pq=new Set();for(let i=0;i<40*c.DAY;i++){c.step()}
const S=c.S;return JSON.stringify({...Z,neutered:S.neutered,hand:S.handTNR,acR:S.acReleased,cmp:[S.cmpNoise,S.cmpMess,S.cmpCrowd,S.cmpBody],push:S.tnrPush,cats:S.cats.length,uns:S.cats.filter(x=>!x.kn).length})},land))}));await b.close();
