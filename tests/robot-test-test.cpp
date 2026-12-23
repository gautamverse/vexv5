// Presses every button of 0-robot-test.cpp on a pretend Brain and checks each page.
// Build: put stubs-robot-test/main.h, this file and 0-robot-test.cpp (named p.cpp) in one folder, then g++ -std=c++20 robot-test-test.cpp
#include "main.h"
Sim S; std::map<int, int> taps; struct Done {}; int until = 0; void physics();
void tick() { S.now++; physics(); if (taps.count(S.now)) { S.taps++; S.tapX = taps[S.now]; } if (S.now >= until) throw Done(); }
#include "p.cpp"
void physics() { for (auto& [p, v] : S.cmd) { S.rpm[p] = v ? v * 1.5 : 0; S.pos[p] += S.rpm[p] * .3; } }
int bad = 0; void ok(const char* n, bool c) { bad += !c; fprintf(stderr, "%s %s\n", c ? "PASS" : "FAIL", n); if (!c) for (auto& r : S.screen) fprintf(stderr, "     |%s\n", r.second.c_str()); }
void run(double sec) { until = S.now + sec * 20; try { opcontrol(); } catch (Done&) {} }
bool see(std::string s) { for (auto& r : S.screen) if (r.second.find(s) != std::string::npos) return true; return false; }
void next(bool right = true) { page = (page + (right ? 1 : 6)) % 7; stopMotor(); S.fresh.clear(); for (int r = 0; r < 12; r++) line(r, "%s", ""); }
void press(int b) { S.held.insert(b); S.fresh.insert(b); run(.1); S.held.erase(b); }
void shot(const char* n) { printf("%s\n", n); for (int r = 0; r < 12; r++) { std::string t = S.screen[r]; while (!t.empty() && t.back() == ' ') t.pop_back(); printf("%s\n", t.c_str()); } }
int main() { using namespace pros; for (int p : {7, 8, 9, 10, 17, 18, 19}) S.dev[p] = 2; S.dev[21] = 8;
  run(.2); ok("starts on page 1 and shows the battery", see("PAGE 1 of 7: BRAIN") && see("87%   OK")); shot("brain"); S.battery = 22; S.linked = false; run(.1); ok("low battery and no controller are called out", see("CHARGE IT") && see("NOT CONNECTED")); shot("brainbad"); S.battery = 87; S.linked = true;
  next(); run(.1); ok("page 2 lists what is left to press", see("Buttons: 0 of 12") && see("L1 L2")); shot("pad0"); for (int b = 6; b <= 17; b++) press(b); for (int a = 0; a < 4; a++) { S.stick[a] = 127; run(.1); S.stick[a] = -127; run(.1); S.stick[a] = 0; } run(.1); ok("page 2 finishes", see("CONTROLLER OK")); shot("pad1"); ok("pressing every button moved no motor", S.moved.empty());
  next(); run(.1); ok("page 3 lists 7 motors and the radio", see("8 things") && see(" 9 motor OK") && see("21 radio")); shot("ports");
  next(); run(.1); ok("page 4 without sensors", see("No sensors found")); shot("sens0"); S.dev[20] = 6; S.dev[2] = 4; S.dev[3] = 7; S.dev[4] = 16; run(.3); ok("inertial sensor asks to keep still", see("KEEP STILL")); run(3); S.heading = 90.3; run(.1); ok("then shows the angle, and other sensors too", see("angle  90") && see("45 degrees") && see("12 inches") && see("color number 52")); ok("it is started once, not again and again", S.resets == 1); shot("sens1"); press(E_CONTROLLER_DIGITAL_A); run(3); ok("A starts it again", S.resets == 2 && see("angle   0")); for (int p : {2, 3, 4}) S.dev.erase(p);
  next(); zero = true; run(.1); shot("roll0"); auto roll = [](double l, double r) { S.pos[9] -= l; S.pos[10] += l; S.pos[18] += r; S.pos[19] -= r; }; roll(405, 405); run(.1); ok("page 5 step 1 gives the signs", see("type -9") && see("type 10") && see("type 18") && see("type -19") && see("did not turn")); shot("roll1"); press(E_CONTROLLER_DIGITAL_B); roll(270, -270); run(.1); ok("page 5 step 2 gives left and right", see("leftMotors({ -9, 10 })") && see("rightMotors({ 18, -19 })")); shot("roll2");
  next(); S.moved.clear(); press(E_CONTROLLER_DIGITAL_A);
  if (MOTOR_POWER == 0) { ok("page 6 with 0: motors stay off", S.moved.empty() && see("Motors are OFF")); shot("motor0"); next(); run(.1); shot("rep0"); ok("report says what is left to do", see("Motors tested: later") && see("OK   Roll test")); }
  else { ok("page 6: A turns only the picked motor", S.moved == std::set<int>{7}); run(.1); ok("letting go stops it", S.cmd[7] == 0); S.held = {E_CONTROLLER_DIGITAL_A}; run(.5); shot("motor1"); ok("never more than 40", S.maxCmd <= 40); run(1); ok("stops after 1 second even if held", S.cmd[7] == 0 && see("1 second is over")); S.held = {}; run(.1);
    S.held = {E_CONTROLLER_DIGITAL_Y}; run(.3); ok("Y turns it the other way", S.cmd[7] < 0); S.linked = false; run(.1); ok("controller lost: it stops", S.cmd[7] == 0); S.linked = true; S.held = {}; run(.1);
    for (int i = 0; i < 6; i++) { S.fresh = {E_CONTROLLER_DIGITAL_UP}; S.held = {}; run(.1); S.held = {E_CONTROLLER_DIGITAL_A}; run(.3); S.held = {}; run(.1); } next(); run(.1); ok("report is all OK", see("OK   Motors tested: 7 of 7") && !see("FIX") && !see("DO ")); shot("rep1"); }
  // real taps, inside one run
  auto tap = [](std::vector<int> x) { taps.clear(); for (size_t i = 0; i < x.size(); i++) taps[S.now + 2 + i * 3] = x[i]; run(.2 + x.size() * .15); return page + 1; };
  page = 0; ok("tap right: page 2", tap({400}) == 2); ok("tap left: back to page 1", tap({60}) == 1); ok("tap left on page 1: page 7", tap({60}) == 7); ok("seven taps go all the way round", tap({400, 400, 400, 400, 400, 400, 400}) == 7);
  fprintf(stderr, "%s\n", bad ? "SOME FAILED" : "ALL PASSED"); return bad; }
