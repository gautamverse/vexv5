// Every practice program lives here once. The page shows it, Copy copies it, and the sample files are made from it.
// Each line: [code, plain-English meaning, live value key]
const HEAD = (title, note) => `// ${title}
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// ${note}
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
`;

const CHECKER = [
  ['#include "main.h"', 'Get the PROS toolbox. It lets your code talk to the V5 Brain.'],
  ['', ''],
  ['pros::Controller controller(pros::E_CONTROLLER_MASTER);', 'Make a name, "controller", for the thing in your hands.'],
  ['double start[22];', 'Remembers where each motor was at the start of a step. One box for each port.'],
  ['int rolled[22];', 'Remembers how far each motor turned when you rolled the robot forward.'],
  ['', ''],
  ['void opcontrol() {', 'This part starts when you press Run on the Brain.'],
  ['    bool zero = true, turning = false;', 'zero means "start counting from 0". turning means "we are on step 2".'],
  ['    while (true) {', 'Do everything below again and again.'],
  ['        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) { turning = false; zero = true; }', 'Button A: go back to step 1 and start from 0.'],
  ['        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) { turning = true; zero = true; }', 'Button B: go to step 2 and start from 0.'],
  ['        pros::screen::print(pros::E_TEXT_MEDIUM, 0, "%s", turning ? "STEP 2: TURN RIGHT by hand  " : "STEP 1: ROLL FORWARD by hand");', 'Tell you what to do.'],
  ['        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "A = start over     B = step 2");', 'Remind you what the buttons do.'],
  ['', ''],
  ['        std::string left, right;', 'Two empty lists. The answers go in here.'],
  ['        int row = 2;', 'The next empty line on the screen.'],
  ['        for (int port = 1; port <= 21; port++) {', 'Look at every port on the Brain, from 1 to 21.'],
  ['            if (pros::Device::get_plugged_type(port) != pros::DeviceType::motor) continue;', 'No motor here? Skip to the next port.'],
  ['            pros::c::motor_set_encoder_units(port, pros::E_MOTOR_ENCODER_DEGREES);', 'Measure turning in degrees. One full turn is 360.'],
  ['            double now = pros::c::motor_get_position(port);', 'Ask how far the motor has turned. This only reads. It does not move it.'],
  ['            if (zero) start[port] = now;', 'Start counting from here.'],
  ['            int turned = now - start[port];', 'How far it turned in this step.'],
  ['            if (!turning) rolled[port] = turned;', 'In step 1, remember the answer for step 2.'],
  ['            bool minus = rolled[port] < -30;', 'It turned the minus way when you rolled forward, so it needs a minus sign.'],
  ['            bool moved = minus || rolled[port] > 30;', 'Did it turn at all? If not, it is loose, or it is a lift or claw motor.'],
  ['            std::string type = (minus ? "-" : "") + std::to_string(port);', 'Make the exact text to type, like -9 or 10.'],
  ['            if (row <= 9) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "Port %2d  %6d  %-14s", port, turned, moved ? ("type " + type).c_str() : "did not turn");', 'Show this motor on the screen.'],
  ['            if (turning && moved && abs(turned) > 30) {', 'In step 2 we find out which side each motor is on.'],
  ['                std::string& side = ((turned > 0) != minus) ? left : right;', 'When a robot turns right, its left wheels go forward and its right wheels go backward.'],
  ['                side += (side.empty() ? "" : ", ") + type;', 'Add this motor to that side\'s list.'],
  ['            }', 'Done with that motor.'],
  ['            printf("C %d %d %d\\n", port, turned, rolled[port]);', 'Send the numbers to the computer too, for Live view.'],
  ['        }', 'Look at the next port.'],
  ['        while (row <= 9) pros::screen::print(pros::E_TEXT_MEDIUM, row++, "%40s", "");', 'Wipe the lines we did not use.'],
  ['        pros::screen::print(pros::E_TEXT_MEDIUM, 10, "leftMotors({ %s })%20s", left.c_str(), "");', 'The answer for the left side. Copy it into your code.'],
  ['        pros::screen::print(pros::E_TEXT_MEDIUM, 11, "rightMotors({ %s })%20s", right.c_str(), "");', 'The answer for the right side.'],
  ['        zero = false;', 'We only start from 0 once.'],
  ['        pros::delay(100);', 'A tiny rest, so the Brain can do its other jobs.'],
  ['    }', 'Go back up to "while".'],
  ['}', 'The end.']];

// ports = {L:[a,b], R:[a,b]}, negative = reversed. power 0..127.
function program(stage, mode, ports, power) {
  const L = ports.L.join(', '), R = ports.R.join(', '), tank = mode === 'tank';
  const o = [['#include "main.h"', 'Get the PROS toolbox. PROS is what lets your C++ code talk to the V5 Brain.']];
  if (stage === 2) o.push(['#include "lemlib/api.hpp"', 'Get the LemLib toolbox too. LemLib is extra code made for driving well.']);
  o.push(['', ''], ['// ----- My settings: change these for your robot -----', ''],
    [`const int POWER = ${power};`, 'How strong the robot is allowed to be. 0 = motors off. 40 = slow. 127 = full power. The sample file starts at 0 so nothing moves by surprise.', 'p'],
    [`pros::MotorGroup leftMotors({${L}}, pros::MotorGearset::green);`, 'The LEFT team. The numbers are the Brain ports the two motors are plugged into. A minus sign means "this motor is flipped". Green is the color of the cartridge inside the motor.', 'l'],
    [`pros::MotorGroup rightMotors({${R}}, pros::MotorGearset::green);`, 'The RIGHT team. Same idea. If a number here is not the port the motor is really in, that motor never gets the message.', 'r']);
  if (stage === 2) o.push(
    ['lemlib::Drivetrain drivetrain(&leftMotors, &rightMotors, 12, lemlib::Omniwheel::NEW_4, 200, 2);', 'Tell LemLib about the robot: left team, right team, 12 inches between the sides, new 4-inch wheels, wheels turn 200 times a minute, and a drift setting to leave at 2 for now.']);
  o.push(['', ''], ['// ----- Parts you can leave alone -----', ''],
    ['pros::Controller controller(pros::E_CONTROLLER_MASTER);', 'Make a name, "controller", for the thing in your hands. MASTER just means the main one.']);
  if (stage === 2) o.push(
    ['lemlib::ControllerSettings linearSettings(10, 0, 3, 3, 1, 100, 3, 500, 20);', 'Settings for driving straight by itself in autonomous. They do nothing while you drive with sticks. These are LemLib\'s starting numbers.'],
    ['lemlib::ControllerSettings angularSettings(2, 0, 10, 3, 1, 100, 3, 500, 0);', 'Settings for turning by itself in autonomous. Leave them alone for now.'],
    ['lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, nullptr);', 'The list of position sensors. nullptr means "I don\'t have one". Five empty spots is fine for driving.'],
    ['lemlib::Chassis chassis(drivetrain, linearSettings, angularSettings, sensors);', 'Put it all together into one robot called "chassis". From now on you just tell chassis what to do.']);
  if (stage === 2) o.push(['', ''], ['void initialize() {', 'Runs once, when the program starts. Use it to get ready.'],
    ['    chassis.calibrate();', 'Let LemLib get ready. The robot must stay still for a moment.'], ['}', 'The end of initialize.']);
  o.push(['', ''], ['// ----- Driving -----', ''],
    ['void opcontrol() {', 'Your driving time. This starts when driver control starts.'],
    ['    while (true) {', 'Repeat forever. Read sticks, move motors, read sticks, move motors...']);
  const a = tank ? 'leftY' : 'forward', b = tank ? 'rightY' : 'turn';
  o.push([`        int ${a} = controller.get_analog(pros::E_CONTROLLER_ANALOG_LEFT_Y) * POWER / 127;`, `Read the left stick up and down: up is 127, middle is 0, down is -127. Then shrink it to fit POWER. Save it as "${a}".`, 'a'],
    tank ? ['        int rightY = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_Y) * POWER / 127;', 'Read the right stick up and down, shrink it to fit POWER, and save it as "rightY".', 'b']
      : ['        int turn = controller.get_analog(pros::E_CONTROLLER_ANALOG_RIGHT_X) * POWER / 127;', 'Read the right stick side to side. Right is plus, left is minus. Save it as "turn".', 'b']);
  if (stage === 2) o.push(tank ? ['        chassis.tank(leftY, rightY);', 'Left stick drives the left team, right stick drives the right team. One line does both.']
    : ['        chassis.arcade(forward, turn);', 'LemLib mixes the two numbers for you: left = forward + turn, right = forward - turn. It also keeps them from going over the limit.']);
  else o.push(tank ? ['        leftMotors.move(leftY);', 'Send the left number to the left team. Plus goes forward, minus goes backward, 0 stops.', 'l'] : ['        leftMotors.move(forward + turn);', 'Left team gets forward PLUS turn. Turning right makes the left side faster.', 'l'],
    tank ? ['        rightMotors.move(rightY);', 'Send the right number to the right team.', 'r'] : ['        rightMotors.move(forward - turn);', 'Right team gets forward MINUS turn. One side speeds up while the other slows down, so the robot turns.', 'r']);
  o.push([`        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "POWER %d   ${a} %4d   ${b} %4d   ", POWER, ${a}, ${b});`, 'Show the numbers on the Brain screen. If you push a stick and its number stays 0, check POWER first, then the controller.'],
    ['        pros::delay(20);', 'Rest for 20 thousandths of a second. The Brain needs this little break to do its other jobs.'],
    ['    }', 'Go back up to "while" and do it again.'], ['}', 'The end of opcontrol.']);
  return o;
}
const EXAMPLE = { L: [-9, 10], R: [18, -19] };
const text = l => l.map(x => x[0]).join('\n') + '\n';
const checkerFile = () => HEAD('ROBOT CHECKER', 'This program never tells a motor to move. It only looks.') + text(CHECKER);
// Lift and claw. Each line: [code, plain-English meaning]
const ARM_SET = [
  ['const int LIFT_POWER = 0;', 'How strong the lift is. 0 = off. Start with 40.'],
  ['const int CLAW_POWER = 0;', 'How strong the claw is. 0 = off. Start with 40.'],
  ['const int LIFT_TOP = 200;', 'The lift stops here, so the string is not pulled too far. Start small and raise it a little at a time.'],
  ['pros::MotorGroup liftMotors({7, -8}, pros::MotorGearset::green);', 'The two lift motors. Ports 7 and 8 are made up! Put in your real ports and signs.'],
  ['pros::Motor claw(17, pros::MotorGearset::green);', 'The claw motor. Port 17 is made up too.']];
const ARM_START = [
  ['    liftMotors.set_brake_mode_all(pros::MotorBrake::hold);', 'When you let go, the lift holds its place.'],
  ['    claw.set_brake_mode(pros::MotorBrake::hold);', 'The claw holds its place too.'],
  ['    liftMotors.set_encoder_units_all(pros::MotorUnits::degrees);', 'Measure the lift in degrees.'],
  ['    liftMotors.tare_position_all();', 'Call this spot 0. That is why the lift must be all the way DOWN when you press Run.']];
const ARM_LOOP = [
  ['        double height = liftMotors.get_position();', 'How far up is the lift? 0 is the bottom.'],
  ['        int lift = 0;', 'No button means no movement.'],
  ['        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_L1) && height < LIFT_TOP) lift = LIFT_POWER;', 'Hold L1 to go up, but only while below the top.'],
  ['        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_L2) && height > 0) lift = -LIFT_POWER;', 'Hold L2 to go down, but only while above the bottom.'],
  ['        for (double spot : liftMotors.get_position_all()) if (spot > 100000) lift = 0;', 'A lift cable fell out? The Brain gives a giant number. Then do not move at all.'],
  ['        if (lift != 0) liftMotors.move(lift);', 'Move the lift.'],
  ['        else if (LIFT_POWER > 0) liftMotors.brake();', 'Not moving? Hold it still so it does not fall.'],
  ['', ''],
  ['        int grab = 0;', 'No button means the claw does not move.'],
  ['        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_R1)) grab = CLAW_POWER;', 'Hold R1 to close.'],
  ['        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_R2)) grab = -CLAW_POWER;', 'Hold R2 to open.'],
  ['        if (grab != 0) claw.move(grab);', 'Move the claw.'],
  ['        else if (CLAW_POWER > 0) claw.brake();', 'Not moving? Hold what it has.'],
  ['        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "Lift %5d of %d    ", (int)height, LIFT_TOP);', 'Show the lift height on the Brain.']];
const fullFile = mode => driveFile(1, mode)
  .replace(/^\/\/ (TANK|ARCADE) DRIVE, just motors/, '// WHOLE ROBOT: $1 drive, lift and claw')
  .replace('POWER starts at 0, so nothing moves.', 'All three POWER numbers start at 0, so nothing moves. START WITH THE LIFT ALL THE WAY DOWN.')
  .replace('\n// ----- Parts you can leave alone', text(ARM_SET) + '\n// ----- Parts you can leave alone')
  .replace('    while (true) {\n', text(ARM_START) + '    while (true) {\n')
  .replace(/(        pros::screen::print\(pros::E_TEXT_MEDIUM, 1,)/, '\n        // Lift: L1 up, L2 down. Claw: R1 close, R2 open.\n' + text(ARM_LOOP) + '$1');
// Tank drive that also tells the computer what each motor is doing, for Live view.
const LIVE = `        for (int port = 1; port <= 21; port++) {
            if (pros::Device::get_plugged_type(port) != pros::DeviceType::motor) continue;
            printf("M %d %d %d %d\\n", port, (int)pros::c::motor_get_voltage(port), (int)pros::c::motor_get_actual_velocity(port), (int)pros::c::motor_get_current_draw(port));
        }
`;
const liveFile = () => driveFile(1, 'tank').replace('TANK DRIVE, just motors', 'TANK DRIVE WITH LIVE VIEW').replace('        pros::delay(20);', LIVE + '        pros::delay(50);');
const driveFile = (stage, mode) => HEAD(`${mode === 'tank' ? 'TANK' : 'ARCADE'} DRIVE, ${stage === 1 ? 'just motors' : 'with LemLib'}`, 'POWER starts at 0, so nothing moves. Ports 9, 10, 18 and 19 come from a photo of the Brain. Which side is which, and the minus signs, are guesses. Use the Robot Checker, then fix them.') + text(program(stage, mode, EXAMPLE, 0));

// ---------- Version 6: Robot Doctor, sensors and autonomous practice ----------
const doctorFile = () => fullFile('tank')
  .replace('// WHOLE ROBOT: TANK drive, lift and claw', '// WHOLE ROBOT WITH THE ROBOT DOCTOR')
  .replace('#include "main.h"\n', '#include "main.h"\n#include "doctor.hpp"\n')
  .replace('\nvoid opcontrol() {', `
void initialize() {
    // Same numbers as above: left, right, lift, claw. The Doctor only looks. It never moves a motor.
    doctor::start({${EXAMPLE.L.join(', ')}}, {${EXAMPLE.R.join(', ')}}, {7, -8}, {17});
}

void opcontrol() {`);
// The LemLib part every autonomous program needs. Each line: [code, plain-English meaning]
const LEM_SET = [
  ['pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);', 'Your left team, from the Checker.'],
  ['pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);', 'Your right team, from the Checker.'],
  ['const float TRACK_WIDTH = 12;', 'Inches from the middle of the left wheels to the middle of the right wheels. Measure it.'],
  ['const float WHEEL_RPM = 200;', 'How fast the wheels turn. Green motor, no gears = 200.'],
  ['const bool HAVE_INERTIAL = false;', 'Do you have an Inertial Sensor? Change to true. It makes turns much better.'],
  ['pros::Imu inertial(20);', 'The port of the Inertial Sensor. 20 is made up.'],
  ['', ''],
  ['lemlib::Drivetrain drivetrain(&leftMotors, &rightMotors, TRACK_WIDTH, lemlib::Omniwheel::NEW_4, WHEEL_RPM, 2);', 'Tell LemLib about the drive. NEW_4 means new 4-inch wheels.'],
  ['lemlib::ControllerSettings linearSettings(10, 0, 3, 3, 1, 100, 3, 500, 20);', 'How it drives straight. The first number is how hard it goes for the spot. The third is how hard it slows down.'],
  ['lemlib::ControllerSettings angularSettings(2, 0, 10, 3, 1, 100, 3, 500, 0);', 'How it turns. Same idea.'],
  ['lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, HAVE_INERTIAL ? &inertial : nullptr);', 'What it uses to know where it is. Without sensors it counts wheel turns.'],
  ['lemlib::Chassis chassis(drivetrain, linearSettings, angularSettings, sensors);', 'One robot, called chassis.'],
  ['pros::Controller controller(pros::E_CONTROLLER_MASTER);', 'The controller.']];
const LEM_INIT = `
void initialize() {
    chassis.calibrate();        // keep the robot still for about 3 seconds
    chassis.setPose(0, 0, 0);   // "Right here is 0, 0, and I am looking at 0 degrees."
}
`;
const POSE = `        lemlib::Pose spot = chassis.getPose();
        pros::screen::print(pros::E_TEXT_MEDIUM, 1, "x %6.1f   y %6.1f   angle %6.1f     ", spot.x, spot.y, spot.theta);
`;
const lemHead = '#include "main.h"\n#include "lemlib/api.hpp"\n\n// ----- My settings: change these for your robot -----\n';
const whereFile = () => HEAD('WHERE AM I?', 'This program never tells a motor to move. Push the robot by hand and watch the numbers.') + lemHead + text(LEM_SET) + LEM_INIT + `
void opcontrol() {
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) chassis.setPose(0, 0, 0);   // A: start over
${POSE}        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "x = right and left, y = forward and back, inches");
        pros::screen::print(pros::E_TEXT_MEDIUM, 4, "A = make this spot 0, 0, 0");
        pros::delay(50);
    }
}
`;
// Runs one move in the background so that button B can always stop it.
const RUNNER = `
// ----- Parts you can leave alone: X starts a move, B stops everything -----
pros::Task* job = nullptr;
bool busy = false;
void stopAll() {
    if (job != nullptr) { job->remove(); delete job; job = nullptr; }
    chassis.cancelAllMotions();
    leftMotors.move(0);
    rightMotors.move(0);
STOPMORE    busy = false;
}
void run(void (*move)()) {
    if (busy) return;
    if (job != nullptr) { job->remove(); delete job; job = nullptr; }
    static void (*now)();
    now = move;
    busy = true;
    job = new pros::Task([] { now(); while (chassis.isInMotion()) pros::delay(20); busy = false; pros::Task::current().suspend(); });
}
`;
const tuneFile = () => HEAD('TUNE MY MOVES', 'TEST_SPEED starts at 0, so nothing moves. Use an open floor. B stops the robot.') + lemHead + 'const float TEST_SPEED = 0;   // 0 = off. Start with 60.\n' + text(LEM_SET) + LEM_INIT + `
// ----- The two tests -----
void drive24() {
    chassis.setPose(0, 0, 0);
    chassis.moveToPoint(0, 24, 4000, {.maxSpeed = TEST_SPEED});
}
void turn90() {
    chassis.setPose(0, 0, 0);
    chassis.turnToHeading(90, 3000, {.maxSpeed = (int)TEST_SPEED});
}
` + RUNNER.replace('X starts a move', 'A and Y start a test').replace('STOPMORE', '') + `
void opcontrol() {
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) stopAll();
        if (TEST_SPEED > 0 && controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_A)) run(drive24);
        if (TEST_SPEED > 0 && controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_Y)) run(turn90);
${POSE}        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "A = drive 24 inches   Y = turn right 90   B = STOP");
        pros::screen::print(pros::E_TEXT_MEDIUM, 4, "TEST_SPEED %d   %s", (int)TEST_SPEED, busy ? "moving      " : "ready       ");
        pros::delay(20);
    }
}
`;
const HELPERS = `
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
`;
const autoFile = () => HEAD('AUTONOMOUS PRACTICE', 'AUTO_SPEED, LIFT_POWER and CLAW_POWER start at 0, so nothing moves. B stops the robot. START WITH THE LIFT ALL THE WAY DOWN.') + lemHead + 'const float AUTO_SPEED = 0;   // 0 = off. Start with 60.\n' + text(LEM_SET) + '\n' + text(ARM_SET) + LEM_INIT.replace('}\n', text(ARM_START) + '}\n') + HELPERS + `
// ----- The robot drives itself -----
void autonomous() {
    if (AUTO_SPEED == 0) return;
    chassis.setPose(0, 0, 0);
    chassis.moveToPoint(0, 12, 3000, {.maxSpeed = AUTO_SPEED});   // example: go forward 12 inches
    chassis.waitUntilDone();
    // Your own moves go here. Add ONE, test it, then add the next.
}
` + RUNNER.replace('STOPMORE', '    liftMotors.brake();\n    claw.brake();\n').replace('    liftMotors.brake();\n    claw.brake();\n', '    if (LIFT_POWER > 0) liftMotors.brake();\n    if (CLAW_POWER > 0) claw.brake();\n') + `
void opcontrol() {
    stopAll();
    while (true) {
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_B)) stopAll();
        if (controller.get_digital_new_press(pros::E_CONTROLLER_DIGITAL_X)) run(autonomous);
${POSE}        pros::screen::print(pros::E_TEXT_MEDIUM, 3, "X = run autonomous   B = STOP   %s", busy ? "moving" : "ready ");
        pros::delay(20);
    }
}
`;
// Every public LemLib 0.5.6 driving command: [group, name, what it does, one real line, when]
const LEM = [
  ['Drive with sticks', 'tank', 'Left stick moves the left side. Right stick moves the right side.', 'chassis.tank(leftY, rightY);', 'now'],
  ['Drive with sticks', 'arcade', 'One number for forward, one for turning.', 'chassis.arcade(forward, turn);', 'now'],
  ['Drive with sticks', 'curvature', 'Like arcade, but it steers like a car: the faster you go, the wider the turn.', 'chassis.curvature(forward, turn);', 'extra'],
  ['Drive with sticks', 'ExpoDriveCurve', 'Makes small stick pushes gentler. You make two and add them to the end of the chassis line.', 'lemlib::ExpoDriveCurve gentle(3, 10, 1.02);', 'extra'],
  ['Know where you are', 'calibrate', 'Gets the sensors ready. Put it in initialize. Keep the robot still.', 'chassis.calibrate();', 'now'],
  ['Know where you are', 'setPose', 'Tells the robot where it starts: x, y and which way it looks.', 'chassis.setPose(0, 0, 0);', 'auto'],
  ['Know where you are', 'getPose', 'Asks the robot where it thinks it is.', 'lemlib::Pose spot = chassis.getPose();', 'auto'],
  ['Know where you are', 'resetLocalPosition', 'Makes this spot x 0, y 0, but keeps the angle.', 'chassis.resetLocalPosition();', 'extra'],
  ['Know where you are', 'TrackingWheel', 'A small extra wheel with a sensor that measures how far you went. Better than counting motor turns.', 'lemlib::TrackingWheel upright(&spin, lemlib::Omniwheel::NEW_2, -2.5);', 'extra'],
  ['Know where you are', 'OdomSensors', 'The list of position sensors: two up-and-down wheels, two sideways wheels, one Inertial Sensor.', 'lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, &inertial);', 'auto'],
  ['Go somewhere', 'moveToPoint', 'Drives to a spot: x, y, and the most time it may take. 1000 is one second.', 'chassis.moveToPoint(0, 24, 3000);', 'auto'],
  ['Go somewhere', 'moveToPose', 'Drives to a spot and ends up looking the way you asked. It makes a curve.', 'chassis.moveToPose(24, 24, 90, 4000);', 'extra'],
  ['Go somewhere', 'follow', 'Follows a line you drew in a path tool, saved as a file in the static folder.', 'chassis.follow(path_txt, 10, 4000);', 'extra'],
  ['Turn', 'turnToHeading', 'Turns in place to an angle. 0 is up, 90 is right, 180 is down, 270 is left.', 'chassis.turnToHeading(90, 2000);', 'auto'],
  ['Turn', 'turnToPoint', 'Turns in place until it looks at a spot.', 'chassis.turnToPoint(0, 0, 2000);', 'auto'],
  ['Turn', 'swingToHeading', 'Turns with one side stopped, like a door.', 'chassis.swingToHeading(90, lemlib::DriveSide::LEFT, 2000);', 'extra'],
  ['Turn', 'swingToPoint', 'Swings with one side stopped until it looks at a spot.', 'chassis.swingToPoint(0, 0, lemlib::DriveSide::LEFT, 2000);', 'extra'],
  ['Change a move', 'forwards', 'Set it to false to drive there backward.', 'chassis.moveToPoint(0, 0, 3000, {.forwards = false});', 'auto'],
  ['Change a move', 'maxSpeed', 'The top speed, 1 to 127. In the last 7 inches, moveToPoint can still use up to 60.', 'chassis.moveToPoint(0, 24, 3000, {.maxSpeed = 60});', 'auto'],
  ['Change a move', 'minSpeed and earlyExitRange', 'Don\'t stop at the spot. Roll on into the next move. Faster, but less exact.', 'chassis.moveToPoint(0, 24, 3000, {.minSpeed = 50, .earlyExitRange = 4});', 'extra'],
  ['Change a move', 'lead', 'Only for moveToPose: how big the curve is, 0 to 1.', 'chassis.moveToPose(24, 24, 90, 4000, {.lead = 0.4});', 'extra'],
  ['Change a move', 'direction', 'Pick which way to turn.', 'chassis.turnToHeading(90, 2000, {.direction = lemlib::AngularDirection::CCW_COUNTERCLOCKWISE});', 'extra'],
  ['Wait and stop', 'waitUntilDone', 'Waits here until the move is finished. Without it, the lift starts while the robot is still driving.', 'chassis.waitUntilDone();', 'auto'],
  ['Wait and stop', 'waitUntil', 'Waits until the robot has gone this many inches (or degrees, in a turn).', 'chassis.waitUntil(10);', 'extra'],
  ['Wait and stop', 'isInMotion', 'Is a move running? Answers yes or no.', 'bool moving = chassis.isInMotion();', 'extra'],
  ['Wait and stop', 'cancelMotion', 'Stops this move.', 'chassis.cancelMotion();', 'extra'],
  ['Wait and stop', 'cancelAllMotions', 'Stops this move and the one waiting behind it.', 'chassis.cancelAllMotions();', 'extra'],
  ['Wait and stop', 'setBrakeMode', 'What the wheels do when stopped: roll (coast), brake or hold.', 'chassis.setBrakeMode(pros::E_MOTOR_BRAKE_BRAKE);', 'extra'],
  ['Set it up', 'Drivetrain', 'Tells LemLib about your motors, track width, wheels and speed.', 'lemlib::Drivetrain drivetrain(&leftMotors, &rightMotors, 12, lemlib::Omniwheel::NEW_4, 200, 2);', 'now'],
  ['Set it up', 'ControllerSettings', 'The tuning numbers for driving and turning.', 'lemlib::ControllerSettings turning(2, 0, 10, 3, 1, 100, 3, 500, 0);', 'auto']];

// One program that tests the Brain, controller, ports, sensors and motors, page by page.
const testFile = () => HEAD('ROBOT TEST', 'Seven test pages. MOTOR_POWER starts at 0, so no motor can move.') + `#include "main.h"

// 0 = motors stay off. For page 6, change this to 30, then load again.
const int MOTOR_POWER = 0;

pros::Controller controller(pros::E_CONTROLLER_MASTER);
const char* NAMES[7] = {"BRAIN", "CONTROLLER", "PORTS", "SENSORS", "ROLL TEST", "ONE MOTOR", "REPORT"};
const pros::controller_digital_e_t BUTTONS[12] = {pros::E_CONTROLLER_DIGITAL_L1, pros::E_CONTROLLER_DIGITAL_L2, pros::E_CONTROLLER_DIGITAL_R1, pros::E_CONTROLLER_DIGITAL_R2,
    pros::E_CONTROLLER_DIGITAL_UP, pros::E_CONTROLLER_DIGITAL_DOWN, pros::E_CONTROLLER_DIGITAL_LEFT, pros::E_CONTROLLER_DIGITAL_RIGHT,
    pros::E_CONTROLLER_DIGITAL_X, pros::E_CONTROLLER_DIGITAL_B, pros::E_CONTROLLER_DIGITAL_Y, pros::E_CONTROLLER_DIGITAL_A};
const char* BUTTON_NAMES[12] = {"L1", "L2", "R1", "R2", "Up", "Down", "Left", "Right", "X", "B", "Y", "A"};
const pros::controller_analog_e_t STICKS[4] = {pros::E_CONTROLLER_ANALOG_LEFT_Y, pros::E_CONTROLLER_ANALOG_LEFT_X, pros::E_CONTROLLER_ANALOG_RIGHT_Y, pros::E_CONTROLLER_ANALOG_RIGHT_X};
const char* STICK_NAMES[4][2] = {{"LEFT stick UP", "LEFT stick DOWN"}, {"LEFT stick to the RIGHT", "LEFT stick to the LEFT"}, {"RIGHT stick UP", "RIGHT stick DOWN"}, {"RIGHT stick to the RIGHT", "RIGHT stick to the LEFT"}};

int page = 0;                       // which test is on the screen, 0 to 6
bool pressed[12], pushed[4][2];     // what was tried on the controller
double startAt[22];                 // roll test: where each motor started
int rolled[22];                     // roll test: how far it turned when rolled forward
bool turning = false, zero = true;  // roll test: step 2? start counting again?
std::string leftSide, rightSide;    // roll test: the answer
bool motorWorked[22];               // one-motor test: which motors turned
int chosen = 0, running = 0, runTime = 0, stopTime = 1000;

// ----- Small helpers -----
void line(int row, const char* words, ...) {            // write one line and wipe the rest of it
    char text[100];
    va_list list;
    va_start(list, words);
    vsnprintf(text, sizeof text, words, list);
    va_end(list);
    pros::screen::print(pros::E_TEXT_MEDIUM, row, "%-46.46s", text);
}
bool isMotor(int port) { return pros::Device::get_plugged_type(port) == pros::DeviceType::motor; }
bool linked() { return controller.is_connected() == 1; }
bool held(pros::controller_digital_e_t b) { return linked() && controller.get_digital(b) == 1; }
bool tapped(pros::controller_digital_e_t b) { return linked() && controller.get_digital_new_press(b) == 1; }
const char* kind(pros::DeviceType t) {
    switch (t) {
        case pros::DeviceType::motor: return "motor";
        case pros::DeviceType::imu: return "inertial sensor";
        case pros::DeviceType::rotation: return "rotation sensor";
        case pros::DeviceType::distance: return "distance sensor";
        case pros::DeviceType::optical: return "optical sensor";
        case pros::DeviceType::gps: return "GPS sensor";
        case pros::DeviceType::vision: return "vision sensor";
        case pros::DeviceType::aivision: return "AI vision sensor";
        case pros::DeviceType::radio: return "radio";
        case pros::DeviceType::adi: return "3-wire expander";
        default: return "something else";
    }
}
void stopMotor() { if (running) pros::c::motor_move(running, 0); running = 0; }

// ----- Page 1: the Brain -----
void brainPage() {
    double battery = pros::battery::get_capacity();
    line(2, "Robot battery: %d%%   %s", (int)battery, battery < 50 ? "CHARGE IT" : "OK");
    line(3, "Controller: %s", linked() ? "connected   OK" : "NOT CONNECTED");
    line(5, "You can read this, so your code is running!");
    line(7, "Next page: tap the RIGHT half of this screen.");
    line(8, "Page back: tap the LEFT half.");
}
// ----- Page 2: the controller -----
void controllerPage() {
    if (!linked()) return line(2, "NOT CONNECTED. Turn the controller on.");
    std::string left; int count = 0;
    for (int i = 0; i < 12; i++) {
        if (held(BUTTONS[i])) pressed[i] = true;
        if (pressed[i]) count++; else left += std::string(BUTTON_NAMES[i]) + " ";
    }
    std::string push; int n[4];
    for (int i = 0; i < 4; i++) {
        n[i] = controller.get_analog(STICKS[i]);
        if (n[i] > 100) pushed[i][0] = true;
        if (n[i] < -100) pushed[i][1] = true;
        for (int k = 0; k < 2; k++) if (!pushed[i][k] && push.empty()) push = STICK_NAMES[i][k];
    }
    line(2, "Press every button. Push both sticks all ways.");
    line(4, "Left stick   up/down %4d   sideways %4d", n[0], n[1]);
    line(5, "Right stick  up/down %4d   sideways %4d", n[2], n[3]);
    line(7, "Buttons: %d of 12", count);
    line(8, "%s", left.empty() ? "All buttons OK" : left.c_str());
    line(9, "%s", push.empty() ? "Both sticks OK" : ("Now push the " + push).c_str());
    if (left.empty() && push.empty()) line(10, "CONTROLLER OK. Tap the screen for page 3.");
}
// ----- Page 3: what is plugged in -----
void portsPage() {
    int count = 0;
    std::string row[8];
    for (int port = 1; port <= 21; port++) {
        auto type = pros::Device::get_plugged_type(port);
        if (type == pros::DeviceType::none) continue;
        char text[40];
        if (type == pros::DeviceType::motor) {
            int heat = pros::c::motor_get_temperature(port);
            snprintf(text, sizeof text, "%2d motor %s", port, heat >= 55 ? "HOT" : "OK");
        } else snprintf(text, sizeof text, "%2d %s", port, kind(type));
        char padded[40];
        snprintf(padded, sizeof padded, "%-23s", text);
        if (count < 16) row[count % 8] += padded;
        count++;
    }
    line(2, "%d things plugged in. Port number, then name:", count);
    for (int i = 0; i < 8; i++) line(3 + i, "%s", row[i].c_str());
    line(11, "Missing one? Push its cable in. It clicks.");
}
// ----- Page 4: live sensor numbers -----
void sensorsPage() {
    int row = 4;
    bool again = tapped(pros::E_CONTROLLER_DIGITAL_A);
    for (int port = 1; port <= 21 && row <= 9; port++) {
        auto type = pros::Device::get_plugged_type(port);
        if (type == pros::DeviceType::imu) {
            static bool ready[22];
            if (!ready[port] || again) { ready[port] = true; pros::c::imu_reset(port); }
            double angle = pros::c::imu_get_heading(port);
            if (std::isfinite(angle)) line(row++, "%2d inertial: angle %3d", port, (int)std::lround(angle) % 360);
            else line(row++, "%2d inertial: getting ready, KEEP STILL", port);
        }
        else if (type == pros::DeviceType::rotation) line(row++, "%2d rotation: %d degrees", port, (int)(pros::c::rotation_get_position(port) / 100));
        else if (type == pros::DeviceType::distance) { int mm = pros::c::distance_get(port); if (mm < 9000) line(row++, "%2d distance: %d inches", port, (int)(mm / 25.4)); else line(row++, "%2d distance: sees nothing", port); }
        else if (type == pros::DeviceType::optical) line(row++, "%2d optical: color number %d", port, (int)pros::c::optical_get_hue(port));
        else if (type == pros::DeviceType::gps) line(row++, "%2d GPS: angle %d", port, (int)pros::c::gps_get_heading(port));
        else if (type != pros::DeviceType::none && type != pros::DeviceType::motor && type != pros::DeviceType::radio) line(row++, "%2d %s: found", port, kind(type));
    }
    line(2, row == 4 ? "No sensors found. That is fine for driving." : "Move the robot or your hand. Numbers change.");
    line(11, row == 4 ? "Have one? Plug it into an empty port." : "A = start the inertial sensor again");
    while (row <= 10) line(row++, "%s", "");
}
// ----- Page 5: the Robot Checker. It finds the minus signs -----
void rollPage() {
    if (tapped(pros::E_CONTROLLER_DIGITAL_A)) { turning = false; zero = true; }
    if (tapped(pros::E_CONTROLLER_DIGITAL_B)) { turning = true; zero = true; }
    line(1, "%s", turning ? "STEP 2: TURN RIGHT by hand" : "STEP 1: ROLL FORWARD by hand");
    line(2, "A = start over     B = step 2");
    leftSide = rightSide = "";
    int row = 3;
    for (int port = 1; port <= 21; port++) {
        if (!isMotor(port)) continue;
        pros::c::motor_set_encoder_units(port, pros::E_MOTOR_ENCODER_DEGREES);
        double now = pros::c::motor_get_position(port);
        if (zero) startAt[port] = now;
        int turned = now - startAt[port];
        if (!turning) rolled[port] = turned;
        bool minus = rolled[port] < -30, moved = minus || rolled[port] > 30;
        std::string type = (minus ? "-" : "") + std::to_string(port);
        if (row <= 9) line(row++, "Port %2d  %6d  %s", port, turned, moved ? ("type " + type).c_str() : "did not turn");
        if (turning && moved && abs(turned) > 30) {
            std::string& side = ((turned > 0) != minus) ? leftSide : rightSide;
            side += (side.empty() ? "" : ", ") + type;
        }
        printf("C %d %d %d\\n", port, turned, rolled[port]);
    }
    while (row <= 9) line(row++, "%s", "");
    line(10, "leftMotors({ %s })", leftSide.c_str());
    line(11, "rightMotors({ %s })", rightSide.c_str());
    zero = false;
}
// ----- Page 6: run one motor, slowly, only while A or Y is held -----
void motorPage() {
    std::vector<int> list;
    for (int port = 1; port <= 21; port++) if (isMotor(port)) list.push_back(port);
    if (list.empty()) { stopMotor(); return line(2, "No motors found. Look at page 3."); }
    if (MOTOR_POWER == 0) {
        line(2, "Motors are OFF. That is on purpose.");
        line(4, "To use this page, with an adult:");
        line(5, "1. Wheels in the air. Lift down. Hands away.");
        line(6, "2. In the code: MOTOR_POWER = 30");
        line(7, "3. Save and load again.");
        return;
    }
    if (tapped(pros::E_CONTROLLER_DIGITAL_UP)) chosen++;
    if (tapped(pros::E_CONTROLLER_DIGITAL_DOWN)) chosen--;
    chosen = (chosen + (int)list.size()) % (int)list.size();
    int port = list[chosen];
    if (running && running != port) stopMotor();
    int way = held(pros::E_CONTROLLER_DIGITAL_A) ? 1 : held(pros::E_CONTROLLER_DIGITAL_Y) ? -1 : 0;
    runTime = way ? runTime + 50 : 0;
    if (way && runTime <= stopTime) { pros::c::motor_move(port, way * std::min(MOTOR_POWER, 40)); running = port; }
    else stopMotor();                                   // let go, or 1 second is over
    int speed = pros::c::motor_get_actual_velocity(port);
    if (running && abs(speed) > 5) motorWorked[port] = true;
    line(2, "Up or Down = pick a motor");
    line(3, "Hold A = turn     Hold Y = turn the other way");
    line(5, "PORT %d    speed %d", port, speed);
    line(6, "%s", !running ? (way ? "1 second is over. Let go." : "Stopped") : abs(speed) > 5 ? "It turns. OK" : "Pushing...");
    line(8, "%s", motorWorked[port] ? "This motor works." : "Not tested yet, or it did not turn.");
    line(10, "It stops when you let go, and after 1 second.");
}
// ----- Page 7: the report -----
void reportPage() {
    int buttons = 0, sticks = 0, found = 0, worked = 0, sensors = 0;
    for (bool b : pressed) buttons += b;
    for (auto& s : pushed) sticks += s[0] + s[1];
    for (int port = 1; port <= 21; port++) {
        auto type = pros::Device::get_plugged_type(port);
        if (type == pros::DeviceType::motor) { found++; worked += motorWorked[port]; }
        else if (type != pros::DeviceType::none && type != pros::DeviceType::radio) sensors++;
    }
    double battery = pros::battery::get_capacity();
    line(2, "%s  Battery %d%%", battery >= 50 ? "OK " : "FIX", (int)battery);
    line(3, "%s  Controller connected", linked() ? "OK " : "FIX");
    line(4, "%s  Buttons %d of 12, sticks %d of 8", buttons == 12 && sticks == 8 ? "OK " : "DO ", buttons, sticks);
    line(5, "%s  Motors found: %d", found >= 4 ? "OK " : "FIX", found);
    if (MOTOR_POWER == 0) line(6, "     Motors tested: later, MOTOR_POWER is 0");
    else line(6, "%s  Motors tested: %d of %d", found && worked == found ? "OK " : "DO ", worked, found);
    line(7, "     Sensors found: %d", sensors);
    line(8, "%s  Roll test", !leftSide.empty() && !rightSide.empty() ? "OK " : "DO ");
    line(9, "     leftMotors({ %s })", leftSide.c_str());
    line(10, "     rightMotors({ %s })", rightSide.c_str());
    line(11, "Take a photo of this page.");
}

// ----- This part runs when you press Run -----
void opcontrol() {
    void (*pages[7])() = {brainPage, controllerPage, portsPage, sensorsPage, rollPage, motorPage, reportPage};
    int taps = pros::screen::touch_status().press_count;
    while (true) {
        auto touch = pros::screen::touch_status();
        if (touch.press_count != taps) {                // the screen was tapped: change the page
            taps = touch.press_count;
            stopMotor();
            page = (page + (touch.x >= 240 ? 1 : 6)) % 7;
            for (int row = 0; row <= 11; row++) line(row, "%s", "");
            for (auto b : BUTTONS) controller.get_digital_new_press(b);   // forget old presses
        }
        line(0, "PAGE %d of 7: %s", page + 1, NAMES[page]);
        pages[page]();
        pros::delay(50);
    }
}
`;

// Small changes to try after the robot drives. [title, what it does, code, where it goes]
const UPGRADES = [
  ['A slow button', 'Hold R1 to drive at half speed. Great for careful moves.', '        if (controller.get_digital(pros::E_CONTROLLER_DIGITAL_R1)) {\n            leftY = leftY / 2;\n            rightY = rightY / 2;\n        }', 'Put it right after the two lines that read the sticks. In Arcade, use forward and turn in place of leftY and rightY. In the whole-robot program R1 closes the claw, so use a different button, like B.'],
  ['Stop faster', 'Normally motors roll to a stop. This makes them brake when you let go.', '    leftMotors.set_brake_mode_all(pros::MotorBrake::brake);\n    rightMotors.set_brake_mode_all(pros::MotorBrake::brake);', 'Put it just above while (true), so it runs once.'],
  ['Gentler sticks', 'Tiny pushes count as 0, so the robot does not creep.', '        if (abs(leftY) < 8) leftY = 0;\n        if (abs(rightY) < 8) rightY = 0;', 'Put it right after the two lines that read the sticks.']];
// [word, what it means]
const WORDS = [['Brain', 'The box with the screen. It runs your code.'], ['Port', 'A numbered socket on the Brain. A motor cable plugs in here.'], ['Code', 'A list of instructions. The Brain reads it from top to bottom.'], ['Build', 'Turning your code into something the Brain can run. It also finds typing mistakes.'], ['Upload', 'Sending the program from the computer to the Brain.'], ['Slot', 'A parking spot for one program on the Brain. There are 8.'], ['Variable', 'A box with a name that holds a number, like leftY.'], ['Minus sign', 'In front of a port, it means "spin this motor the other way".'], ['Motor group', 'Motors that work as one team.'], ['Loop', 'Code that repeats. Your robot reads the sticks about 50 times a second.'], ['PROS', 'The tools that let C++ code run on a V5 Brain.'], ['LemLib', 'Extra code made by other VEX fans that helps a robot drive well.']];
const WORDS6 = [['Autonomous', 'The robot drives by itself. Nobody touches the controller.'], ['Skills run', 'Your robot alone on the field for 60 seconds. One kind is driven, one kind is autonomous.'], ['x and y', 'Two numbers that say where a spot is. x is right and left. y is up and down on the map.'], ['Heading', 'Which way the robot looks. 0 is up, 90 is right.'], ['Inertial Sensor', 'A small sensor that feels turning.'], ['Tuning', 'Changing the numbers a little until a move is exact.'], ['Toggle', 'A colored bar on each wall. Yellow pins near it only count when it shows the right color.'], ['Spool', 'The part the lift string winds on.']];
// Real screens of the Robot Test program, saved while it ran on a pretend Brain.
const SCREENS = {
 "brain": "PAGE 1 of 7: BRAIN\n\nRobot battery: 87%   OK\nController: connected   OK\n\nYou can read this, so your code is running!\n\nNext page: tap the RIGHT half of this screen.\nPage back: tap the LEFT half.",
 "brainbad": "PAGE 1 of 7: BRAIN\n\nRobot battery: 22%   CHARGE IT\nController: NOT CONNECTED\n\nYou can read this, so your code is running!\n\nNext page: tap the RIGHT half of this screen.\nPage back: tap the LEFT half.",
 "pad0": "PAGE 2 of 7: CONTROLLER\n\nPress every button. Push both sticks all ways.\n\nLeft stick   up/down    0   sideways    0\nRight stick  up/down    0   sideways    0\n\nButtons: 0 of 12\nL1 L2 R1 R2 Up Down Left Right X B Y A\nNow push the LEFT stick UP",
 "pad1": "PAGE 2 of 7: CONTROLLER\n\nPress every button. Push both sticks all ways.\n\nLeft stick   up/down    0   sideways    0\nRight stick  up/down    0   sideways    0\n\nButtons: 12 of 12\nAll buttons OK\nBoth sticks OK\nCONTROLLER OK. Tap the screen for page 3.",
 "ports": "PAGE 3 of 7: PORTS\n\n8 things plugged in. Port number, then name:\n 7 motor OK\n 8 motor OK\n 9 motor OK\n10 motor OK\n17 motor OK\n18 motor OK\n19 motor OK\n21 radio\nMissing one? Push its cable in. It clicks.",
 "sens0": "PAGE 4 of 7: SENSORS\n\nNo sensors found. That is fine for driving.\n\n\n\n\n\n\n\n\nHave one? Plug it into an empty port.",
 "sens1": "PAGE 4 of 7: SENSORS\n\nMove the robot or your hand. Numbers change.\n\n 2 rotation: 45 degrees\n 3 distance: 12 inches\n 4 optical: color number 52\n20 inertial: angle  90\n\n\n\nA = start the inertial sensor again",
 "roll0": "PAGE 5 of 7: ROLL TEST\nSTEP 1: ROLL FORWARD by hand\nA = start over     B = step 2\nPort  7       0  did not turn\nPort  8       0  did not turn\nPort  9       0  did not turn\nPort 10       0  did not turn\nPort 17       0  did not turn\nPort 18       0  did not turn\nPort 19       0  did not turn\nleftMotors({  })\nrightMotors({  })",
 "roll1": "PAGE 5 of 7: ROLL TEST\nSTEP 1: ROLL FORWARD by hand\nA = start over     B = step 2\nPort  7       0  did not turn\nPort  8       0  did not turn\nPort  9    -405  type -9\nPort 10     405  type 10\nPort 17       0  did not turn\nPort 18     405  type 18\nPort 19    -405  type -19\nleftMotors({  })\nrightMotors({  })",
 "roll2": "PAGE 5 of 7: ROLL TEST\nSTEP 2: TURN RIGHT by hand\nA = start over     B = step 2\nPort  7       0  did not turn\nPort  8       0  did not turn\nPort  9    -270  type -9\nPort 10     270  type 10\nPort 17       0  did not turn\nPort 18    -270  type 18\nPort 19     270  type -19\nleftMotors({ -9, 10 })\nrightMotors({ 18, -19 })",
 "motor0": "PAGE 6 of 7: ONE MOTOR\n\nMotors are OFF. That is on purpose.\n\nTo use this page, with an adult:\n1. Wheels in the air. Lift down. Hands away.\n2. In the code: MOTOR_POWER = 30\n3. Save and load again.",
 "rep0": "PAGE 7 of 7: REPORT\n\nOK   Battery 87%\nOK   Controller connected\nOK   Buttons 12 of 12, sticks 8 of 8\nOK   Motors found: 7\n     Motors tested: later, MOTOR_POWER is 0\n     Sensors found: 1\nOK   Roll test\n     leftMotors({ -9, 10 })\n     rightMotors({ 18, -19 })\nTake a photo of this page.",
 "motor1": "PAGE 6 of 7: ONE MOTOR\n\nUp or Down = pick a motor\nHold A = turn     Hold Y = turn the other way\n\nPORT 7    speed 45\nIt turns. OK\n\nThis motor works.\n\nIt stops when you let go, and after 1 second.",
 "rep1": "PAGE 7 of 7: REPORT\n\nOK   Battery 87%\nOK   Controller connected\nOK   Buttons 12 of 12, sticks 8 of 8\nOK   Motors found: 7\nOK   Motors tested: 7 of 7\n     Sensors found: 1\nOK   Roll test\n     leftMotors({ -9, 10 })\n     rightMotors({ 18, -19 })\nTake a photo of this page."
};
if (typeof module !== 'undefined') module.exports = { SCREENS, testFile, doctorFile, whereFile, tuneFile, autoFile, LEM, fullFile, liveFile, program, checkerFile, driveFile, UPGRADES, CHECKER };
