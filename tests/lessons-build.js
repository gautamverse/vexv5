// Writes every lesson answer (and every starting code that has no mistake) as a real main.cpp, one folder of files. Run: node lessons-build.js <folder>
const fs = require('fs'), path = require('path'), { LESSONS } = require('../lessons.js'), out = process.argv[2];
const G = { controller: 'pros::Controller controller(pros::E_CONTROLLER_MASTER);', leftMotors: 'pros::MotorGroup leftMotors({-9, 10}, pros::MotorGearset::green);', rightMotors: 'pros::MotorGroup rightMotors({18, -19}, pros::MotorGearset::green);', liftMotors: 'pros::MotorGroup liftMotors({7, -8}, pros::MotorGearset::green);', claw: 'pros::Motor claw(17, pros::MotorGearset::green);' };
const CH = 'lemlib::Drivetrain drivetrain0(&leftMotors, &rightMotors, 12, lemlib::Omniwheel::NEW_4, 200, 2);\nlemlib::ControllerSettings set0(10, 0, 3, 3, 1, 100, 3, 500, 20);\nlemlib::OdomSensors sens0(nullptr, nullptr, nullptr, nullptr, nullptr);\nlemlib::Chassis chassis(drivetrain0, set0, set0, sens0);\n';
function full(src, host) {
  const f = /\bopcontrol\s*\(/.test(src), top = Object.keys(G).filter(k => !new RegExp('pros::\\w+ ' + k + '\\(').test(src)).map(k => G[k]).join('\n') + '\n' + (/lemlib::Chassis chassis/.test(src) || !/chassis/.test(src) ? '' : CH);
  // #line keeps the line numbers of the lesson
  let s = (host ? '#include "main.h"\n' : '#include "main.h"\n#include "lemlib/api.hpp"\n') + (/^pros::MotorGroup/m.test(src) && !f ? '' : '') + top + '\n' + (f ? src.replace(/^#include.*$/gm, '') : 'void opcontrol() {\n' + src + '\n}') + '\n';
  for (const n of ['initialize', 'autonomous']) if (!new RegExp('void ' + n + '\\(').test(s)) s += `void ${n}() {}\n`; return s;
}
if (out) { fs.mkdirSync(out, { recursive: true }); LESSONS.forEach((l, i) => { const n = String(i + 1).padStart(2, '0'); fs.writeFileSync(path.join(out, n + '-answer.cpp'), full(l.ans)); fs.writeFileSync(path.join(out, n + '-start.cpp'), full(l.code)) }) }
module.exports = { full };
