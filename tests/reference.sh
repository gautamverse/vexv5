#!/bin/bash
# Usage: reference.sh <LemLib 0.5.6 source folder>. Compiles LemLib's real arcade/tank and curve code against tiny stand-in motors.
L=$1; H=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d)
{ cat <<'C'
#include <cmath>
#include <cstdio>
#include <algorithm>
C
grep -h 'constexpr T sgn' $L/include/lemlib/util.hpp
echo 'struct ExpoDriveCurve{float deadband,minOutput,curveGain;ExpoDriveCurve(float,float,float);float curve(float);};'
sed -n '/^ExpoDriveCurve::ExpoDriveCurve/,/^} \/\/ namespace/p' $L/src/lemlib/driveCurve.cpp | sed '$d'
echo 'struct Mot{int v;void move(int x){v=std::max(-127,std::min(127,x));}};struct DT{Mot*leftMotors,*rightMotors;};
struct Chassis{DT drivetrain;ExpoDriveCurve*throttleCurve,*steerCurve;void tank(int,int,bool);void arcade(int,int,bool,float);};'
sed -n '/^void Chassis::tank/,/^}/p;/^void Chassis::arcade/,/^}/p' $L/src/lemlib/chassis/opcontrol.cpp
cat <<'C'
int main(){Mot l,r;ExpoDriveCurve c(0,0,1);Chassis k{{&l,&r},&c,&c};
for(int m=0;m<4;m++)for(int a=-127;a<=127;a++)for(int b=-127;b<=127;b++){
 if(m==0){l.move(a);r.move(b);}else if(m==1){l.move(a+b);r.move(a-b);}else if(m==2)k.tank(a,b,false);else k.arcade(a,b,false,0.5);
 printf("%d %d\n",l.v,r.v);}}
C
} > $T/r.cpp
g++ -std=c++17 $T/r.cpp -o $T/r || exit 1; $T/r > $T/ref.txt
node -e "
const s=require('fs').readFileSync('$H/lab.js','utf8'),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const f=s.match(/function mix\(fwd, turn\) \{[\s\S]*?\n\}/)[0],mk=stage=>eval('('+f.replace('function mix','function')+')');
const ref=require('fs').readFileSync('$T/ref.txt','utf8').trim().split('\n');let n=0,bad=0;
for(let m=0;m<4;m++){const stage=m<2?1:2,mix=mk(stage);const g=eval('('+f.replace('function mix','function')+')');
for(let a=-127;a<=127;a++)for(let b=-127;b<=127;b++){const [l,r]=m%2?g(a,b):[a,b];if((l+0)+' '+(r+0)!==ref[n].trim()){if(bad++<5)console.log(m,a,b,l,r,ref[n])}n++}}
console.log('compared',n,'pairs, mismatches',bad)"
