#!/bin/bash
# usage: scripts/sheet.sh <name> <frames comma list>  -> out/<name>.jpg (4 per row)
name=$1; frames=$2
COMP=GuanduShort node scripts/bridge-stills.mjs out/g_ $frames 0.5 2>&1 | grep -v "emory\|docker\|Clock\|swiftshader\|ReadPixels\|^$" | grep -iv "^still" | cut -c1-300 | head -20
ins=""; n=0; for f in ${frames//,/ }; do ins="$ins -i out/g_$f.jpg"; n=$((n+1)); done
rows=$(( (n+3)/4 ))
ffmpeg -loglevel error -y $ins -filter_complex "concat=n=$n:v=1,scale=432:768,tile=4x$rows" -frames:v 1 out/$name.jpg
