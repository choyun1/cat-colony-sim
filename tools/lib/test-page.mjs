// Shared by make-test-page.mjs and the test scripts: turns the simulator
// page into a test page. See make-test-page.mjs for what the hook offers.

// The block that holds all the simulator code ends with these lines.
const blockEnd = 'ui();drawCharts();requestAnimationFrame(loop);\n}\n</script>';

const hook = `
// ---------- test hook (added by tools/make-test-page.mjs; not part of the simulator) ----------
{let draws=0;
window.__colony={
  P,TY,DAY,
  get S(){return S},
  get map(){return {LY,ROADS,STREAMS,BRIDGES,RM,MM,WM,FM,W,H,K}},
  get year(){return YEAR},
  get weanAge(){return WEAN_A},
  pauseUi(){busy=true},
  // drawing-on mode for the smoke test: the page's loop keeps drawing but
  // does not step, and the visual effects stay on, so a script can call
  // step() and the drawing functions itself, tick by tick
  drawOnlyLoop(){busy=null;run=false},
  draw,ui,drawCharts,updateInsp,
  water,
  reset(){reset();const seeded=SR;draws=0;SR=()=>{draws++;return seeded()}},
  step,
  randomDraws:()=>draws,
};}
`;

export function buildTestPage(simulatorHtml) {
  const at = simulatorHtml.lastIndexOf(blockEnd);
  if (at < 0) throw new Error('could not find the end of the simulator block; has the page layout changed?');
  const insertAt = at + 'ui();drawCharts();requestAnimationFrame(loop);\n'.length;
  return simulatorHtml.slice(0, insertAt) + hook + simulatorHtml.slice(insertAt);
}
