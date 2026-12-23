// ROBOT CHECKER
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// This program never tells a motor to move. It only looks.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"

pros::Controller controller(pros::E_CONTROLLER_MASTER);
double start[22];
int rolled[22];

void opcontrol() {
    bool zero = true, turning = false;
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) { turning = false; zero = true; }
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) { turning = true; zero = true; }
        pros::screen::print(pros::E_TEXT_MEDIUM, 0, "%s", turning ? "STEP 2: TURN RIGHT by hand  " : "STEP 1: ROLL FORWARD by hand");
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "A = start over     B = step 2");

        std::string left, right;
        int row = 2;
        for (int port = 1; port <= 21; port++) {
            if (pros::Device::get_plugged_type(port) != pros::DeviceType::motor) continue;
            pros::c::motor_set_encoder_units(port, pros::E_MOTOR_ENCODER_DEGREES);
            double now = pros::c::motor_get_position(port);
            if (zero) start[port] = now;
            int turned = now - start[port];
            if (!turning) rolled[port] = turned;
            bool minus = rolled[port] < -30;
            bool moved = minus || rolled[port] > 30;
            std::string type = (minus ? "-" : "") + std::to_string(port);
            if (row <= 9) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "Port %2d  %6d  %-14s", port, turned, moved ? ("type " + type).c_str() : "did not turn");
            if (turning && moved && abs(turned) > 30) {
                std::string& side = ((turned > 0) != minus) ? left : right;
                side += (side.empty() ? "" : ", ") + type;
            }
            printf("C %d %d %d\n", port, turned, rolled[port]);
        }
        while (row <= 9) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%40s", "");
        pros::screen::print(pros::E_TEXT_MEDIUM, 10, "leftMotors({ %s })%20s", left.c_str(), "");
        pros::screen::print(pros::E_TEXT_MEDIUM, 11, "rightMotors({ %s })%20s", right.c_str(), "");
        zero = false;
        pros::delay(100);
    }
}
