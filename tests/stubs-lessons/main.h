// Stand-in for PROS: writes down what a lesson does, so it can be compared with the Learn page's own C++ runner.
#pragma once
#include <cstdio>
#include <cstdarg>
#include <cstdlib>
#include <cmath>
#include <string>
#include <vector>
#include <map>
#include <initializer_list>
inline std::map<int, std::string> SC; inline int MS = 0, LEFTY = 0, RIGHTY = 0; inline const char* HOLD = ""; inline std::string LOG;
struct Stop {};
namespace pros { enum { E_TEXT_MEDIUM, E_CONTROLLER_MASTER, E_CONTROLLER_ANALOG_LEFT_X, E_CONTROLLER_ANALOG_LEFT_Y, E_CONTROLLER_ANALOG_RIGHT_X, E_CONTROLLER_ANALOG_RIGHT_Y, E_CONTROLLER_DIGITAL_L1, E_CONTROLLER_DIGITAL_L2, E_CONTROLLER_DIGITAL_R1, E_CONTROLLER_DIGITAL_R2 }; enum class MotorGearset { green };
inline void delay(int t) { MS += t; if (MS > 2000 && LEFTY | RIGHTY | *HOLD) throw Stop(); if (MS > 60000) throw Stop(); }
namespace screen { inline void print(int, int row, const char* f, ...) { char b[200]; va_list a; va_start(a, f); vsnprintf(b, 200, f, a); va_end(a); SC[row] = b; } }
struct Controller { Controller(int) {} int get_analog(int a) { return a == E_CONTROLLER_ANALOG_LEFT_Y ? LEFTY : a == E_CONTROLLER_ANALOG_RIGHT_Y ? RIGHTY : 0; } int get_digital(int b) { const char* n[] = {"L1", "L2", "R1", "R2"}; return std::string(HOLD) == n[b - E_CONTROLLER_DIGITAL_L1]; } };
struct MotorGroup { std::vector<int> p; MotorGroup(std::initializer_list<int> l, MotorGearset = MotorGearset::green) : p(l) {} void move(int v) { static int last[30]; LOG += std::to_string(std::abs(p[0])) + ":" + std::to_string(v) + "@" + std::to_string(MS) + " "; } double get_position() { return 0; } };
struct Motor : MotorGroup { Motor(int a, MotorGearset = MotorGearset::green) : MotorGroup({a}) {} }; }
void opcontrol(); void initialize(); void autonomous();
