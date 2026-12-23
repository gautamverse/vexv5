# Gautamverse drive lab

A learning project for a student who is new to VEX V5 robot coding. It teaches driving, motors, a lift, a claw and simple autonomous, using [PROS](https://pros.cs.purdue.edu/) and [LemLib](https://github.com/LemLib/LemLib).

> [!IMPORTANT]
> **This repo is for learning only. It is not competition code.**
> The student uses it to learn and practice. 

## Who did what

| Part | Who |
|---|---|
| The robot | Designed and built by the student |
| This lab, its guides and sample programs |
| Competition code and strategy | The student's own work. Not in this repo |
| PROS and LemLib | Made by their own teams (see [Licenses](#licenses)) |

## How we use it

- Read a sample, change it, and see what happens.
- Close it, then write your own version.
- Only use code you can explain in your own words.
- Don't copy these programs into a competition robot.
- Take the Robot Doctor out before a competition.

Using this for your own team? Read the current game manual and the RECF Student-Centered Policy first, and ask your coach.

## New to code?

Open `learn.html`. It has 32 short lessons that need no robot:

1. **Guess** what the code will do.
2. **Run it**, one line at a time. Numbers show up in boxes, and a pretend robot moves.
3. **Change it** to finish a small task.

Lessons 1 to 16 teach C++ basics, 17 to 23 teach robot code, and 24 to 32 teach LemLib. A second part explains every line and word of the practice programs and has a quiz.

## Start here

1. Press the green **Code** button, then **Download ZIP**. Unzip it.
2. Open `index.html` in Chrome or Edge.
3. Follow the seven big buttons at the top.

You can do the first part with no robot.

## Test a real robot

Do this with an adult. Print [TEST-DAY.pdf](TEST-DAY.pdf) and follow it from the top.

1. Open the `practice-bot` folder in VS Code with the PROS extension.
2. Check that slot 8 on the Brain is empty. Loading replaces what is there.
3. Open the PROS **Integrated Terminal** and run:

   ```bash
   pros mu --slot 8 --after none
   ```

**Stay safe:** lift all the way down, battery unplugged before touching cables or gears, and wheels off the ground for the first powered test. Motor power starts at 0 in the programs that can move the robot.

## What's inside

| File or folder | What it is |
|---|---|
| [index.html](index.html) | The lab: simulator, step-by-step guides and practice field |
| [learn.html](learn.html) | Learn C++ and LemLib, one small step at a time |
| [live.html](live.html) | Robot Doctor: looks for robot problems over USB |
| [practice-bot](practice-bot) | A ready PROS project with the Robot Test inside |
| [sample-code](sample-code) | Thirteen practice programs |
| [TEST-DAY.pdf](TEST-DAY.pdf) | Printable test steps |
| [START-HERE.txt](START-HERE.txt) | A short guide for the student |
| [PARENTS.txt](PARENTS.txt) | A page for parents and coaches |
| [tests](tests) | How the lab was checked, and the results |

## Good to know

- Everything here was tested in simulation. It has not been checked on a real robot yet.
- Port numbers and minus signs are examples. Use your own.
- Game rules can change. The current official manual is always right, not this lab.
- This is not an official VEX, RECF, PROS or LemLib project.

## Licenses

PROS and LemLib belong to their makers and keep their own licenses: [LemLib](LemLib-LICENSE.txt) and [PROS](practice-bot/PROS-LICENSE.txt). The MIT license that GitHub shows for this repo is LemLib's.
