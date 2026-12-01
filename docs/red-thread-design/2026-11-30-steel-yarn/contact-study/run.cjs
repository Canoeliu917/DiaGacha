'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { scenes } = require('./scenes.cjs');
const { solve } = require('./solver.cjs');
const { render } = require('./render.cjs');
for (const [name, scene] of Object.entries(scenes)) {
  const plate = path.join(__dirname, name + '-plate.png');
  const result = solve(scene);
  const output = path.join(__dirname, name + '-contact-study.png');
  const rendering = render({plate, output, rods: scene.rods, ropes: result.ropes});
  rendering.output = path.basename(output);
  const report = {name, status:'prototype, not approved artwork', limits:'Static finite-thickness yarn cores; no fabric friction, fibre collision, animation or gameplay integration.', metrics: result.metrics, rendering};
  fs.writeFileSync(path.join(__dirname, name + '-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}
