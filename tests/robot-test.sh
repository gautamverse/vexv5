#!/bin/bash
# Usage: robot-test.sh. Runs 0-robot-test.cpp on a pretend Brain, first with motors off, then with MOTOR_POWER 30.
cd "$(dirname "$0")"
for w in 0 30; do D=$(mktemp -d); cp stubs-robot-test/main.h robot-test-test.cpp $D; sed "s/MOTOR_POWER = 0/MOTOR_POWER = $w/" ../sample-code/0-robot-test.cpp > $D/p.cpp; echo "MOTOR_POWER $w" >&2; (cd $D; g++ -std=c++20 -w robot-test-test.cpp -o t && ./t | grep -v '^C ' > ${SHOTS:-/dev/null}$([ -n "$SHOTS" ] && echo $w)); done
