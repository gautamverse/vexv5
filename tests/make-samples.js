// Writes the sample files from code.js. Run: node make-samples.js
const c = require('../code.js'), fs = require('fs'), p = require('path').join(__dirname, '../sample-code/');
fs.mkdirSync(p, { recursive: true });
const F = { '0-robot-test.cpp': c.testFile(), '1-robot-checker.cpp': c.checkerFile(), '2-tank-motors.cpp': c.driveFile(1, 'tank'), '3-arcade-motors.cpp': c.driveFile(1, 'arcade'), '4-tank-lemlib.cpp': c.driveFile(2, 'tank'), '5-arcade-lemlib.cpp': c.driveFile(2, 'arcade'), '6-tank-live-view.cpp': c.liveFile(), '7-whole-robot-tank.cpp': c.fullFile('tank'), '8-whole-robot-arcade.cpp': c.fullFile('arcade'), '9-robot-doctor.cpp': c.doctorFile(), '10-where-am-i.cpp': c.whereFile(), '11-tune-my-moves.cpp': c.tuneFile(), '12-autonomous-practice.cpp': c.autoFile() };
for (const f in F) fs.writeFileSync(p + f, F[f]);
fs.writeFileSync(require('path').join(__dirname, '../practice-bot/src/main.cpp'), c.testFile()); // the ready-made project starts with Robot Test
