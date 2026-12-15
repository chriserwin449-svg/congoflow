#!/bin/bash
# 3e vague ciblée pour les 5 lots restants — requêtes « photo éditoriale ».
cd /home/z/my-project
OUT=scripts/imgsearch
run() {
  z-ai image-search -q "$1" --count 5 --gl us --no-rank 2>/dev/null | sed -n '/^{/,$p' > "$OUT/$2.json"
  echo "$2: $(grep -c original_url $OUT/$2.json)"
}
run "unsplash concert crowd hands raised golden light" rumba3
run "unsplash colorful fabric market senegal" wax3
run "unsplash gospel choir singing hands up church" gospel3
run "unsplash african food jollof grilled skewers" gastro3
run "unsplash storytelling candles african night tales" contes3
