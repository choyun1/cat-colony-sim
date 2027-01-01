// Shared by make-test-page.mjs and the test scripts: turns the simulator
// page into a test page. See make-test-page.mjs for what the hook offers.

// Where the hook goes. Pages built by tools/build.mjs (esbuild) mark the
// spot with a comment at the end of the bundle's one scope; older pages,
// such as v74, kept all the code in one block that ends with these lines.
const hookMarker = '/*! test hook point: tools/lib/test-page.mjs adds its hook here; the page does not use it */\n';
const oldBlockEnd = 'ui();drawCharts();requestAnimationFrame(loop);\n}\n</script>';

const hook = `
// ---------- test hook (added by tools/make-test-page.mjs; not part of the simulator) ----------
{let draws=0;
window.__colony={
  P,TY,DAY,
  get S(){return S},
  get map(){return {LY,ROADS,STREAMS,BRIDGES,RM,MM,WM,FM,W,H,K}},
  get year(){return YEAR},
  get weanAge(){return WEAN_A},
  get adultAge(){return ADULT},
  // the page's own end-of-run summary (the in-page batch table), for tools/batch.mjs
  runStats:(samples)=>runStats(samples),
  pauseUi(){busy=true},
  // drawing-on mode for the smoke test: the page's loop keeps drawing but
  // does not step, and the visual effects stay on, so a script can call
  // step() and the drawing functions itself, tick by tick
  drawOnlyLoop(){busy=null;run=false},
  draw,ui,drawCharts,updateInsp,
  resize:()=>resize(),
  select(cat){SEL=cat;updateInsp()},
  catLookOf:(cat,name)=>catLookOf(cat,name),
  portraitHtml:(...given)=>portraitHtml(...given),
  drawCat:(...given)=>drawCat(...given),
  drawLargeAnimal:(...given)=>drawLargeAnimal(...given),
  drawSmallAnimal:(...given)=>drawSmallAnimal(...given),
  watchSmallAnimals:()=>watchSmallAnimals(),
  drawLastSeen:(...given)=>drawLastSeen(...given),
  drawSwoop:(...given)=>drawSwoop(...given),
  water,
  inRoad,
  night:()=>night(),
  reset(){reset();const seeded=SR;draws=0;SR=()=>{draws++;return seeded()}},
  step,
  randomDraws:()=>draws,
};}
`;

export function buildTestPage(simulatorHtml) {
  let insertAt;
  if (simulatorHtml.split(hookMarker).length === 2) insertAt = simulatorHtml.indexOf(hookMarker) + hookMarker.length;
  else {
    const at = simulatorHtml.lastIndexOf(oldBlockEnd);
    if (at < 0) throw new Error('could not find where the test hook goes; has the page layout changed?');
    insertAt = at + 'ui();drawCharts();requestAnimationFrame(loop);\n'.length;
  }
  return simulatorHtml.slice(0, insertAt) + hook + simulatorHtml.slice(insertAt);
}
