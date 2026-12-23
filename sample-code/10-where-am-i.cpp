// WHERE AM I?
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// This program never tells a motor to move. Push the robot by hand and watch the numbers.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"
#include "lemlib/api.hpp"

// ----- My settings: change these for your robot -----
pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);
pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);
const float TRACK_WIDTH = 12;
const float WHEEL_RPM = 200;
const bool HAVE_INERTIAL = false;
pros::Imu inertial(20);

lemlib::Drivetrain drivetrain(&leftMotors, &rightMotors, TRACK_WIDTH, lemlib::Omniwheel::NEW_4, WHEEL_RPM, 2);
lemlib::ControllerSettings linearSettings(10, 0, 3, 3, 1, 100, 3, 500, 20);
lemlib::ControllerSettings angularSettings(2, 0, 10, 3, 1, 100, 3, 500, 0);
lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, HAVE_INERTIAL ? &inertial : nullptr);
lemlib::Chassis chassis(drivetrain, linearSettings, angularSettings, sensors);
pros::Controller controller(pros::E_CONTROLLER_MASTER);

void initialize() {
    chassis.calibrate();        // keep the robot still for about 3 seconds
    chassis.setPose(0, 0, 0);   // "Right here is 0, 0, and I am looking at 0 degrees."
}

void opcontrol() {
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) chassis.setPose(0, 0, 0);   // A: start over
        lemlib::Pose spot = chassis.getPose();
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "x %6.1f   y %6.1f   angle %6.1f     ", spot.x, spot.y, spot.theta);
        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "x = right and left, y = forward and back, inches");
        pros::screen::print(pros::E_TEXT_MEDIUM, 4, "A = make this spot 0, 0, 0");
        pros::delay(50);
    }
}
