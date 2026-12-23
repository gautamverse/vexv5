// ROBOT DOCTOR: watches the robot while any program runs, and says what looks wrong.
// PRACTICE TOOL from Gautamverse drive lab, made with help from AI (Claude). Take it out before a competition.
// It only looks and prints. There is no line in this file that moves a motor.
//
// How to use it in ANY program. Add two lines:
//   1. At the top:             #include "doctor.hpp"
//   2. Inside initialize():    doctor::start({-9, 10}, {18, -19}, {7, -8}, {17});
//                                            left      right      lift     claw      <- same numbers as in your code
#pragma once
#include "main.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

namespace doctor {
enum Code { BATTERY_EMPTY = 1, BATTERY_LOW, NO_CONTROLLER, SAME_PORT, NO_MOTOR, NOT_A_MOTOR, HOT, SIGNS, PUSHING, JAMMED,
            LOOSE, BLINKED, LIFT_WEAK, LIFT_UNEVEN, CURVES, NO_POWER, EXTRA_MOTOR, CODES };
// Short words for the small Brain screen. The Robot Doctor page has the full steps.
inline const char* const SHORT[CODES] = {"", "Battery almost empty. Charge it", "Battery low. Charge it", "Controller not connected",
  "Port %d is in the code twice", "Port %d: no motor found", "Port %d: that is not a motor", "Port %d is hot. Let it rest",
  "Ports %d and %d: flip ONE sign", "Ports %d and %d push, no turn. STOP", "Port %d pushes, no turn. STOP",
  "Port %d turns alone. Loose part?", "Port %d cable cut out", "Lift is slow or weak", "Lift: port %d is ahead of %d",
  "It curves. One side is slower", "Sticks move but motors are off", "Port %d is not in the code"};

struct Motor { int port, sign, team; bool here = false, was = false; double mv = 0, rpm = 0, ma = 0, heat = 0, turned = 0; };
struct Problem { int code, a, b; };
inline std::vector<Motor> motors;
inline int age[CODES][22];      // how long each problem has been going on, in checks (20 a second)
inline bool stays[CODES][22];   // problems that stay on the list until the robot proves they are fixed
inline bool cutOut[22], extra[22];
inline std::vector<Problem> found;

inline bool lasting(int code, int port, bool now, int checks) {
  age[code][port] = now ? age[code][port] + 1 : 0;
  return age[code][port] >= checks;
}
inline bool good(double x) { return std::isfinite(x) && std::fabs(x) < 1e6; }  // the Brain sends a giant number for "I can't tell"

inline void look() {
  found.clear();
  auto add = [](int code, int a = 0, int b = 0) { found.push_back({code, a, b}); };
  pros::Controller pad(pros::E_CONTROLLER_MASTER);
  const bool linked = pad.is_connected() == 1;
  int stick = 0; bool button = false;
  if (linked) {
    for (auto s : {pros::E_CONTROLLER_ANALOG_LEFT_Y, pros::E_CONTROLLER_ANALOG_RIGHT_Y, pros::E_CONTROLLER_ANALOG_RIGHT_X})
      stick = std::max(stick, std::abs((int)pad.get_analog(s)));
    for (auto b : {pros::E_CONTROLLER_DIGITAL_L1, pros::E_CONTROLLER_DIGITAL_L2, pros::E_CONTROLLER_DIGITAL_R1, pros::E_CONTROLLER_DIGITAL_R2})
      if (pad.get_digital(b) == 1) button = true;
  }
  const double battery = pros::battery::get_capacity();
  if (good(battery)) { if (battery < 20) add(BATTERY_EMPTY); else if (battery < 50) add(BATTERY_LOW); }
  if (lasting(NO_CONTROLLER, 0, !linked, 40)) add(NO_CONTROLLER);

  bool anyPush = false;
  for (size_t i = 0; i < motors.size(); i++) {
    Motor& m = motors[i];
    for (size_t k = 0; k < i; k++) if (motors[k].port == m.port) add(SAME_PORT, m.port);
    const auto type = pros::Device::get_plugged_type(m.port);
    m.here = type == pros::DeviceType::motor;
    if (lasting(NO_MOTOR, m.port, type == pros::DeviceType::none, 10)) add(NO_MOTOR, m.port);
    else if (!m.here && type != pros::DeviceType::none) add(NOT_A_MOTOR, m.port);
    if (m.here && m.was == false && age[BLINKED][m.port] > 0) cutOut[m.port] = true;   // it was here, went away, and came back
    if (!m.here && m.was) age[BLINKED][m.port] = 1;
    m.was = m.here;
    if (cutOut[m.port]) add(BLINKED, m.port);
    m.mv = m.rpm = m.ma = 0;
    if (!m.here) continue;
    const double v = pros::c::motor_get_voltage(m.port), r = pros::c::motor_get_actual_velocity(m.port), a = pros::c::motor_get_current_draw(m.port);
    m.heat = pros::c::motor_get_temperature(m.port);
    if (good(v)) m.mv = v * m.sign;      // after this, plus means "forward" or "up" for every motor
    if (good(r)) m.rpm = r * m.sign;
    if (good(a)) m.ma = a;
    m.turned += m.rpm * 6 * 0.05;        // degrees turned since the program started
    if (std::fabs(m.mv) > 1000) anyPush = true;
    if (good(m.heat) && m.heat >= 55) add(HOT, m.port);
  }
  for (int p = 1; p <= 21; p++) {
    bool listed = false; for (auto& m : motors) if (m.port == p) listed = true;
    extra[p] = !listed && pros::Device::get_plugged_type(p) == pros::DeviceType::motor;
    if (extra[p]) add(EXTRA_MOTOR, p);
  }

  for (int team = 0; team < 3; team++) {              // left, right, lift. The claw is meant to squeeze, so it is left out.
    std::vector<Motor*> t; for (auto& m : motors) if (m.team == team && m.here) t.push_back(&m);
    const bool asked = team < 2 || button;             // a lift that is only holding itself up is fine
    if (t.size() == 2) {
      Motor &a = *t[0], &b = *t[1];
      const bool turnA = std::fabs(a.rpm) > 5, turnB = std::fabs(b.rpm) > 5;
      // Both turn. Joined by gears, they must agree once the signs are put in.
      if (lasting(SIGNS, team, turnA && turnB && a.rpm * b.rpm < 0, 6)) { stays[SIGNS][team] = true; stays[PUSHING][team] = false; }
      if (lasting(0, team, turnA && turnB && a.rpm * b.rpm > 0, 10)) stays[SIGNS][team] = stays[PUSHING][team] = stays[LOOSE][team] = false;
      if (stays[SIGNS][team]) add(SIGNS, a.port, b.port);
      // One turns well and its partner stays still.
      const bool aloneA = std::fabs(a.rpm) > 15 && std::fabs(b.rpm) < 2, aloneB = std::fabs(b.rpm) > 15 && std::fabs(a.rpm) < 2;
      if (lasting(LOOSE, a.port, aloneA, 12) || lasting(LOOSE, b.port, aloneB, 12)) { stays[LOOSE][team] = true; age[LOOSE][0] = aloneA ? a.port : b.port; }
      if (stays[LOOSE][team]) add(LOOSE, aloneA ? a.port : aloneB ? b.port : age[LOOSE][0]);
      const bool stuck = asked && std::fabs(a.mv) > 2000 && std::fabs(b.mv) > 2000 && std::fabs(a.rpm) < 3 && std::fabs(b.rpm) < 3;
      if (lasting(PUSHING, team, stuck, 10)) stays[PUSHING][team] = true;
      if (stays[PUSHING][team] && !stays[SIGNS][team]) add(PUSHING, a.port, b.port);
      if (team == 2) {
        if (lasting(LIFT_UNEVEN, 0, std::fabs(a.turned - b.turned) > 90 && !stays[SIGNS][2] && !stays[LOOSE][2], 6)) add(LIFT_UNEVEN, a.turned > b.turned ? a.port : b.port, a.turned > b.turned ? b.port : a.port);
      }
    }
    for (auto* m : t) {
      if (t.size() == 1 && lasting(JAMMED, m->port, asked && std::fabs(m->mv) > 2000 && std::fabs(m->rpm) < 3, 10)) stays[JAMMED][m->port] = true;
      if (std::fabs(m->rpm) > 10) stays[JAMMED][m->port] = false;
      if (t.size() == 1 && stays[JAMMED][m->port]) add(JAMMED, m->port);
    }
    if (team == 2 && !t.empty()) {                    // going up with plenty of push but far too slowly
      double push = 0, speed = 0; for (auto* m : t) { push += m->mv / t.size(); speed += m->rpm / t.size(); }
      const auto gear = pros::c::motor_get_gearing(t[0]->port);
      const double full = gear == pros::E_MOTOR_GEAR_RED ? 100 : gear == pros::E_MOTOR_GEAR_BLUE ? 600 : 200;
      if (lasting(LIFT_WEAK, 0, push > 3000 && speed >= 3 && speed < 0.35 * full * push / 12000, 14)) stays[LIFT_WEAK][0] = true;
      if (push > 3000 && speed > 0.6 * full * push / 12000) stays[LIFT_WEAK][0] = false;
      if (stays[LIFT_WEAK][0]) add(LIFT_WEAK);
    }
  }
  double push[2] = {0, 0}, speed[2] = {0, 0}; int n[2] = {0, 0};
  for (auto& m : motors) if (m.team < 2 && m.here) { push[m.team] += m.mv; speed[m.team] += m.rpm; n[m.team]++; }
  if (n[0] && n[1]) {
    const double pl = push[0] / n[0], pr = push[1] / n[1], sl = std::fabs(speed[0] / n[0]), sr = std::fabs(speed[1] / n[1]);
    const bool same = pl * pr > 0 && std::fabs(pl) > 2500 && std::fabs(pl - pr) < 0.1 * std::fabs(pl);
    if (lasting(CURVES, 0, same && std::min(sl, sr) > 5 && std::min(sl, sr) < 0.7 * std::max(sl, sr), 20)) add(CURVES);
  }
  if (lasting(NO_POWER, 0, stick > 60 && !anyPush, 20)) add(NO_POWER);
}

inline void show() {
  char line[64]; int row = 5;
  if (found.empty()) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%-44s", "DOCTOR: nothing wrong seen so far");
  else {
    snprintf(line, sizeof line, "DOCTOR: %d to fix. Start at the top", (int)found.size());
    pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%-44s", line);
    for (auto& f : found) { if (row > 11) break; snprintf(line, sizeof line, SHORT[f.code], f.a, f.b); pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%-44s", line); }
  }
  while (row <= 11) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%-44s", "");
}

// The same news for the Robot Doctor page, over the USB cable.
inline void send() {
  std::string s = "D";
  for (auto& f : found) s += " " + std::to_string(f.code) + ":" + std::to_string(f.a) + ":" + std::to_string(f.b);
  const double b = pros::battery::get_capacity();
  printf("%s\nB %d\n", s.c_str(), good(b) ? (int)b : -1);
  for (auto& m : motors) if (m.here) printf("M %d %d %d %d\n", m.port, (int)m.mv * m.sign, (int)std::lround(m.rpm) * m.sign, (int)m.ma);
}

inline void start(std::vector<int> left, std::vector<int> right, std::vector<int> lift = {}, std::vector<int> claw = {}) {
  static bool running = false; if (running) return;
  running = true;
  int team = 0;
  for (auto& list : {left, right, lift, claw}) { for (int p : list) if (std::abs(p) >= 1 && std::abs(p) <= 21) { Motor m; m.port = std::abs(p); m.sign = p < 0 ? -1 : 1; m.team = team; motors.push_back(m); } team++; }
  pros::Task([] { for (int n = 0;; n++) { look(); if (n % 5 == 0) { show(); send(); } pros::delay(50); } }, "doctor");
}
}  // namespace doctor
