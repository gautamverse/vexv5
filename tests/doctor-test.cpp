// Gives the real doctor.hpp a simulated robot with one fault at a time.
// Build: put stubs-doctor/main.h, practice-bot/include/doctor.hpp and this file in one folder, then g++ -std=c++20 doctor-test.cpp
#include "main.h"
#include "doctor.hpp"
#include <functional>
Sim S; int bad = 0; using namespace doctor;
void healthy() { S = Sim(); for (int p : {9, 10, 18, 19, 7, 8, 17}) S.m[p] = {}; motors.clear(); for (auto& r : age) for (int& x : r) x = 0; for (auto& r : stays) for (bool& x : r) x = false; for (bool& x : cutOut) x = false; }
void robot(std::vector<int> l = {-9, 10}, std::vector<int> r = {18, -19}) { healthy(); int t = 0; for (auto& g : {l, r, std::vector<int>{7, -8}, std::vector<int>{17}}) { for (int p : g) { Motor m; m.port = abs(p); m.sign = p < 0 ? -1 : 1; m.team = t; motors.push_back(m); } t++; } }
void go(double sec) { for (int i = 0; i < sec * 20; i++) look(); }
// Real wiring of the simulated robot: +forward is -9, +10, +18, -19; +up is +7, -8.
int real(int p) { return p == 9 || p == 19 || p == 8 ? -1 : 1; }
void spin(std::vector<int> ps, double mv, double rpm) { for (int p : ps) { S.m[p].mv = mv * real(p); S.m[p].rpm = rpm * real(p); } }
std::string list() { std::string s; for (auto& f : found) s += std::to_string(f.code) + (f.a ? ":" + std::to_string(f.a) : "") + (f.b ? ":" + std::to_string(f.b) : "") + " "; return s; }
void expect(const char* n, std::string want) { std::string got = list(); bool ok = got == want; bad += !ok; show(); printf("%s %-58s %s\n", ok ? "PASS" : "FAIL", n, ok ? S.screen[6].c_str() : ("got " + got + "want " + want).c_str()); }
int main() {
  robot(); go(3); expect("healthy, standing still", "");
  robot(); S.stick = 100; spin({9, 10, 18, 19}, 9000, 150); go(3); expect("healthy, driving", "");
  robot(); spin({9, 10, 18, 19}, 0, 40); go(2); spin({9, 10}, 0, 40); spin({18, 19}, 0, -40); go(2); expect("healthy, rolled and turned by hand", "");
  robot(); S.button = true; spin({7, 8}, 3780, 55); go(3); S.button = false; spin({7, 8}, 1500, 0); go(3); expect("healthy, lift goes up and holds", "");
  robot(); S.button = true; S.m[17].mv = 5000; go(3); expect("claw squeezing a pin is not a fault", "");
  robot(); S.battery = 12; go(1); expect("battery 12%", "1 "); robot(); S.battery = 35; go(1); expect("battery 35%", "2 "); robot(); S.battery = INFINITY; go(1); expect("battery cannot be read: no false alarm", "");
  robot(); S.linked = false; go(3); expect("controller off", "3 ");
  robot({-9, 10}, {18, -10}); S.m.erase(19); go(1); expect("port 10 typed twice", "4:10 ");
  robot(); S.m.erase(18); go(1); expect("cable of port 18 out", "5:18 ");
  robot(); S.m[18].type = 6; go(1); expect("a sensor in port 18", "6:18 ");
  robot(); S.m[7].heat = 60; go(1); expect("port 7 hot", "7:7 ");
  // His robot's likely problem: right side typed as {18, 19}
  robot({-9, 10}, {18, 19}); spin({9, 10, 18, 19}, 0, 40); go(1); S.m[9].rpm = S.m[10].rpm = S.m[18].rpm = S.m[19].rpm = 0; go(1); expect("wrong sign, rolled by hand: named after rolling", "8:18:19 ");
  robot({-9, 10}, {18, 19}); S.stick = 100; spin({9, 10}, 6000, 100); S.m[18].mv = 6000; S.m[19].mv = 6000; go(2); S.stick = 0; expect("wrong sign, driven: both push and stay still", "9:18:19 ");
  spin({9, 10, 18, 19}, 0, 40); go(1); expect("  then rolled by hand: now it knows it is the sign", "8:18:19 ");
  motors[3].sign = -1; spin({9, 10, 18, 19}, 0, 40); go(1); expect("  sign fixed and rolled again: all clear", "");
  robot(); S.stick = 100; spin({9, 10, 18, 19}, 6000, 0); go(1); expect("wheels blocked on both sides", "9:9:10 9:18:19 ");
  robot(); S.m.erase(19); S.stick = 100; spin({9, 10}, 6000, 100); S.m[18].mv = 6000; go(1); expect("one motor left and it is jammed", "5:19 10:18 ");
  robot(); spin({9, 10, 18}, 0, 40); go(1); spin({9, 10, 18}, 0, 0); go(1); expect("port 19 not joined to its wheels", "11:18 ");
  robot(); go(1); auto keep = S.m[10]; S.m.erase(10); go(1); S.m[10] = keep; go(1); expect("cable of port 10 cut out for a moment", "12:10 ");
  robot(); S.button = true; spin({7, 8}, 3780, 12); go(2); expect("lift creeps up", "13 ");
  spin({7, 8}, 3780, 55); go(1); expect("  lift fixed: clears by itself", "");
  robot(); S.button = true; S.m[7].mv = 3780; S.m[8].mv = 3780; go(1); expect("lift signs wrong: both push and stay still", "9:7:8 ");
  robot(); S.button = true; S.m[7].mv = 3780; S.m[7].rpm = 60; S.m[8].mv = -3780; S.m[8].rpm = -30; go(2); expect("one lift tower goes faster", "14:7:8 ");
  robot(); S.stick = 100; spin({9, 10}, 9000, 150); spin({18, 19}, 9000, 80); go(2); expect("one side slower: it curves", "15 ");
  robot(); S.stick = 100; go(2); expect("POWER still 0", "16 ");
  robot(); S.m[12] = {}; go(1); expect("a motor in port 12 that the code does not use", "17:12 ");
  robot(); S.battery = 30; S.m.erase(8); S.linked = false; go(3); expect("three problems at once", "2 3 5:8 ");
  printf("%s\n", bad ? "SOME FAILED" : "ALL DOCTOR CHECKS PASSED"); return bad; }
