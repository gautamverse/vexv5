#!/bin/bash
# Usage: field-vs-lemlib.sh <LemLib 0.5.6 source folder>. Same eleven moves in the practice field and in LemLib's real code.
L=$1; H=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); I=$H/practice-bot/include; F="-std=gnu++2b -w -O1 -fno-access-control -I $I -I $I/lemlib"
for f in $(find $L/src/lemlib -name '*.cpp' ! -name pursuit.cpp); do g++ $F -c $f -o $T/$(basename $f).o || exit 1; done
sed 's/AUTO_SPEED = 0/AUTO_SPEED = 60/' $H/sample-code/12-autonomous-practice.cpp > $T/p.cpp
g++ $F -DCOMPARE -DPROGRAM="\"$T/p.cpp\"" $H/tests/lemlib-sim.cpp $T/*.o -no-pie -Wl,--unresolved-symbols=ignore-all -o $T/run 2>$T/err || { grep error $T/err; exit 1; }
$T/run > $T/real.txt
node -e "
const F=require('$H/field.js'),real=require('fs').readFileSync('$T/real.txt','utf8').trim().split('\n').map(l=>l.split(' ').map(Number));
const q=[[0,-60,-5,90,-36,-5],[0,-60,-5,90,-16,-12],[0,-60,-5,90,-30,20],[0,0,0,0,0,48],[0,0,0,180,30,30],[0,10,10,45,-20,40],[1,0,0,0,90],[1,0,0,0,-135],[1,0,0,30,45],[2,0,0,0,30,-10],[2,-50,20,90,0,0]];let bad=0;
q.forEach((k,i)=>{const r=new F.Run(F.read('chassis.setPose('+k.slice(1,4)+');\n'+['chassis.moveToPoint('+k.slice(4)+',5000);','chassis.turnToHeading('+k[4]+',5000);','chassis.turnToPoint('+k.slice(4)+',5000);'][k[0]]));r.goals=[];r.things=[];let t=0;while(!r.over){r.step();if(!t&&r.pc>=2&&!r.motion)t=r.ms/1000}
const g=real[i],d=Math.hypot(r.x-g[0],r.y-g[1]),a=Math.abs((r.a-g[2]+540)%360-180),ok=d<.75&&a<2.5&&Math.abs(t-g[3])<.25;bad+=!ok;console.log(ok?'PASS':'FAIL',['drive to','turn to','look at'][k[0]],k.slice(4).join(', '),' field',r.x.toFixed(1),r.y.toFixed(1),r.a.toFixed(0),t.toFixed(1)+'s','  LemLib',g[0].toFixed(1),g[1].toFixed(1),g[2].toFixed(0),g[3].toFixed(1)+'s')});console.log(bad?'SOME DIFFER':'ALL MATCH')"
