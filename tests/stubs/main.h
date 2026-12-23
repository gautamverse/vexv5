// Stand-in for PROS: simulated motors with the gear chain from the video (2 motors per side, opposite directions) and 3 lift/claw motors.
#pragma once
#include <cstdio>
#include <cstdlib>
#include <cstdarg>
#include <string>
#include <map>
namespace sim { extern int now; extern double L, R; extern bool looseR; extern std::map<int,std::string> scr; void step(); }
namespace pros {
enum { E_CONTROLLER_MASTER, E_CONTROLLER_DIGITAL_A, E_CONTROLLER_DIGITAL_B, E_TEXT_MEDIUM, E_MOTOR_ENCODER_DEGREES };
enum class DeviceType { none, motor };
struct Controller { Controller(int) {} bool get_digital_new_press(int b); };
struct Device { static DeviceType get_plugged_type(int p) { for (int m : {7, 8, 9, 10, 17, 18, 19}) if (m == p) return DeviceType::motor; return DeviceType::none; } };
namespace c { inline void motor_set_encoder_units(int, int) {} double motor_get_position(int p); }
namespace screen { inline void print(int, int row, const char* f, ...) { char b[200]; va_list a; va_start(a, f); vsnprintf(b, 200, f, a); va_end(a); sim::scr[row] = b; } }
inline void delay(int) { sim::step(); }
}
