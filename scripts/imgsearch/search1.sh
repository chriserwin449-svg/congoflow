#!/bin/bash
# Recherche d'images réelles CongoFlow — lot 1 (posters événements)
cd /home/z/my-project
z-ai image-search -q "concert rumba congolaise live stage crowd Kinshasa" --count 4 --gl us --no-rank -o scripts/imgsearch/rumba.json
z-ai image-search -q "afrobeat night club party DJ dancing Africa" --count 4 --gl us --no-rank -o scripts/imgsearch/club.json
z-ai image-search -q "tech meetup conference young entrepreneurs Africa" --count 4 --gl us --no-rank -o scripts/imgsearch/conf.json
z-ai image-search -q "neighborhood football tournament Africa street" --count 4 --gl us --no-rank -o scripts/imgsearch/foot.json
z-ai image-search -q "african wax fabric fashion fair colorful" --count 4 --gl us --no-rank -o scripts/imgsearch/wax.json
z-ai image-search -q "gospel choir singing church Africa praise night" --count 4 --gl us --no-rank -o scripts/imgsearch/gospel.json
z-ai image-search -q "african street food festival gastronomy market" --count 4 --gl us --no-rank -o scripts/imgsearch/gastro.json
z-ai image-search -q "rooftop sunset party skyline Africa" --count 4 --gl us --no-rank -o scripts/imgsearch/roof.json
