# Resumable simulator outputs keep their run configuration

Issue #163. The simulator page and its behavior did not change.

`tools/batch.mjs` now refuses to append when existing rows use a different page version, settings, or number of years. `tools/steady-neutering.mjs` records the page version and rehoming choice, and refuses to append when the page version or shared run settings differ. Both scripts compare settings independent of object key order. Additional rates, conditions, landscapes, and seeds can still be added to a steady-neutering output when its shared run configuration matches.

The targeted compatibility tests pass: `node --test tools/lib/resume-compatibility.test.mjs` (4 tests). Syntax checks pass for both runners and the helper modules. No simulator build, trace, smoke, fuzz, or batch simulation ran because the simulator page was not edited.
