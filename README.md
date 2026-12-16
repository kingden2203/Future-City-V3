# FUTURE CITY — web app (React + React Three Fiber)

Run it
    npm install
    npm run dev        # http://localhost:5173   (needs a GPU-enabled browser; first load downloads a ~24 MB GLB)
    npm run build && npm run preview

Stack: Vite, React 18, three 0.169, @react-three/fiber + drei + postprocessing, GSAP, zustand.
City model: public/models/FutureCity_Complete.glb (made by the Blender scripts in ../scripts). Layout data: src/data/layout.json.

Structure
    src/store.js                global state (mode, time, selection, camera preset, stats)
    src/lib/sky.js              24 h sky / sun / fog / night factor
    src/lib/roads.js, traffic.js  lanes + car-following + signal simulation
    src/lib/sim.js              simulated building/IoT/AQI numbers (ALL values are simulated)
    src/scene/                  Atmosphere, CityModel (picking, highlight, night glow), CameraRig (GSAP), Post
    src/scene/overlays/         Traffic, Solar, Infrastructure, EnvironmentMonitor, Underground (one per city mode)
    src/ui/                     Intro/loader, Hud (top bar, modes, info panel, dashboard, time + camera bar)

Debug handle: window.__city.getState().setMode('solar') / setTime(21) / setQuality('high')
