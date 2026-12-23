// Stand-in for PROS, used only to test doctor.hpp with a simulated robot.
#pragma once
#include <cstdio>
#include <cstdlib>
#include <cstdarg>
#include <string>
#include <map>
#include <algorithm>
struct SimMotor { int type = 2; double mv = 0, rpm = 0, ma = 100, heat = 30; };
struct Sim { std::map<int, SimMotor> m; double battery = 90; bool linked = true; int stick = 0; bool button = false; std::map<int, std::string> screen; }; extern Sim S;
namespace pros {
enum { E_CONTROLLER_MASTER, E_CONTROLLER_ANALOG_LEFT_Y, E_CONTROLLER_ANALOG_RIGHT_Y, E_CONTROLLER_ANALOG_RIGHT_X, E_CONTROLLER_DIGITAL_L1, E_CONTROLLER_DIGITAL_L2, E_CONTROLLER_DIGITAL_R1, E_CONTROLLER_DIGITAL_R2, E_TEXT_MEDIUM, E_MOTOR_GEAR_RED, E_MOTOR_GEAR_GREEN, E_MOTOR_GEAR_BLUE };
enum class DeviceType { none = 0, motor = 2, imu = 6 };
struct Controller { Controller(int) {} int is_connected() { return S.linked; } int get_analog(int) { return S.stick; } int get_digital(int) { return S.button; } };
struct Device { static DeviceType get_plugged_type(int p) { auto i = S.m.find(p); return i == S.m.end() ? DeviceType::none : (DeviceType)i->second.type; } };
namespace battery { inline double get_capacity() { return S.battery; } }
namespace c { inline double motor_get_voltage(int p) { return S.m[p].mv; } inline double motor_get_actual_velocity(int p) { return S.m[p].rpm; } inline double motor_get_current_draw(int p) { return S.m[p].ma; } inline double motor_get_temperature(int p) { return S.m[p].heat; } inline int motor_get_gearing(int) { return E_MOTOR_GEAR_GREEN; } }
namespace screen { inline void print(int, int row, const char* f, ...) { char b[200]; va_list a; va_start(a, f); vsnprintf(b, 200, f, a); va_end(a); S.screen[row] = b; } }
struct Task { template <class F> Task(F, const char*) {} }; inline void delay(int) {}
}
