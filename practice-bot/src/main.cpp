// ROBOT TEST
// PRACTICE SAMPLE from Gautamverse drive lab. Made with help from AI (Claude), PROS and LemLib examples.
// Seven test pages. MOTOR_POWER starts at 0, so no motor can move.
// Change it for your robot, test it, understand it, and credit it. Do not hand it in as your own work.
#include "main.h"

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
        printf("C %d %d %d\n", port, turned, rolled[port]);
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
