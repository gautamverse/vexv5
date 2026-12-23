// Writes one program that uses every line on the "LemLib commands" page, so the build proves each line is real. Run: node lemlib-commands.js > main.cpp
const c = require('../code.js'), decl = c.LEM.filter(x => /^lemlib::(Expo|Tracking|Odom|Drivetrain|Controller)/.test(x[3])), run = c.LEM.filter(x => !decl.includes(x)), D = x => decl.find(d => d[1] === x)[3];
console.log(`#include "main.h"
#include "lemlib/api.hpp"
ASSET(path_txt);
pros::MotorGroup leftMotors({-9, 10}); pros::MotorGroup rightMotors({18, -19}); pros::Imu inertial(20); pros::Rotation spin(1);
${['TrackingWheel', 'ExpoDriveCurve', 'Drivetrain', 'ControllerSettings', 'OdomSensors'].map(D).join('\n')}
lemlib::Chassis chassis(drivetrain, turning, turning, sensors, &gentle, &gentle);
void initialize() {} void autonomous() {}
void opcontrol() { int leftY = 0, rightY = 0, forward = 0, turn = 0;
${run.map(x => '{ ' + x[3] + ' }').join('\n')}
}`);
