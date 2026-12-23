// ARCADE DRIVE, just motors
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
        int forward = controller.get_analog(pros::E_CONTROLLER_ANALOG_LEFT_Y) * POWER / 127;
        int turn = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_X) * POWER / 127;
        leftMotors.move(forward + turn);
        rightMotors.move(forward - turn);
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "POWER %d   forward %4d   turn %4d   ", POWER, forward, turn);
        pros::delay(20);
    }
}
