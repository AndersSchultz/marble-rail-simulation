# Marble Rail Simulation - Rail Naming Guide

## Rail Identification System

The 6 rails are arranged concentrically around the marble track, with different diameters. They are identified by their **index** (0-5) and their **size** (distance from center):

### Rail Positions (by size/diameter):

```
Index 0: OUTER_RING
  - Largest diameter
  - Outermost ring
  - Currently visible

Index 1: OUTER_ADJACENT_2
  - Second largest diameter
  - Currently HIDDEN

Index 2: OUTER_ADJACENT_1
  - Third largest diameter
  - Currently visible

Index 3: INNER_ADJACENT_2
  - Third smallest diameter
  - Currently HIDDEN

Index 4: INNER_ADJACENT_1
  - Second smallest diameter
  - Currently visible

Index 5: INNER_RING
  - Smallest diameter
  - Innermost ring
  - Currently visible
```

## How to Hide/Show Rails

In `MarbleRailSimulation.jsx`, around line 142, you can control which rails are visible:

```javascript
for (let railIdx = 0; railIdx < numRails; railIdx++) {
  // Hide OUTER_ADJACENT_2 (index 1) and INNER_ADJACENT_2 (index 3)
  if (railIdx === 1 || railIdx === 3) continue;

  // Other examples:
  // Hide both outer adjacent: if (railIdx === 1 || railIdx === 2) continue;
  // Hide both inner adjacent: if (railIdx === 3 || railIdx === 4) continue;
  // Hide outer ring: if (railIdx === 0) continue;
  // Hide inner ring: if (railIdx === 5) continue;
}
```

## Current Configuration

Currently hidden: **OUTER_ADJACENT_2** (index 1) and **INNER_ADJACENT_2** (index 3)

Visible: **OUTER_RING** (0), **OUTER_ADJACENT_1** (2), **INNER_ADJACENT_1** (4), **INNER_RING** (5)

