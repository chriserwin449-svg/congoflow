#!/bin/bash
# CongoFlow — vraies photos (image-search, OSS direct URLs). Lot complet.
cd /home/z/my-project
OUT=scripts/imgsearch
run() { # $1=query $2=fichier
  echo "=== $2 ==="
  z-ai image-search -q "$1" --count 5 --gl us --no-rank 2>/dev/null | sed -n '/^{/,$p' > "$OUT/$2.json"
  grep -o '"original_url": "[^"]*"' "$OUT/$2.json" | wc -l
}
run "concert rumba congolaise live stage crowd" rumba
run "afrobeat club night party DJ dancing" club
run "african tech meetup conference entrepreneurs" conf
run "african street football tournament kids" foot
run "african wax fabric fashion market colorful" wax
run "gospel choir singing praise church africa" gospel
run "african street food festival grill market" gastro
run "rooftop sunset party drinks africa" roof
run "running race charity city bridge africa" matadi
run "live concert night lights lubumbashi" lubi
run "nyiragongo volcano lava night congo" goma
run "kivu lake sunset beach boats congo" kivu
run "african heritage festival museum culture" boma
run "african river festival celebration congo" kisan
run "jazz club live band music" jazz
run "african poetry storytelling night" contes
run "photography street kinshasa urban" photo
run "african fashion pageant runway" defile
