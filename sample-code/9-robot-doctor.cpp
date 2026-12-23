// WHOLE ROBOT WITH THE ROBOT DOCTOR
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// All three POWER numbers start at 0, so nothing moves. START WITH THE LIFT ALL THE WAY DOWN. Ports 9, 10, 18 and 19 come from a photo of the Brain. Which side is which, and the minus signs, are guesses. Use the Robot Checker, then fix them.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"
#include "doctor.hpp"

// ----- My settings: change these for your robot -----
const int POWER = 0;
pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);
pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);
const int LIFT_POWER = 0;
const int CLAW_POWER = 0;
const int LIFT_TOP = 200;
pros::MotorGroup liftMotors({7, -8}, pros::MotorGearset::green);
pros::Motor claw(17, pros::MotorGearset::green);

// ----- Parts you can leave alone -----
pros::Controller controller(pros::E_CONTROLLER_MASTER);

// ----- Driving -----
void initialize() {
    // Same numbers as above: left, right, lift, claw. The Doctor only looks. It never moves a motor.
    doctor::start({-9, 10}, {18, -19}, {7, -8}, {17});
}

void opcontrol() {
    liftMotors.set_brake_mode_all(pros::MotorBrake::hold);
    claw.set_brake_mode(pros::MotorBrake::hold);
    liftMotors.set_encoder_units_all(pros::MotorUnits::degrees);
    liftMotors.tare_position_all();
    while (true) {
        int leftY = controller.get_analog(pros::E_CONTROLLER_ANALOG_LEFT_Y) * POWER / 127;
        int rightY = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_Y) * POWER / 127;
        leftMotors.move(leftY);
        rightMotors.move(rightY);

        // Lift: L1 up, L2 down. Claw: R1 close, R2 open.
        double height = liftMotors.get_position();
        int lift = 0;
        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_L1) && height < LIFT_TOP) lift = LIFT_POWER;
        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_L2) && height > 0) lift = -LIFT_POWER;
        for (double spot : liftMotors.get_position_all()) if (spot > 100000) lift = 0;
        if (lift != 0) liftMotors.move(lift);
        else if (LIFT_POWER > 0) liftMotors.brake();

        int grab = 0;
        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_R1)) grab = CLAW_POWER;
        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_R2)) grab = -CLAW_POWER;
        if (grab != 0) claw.move(grab);
        else if (CLAW_POWER > 0) claw.brake();
        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "Lift %5d of %d    ", (int)height, LIFT_TOP);
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "POWER %d   leftY %4d   rightY %4d   ", POWER, leftY, rightY);
        pros::delay(20);
    }
}
