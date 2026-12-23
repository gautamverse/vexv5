// AUTONOMOUS PRACTICE
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// AUTO_SPEED, LIFT_POWER and CLAW_POWER start at 0, so nothing moves. B stops the robot. START WITH THE LIFT ALL THE WAY DOWN.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"
#include "lemlib/api.hpp"

// ----- My settings: change these for your robot -----
const float AUTO_SPEED = 0;   // 0 = off. Start with 60.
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

const int LIFT_POWER = 0;
const int CLAW_POWER = 0;
const int LIFT_TOP = 200;
pros::MotorGroup liftMotors({7, -8}, pros::MotorGearset::green);
pros::Motor claw(17, pros::MotorGearset::green);

void initialize() {
    chassis.calibrate();        // keep the robot still for about 3 seconds
    chassis.setPose(0, 0, 0);   // "Right here is 0, 0, and I am looking at 0 degrees."
    liftMotors.set_brake_mode_all(pros::MotorBrake::hold);
    claw.set_brake_mode(pros::MotorBrake::hold);
    liftMotors.set_encoder_units_all(pros::MotorUnits::degrees);
    liftMotors.tare_position_all();
}

// ----- Lift and claw helpers for autonomous -----
void liftTo(double target) {                                  // go to a height, then hold it
    if (LIFT_POWER == 0) return;
    if (target > LIFT_TOP) target = LIFT_TOP;
    if (target < 0) target = 0;
    for (int time = 0; time < 3000; time += 20) {             // give up after 3 seconds
        bool lost = false;
        for (double spot : liftMotors.get_position_all()) if (spot > 100000) lost = true;   // a cable fell out
        double left = target - liftMotors.get_position();
        if (lost || (left < 15 && left > -15)) break;
        liftMotors.move(left > 0 ? LIFT_POWER : -LIFT_POWER);
        pros::delay(20);
    }
    liftMotors.brake();
}
void clawClose() {
    claw.move(CLAW_POWER);
    pros::delay(400);
    if (CLAW_POWER > 0) claw.brake();
}
void clawOpen() {
    claw.move(-CLAW_POWER);
    pros::delay(400);
    if (CLAW_POWER > 0) claw.brake();
}

// ----- The robot drives itself -----
void autonomous() {
    if (AUTO_SPEED == 0) return;
    chassis.setPose(0, 0, 0);
    chassis.moveToPoint(0, 12, 3000, {.maxSpeed = AUTO_SPEED});   // example: go forward 12 inches
    chassis.waitUntilDone();
    // Your own moves go here. Add ONE, test it, then add the next.
}

// ----- Parts you can leave alone: X starts a move, B stops everything -----
pros::Task* job = nullptr;
bool busy = false;
void stopAll() {
    if (job != nullptr) { job->remove(); delete job; job = nullptr; }
    chassis.cancelAllMotions();
    leftMotors.move(0);
    rightMotors.move(0);
    if (LIFT_POWER > 0) liftMotors.brake();
    if (CLAW_POWER > 0) claw.brake();
    busy = false;
}
void run(void (*move)()) {
    if (busy) return;
    if (job != nullptr) { job->remove(); delete job; job = nullptr; }
    static void (*now)();
    now = move;
    busy = true;
    job = new pros::Task([] { now(); while (chassis.isInMotion()) pros::delay(20); busy = false; pros::Task::current().suspend(); });
}

void opcontrol() {
    stopAll();
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) stopAll();
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_X)) run(autonomous);
        lemlib::Pose spot = chassis.getPose();
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "x %6.1f   y %6.1f   angle %6.1f     ", spot.x, spot.y, spot.theta);
        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "X = run autonomous   B = STOP   %s", busy ? "moving" : "ready ");
        pros::delay(20);
    }
}
