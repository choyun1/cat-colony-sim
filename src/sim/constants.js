//# Personality types, world size, time units, all settings (P) and their
//# defaults, toggles, presets, the seeded random generator, small helpers
//# ($ for page elements, rnd, clamp, gauss) and the speed steps.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

export const TY=[
 {k:'Bully',  tame:.35,esc:1,  cau:.35,soc:0,  spd:1.85,learn:.1, sen:.9, col:'#e5483b'},
 {k:'Gremlin',tame:.55,esc:.7, cau:.08,soc:.5, spd:2.5, learn:.45,sen:.8, col:'#ff9f1c'},
 {k:'Bold',   tame:.7, esc:.6, cau:.3, soc:.6, spd:2.3, learn:.1, sen:.95,col:'#ffd84d'},
 {k:'Mellow', tame:.9, esc:.2, cau:.5, soc:.8, spd:2.0, learn:.1, sen:1,  col:'#f6efe0'},
 {k:'Loner',  tame:.2, esc:.1, cau:.6, soc:-.7,spd:2.15,learn:.1, sen:1.15,col:'#a78bfa'},
 {k:'Hider',  tame:.08,esc:0,  cau:.95,soc:.1, spd:2.2, learn:.1, sen:1.3,col:'#6fc3df'}];
export const TW=1000,TH=650,RW=40,DAY=600,PREY_V=10,BOUT=8,CELL=100,MK=310;
export const P={k:1,rmap:true,land:'Mix',seed:1+Math.floor(Math.random()*99999),n0:36,food:1,share:.6,st:2,cost:2,dodge:.5,traf:1,wx:true,rain:.35,seasons:true,slen:10,hier:true,ally:true,road:true,coyote:true,gens:true,care:true,adopt:true,rate:2,tnr:4,tnrMode:'Steady',tgt:.75,kitadopt:true,ac:true,dump:1,imm:1,prior:'Equal',mc:false,armor:true,birds:true,scraps:true,pref:'Affectionate',preset:'Equal mix',bruns:6,bdays:60,dis:true,raid:true,pred:true,life:true,heat:true,rats:true,voc:true,dust:true,season0:'Spring',climate:'Match landscape'};
export const TOG=[['wx','Weather','world'],['raid','Bowl raiders','world'],['pred','Other predators','world'],['seasons','Seasons','world'],['road','Traffic','world'],['coyote','Coyotes','world'],['heat','Summer heat and thirst','world'],['rats','Rats','world'],['birds','Birds','world'],['scraps','Scraps','food'],['hier','Hierarchy','cats'],['ally','Alliances','cats'],['gens','Kittens','cats'],['voc','Cat calls','cats'],['dust','Fight clouds','cats'],['armor','Plot armor','cats'],['care','Caretakers and passers-by','people'],['life','Caretaker life events','people'],['adopt','Adopters','people'],['ac','Animal control','people'],['kitadopt','Adopt out tame kittens','tnr'],['dis','Contagious disease','cats']];
export const PRIOR={'Equal':[1,1,1,1,1,1],'Dumped pets':[.3,.8,1,2,.3,.6],'Roaming toms':[2,1,1.5,.4,.6,.4],'Feral-born':[.6,.6,.8,.6,1.2,2]};
export const PREF={'Affectionate':[.3,.6,1,1.5,.3,.3],'Playful':[.5,1.5,1.2,.5,.3,.3],'Soft spot for shy cats':[.2,.3,.4,.6,1.2,1.5],'No preference':[1,1,1,1,1,1]};
export const PRESETS={'Equal mix':()=>[1,1,1,1,1,1],'Peaceful + 1 bully':()=>[0,0,0,1,1,1],'Bully-heavy':()=>[3,1,1,1,1,1]};
export const $=id=>document.getElementById(id);
// SR is the random generator all simulation randomness goes through.
// reset() seeds it; a module cannot assign another module's variable, so
// other files replace it with setSR().
export let SR=Math.random;export function setSR(next){SR=next}
export const rnd=(a,b)=>a+SR()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=SR();return u-3};
export function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// how fast the simulation runs, in steps per frame, for the Speed button
export const SPEEDS=[.5,1,3,8,20];
