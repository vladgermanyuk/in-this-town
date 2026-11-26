# in-this-town

A Claude Code skill: type one sentence, get a finished "In This Town" story Short.

"In this town, everyone gets one word a day." Claude writes the story, builds a blocky town and its
people in code, moves the camera, adds captions on every word and renders a vertical 1080x1920 video
at 60 fps. No Blender, no Roblox Studio, no AI video generator, no paid tools.

The characters are our own, drawn in code. Roblox-style, not Roblox: no Roblox assets are used.

## What you need

- Claude Code
- A Mac with Homebrew (Linux and Windows work too: install Node 18+, ffmpeg and whisper.cpp yourself, then `npm install`)
- About 1 GB of free disk space

## Install

```bash
git clone https://github.com/vladgermanyuk/in-this-town ~/.claude/skills/in-this-town
```

```bash
~/.claude/skills/in-this-town/setup.sh
```

## Use

Open Claude Code and type one sentence that starts with "In this town":

> In this town, nobody is allowed to stop walking.

Claude makes the whole Short and shows you the file. The first version is silent. Then it asks for a
voice: read the story out loud once (a phone recording is fine) or give it a file from an AI voice,
and it re-times every cut and caption to that voice.

## What it can and cannot do

- One street with two homes and one town square. 3 to 5 characters.
- Walking, waving, jumping, sitting, falling over, pointing, looking, signs, confetti, weather, seasons, time of day.
- No lip sync: nobody's mouth moves. No crowds, vehicles, water or fire.
- A weak rule gives a weak Short. Nothing here promises views.

## Files

- `SKILL.md`: the instructions Claude follows
- `stories/one-word/story.json`: a complete example
- `src/`: the town, the people and the engine (Remotion + three.js)
- `scripts/`: word timing, checks, check frames, render

MIT license.
