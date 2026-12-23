// Runs the practice programs with LemLib 0.5.6's REAL movement code on a simulated robot (4-inch wheels, 12-inch track, green motors).
// Only the Brain, motors and controller are pretend. See lemlib-sim.sh.
#include "main.h"
#include <ucontext.h>
#include <deque>
#include <map>
#include <set>
#include <cmath>
#include <cstdarg>
struct Co { ucontext_t c; void (*fn)(void*); void* p; uint32_t wake = 0; bool dead = false; void* waits = nullptr; };
static std::deque<Co*> all; static Co* cur; static ucontext_t home; static uint32_t now = 0; static std::set<int> press; static std::map<void*, Co*> owner;
static void entry() { cur->fn(cur->p); cur->dead = true; swapcontext(&cur->c, &home); for (;;); }
static Co* spawn(void (*f)(void*), void* p) { Co* k = new Co; k->fn = f; k->p = p; k->wake = now; getcontext(&k->c); char* s = (char*)malloc(1 << 18); k->c.uc_stack.ss_sp = s; k->c.uc_stack.ss_size = 1 << 18; k->c.uc_link = &home; makecontext(&k->c, entry, 0); all.push_back(k); return k; }
static void yield() { swapcontext(&cur->c, &home); }
struct Rig { double cmd[2] = {}, rpm[2] = {}, rot[2] = {}, zero[2] = {}, x = 0, y = 0, a = 0; double lift = 0, liftCmd = 0, claw = 0, liftMax = 0; bool cableOut = false; double top = 0, weak = 1; } R;
static void physics() { double v[2]; for (int s = 0; s < 2; s++) { double want = R.cmd[s] / 127 * 200; if (std::fabs(R.cmd[s]) < 6) want = 0; R.rpm[s] += (want * (s ? R.weak : 1) - R.rpm[s]) * 0.08; R.rot[s] += R.rpm[s] / 60000 * 10; v[s] = R.rpm[s] / 60 * M_PI * 4 * 0.01; R.top = fmax(R.top, std::fabs(R.cmd[s])); }
  R.a += (v[0] - v[1]) / 12; double d = (v[0] + v[1]) / 2; R.x += sin(R.a) * d; R.y += cos(R.a) * d; R.lift += R.liftCmd * 0.03; R.liftMax = fmax(R.liftMax, R.lift); }
static void runFor(double sec) { uint32_t end = now + sec * 1000; while (now < end) { for (size_t i = 0; i < all.size(); i++) { Co* k = all[i]; if (k->dead || k->wake > now) continue; if (k->waits) { if (owner[k->waits]) continue; } cur = k; swapcontext(&home, &k->c); } now++; if (now % 10 == 0) physics(); } }
extern "C" { int32_t controller_rumble(pros::controller_id_e_t, const char*) { return 1; } uint32_t screen_print(pros::text_format_e_t, const int16_t, const char*, ...) { return 1; } }
namespace pros { namespace c { extern "C" { void delay(const uint32_t t) { cur->wake = now + (t ? t : 1); yield(); } uint32_t millis() { return now; } } }
namespace competition { std::uint8_t get_status() { return 0; } }
inline namespace rtos { Task::Task(task_fn_t f, void* p, std::uint32_t, std::uint16_t, const char*) { task = (task_t)spawn(f, p); } Task::Task(task_t t) { task = t; } Task Task::current() { return Task((task_t)cur); } void Task::remove() { ((Co*)task)->dead = true; } void Task::suspend() { ((Co*)task)->wake = 4000000000u; if ((Co*)task == cur) yield(); }
mutex_t Mutex::lazy_init() { return (mutex_t)this; } Mutex::~Mutex() {} bool Mutex::take() { return take(TIMEOUT_MAX); } bool Mutex::take(std::uint32_t) { while (owner[this]) { cur->waits = this; yield(); } cur->waits = nullptr; owner[this] = cur; return true; } bool Mutex::give() { owner[this] = nullptr; return true; } }
inline namespace v5 {
MotorGroup::MotorGroup(const std::initializer_list<std::int8_t> l, const MotorGears, const MotorUnits) : _ports(l) {}
static int side(int p) { p = abs(p); return p == 9 || p == 10 ? 0 : p == 18 || p == 19 ? 1 : 2; }
std::int32_t MotorGroup::move(std::int32_t v) const { int s = side(_ports[0]); v = std::max(-127, std::min(127, v)); if (s < 2) R.cmd[s] = v; else R.liftCmd = v; return 1; }
std::int32_t MotorGroup::brake() const { int s = side(_ports[0]); if (s < 2) R.cmd[s] = 0; else R.liftCmd = 0; return 1; }
double MotorGroup::get_position(const std::uint8_t) const { return R.cableOut ? INFINITY : R.lift; }
std::vector<double> MotorGroup::get_position_all() const { int s = side(_ports[0]); double d = s < 2 ? R.rot[s] - R.zero[s] : get_position(0); return {d, d}; }
std::vector<MotorGears> MotorGroup::get_gearing_all() const { return {MotorGears::green, MotorGears::green}; }
std::int8_t MotorGroup::size() const { return 2; }
std::int32_t MotorGroup::set_encoder_units_all(const MotorUnits) const { return 1; } std::int32_t MotorGroup::set_encoder_units_all(const pros::motor_encoder_units_e_t) const { return 1; }
std::int32_t MotorGroup::tare_position_all() const { int s = side(_ports[0]); if (s < 2) R.zero[s] = R.rot[s]; return 1; }
std::int32_t MotorGroup::set_brake_mode_all(const MotorBrake) const { return 1; }
Motor::Motor(const std::int8_t port, const MotorGears, const MotorUnits) : Device(abs(port), DeviceType::motor), _port(port) {}
std::int32_t Motor::move(std::int32_t v) const { R.claw = v; return 1; } std::int32_t Motor::brake() const { R.claw = 0; return 1; } std::int32_t Motor::set_brake_mode(const MotorBrake, const std::uint8_t) const { return 1; }
Controller::Controller(controller_id_e_t id) : _id(id) {} std::int32_t Controller::get_digital_new_press(controller_digital_e_t b) { bool h = press.count(b); press.erase(b); return h; }
} }
int bad = 0; void check(const char* n, bool ok) { bad += !ok; printf("%s %-62s x %.1f  y %.1f  angle %.0f  lift %.0f\n", ok ? "PASS" : "FAIL", n, R.x, R.y, R.a * 180 / M_PI, R.lift); }
void place() { R = Rig(); }
#include PROGRAM
int main() { setbuf(stdout, 0); spawn([](void*) { initialize(); opcontrol(); }, nullptr); runFor(1); using namespace pros; auto near = [](double a, double b, double t) { return std::fabs(a - b) < t; };
#ifdef COMPARE   // same moves on the practice field (field.js) and here, so the two can be compared
  runFor(1); double jobs[][6] = {{0,-60,-5,90,-36,-5},{0,-60,-5,90,-16,-12},{0,-60,-5,90,-30,20},{0,0,0,0,0,48},{0,0,0,180,30,30},{0,10,10,45,-20,40},{1,0,0,0,90,0},{1,0,0,0,-135,0},{1,0,0,30,45,0},{2,0,0,0,30,-10},{2,-50,20,90,0,0}}; static double* now2;
  for (auto& k : jobs) { now2 = k; R = Rig(); R.x = k[1]; R.y = k[2]; R.a = k[3] * M_PI / 180; leftMotors.tare_position_all(); chassis.calibrate(); runFor(.1);
    uint32_t t = now; run([] { chassis.setPose(now2[1], now2[2], now2[3]); if (now2[0] == 0) chassis.moveToPoint(now2[4], now2[5], 5000); else if (now2[0] == 1) chassis.turnToHeading(now2[4], 5000); else chassis.turnToPoint(now2[4], now2[5], 5000); });
    while (busy && now < t + 8000) runFor(.01); double sec = (now - t) / 1000.0; runFor(1); printf("%.2f %.2f %.1f %.2f\n", R.x, R.y, R.a * 180 / M_PI, sec); }
  return 0;
#endif
#ifdef TUNE
  press = {E_CONTROLLER_DIGITAL_A}; runFor(6);
  if (TEST_SPEED == 0) return check("speed 0: button A moves nothing", R.x == 0 && R.y == 0), bad;
  check("A drives 24 inches", near(R.y, 24, 1.5) && near(R.x, 0, 1)); double a0 = R.a; press = {E_CONTROLLER_DIGITAL_Y}; runFor(5); check("Y turns right 90", near((R.a - a0) * 180 / M_PI, 90, 4));
  double y0 = R.x; press = {E_CONTROLLER_DIGITAL_A}; runFor(0.5); press = {E_CONTROLLER_DIGITAL_B}; runFor(0.5); double p = R.x; runFor(3); check("B stops it in the middle of a move", std::fabs(R.x - p) < 0.1 && std::fabs(p - y0) < 15);
  press = {E_CONTROLLER_DIGITAL_A}; runFor(6); check("it still works after a stop", std::fabs(R.x - p) > 20);
#else
  press = {E_CONTROLLER_DIGITAL_X}; runFor(6);
  if (AUTO_SPEED == 0) { check("speed 0: X moves nothing", R.x == 0 && R.y == 0 && R.lift == 0); check("  and it says ready again", !busy); return bad; }
  check("X drives forward 12 inches", near(R.y, 12, 1.5)); check("  and it says ready again", !busy);
  auto test = [](void (*f)(), double s) { run(f); runFor(s); };
  test([] { liftTo(150); }, 4); check("liftTo(150) stops near 150", near(R.lift, 150, 25)); test([] { liftTo(9999); }, 4); check("liftTo(9999) never goes above LIFT_TOP", R.liftMax <= LIFT_TOP + 10);
  test([] { liftTo(0); }, 4); check("liftTo(0) comes back down", near(R.lift, 0, 25)); double l = R.lift; R.cableOut = true; test([] { liftTo(150); }, 4); check("lift cable out: it does not move", near(R.lift, l, 1)); R.cableOut = false;
  test([] { clawClose(); }, .2); check("claw closes", R.claw > 0); runFor(1); check("  then holds", R.claw == 0);
  R.x = R.y = R.a = 0; test([] { chassis.setPose(-50, -14, 75); chassis.moveToPoint(-10, 0, 4000); chassis.waitUntilDone(); liftTo(100); }, 1); press = {E_CONTROLLER_DIGITAL_B}; runFor(1); double q = R.y, w = R.lift; runFor(3); check("B stops everything, and nothing starts again", near(R.y, q, .1) && R.lift == w);
#endif
  printf("%s\n", bad ? "SOME FAILED" : "ALL PASSED"); return bad; }
