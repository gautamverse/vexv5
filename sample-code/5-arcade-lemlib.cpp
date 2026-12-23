// ARCADE DRIVE, with LemLib
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// POWER starts at 0, so nothing moves. Ports 9, 10, 18 and 19 come from a photo of the Brain. Which side is which, and the minus signs, are guesses. Use the Robot Checker, then fix them.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"
#include "lemlib/api.hpp"

// ----- My settings: change these for your robot -----
const int POWER = 0;
pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);
pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);
lemlib::Drivetrain drivetrain(&leftMotors, &rightMotors, 12, lemlib::Omniwheel::NEW_4, 200, 2);

// ----- Parts you can leave alone -----
pros::Controller controller(pros::E_CONTROLLER_MASTER);
lemlib::ControllerSettings linearSettings(10, 0, 3, 3, 1, 100, 3, 500, 20);
lemlib::ControllerSettings angularSettings(2, 0, 10, 3, 1, 100, 3, 500, 0);
lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, nullptr);
lemlib::Chassis chassis(drivetrain, linearSettings, angularSettings, sensors);

void initialize() {
    chassis.calibrate();
}

// ----- Driving -----
void opcontrol() {
    while (true) {
        int forward = controller.get_analog(pros::E_CONTROLLER_ANALOG_LEFT_Y) * POWER / 127;
        int turn = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_X) * POWER / 127;
        chassis.arcade(forward, turn);
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "POWER %d   forward %4d   turn %4d   ", POWER, forward, turn);
        pros::delay(20);
    }
}
