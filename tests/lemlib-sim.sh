#!/bin/bash
# Usage: lemlib-sim.sh <LemLib 0.5.6 source folder>. Needs g++ 13 or newer on Linux.
L=$1; H=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); I=$H/practice-bot/include; F="-std=gnu++2b -w -O1 -fno-access-control -I $I -I $I/lemlib"
for f in $(find $L/src/lemlib -name '*.cpp' ! -name pursuit.cpp); do g++ $F -c $f -o $T/$(basename $f).o || exit 1; done
t() { echo "$1"; sed -E "$2" $H/sample-code/$3 > $T/p.cpp; g++ $F $4 -DPROGRAM="\"$T/p.cpp\"" $H/tests/lemlib-sim.cpp $T/*.o -no-pie -Wl,--unresolved-symbols=ignore-all -o $T/run 2>$T/err || { head $T/err; exit 1; }; $T/run || exit 1; }
t "11-tune-my-moves, TEST_SPEED 0" "" 11-tune-my-moves.cpp -DTUNE
t "11-tune-my-moves, TEST_SPEED 60" 's/TEST_SPEED = 0/TEST_SPEED = 60/' 11-tune-my-moves.cpp -DTUNE
t "12-autonomous-practice, all 0" "" 12-autonomous-practice.cpp
t "12-autonomous-practice, AUTO 60, LIFT 40, CLAW 40" 's/AUTO_SPEED = 0/AUTO_SPEED = 60/;s/(LIFT|CLAW)_POWER = 0/\1_POWER = 40/' 12-autonomous-practice.cpp
