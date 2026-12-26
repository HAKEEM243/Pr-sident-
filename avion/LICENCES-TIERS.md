# Code tiers utilisé dans Sky Empire

## God's Eye View — effets de vision (vision3d.js)

Les effets d'image FLIR, vision nocturne, écran CRT et noir de `vision3d.js` sont
adaptés (simplifiés pour téléphone) des shaders du projet
[God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) de Bilawal Sidhu.
Aucune donnée ni aucun modèle 3D de ce projet n'est repris.

MIT License — Copyright (c) 2026 Bilawal Sidhu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Données en direct (live-data.js)

Chargées à l'exécution par le navigateur, jamais copiées dans le dépôt :
- Trafic aérien : [adsb.lol](https://adsb.lol) (données ODbL 1.0), [airplanes.live](https://airplanes.live), [OpenSky Network](https://opensky-network.org) (usage non commercial).
- Radar de pluie : [RainViewer](https://www.rainviewer.com/api.html) (usage personnel / éducatif).
- Cyclones : [GDACS](https://www.gdacs.org) (ONU / Commission européenne), [NOAA NHC](https://www.nhc.noaa.gov).

## CesiumJS 1.146.0

Distribution navigateur du [paquet officiel](https://www.npmjs.com/package/cesium/v/1.146.0) dans `lib/cesium-1.146.0/`. Licence Apache 2.0 et mentions des dépendances dans `LICENSE.md` et `ThirdParty.json` de ce dossier.

## Kinshasa 3D

Carte [OpenCities](https://opencities.dev), © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright).
Les données locales dérivées dans `kin/oc*.json`, `kin/avenues.json` et `kin/streets.json` sont distribuées sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Les fichiers sont directement accessibles à ces chemins depuis le répertoire du jeu.
Génération locale avec [OpenCities, révision 8896008](https://github.com/william-wei-zhu/opencities/tree/88960086d66e3fc8808c30afb77b97a939cc063a).
Le catalogue en ligne ne fournit pas cette scène. Les hauteurs non renseignées et les arbres décoratifs sont des estimations.
La tour de Limete est une interprétation créée pour le jeu avec Blender.

### Licence du générateur OpenCities
MIT License

Copyright (c) 2026 William Zhu and OpenCities contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
