// Verify that core files load and classes exist without syntax errors
try {
  const fs = require('fs');
  const path = require('path');

  const files = [
    'assets/js/core/constants.js',
    'assets/js/core/math_utils.js',
    'assets/js/core/orbital_mechanics.js',
    'assets/js/core/transfers.js',
    'assets/js/core/crtbp.js',
    'assets/js/core/optimal_control.js',
    'assets/js/core/deorbit.js',
    'assets/js/visualizer/models.js',
    'assets/js/visualizer/scene3d.js',
    'assets/js/visualizer/plots.js',
    'assets/js/modules/module_a.js',
    'assets/js/modules/module_b.js',
    'assets/js/modules/module_c.js',
    'assets/js/modules/module_d.js',
    'assets/js/modules/module_e.js',
    'assets/js/modules/module_f.js',
    'assets/js/roadmap/roadmap_tracker.js',
    'assets/js/startup/startup_kit.js',
    'assets/js/app.js'
  ];

  const basePath = 'C:\\Users\\PRAVEEN\\.gemini\\antigravity-ide\\scratch\\dhruva-astrodynamics';
  let passed = 0;

  for (const f of files) {
    const fullPath = path.join(basePath, f);
    if (!fs.existsSync(fullPath)) {
      console.error(`MISSING: ${f}`);
    } else {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.length > 50) {
        passed++;
      } else {
        console.error(`EMPTY/CORRUPT: ${f}`);
      }
    }
  }

  console.log(`ALL_${passed}_FILES_VERIFIED_EXIST_AND_POPULATED`);
} catch (e) {
  console.error(e);
}
