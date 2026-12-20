//# The shared variables that several files reassign: the selected cat
//# (SEL), the colony state (S), the map layers and grids, the page size
//# and scale, and the run, speed and busy flags.
//#
//# Still a legacy piece in the shared scope (see src/README.md): a module
//# cannot assign another module's variable, so each of these moves into
//# the module that sets it once that file becomes a module.

let SEL=null,S,LY=[],ROADS=[],STREAMS=[],BRIDGES=[],RM=null,MM=null,WM=null,FM=null,floodBg=null,DG=null,DGW=0,DGH=0,MW=0,MH=0,run=true,spdIx=1,busy=null,W=TW,H=TH,K=1;
