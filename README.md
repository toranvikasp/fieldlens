# FieldLens: 3D farm scan story 🌾🚁

A scroll-driven 3D web experience for an agritech idea:
**farm at sunrise → drone takes off → multispectral scan → AI finds a diseased leaf → scanned farm map → Digital Farm Passport.**

> Concept demo. FieldLens is a fictional brand; all farms, numbers and results are sample data.

## Highlights
- Realistic 3D paddy farm built entirely in code: ~30,000 rice plants swaying in the wind, flooded plots, earth bunds, coconut palms, trees, farmhouse, water channel, sky with morning sun, shadows and soft glow
- Drone with spinning propellers, LEDs and a scanning beam that flies a path tied to the scroll bar
- Crops change to health colours (green / yellow / red) as the scan line passes over them (custom shader)
- Camera dives from 20 m altitude to a single rice plant; AI boxes mark the disease spots
- Scan report and a Digital Farm Passport card with a mini health map and QR code
- Works on phones (fewer plants and no glow effects there, for speed)

## Tech
React 18 · Vite · Three.js · React Three Fiber · drei · postprocessing · qrcode.react

## Run
```bash
npm install
npm run dev
```

## How it works
The whole story is driven by one number, `p`, from 0 to 1 (how far you have scrolled).
`src/story.js` turns `p` into the drone position, camera position and effect strengths.

```
src/
  story.js            the timeline: farm layout, drone path, camera path, effects
  App.jsx             scroll → p, captions, panels, website sections
  ui/Overlays.jsx     scan HUD, AI result, report, Digital Farm Passport
  three/Scene.jsx     canvas, sky, sun, fog, glow, camera director
  three/World.jsx     land, paddies, bunds, channel, house, palms, trees
  three/Crops.jsx     instanced rice plants + wind and health-colour shader
  three/Drone.jsx     the drone and its scanning beam
  three/ScanFX.jsx    scan line, grid, alert ring, gold boundary
  three/HeroPlant.jsx the close-up plant with disease marks and AI boxes
```
