#!/bin/bash
# One-time setup (macOS with Homebrew). Linux/Windows: see README.
set -e
cd "$(dirname "$0")"
command -v brew >/dev/null || { echo "Install Homebrew first: https://brew.sh"; exit 1; }
command -v node >/dev/null || brew install node
command -v ffmpeg >/dev/null || brew install ffmpeg
command -v whisper-cli >/dev/null || brew install whisper-cpp
npm install
mkdir -p models public
[ -f models/ggml-base.en.bin ] || curl -L --fail -o models/ggml-base.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin
echo "Ready. Try: node scripts/render.mjs stories/one-word"
