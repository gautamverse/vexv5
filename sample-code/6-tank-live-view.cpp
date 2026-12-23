// TANK DRIVE WITH LIVE VIEW
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// POWER starts at 0, so nothing moves. Ports 9, 10, 18 and 19 come from a photo of the Brain. Which side is which, and the minus signs, are guesses. Use the Robot Checker, then fix them.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"

// ----- My settings: change these for your robot -----
const int POWER = 0;
pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);
pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);

// ----- Parts you can leave alone -----
pros::Controller controller(pros::E_CONTROLLER_MASTER);

// ----- Driving -----
void opcontrol() {
    while (true) {
        int leftY = controller.get_analog(pros::E_CONTROLLER_ANALOG_LEFT_Y) * POWER / 127;
        int rightY = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_Y) * POWER / 127;
        leftMotors.move(leftY);
        rightMotors.move(rightY);
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "POWER %d   leftY %4d   rightY %4d   ", POWER, leftY, rightY);
        for (int port = 1; port <= 21; port++) {
            if (pros::Device::get_plugged_type(port) != pros::DeviceType::motor) continue;
            printf("M %d %d %d %d\n", port, (int)pros::c::motor_get_voltage(port), (int)pros::c::motor_get_actual_velocity(port), (int)pros::c::motor_get_current_draw(port));
        }
        pros::delay(50);
    }
}
