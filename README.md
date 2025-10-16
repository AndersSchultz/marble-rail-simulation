# Marble Rail Simulation

An interactive 3D marble physics simulation built with React, Three.js, and Cannon.js.

## Features

- **3D Physics Simulation**: Realistic marble physics with gravity, friction, and collision detection
- **Interactive Marbles**: Three marbles of different colors that interact with each other
- **6 Concentric Rails**: Marbles roll around a circular track held in place by 6 rails
- **Keyboard Controls**: Press SPACE to kick the red marble
- **Real-time Rendering**: Smooth 60 FPS animation with Three.js

## How to Play

1. Click **"Start Physics"** to begin the simulation
2. The red marble will automatically get a gentle kick
3. Press **SPACE** to kick the red marble and make it collide with the blue and yellow marbles
4. Watch the marbles interact and roll around the track!

## Tech Stack

- **React** - UI framework
- **Three.js** - 3D graphics rendering
- **Cannon.js** - Physics engine
- **Vite** - Build tool and dev server

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

The app will open at `http://localhost:3000` with hot reload enabled.

## Build

```bash
npm run build
```

## Rail Configuration

The simulation uses 6 concentric rails:
- **Index 0**: OUTER_RING (largest diameter)
- **Index 1**: OUTER_ADJACENT_2
- **Index 2**: OUTER_ADJACENT_1
- **Index 3**: INNER_ADJACENT_2
- **Index 4**: INNER_ADJACENT_1
- **Index 5**: INNER_RING (smallest diameter)

See `RAIL_NAMING_GUIDE.md` for more details on customizing which rails are visible.

## License

MIT

