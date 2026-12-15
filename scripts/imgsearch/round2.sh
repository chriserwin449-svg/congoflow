#!/bin/bash
# 2e vague pour les lots à faible rendement : requêtes plus précises anti-filigrane.
cd /home/z/my-project
OUT=scripts/imgsearch
run() {
  z-ai image-search -q "$1" --count 5 --gl us --no-rank 2>/dev/null | sed -n '/^{/,$p' > "$OUT/$2.json"
  echo "$2: $(grep -c original_url $OUT/$2.json)"
}
run "musician singing live concert stage lights crowd hands" rumba2
run "conference audience speaker hall technology" conf2
run "colorful african wax fabric textile patterns" wax2
run "church choir robes singing worship" gospel2
run "food market stall grilled fish africa" gastro2
run "people running marathon city race" matadi2
run "concert crowd night lights festival africa" lubi2
run "traditional african storyteller village fire" contes2
run "dance performance stage costumes africa" photo2
