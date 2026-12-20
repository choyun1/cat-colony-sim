//# The shared variables that several files reassign: the selected cat
//# (SEL), the colony state (S), the flood background, and the run, speed
//# and busy flags.
//#
//# Still a legacy piece in the shared scope (see src/README.md): a module
//# cannot assign another module's variable, so each of these moves into
//# the module that sets it once that file becomes a module.

let SEL=null,S,floodBg=null,run=true,spdIx=1,busy=null;
