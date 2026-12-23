// Runs the real whole-robot sample against simulated motors. Lift port 7 = up is plus, port 8 = up is minus.
#include <cstdio>
#include <cmath>
#include <vector>
#include <set>
#include <cassert>
#include <initializer_list>
struct Done {}; int T = 0; std::set<int> held; double lift = 0, maxLift = 0, minLift = 0; int clawV = 0, liftV = 0; bool cableOut = false; void step();
namespace pros {
enum { E_CONTROLLER_MASTER, E_CONTROLLER_ANALOG_LEFT_Y, E_CONTROLLER_ANALOG_RIGHT_Y, E_CONTROLLER_ANALOG_RIGHT_X, E_CONTROLLER_DIGITAL_L1, E_CONTROLLER_DIGITAL_L2, E_CONTROLLER_DIGITAL_R1, E_CONTROLLER_DIGITAL_R2, E_TEXT_MEDIUM };
enum class MotorGearset { green }; enum class MotorBrake { hold }; enum class MotorUnits { degrees };
struct Controller { Controller(int) {} int get_analog(int) { return 0; } bool get_digital(int b) { return held.count(b); } };
struct MotorGroup { std::vector<int> p; MotorGroup(std::initializer_list<int> l, MotorGearset) : p(l) {} bool arm() { return p[0] == 7; }
  void move(int v) { if (arm()) liftV = v; } void brake() { if (arm()) liftV = 0; } void set_brake_mode_all(MotorBrake) {} void set_encoder_units_all(MotorUnits) {} void tare_position_all() {}
  double get_position() { return cableOut ? INFINITY : lift; } std::vector<double> get_position_all() { return {get_position(), lift}; } };
struct Motor { Motor(int, MotorGearset) {} void move(int v) { clawV = v; } void brake() { clawV = 0; } void set_brake_mode(MotorBrake) {} };
namespace screen { template <class... A> void print(A...) {} } inline void delay(int) { step(); }
}
#include SAMPLE
void step() { lift += liftV * 0.1; maxLift = fmax(maxLift, lift); minLift = fmin(minLift, lift); if (++T > 150) throw Done(); }
void run(std::set<int> b) { held = b; T = 0; maxLift = minLift = lift; try { opcontrol(); } catch (Done) {} }
void check(const char* n, bool c) { printf("%s %s\n", c ? "PASS" : "FAIL", n); }
int main() { using namespace pros;
  run({E_CONTROLLER_DIGITAL_L1});
  if (LIFT_POWER == 0) { run({E_CONTROLLER_DIGITAL_L1, E_CONTROLLER_DIGITAL_R1}); return check("POWER 0: lift and claw get no push", lift == 0 && clawV == 0), 0; }
  check("up stops at LIFT_TOP", maxLift >= LIFT_TOP && maxLift < LIFT_TOP + 10); run({}); check("letting go holds still", liftV == 0);
  run({E_CONTROLLER_DIGITAL_L2}); check("down stops at the bottom", minLift <= 0 && minLift > -10);
  lift = 100; cableOut = true; run({E_CONTROLLER_DIGITAL_L2}); check("lift cable out: does not move", lift == 100); cableOut = false;
  run({E_CONTROLLER_DIGITAL_R1}); check("R1 closes", clawV > 0); run({E_CONTROLLER_DIGITAL_R2}); check("R2 opens", clawV < 0); run({}); check("claw stops when let go", clawV == 0); }
