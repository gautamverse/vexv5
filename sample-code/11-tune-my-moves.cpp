// TUNE MY MOVES
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// TEST_SPEED starts at 0, so nothing moves. Use an open floor. B stops the robot.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"
#include "lemlib/api.hpp"

// ----- My settings: change these for your robot -----
const float TEST_SPEED = 0;   // 0 = off. Start with 60.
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

// ----- The two tests -----
void drive24() {
    chassis.setPose(0, 0, 0);
    chassis.moveToPoint(0, 24, 4000, {.maxSpeed = TEST_SPEED});
}
void turn90() {
    chassis.setPose(0, 0, 0);
    chassis.turnToHeading(90, 3000, {.maxSpeed = (int)TEST_SPEED});
}

// ----- Parts you can leave alone: A and Y start a test, B stops everything -----
pros::Task* job = nullptr;
bool busy = false;
void stopAll() {
    if (job != nullptr) { job->remove(); delete job; job = nullptr; }
    chassis.cancelAllMotions();
    leftMotors.move(0);
    rightMotors.move(0);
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
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) stopAll();
        if (TEST_SPEED > 0 && controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) run(drive24);
        if (TEST_SPEED > 0 && controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_Y)) run(turn90);
        lemlib::Pose spot = chassis.getPose();
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "x %6.1f   y %6.1f   angle %6.1f     ", spot.x, spot.y, spot.theta);
        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "A = drive 24 inches   Y = turn right 90   B = STOP");
        pros::screen::print(pros::E_TEXT_MEDIUM, 4, "TEST_SPEED %d   %s", (int)TEST_SPEED, busy ? "moving      " : "ready       ");
        pros::delay(20);
    }
}
