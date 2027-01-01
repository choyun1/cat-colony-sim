// records how weaned cats spend their time, and how needs follow one another
const NEEDS={stn:'food',breakfast:'food',prey:'food',explore:'food',patrol:'food',trap:'food',carry:'food',drink:'water',bed:'bed'};
export function probe(S,WEAN_A,ADULT,DAY,seedOf){
  const b={asleep:0,ticks:0,awake:0,moving:0,k:{},km:{},E:0,Ea:0,hyd:0,sp:0,sd:0,owed6:0,hungry:0,dry:0,tired:0,pressed:0,groom:0,catDays:0,kittenTicks:0,kitE:0},
  st=new Map(), gaps=[], offs=[], trips={}, sleeps=[], wakes={}, deaths={}, seen=new Set();
  let born=0; const ep=new Map(), done=[], firstAfter=[];
  const cls=c=>c.sleep?'asleep':c.gr>0?'groom':c.fl?'flee':(c.tgt?NEEDS[c.tgt.k]:null)||'free';
  const eatLast=new Map(); const lg=new Map(), lt={}, lgap=[], lts=[]; let nd=0;
  const tick=()=>{
    for(const c of S.cats){
      if(!seen.has(c.id)){seen.add(c.id); if(S.tick>5&&c.age<50)born++;}
      if(c.dead||c.held||c.inTrap||c.age<WEAN_A||c.nestPos)continue;
      if(c.age<ADULT){b.kittenTicks++;b.kitE+=c.E;if(c.sleep)b.kitAsleep=(b.kitAsleep||0)+1;continue;}
      b.ticks++;b.E+=c.E;b.hyd+=c.hyd??1;b.sp+=c.sp;b.sd+=c.sd||0;
      if((c.sd||0)>.25)b.owed6++; if(c.E<35)b.hungry++; if((c.hyd??1)<.3)b.dry++;
      let s=st.get(c.id); if(!s)st.set(c.id,s={k:null,since:S.tick,need:null,free:0,E:c.E,hyd:c.hyd,sleep:c.sleep,sl:S.tick});
      if(c.sleep){b.asleep++;}
      else{ b.awake++; if(c.moving)b.moving++;
        const k=c.gr>0?'groom':c.tgt?c.tgt.k:'none'; b.k[k]=(b.k[k]||0)+1; if(c.moving)b.km[k]=(b.km[k]||0)+1;}
      if(c.sleep!==s.sleep){ if(!c.sleep){sleeps.push(S.tick-s.sl); const w=c.sp<.13?'rested':c.E<36?'hungry':'other';wakes[w]=(wakes[w]||0)+1; s.doneAt=S.tick; s.free=0; s.last='sleep';} s.sleep=c.sleep;s.sl=S.tick; }
      const need=c.sleep?'sleep':c.tgt?NEEDS[c.tgt.k]||null:null;
      if(!c.sleep){ if(!need)s.free++;
        if(c.E-s.E>5&&!(s.ate>S.tick-60)){s.ate=S.tick; b.meals=(b.meals||0)+1;}
        if(c.E-s.E>5){s.doneAt=S.tick;s.last='food';s.free=0;}
        if((c.hyd??1)-(s.hyd??1)>.15){b.drinks=(b.drinks||0)+1;s.doneAt=S.tick;s.last='water';s.free=0;}
      }
      if(need&&need!=='sleep'&&need!==s.need){ // set off for a need
        if(s.doneAt!=null){gaps.push([s.last,need,S.tick-s.doneAt]);}
        offs.push([need,Math.round(c.E),c.tgt?Math.round(Math.hypot(c.tgt.x-c.x,c.tgt.y-c.y)):0]);
      }
      // trips: from setting off for a need until it is met, or dropped
      { const got=c.sleep?'bed':c.E-s.E>3?'food':(c.hyd??1)-(s.hyd??1)>.02?'water':null;
        let e=ep.get(c.id); const want=c.tgt?NEEDS[c.tgt.k]||null:null;
        if(got){ if(e){done.push([e.w,got===e.w?'met':'other',S.tick-e.t,e.d,e.lv,e.walk]);ep.delete(c.id);} s.met=S.tick;s.metK=got; s.waiting=true; }
        else if(!c.gr){ if(e&&want!==e.w){done.push([e.w,want?'to '+want:c.fl?'fled':'dropped',S.tick-e.t,e.d,e.lv,e.walk]);ep.delete(c.id);e=null;}
          if(want&&!e){const lv=want==='food'?c.E:want==='water'?100*(c.hyd??1):100*(1-c.sp);ep.set(c.id,{w:want,t:S.tick,d:Math.hypot(c.tgt.x-c.x,c.tgt.y-c.y),lv,walk:0});
            if(s.waiting){firstAfter.push([s.metK,want,S.tick-s.met,lv]);s.waiting=false;}} }
        e=ep.get(c.id); if(e){ if(c.moving)e.walk++; if(c.fl)b.fleeOnTrip=(b.fleeOnTrip||0)+1; if(c.wait>0)b.waitOnTrip=(b.waitOnTrip||0)+1;}
        // long trips: setting off for something 60 px away or more
        let L=lg.get(c.id);
        if(!c.sleep&&want)nd++;
        if(got){ if(L){const h=got===L.w?'met':'other met';lt[L.w]||={n:0};lt[L.w].n++;lt[L.w][h]=(lt[L.w][h]||0)+1;if(got===L.w)lts.push([L.w,S.tick-L.t,L.d]);lg.delete(c.id);} s.lm=S.tick; }
        else if(!c.gr){ if(L&&want!==L.w){lt[L.w]||={n:0};lt[L.w].n++;const h=want?'to need':c.tgt?c.tgt.k:'none';lt[L.w][h]=(lt[L.w][h]||0)+1;lg.delete(c.id);L=null;}
          if(want&&!L){const d=Math.hypot(c.tgt.x-c.x,c.tgt.y-c.y); if(d>=60){lg.set(c.id,{w:want,t:S.tick,d}); if(s.lm!=null){lgap.push(S.tick-s.lm);s.lm=null;}}}}
        const q=cls(c); b.cls=b.cls||{}; b.cls[q]=(b.cls[q]||0)+1;
      }
      s.need=need;s.E=c.E;s.hyd=c.hyd;
    }
  };
  const med=a=>{a=[...a].sort((x,y)=>x-y);return a.length?a[a.length>>1]:null};
  const result=()=>{const g={};for(const n of ['food','water','bed']){const x=offs.filter(o=>o[0]===n);g[n]={n:x.length,E:med(x.map(o=>o[1])),dist:med(x.map(o=>o[2])),above60:x.filter(o=>o[1]>60).length/x.length};}
    const t=b.ticks,p={};for(const k in b.k)p[k]=[+(b.k[k]/t).toFixed(4),+((b.km[k]||0)/t).toFixed(4)];
    const tr={};for(const [w,how,t,d,lv,walk] of done){const o=tr[w+' '+how]||={n:0,t:0,d:[],lv:[],ts:[]};o.n++;o.t+=t;o.d.push(d);o.lv.push(lv);o.ts.push(t);}
    for(const k in tr){const o=tr[k];tr[k]={n:+(o.n/(t/DAY)).toFixed(3),ticksPerDay:+(o.t/(t/DAY)).toFixed(1),med:med(o.ts),d:Math.round(med(o.d)),lv:Math.round(med(o.lv))};}
    const fa={};for(const [m,w,g,lv] of firstAfter){const o=fa[m+' > '+w]||={n:0,g:[],lv:[]};o.n++;o.g.push(g);o.lv.push(lv);}
    for(const k in fa){const o=fa[k];fa[k]={n:+(o.n/(t/DAY)).toFixed(3),med:med(o.g),lv:Math.round(med(o.lv))};}
    const cl={};for(const k in b.cls)cl[k]=+(b.cls[k]/t).toFixed(4);
    const faG=firstAfter.filter(x=>x[0]!==x[1]).map(x=>x[2]);
    const lm={};for(const w of ['food','water','bed']){const x=lts.filter(l=>l[0]===w);lm[w]=[med(x.map(l=>l[1])),Math.round(med(x.map(l=>l[2])))];}
    return {long:lt,longMed:lm,longGap:med(lgap),longGap2h:lgap.filter(x=>x<=DAY/12).length/lgap.length,longPerDay:lgap.length/(t/DAY),needAwake:nd/b.awake,trips:tr,after:fa,afterMed:med(faG),within2h:faG.filter(x=>x<=DAY/12).length/faG.length,cls:cl,fleeOnTrip:(b.fleeOnTrip||0)/t,asleep:b.asleep/t,movingOfAwake:b.moving/b.awake,moving:b.moving/t,E:b.E/t,hyd:b.hyd/t,sp:b.sp/t,sd:b.sd/t,owed6:b.owed6/t,hungry:b.hungry/t,dry:b.dry/t,meals:(b.meals||0)/(t/DAY),drinks:(b.drinks||0)/(t/DAY),adultDays:t/DAY,kitE:b.kitE/b.kittenTicks,kitAsleep:(b.kitAsleep||0)/b.kittenTicks,k:p,offs:g,gapMed:med(gaps.map(x=>x[2])),sleepMed:med(sleeps),sleepsPerDay:sleeps.length/(t/DAY),wakes,born};};
  return{tick,result};
}
