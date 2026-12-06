# Program structure: how strong products present a run of challenges

Short notes for the Signal Room training week (6 Dec 2026). Facts marked "(src)" were confirmed in the linked source; the rest is from playing or using the product and is marked "(obs)".

## Patterns

**Duolingo path.** One linear path of lessons grouped into units; each unit opens with a banner (unit number, theme, guidebook) (src). The current lesson is the largest, coloured node with a "Start" bubble and a jump-to-current button; done nodes turn gold, later ones grey (obs). Lesson to unit to section keeps every list short (src).
*Take:* one "next" item is unmistakable, and a day banner marks the boundary.

**TryHackMe / HTB Academy.** Path to module to room (THM) or module to section (HTB) (src). HTB module cards show difficulty, section count, type and a completion percentage; interactive sections carry an icon (src). Progress is counted, not felt: "x% complete" on each card (src).
*Take:* every card gives the same small set of metadata (role, minutes, what you practise), and the counts are honest.

**Immersive Labs.** Progress per collection is labs done over labs in it; filters are not started, in progress and completed (src). Each lab states its objectives up front (src).
*Take:* there are three states, and "You will practise…" is stated before the start, not after.

**Celeste chapter select.** One chapter at a time, shown as a large card; the screen shows what you have collected in that chapter (src). Unvisited chapters stay visible but quiet (obs).
*Take:* the next item is a large hero card, and the rest of the run is a calm list.

**Into the Breach.** Islands are unlocked one at a time and can then be played in any order (src). Each island names its threat and its regions; a secured island reads as done at a glance (obs).
*Take:* every lesson stays open for replay and trainers can jump in anywhere, but the order is still shown.

**Papers, Please.** Each day starts on a dated title card and ends on a plain ledger of the day's results; the designer kept the end-of-day screen deliberately simple (src). The next day begins from that screen in one action (obs).
*Take:* the day is the unit of time, the end screen shows what happened, and one button starts the next day.

**Hades.** There is no game-over screen; death returns you to the hub, which reacts to what just happened, so the next run is one step away (src).
*Take:* an end screen is a hand-off, never a dead end.

## Rules this produced
1. One hero "Up next" card with its kicker (Day 2 · Lesson 3), plain threat, role, minutes, "You will practise…" and one Start button.
2. The week below has four day blocks. Each block has a theme and a done count; lessons inside show a tick when done.
3. No locks. The order is the recommendation, and every lesson can be replayed.
4. Progress reads as one line, "3 of 7 lessons · Day 2", plus a segmented bar grouped by day.
5. Every end screen offers "Next: Day X · Lesson Y — title" first and "Back to the program" second; after the last lesson, a "Training week complete" card.
6. Lab lessons open on a short brief, not a builder. The builder sits behind "Change the scenario".

## Sources
- Duolingo, new home screen design: https://blog.duolingo.com/new-duolingo-home-screen-design/
- Duolingo, intermediate mini-units: https://blog.duolingo.com/intermediate-mini-units
- TryHackMe help, creating learning paths: https://help.tryhackme.com/en/articles/6498332-creating-learning-paths
- HTB Academy, modules and paths: https://help.hackthebox.com/en/articles/5297528-academy-modules-paths
- Immersive Labs support (collection progress): https://support.immersivelabs.com/hc/en-us/articles/12890420043793
- Celeste strawberry checklist on chapter select: https://trophieshunter.com/games/celeste-pc-xbox/achievements/impress-your-friends
- Into the Breach islands: https://intothebreach.fandom.com/wiki/Islands
- Papers, Please (end-of-day screen kept simple): https://en.wikipedia.org/wiki/Papers,_Please
- Game Developer, designing Papers, Please: https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-
- Hades death as narrative: https://saschb2b.github.io/game-mechanics/games/hades/death-as-narrative
