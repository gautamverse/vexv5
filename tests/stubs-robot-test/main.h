// Stand-in Brain for testing 0-robot-test.cpp. Drive ports 9, 10, 18, 19 with the gear chain from the video, lift 7 and 8, claw 17, radio 21.
#pragma once
#include <cstdio>
#include <cstdarg>
#include <cstdlib>
#include <cstdint>
#include <cmath>
#include <climits>
#include <map>
#include <set>
#include <string>
#include <vector>
#include <algorithm>
struct Sim { std::map<int, int> dev; std::map<int, double> pos, cmd, rpm; std::map<int, std::string> screen; std::set<int> held, fresh; int stick[4] = {}, taps = 0, tapX = 0, now = 0, imuReady = 0, resets = 0, maxCmd = 0; double battery = 87, heading = 0; bool linked = true; std::set<int> moved; }; extern Sim S; void tick();
namespace pros {
enum controller_digital_e_t { E_CONTROLLER_DIGITAL_L1 = 6, E_CONTROLLER_DIGITAL_L2, E_CONTROLLER_DIGITAL_R1, E_CONTROLLER_DIGITAL_R2, E_CONTROLLER_DIGITAL_UP, E_CONTROLLER_DIGITAL_DOWN, E_CONTROLLER_DIGITAL_LEFT, E_CONTROLLER_DIGITAL_RIGHT, E_CONTROLLER_DIGITAL_X, E_CONTROLLER_DIGITAL_B, E_CONTROLLER_DIGITAL_Y, E_CONTROLLER_DIGITAL_A };
enum controller_analog_e_t { E_CONTROLLER_ANALOG_LEFT_X, E_CONTROLLER_ANALOG_LEFT_Y, E_CONTROLLER_ANALOG_RIGHT_X, E_CONTROLLER_ANALOG_RIGHT_Y };
enum { E_CONTROLLER_MASTER, E_TEXT_MEDIUM, E_MOTOR_ENCODER_DEGREES };
enum class DeviceType { none = 0, motor = 2, rotation = 4, imu = 6, distance = 7, radio = 8, vision = 11, adi = 12, optical = 16, gps = 20, aivision = 29 };
struct Controller { Controller(int) {} int is_connected() { return S.linked; } int get_digital(int b) { return S.linked ? (int)S.held.count(b) : INT_MAX; } int get_digital_new_press(int b) { return S.linked ? (int)S.fresh.erase(b) : INT_MAX; } int get_analog(int a) { return S.stick[a]; } };
struct Device { static DeviceType get_plugged_type(int p) { return (DeviceType)(S.dev.count(p) ? S.dev[p] : 0); } };
namespace battery { inline double get_capacity() { return S.battery; } }
namespace c { inline void motor_move(int p, int v) { S.cmd[p] = v; if (v) { S.moved.insert(p); S.maxCmd = std::max(S.maxCmd, abs(v)); } } inline void motor_set_encoder_units(int, int) {} inline double motor_get_position(int p) { return S.pos[p]; } inline double motor_get_temperature(int) { return 30; } inline double motor_get_actual_velocity(int p) { return S.rpm[p]; }
inline int imu_reset(int) { S.imuReady = S.now + 40; S.resets++; S.heading = 0; return 1; } inline double imu_get_heading(int) { return S.now < S.imuReady ? INFINITY : S.heading; } inline int rotation_get_position(int) { return 4500; } inline int distance_get(int) { return 305; } inline double optical_get_hue(int) { return 52; } inline double gps_get_heading(int) { return 90; } }
namespace screen { struct T { int touch_status; int16_t x, y; int32_t press_count, release_count; }; inline T touch_status() { return {0, (int16_t)S.tapX, 100, S.taps, S.taps}; } inline void print(int, int row, const char* f, ...) { char b[200]; va_list a; va_start(a, f); vsnprintf(b, 200, f, a); va_end(a); S.screen[row] = b; } }
inline void delay(int) { tick(); }
}
