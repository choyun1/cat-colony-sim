//# Overlay buttons.
//#
//# Part of the simulator script; see src/README.md. Lines starting with
//# "//#" are file notes and are left out of the built page.

// ---------- overlay controls ----------
function ovSet(m){ovMode=m;ovStamp=-1;document.querySelectorAll('#ovbar [data-ov]').forEach(b=>b.classList.toggle('on',b.dataset.ov===m));$('ovCause').hidden=m!=='death';ovInfo(true)}
function ovInfo(force){const N={'':'',eat:'Where cats have eaten this run (bowls, scraps, handouts and kills). Brighter means more meals.',sleep:'Where cats have slept this run. Brighter means more cat-hours of sleep.',death:'Where cats have died this run: one cross per death, small crosses for kittens, colored by cause. Neighbors are hidden while an overlay is on.',home:'Where each personality type spends its time, added up since the start of this run (cats that have since died still count). Every few hours each cat marks the 20 px square it is in. Each square takes the collar color of the type marked there most, brighter where cats are more often and paler where types mix. A type that is outnumbered somewhere does not show there, and this is not one cat\'s home range.'};
  if(ovMode!=='death'){$('ovNote').textContent=N[ovMode];return}const cnt={};for(const d of OV.deaths)cnt[d.cause]=(cnt[d.cause]||0)+1;const E=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
  $('ovNote').innerHTML=N.death+' '+E.map(([k])=>`<span style="white-space:nowrap"><b style="color:${DCOL[k]||'#fff'};margin:0 4px 0 8px;text-shadow:0 0 2px #000">&times;</b>${k}</span>`).join('');
  const sel=$('ovCause');if(!force&&document.activeElement===sel)return;sel.innerHTML='<option value="">All causes ('+OV.deaths.length+')</option>'+E.map(([k,v])=>`<option value="${k}">${k} (${v})</option>`).join('');sel.value=cnt[ovCause]?ovCause:'';ovCause=sel.value}
$('ovbar').addEventListener('click',e=>{const b=e.target.closest('[data-ov]');if(b)ovSet(b.dataset.ov)});$('ovCause').onchange=e=>{ovCause=e.target.value};
