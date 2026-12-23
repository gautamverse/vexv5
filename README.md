# Gautamverse drive lab

A beginner's lab for learning to code a VEX V5 robot with PROS and LemLib.

## Start here

1. Press the green **Code** button, then **Download ZIP**. Unzip it.
2. Open `index.html` in Chrome or Edge.
3. Follow the seven big buttons at the top.

Testing the real robot? Print `TEST-DAY.pdf` and do it with an adult.

## What's inside

| File or folder | What it is |
|---|---|
| `index.html` | The lab: simulator, step-by-step guides, practice field |
| `live.html` | Robot Doctor: finds robot problems over USB |
| `practice-bot` | A ready PROS project with the Robot Test inside |
| `sample-code` | Thirteen practice programs |
| `TEST-DAY.pdf` | Printable test steps |
| `tests` | How everything was checked, and the results |

## Load the Robot Test

Open the `practice-bot` folder in VS Code, open the PROS Integrated Terminal, and run:

    pros mu --slot 8 --after none

Slot 8 must be empty, or yours to replace.

## Good to know

- Tested in simulation only, not on a real robot yet.
- Port numbers and minus signs are examples. Use your own.
- This lab and its sample code were made with help from AI (Claude). They are for learning. Competition code should be the student's own work.
- PROS and LemLib belong to their makers. Their licenses are in `practice-bot`.
