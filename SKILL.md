---
name: in-this-town
description: Turn one sentence ("In this town, everyone ...") into a finished vertical "In This Town" story Short with blocky Roblox-style characters. Writes the story, builds the town, the characters, the camera and the captions in code, and renders a 1080x1920 60 fps video. No Blender, no Roblox Studio, no AI video generator. Use for "make an in this town short", "in this town, ...", "roblox story short", "blocky story animation".
---

# in-this-town

One sentence in, one finished Short out. The user brings the rule of the town. You write the story,
stage every shot, check your own frames and render. Do not ask the user to approve each step: make the
whole Short, then show it. Run everything from this folder. Note the start time, the user will ask how
long it took.

These are our own blocky characters drawn in code. Say "Roblox-style". Never use Roblox logos, models
or game footage.

## Setup (once)

`./setup.sh` installs Node packages, ffmpeg and whisper.cpp and downloads one small speech model
(148 MB). If `node_modules` exists, skip it. If the speech model is missing when the voice step runs,
`words.mjs` downloads it by itself. Frames are drawn on the graphics card. On a machine
without one, set `TOWN_GL=swangle` before the commands (much slower).

## The run

Work in `stories/<short-name>/`. The only file you write is `story.json`. `stories/one-word/story.json`
is a complete working example: read it before you write your own.

1. **Write the story** (95 to 130 words, 35 to 50 seconds). Shape below. Split it into 12 to 20 shots,
   one sentence or phrase per shot: that is the `say` of each shot.
2. **Write `story.json`**: cast, then every shot (who is where, what they do, where the camera is).
3. `node scripts/words.mjs stories/<name>` gives every word a time (estimated until there is a voice)
   and prints how long each shot lasts.
4. `node scripts/check.mjs stories/<name>` lists mistakes in plain words. Fix all errors.
5. `node scripts/sheet.mjs stories/<name>` renders three frames per shot (start, middle, end) into
   `stories/<name>/check/sheet-shots-01-02-03.jpg ...`, each sheet is three shots side by side.
   **Look at every sheet.** Fix what is wrong (list below), then render again only the shots you
   changed: `node scripts/sheet.mjs stories/<name> 3,7,12` (about 3 seconds per shot; the other frames
   stay). Do not skip this. The first staging always has shots where a face or the action is not
   visible. Two or three rounds are normal. Stop when every shot reads; do not polish forever.
6. `node scripts/render.mjs stories/<name>` renders `stories/<name>/<name>.mp4`. It prints progress
   every 10% and takes 5 to 12 minutes for a 50-second Short. Run it in the background and wait.
   Never run two renders or a render and a sheet at the same time.
7. **Voice.** Show the user the story text and ask for a voice file: they read it out loud once (any
   recorder, phone is fine), or they give you a file from an AI voice. Any audio format works. The
   words must be the story's words, in order. Then:
   - `node scripts/words.mjs stories/<name> <voice file>` moves every cut and caption onto the real
     words. It warns if many words were not found in the recording (the story was not read word for
     word) and lists every shot that became shorter than 0.5 s.
   - **Merge every shot under 0.5 s with the shot next to it** (join the two `say` lines into one
     shot and keep both actions), then run `words.mjs` again. A real voice is usually faster than the
     estimate, so short lines like "Hi." shrink the most.
   - `node scripts/check.mjs stories/<name>` again. The walks were sized for the estimated timing;
     with the real one it warns about every walk that now looks like running or sliding. Fix them.
   - Re-check the sheets, then render again. `TOWN_SECONDS=2 node scripts/render.mjs stories/<name>
     work/test.mp4` renders the first two seconds: use it to confirm the voice is in the file before
     the full render.
   Without a voice the Short is silent with captions: say so, do not call it finished.
8. Tell the user: the file path, the length, the number of shots, how long you worked, and what you
   fixed after looking at your own frames.

## The story shape

Taken from the captions of the biggest Shorts in this format.

1. **Line 1 is the rule, said like it is normal.** "In this town, everyone gets one word a day."
2. **Two or three quick jokes about living with the rule.** "That's why weddings take two days."
3. **It turns personal: "I", "my", one small detail.** "Every morning, I spend my word on the girl next door."
4. **Plant one small thing early that pays off at the end.**
5. **"Then one day..." the rule breaks for me.**
6. **The fix comes from the rule's own logic,** not from outside.
7. **The last line runs back to the first,** so the Short loops.

Picture rule: **the town's rule must be visible in every shot,** so the story works with the sound off.
`"badge"` puts a small sign over every head (a number, a word, an emoji-free symbol). Use it or a prop.

Write for what this engine can show: 3 to 5 characters, one street with two homes, one square.
Walking, waving, jumping, sitting, falling over, pointing, looking. No crowds, no vehicles, no water or
fire, no lip sync. Nobody's mouth moves, so prefer stories where a narrator talks. Family-safe.
Keep the user's rule. If their sentence is not a rule yet, turn it into one and say what you changed.

## story.json

```json
{
  "title": "One Word",
  "badge": "1",
  "tail": 2.4,
  "cast": {"me": {"skin": "#F2C7A0", "shirt": "#4A90E2", "pants": "#2F3350", "hair": "#3B2A22", "hat": "cap", "hatColor": "#D94B3F", "scale": 0.9}},
  "shots": [
    {
      "say": "In this town, everyone gets one word a day.",
      "note": "what the viewer should see, one line",
      "time": "morning", "season": "summer", "weather": "none", "label": "DAY 1",
      "cam": [{"on": "square", "dist": 17, "height": 6.4, "angle": 8}, {"on": "square", "dist": 11.5, "height": 3.4, "angle": -4}],
      "actors": [{"id": "me", "at": "squareL", "face": 20, "mood": "happy", "acts": [{"a": "wave", "t": ["w5", "end"]}]}],
      "props": []
    }
  ]
}
```

`words`, `narration`, `voice` and each shot's `word` are written by `scripts/words.mjs`. Never edit them.

**Cast.** `skin`, `shirt`, `pants`, `hair` are colours. Optional: `shoes`, `tie` (colour),
`hairStyle` (`short`, `long`, `bun`, `none`), `hat` (`none`, `cap`, `tophat`, `hood`, `veil`, `beanie`,
`crown`) with `hatColor`, `scale` (0.9 for kids). Make everyone easy to tell apart: one strong colour each.

**Places.** A name or numbers `[x, z]` / `[x, y, z]`. x is left/right, z is towards the viewer, 1 unit is
about 1 metre, a person is 1.8 tall.

| Name | [x, y, z] | Where |
|---|---|---|
| `street` | [0, 0, 2] | middle of the street, between the two homes |
| `streetNear`, `streetFar` | [0, 0, 6], [0, 0, -6] | the street closer to the viewer, and further away |
| `porchL`, `porchR` | [-3.55, 0.2, 2], [3.55, 0.2, 2] | the two homes facing each other across the street |
| `doorL`, `doorR` | [-4.2, 0.2, 2], [4.2, 0.2, 2] | their doors |
| `windowL`, `windowR` | [-4.3, 1.25, 0.74], [4.3, 1.25, 3.26] | their big windows |
| `sidewalkL`, `sidewalkR` | [-2.4, 0.12, 2], [2.4, 0.12, 2] | pavement in front of each home |
| `square` | [0, 0.1, -19] | the town square, an open paved area 18 wide (x -9 to 9) and 16 deep (z -29 to -13) |
| `squareL`, `squareR`, `squareFront` | [-2.6, 0.1, -18.4], [2.6, 0.1, -18.4], [0, 0.1, -15.5] | spots on the square |
| `podium` | [-3, 0.1, -21.3] | standing behind the speaker's podium (the podium itself is at z -20.6) |
| `arch`, `archL`, `archR` | [3.5, 0.1, -20.6], [2.95, ...], [4.05, ...] | under the flower arch, and the two spots under it |
| `clock` | [0, 5.4, -26] | the clock face on the tower at the back of the square |
| `bench` | [-5.2, 0.1, -17] | bench on the left of the square, facing right |

The street runs from z = 16 down to z = -13 (road x -1.8 to 1.8, pavements out to x = 3.3), then opens
into the square. Houses stand behind both pavements (x beyond 4.3), trees and lamp posts at x = 3.5 to 3.75.

**Actors** (list every character who is in the shot, each shot starts from scratch):
- `at`: place. `face`: degrees (0 = towards the viewer, 90 = to the right, -90 = left, 180 = away),
  `"cam"`, a place, or another actor's id.
- `mood`: `happy`, `shock`, `flat`, `sad`, `love`, `angry`, `sleep`. `sit`: true.
- `badge`: false hides the sign for this actor, a string replaces it. `badgeOff`: true starts it grey (already used).
- `acts`, each with a time `t`:
  - over a stretch `"t": [from, to]`: `walk` (+ `"to": place`, optional `"backwards": true`), `wave`,
    `armsUp`, `cheer`, `dance`, `point`, `handMouth`, `nod`, `shake`, `lookDown`, `lookUp`,
    `look` (+ `"to"`: who or where the head turns), `lean`, `bow`, `sit`
  - at one moment `"t": when`: `jump`, `hop`, `fall`, `pop` (the sign over the head bursts and turns
    grey), `mood` (+ `"to"`), `face` (+ `"to"`)

Things that are easy to get wrong:
- **Walking speed.** A normal walk is 1 to 1.5 metres per second. Faster than 2.5 looks like running,
  slower than 0.6 looks like sliding. Divide the distance by the time before you write a `walk`.
  Several `walk` acts on one actor run one after another, each from where the last one ended (use
  this for a path with corners or a circle).
- **Lying on the ground.** There is no "get up". `{"a": "fall", "t": 0}` starts the shot already lying
  (on the back, head 1.8 m behind the feet, so leave that space free). To get up, cut to a new shot
  where the actor stands.
- **Props do not move and cannot be held.** A thing a character carries has to stay out of the story
  or sit next to them as a `box`.
- **A `label` and a `sign` near the top of the frame overlap.** Use one of them per shot.

**Times** are seconds from the start of the shot, or a word of this shot: `"w0"` is the moment its
first word is spoken, `"w3+0.2"` is 0.2 s after its fourth word, `"end"` is the end of the shot. Tie
actions to words so they still land when the real voice comes in.

**Camera** `cam`: one key (the engine adds a slow push so it never freezes) or several keys that it
moves between. Each key: `on` (an actor id, a place, or a list of actor ids for the middle of a group;
an actor is followed while walking), `dist`, `height` (camera height above the target's feet, default
1.7), `angle` (0 = straight in front, 90 = from the right side, -90 = from the left), `lookY` (how high
on the target it aims, default 1.15, face is about 1.5), optional `t` and `ease` (`soft` default,
`whip` for a fast pan, `linear`, `out`).

**Props:** `{"type": "sign", "text": "DAY 1", "at": place, "w": 1.3}` (text can be a list that flips
over `"t": [from, to]`), `{"type": "box", "at": [x, y, z], "size": [w, h, d], "color": "#fff"}` for any
simple object, `{"type": "burst", "at": place, "t": when}` confetti,
`{"type": "stream", "from": place, "to": place, "t": [from, to], "n": 80, "text": "1"}` a flow of signs
(or of small boxes with `"color"`).

**Shot look:** `time` (`morning`, `day`, `sunset`, `night`), `season` (`summer`, `autumn`, `winter`,
`spring`), `weather` (`none`, `snow`, `leaves`, `petals`, `rain`), `label` (a chip at the top such as
"DAY 365").

## What goes wrong, and the fix

Found by rendering real stories. Look for each of these on your sheets.

- **The frame is tall and narrow.** You only see about half the camera distance in width (at dist 6
  you see 3 metres across). Two things further apart than that do not both fit: aim between them
  (`"on": [x, y, z]`), put one near and one far, or cut between them.
- **Faces exist only on the front of the head.** A character seen from the side has no face. Keep the
  camera within about 50 degrees of where they face. Two people talking: do not make them face each
  other. Turn both towards the viewer (`"face": 60` for the left one, `-55` for the right one) and
  shoot from `angle` 0 to 8.
- **The sign over the head is cut off in close-ups.** It floats 2.3 to 2.9 high. Close-up of one
  person: `dist` 3.3 to 3.6, `height` 1.5, `lookY` 1.5.
- **Something stands between the camera and the actor** (a tree, a lamp post, a house). Keep the
  camera over the street or the open square when you can: target x near 0, small angles. Trees and
  lamps line both pavements.
- **People are tiny.** In a wide shot nobody reads. Use a wide shot once to set the place, then stay
  between dist 3 and 7.
- **A shot shorter than 0.6 s** is fine for a rhythm joke ("Hi." / wave / "Hi." / wave) but nothing
  else: check the printout of `words.mjs`.
- **Nothing happens in a shot.** Every shot needs one visible change: a move, a pop, a face change, a
  prop, the weather.
- **Captions sit in the lower third** (around two thirds of the way down), over the chest of a
  person in a medium shot. Do not put the key object there: something lying on the ground in a close
  shot ends up under the caption, so raise the camera or frame it higher.
- **The camera is inside a tree or a house** (the whole frame is one colour). Move it over the road.

## Honest limits to tell the user

It looks close to the Roblox-style Shorts, not identical. No lip sync. One street and one square: a
story that needs a beach or a spaceship will not work yet. A weak rule gives a weak Short. Nothing
here promises views.
