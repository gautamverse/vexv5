#include "main.h"
struct Done {};
int sim::now = 0; double sim::L = 500, sim::R = -300; bool sim::looseR = false; std::map<int, std::string> sim::scr; // start at odd positions on purpose
bool pros::Controller::get_digital_new_press(int b) { return (b == E_CONTROLLER_DIGITAL_A && sim::now == 3) || (b == E_CONTROLLER_DIGITAL_B && sim::now == 20); }
double pros::c::motor_get_position(int p) { switch (p) { case 9: return -sim::L; case 10: return sim::L; case 18: return sim::R; case 19: return sim::looseR ? 0 : -sim::R; } return 12; }
void sim::step() { now++; if (now > 5 && now < 15) { L += 45; R += 45; } if (now > 22 && now < 32) { L += 30; R -= 30; } if (now > 40) throw Done(); }
#include CHECKER
int main(int c, char**) { sim::looseR = c > 1; try { opcontrol(); } catch (Done) {} for (auto& r : sim::scr) fprintf(stderr, "|%s\n", r.second.c_str()); }
