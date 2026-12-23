#!/bin/bash
# Usage: build.sh <PROS project folder with kernel 4.2.x and LemLib 0.5.6>
# Compiles and links every sample, a custom port map, and each "Make it yours" change.
P=$1; H=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d)
node -e "
const c=require('$H/code.js'),fs=require('fs');
for(const f of fs.readdirSync('$H/sample-code'))fs.copyFileSync('$H/sample-code/'+f,'$T/'+f);
const t=(s,m,p,w)=>c.program(s,m,p,w).map(x=>x[0]).join('\n')+'\n';
for(const s of [1,2])for(const m of ['tank','arcade']){fs.writeFileSync('$T/custom-'+m+s+'.cpp',t(s,m,{L:[-11,-12],R:[9,10]},127));
 c.UPGRADES.forEach((u,i)=>{let x=t(s,m,{L:[-11,-12],R:[9,10]},40),k=u[2];if(m=='arcade')k=k.replace(/leftY/g,'forward').replace(/rightY/g,'turn');
  x=i==1?x.replace('    while (true) {',k+'\n    while (true) {'):x.replace(/(\n +int (?:rightY|turn) .*\n)/,'\$1'+k+'\n');if(!x.includes(k))throw 'not inserted';fs.writeFileSync('$T/change'+(i+1)+'-'+m+s+'.cpp',x)})}
"
for f in $T/*.cpp; do cp $f $P/src/main.cpp; rm -f $P/bin/main.cpp.o $P/bin/*.elf $P/bin/*.bin; if (cd $P && make -j2 > $T/log 2>&1) && ls $P/bin/hot.package.bin $P/bin/monolith.bin 2>/dev/null | grep -q bin; then r=PASS; else r=FAIL; cp $T/log /tmp/fail.log; fi
m=$(arm-none-eabi-nm -C $P/bin/main.cpp.o | grep -ciE 'U .*(MotorGroup::move|Motor::move|motor_move|Chassis::(tank|arcade))'); echo "$r  $(basename $f)  motor-move functions used: $m"; done
