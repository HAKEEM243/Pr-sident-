# Kinshasa dans Cesium

La vue libre du globe et le suivi de vol utilisent les mêmes cases. Le générateur OpenCities est exécuté hors du jeu. Les fichiers JSON sont servis par Hakvision. Voir LICENCES-TIERS.md pour les sources et les droits.

Depuis avion/, exécuter `node tools/opencities.mjs /chemin/opencities /chemin/extraits` avec les dépendances du dépôt OpenCities installées. Les quatre extraits sont des réponses JSON Overpass avec `out geom`. Les coordonnées sont dans l’ordre sud, ouest, nord, est. Les voies de quartier sont residential, living_street et unclassified.

- gombe.json regroupe les ways building, building:part et highway dans (-4.324,15.263,-4.294,15.322), les parcs dans (-4.33,15.26,-4.29,15.33), les nœuds natural=tree et ways natural=tree_row dans (-4.36,15.24,-4.29,15.36).
- approach.json regroupe les ways building dans (-4.335,15.285,-4.324,15.321) et (-4.384,15.34,-4.367,15.354), et les voies de quartier dans (-4.404,15.33,-4.36,15.475).
- ndjili.json regroupe les ways building dans (-4.392,15.389,-4.378,15.43) et (-4.374,15.405,-4.361,15.429), et les nœuds natural=tree dans (-4.42,15.33,-4.36,15.48).
- rues.json contient les voies de quartier dans (-4.36,15.24,-4.29,15.36).

Si le périmètre change, mettre à jour ocCovered et OC_KIN.keys. Les lignes b contiennent l’identifiant OSM, le sommet et la base en demi-mètres, le type, le nom, la couleur, la surface en m² puis les paires est/nord en demi-mètres. Les triplets t contiennent est, nord et hauteur codée selon OpenCities. Les rues contiennent le type de surface puis les coordonnées en cent-millièmes de degré.

Pour refaire le monument, lancer `blender -b --factory-startup --python tools/limete.py`. Vérifier les fichiers par `node tests/kinshasa.js`.
