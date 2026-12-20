/**
 * VYOMA ASTRODYNAMICS - Procedural Realism Engine (Textures, Shaders & Celestial Helpers)
 * Zero-dependency, 100% offline/file://-safe photorealistic assets for Three.js r128:
 *   - High-resolution procedural Earth (bathymetry, biomes, mountains, bump, ocean specular,
 *     real metro city lights, animated clouds, day/night terminator GLSL shader & Rayleigh limb glow)
 *   - Cratered Lunar surface (basaltic maria, anorthositic highlands, ray craters & bump relief)
 *   - Deep-space spectral starfield + Milky Way galactic band + Sun corona sprite
 *   - Procedural PMREM reflection environment for realistic Gold MLI, GaAs solar cells & metals
 *   - Authentic CRTBP Hill's Zero-Velocity Contours via Marching Squares
 *   - World coastline polygons shared with Module F's 2D Ground Track map
 */

class SpaceRealism {
  static _cache = {
    earthMaps: null,
    moonMaps: null,
    starSprite: null,
    glowSprite: null,
    sunCoronaTex: null,
    mliBumpTex: null,
    solarCellTex: null,
    solarCellBumpTex: null,
    crinkleNormal: null
  };

  // ─────────────────────────────────────────────────────────────────────────
  // DETERMINISTIC VALUE NOISE & FBM (Fast, reproducible, equirectangular-safe)
  // ─────────────────────────────────────────────────────────────────────────
  static _hash(x, y, seed = 1337) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  static _noise2(x, y, periodX = 0, seed = 1337) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const wrap = (v) => periodX > 0 ? ((v % periodX) + periodX) % periodX : v;
    const x0 = wrap(ix);
    const x1 = wrap(ix + 1);

    const a = this._hash(x0, iy, seed);
    const b = this._hash(x1, iy, seed);
    const c = this._hash(x0, iy + 1, seed);
    const d = this._hash(x1, iy + 1, seed);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  static _fbm(x, y, octaves = 4, periodX = 0, seed = 1337) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * this._noise2(x * freq, y * freq, periodX > 0 ? periodX * freq : 0, seed + i * 97);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return val / norm;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SIMPLIFIED GEOGRAPHIC WORLD POLYGONS ([lon, lat] degrees)
  // Shared between 3D Earth generator and 2D Ground Track map (Module F)
  // ─────────────────────────────────────────────────────────────────────────
  static WORLD_POLYGONS = [
    // North America + Central America
    [[-168,65],[-162,70],[-141,70],[-126,70],[-112,69],[-95,69],[-82,66],[-78,61],[-65,60],[-56,52],[-60,46],[-66,44],[-70,42],[-75,36],[-80,26],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,15],[-80,9],[-77,8],[-80,7],[-85,10],[-92,15],[-100,17],[-105,20],[-110,24],[-114,31],[-117,32],[-122,37],[-124,42],[-124,49],[-131,55],[-140,60],[-151,60],[-158,56],[-164,55],[-167,60]],
    // Greenland
    [[-52,60],[-44,60],[-37,65],[-22,70],[-18,77],[-25,82],[-42,83],[-58,81],[-70,77],[-60,72],[-54,66]],
    // Cuba / Caribbean
    [[-85,22],[-79,23],[-74,20],[-78,20],[-84,21]],
    // South America
    [[-78,10],[-72,12],[-62,10],[-51,2],[-46,-1],[-35,-6],[-38,-14],[-41,-22],[-48,-26],[-53,-34],[-58,-38],[-65,-42],[-67,-50],[-69,-55],[-74,-52],[-73,-43],[-72,-35],[-71,-24],[-75,-15],[-81,-5],[-79,2]],
    // Europe (Continental + Iberia + Italy + Balkans + Scandinavia)
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[9,57],[5,60],[11,66],[20,70],[30,70],[40,67],[42,60],[50,55],[52,48],[41,45],[39,42],[28,41],[24,37],[20,40],[15,45],[16,40],[13,42],[9,44],[5,43],[0,39],[-5,36]],
    // UK & Ireland
    [[-5.5,50],[1.5,51.5],[0.5,54],[-2,57.5],[-5.5,58.5],[-5,55],[-3,53],[-5,51.5]],
    [[-10,51.5],[-6,52],[-5.8,55],[-8.5,55.2],[-10,53.5]],
    // Iceland
    [[-24,64],[-18,63.5],[-13.5,65],[-16,66.5],[-23,66]],
    // Africa
    [[-17,15],[-16,21],[-13,28],[-6,35],[3,37],[11,37],[12,33],[20,32],[25,31],[32,31],[35,27],[40,20],[43,12],[51,12],[48,4],[41,-3],[40,-12],[36,-20],[32,-26],[28,-33],[20,-35],[17,-33],[14,-22],[12,-10],[12,-4],[9,3],[2,6],[-4,5],[-10,5],[-14,10]],
    // Madagascar
    [[44,-25],[47,-25],[50,-15],[49,-12],[46,-15],[44,-20]],
    // Eurasia / Asia + Middle East + India + SE Asia
    [[28,41],[35,42],[41,42],[43,45],[50,47],[60,55],[68,66],[85,72],[105,76],[130,73],[155,70],[175,67],[170,60],[162,56],[155,51],[142,54],[136,44],[130,40],[129,35],[126,35],[122,38],[120,33],[122,28],[117,22],[108,21],[109,15],[105,9],[101,13],[103,2],[100,4],[98,16],[94,16],[90,22],[85,19],[80,12],[77,8],[73,16],[72,22],[67,25],[60,25],[56,26],[50,29],[48,29],[52,24],[60,22],[55,17],[45,13],[43,13],[39,21],[35,28],[33,32],[36,36],[30,36],[26,38]],
    // Sri Lanka
    [[80,6],[82,7],[81,9.5],[79.8,8]],
    // Japan
    [[130,31],[132,33],[136,34],[141,36],[142,40],[145,44],[141,45],[140,40],[137,37],[131,34]],
    // Philippines
    [[120,14],[123,18],[126,12],[125,7],[122,7],[120,10]],
    // Sumatra / Java / Borneo / Sulawesi / New Guinea
    [[95,5],[100,2],[106,-6],[104,-6],[97,1]],
    [[106,-6],[114,-8],[113,-9],[106,-7.5]],
    [[109,2],[115,6],[118,2],[116,-3],[111,-3]],
    [[132,-2],[141,-2],[150,-10],[143,-9],[135,-5]],
    // Australia
    [[114,-22],[122,-17],[130,-12],[136,-12],[139,-16],[142,-11],[146,-17],[153,-25],[151,-34],[146,-39],[140,-38],[135,-34],[128,-32],[122,-34],[115,-34],[113,-27]],
    // Tasmania
    [[145,-41],[148,-41],[147.5,-43.5],[145,-43]],
    // New Zealand
    [[167,-46],[170,-45],[174,-41],[173,-35],[178,-37],[176,-41],[172,-43],[168,-47]],
    // Antarctica
    [[-180,-72],[-150,-75],[-120,-73],[-90,-72],[-65,-65],[-58,-69],[-40,-75],[-10,-71],[20,-70],[50,-68],[80,-69],[110,-66],[140,-66],[170,-71],[180,-72],[180,-90],[-180,-90]]
  ];

  // Real major metro night-light clusters: [lon, lat, radiusDeg, intensity]
  static CITY_CLUSTERS = [
    // North America
    [-74.0, 40.7, 5.5, 1.0], [-77.0, 38.9, 4.0, 0.9], [-87.6, 41.9, 5.0, 0.9],
    [-95.4, 29.8, 4.2, 0.85], [-96.8, 32.8, 4.0, 0.8], [-80.2, 25.8, 3.0, 0.8],
    [-84.4, 33.7, 4.0, 0.75], [-118.2, 34.0, 4.5, 0.95], [-122.4, 37.8, 3.8, 0.85],
    [-122.3, 47.6, 3.0, 0.7], [-112.0, 33.4, 3.0, 0.65], [-104.9, 39.7, 3.0, 0.65],
    [-79.4, 43.7, 4.0, 0.85], [-73.6, 45.5, 3.0, 0.75], [-99.1, 19.4, 3.5, 0.85],
    // South America
    [-46.6, -23.5, 4.5, 0.95], [-43.2, -22.9, 3.5, 0.85], [-58.4, -34.6, 4.0, 0.85],
    [-70.6, -33.4, 2.5, 0.7], [-77.0, -12.0, 2.5, 0.6], [-74.1, 4.7, 2.8, 0.65],
    [-38.5, -12.9, 2.5, 0.6], [-66.9, 10.5, 2.8, 0.65],
    // Europe
    [-0.1, 51.5, 4.8, 1.0], [2.3, 48.9, 5.2, 1.0], [4.9, 52.4, 4.2, 0.95],
    [13.4, 52.5, 4.8, 0.95], [11.6, 48.1, 4.2, 0.9], [9.2, 45.5, 4.2, 0.95],
    [12.5, 41.9, 3.8, 0.85], [-3.7, 40.4, 4.0, 0.85], [2.2, 41.4, 3.2, 0.8],
    [18.1, 59.3, 3.2, 0.7], [37.6, 55.8, 5.0, 0.9], [30.3, 59.9, 3.2, 0.7],
    [29.0, 41.0, 4.2, 0.85], [21.0, 52.2, 3.8, 0.8], [30.5, 50.4, 3.5, 0.7],
    // Africa & Middle East
    [31.2, 30.0, 3.8, 0.95], [32.9, 24.1, 2.5, 0.65], [3.4, 6.5, 3.2, 0.75],
    [28.0, -26.2, 3.2, 0.75], [36.8, -1.3, 2.2, 0.55], [7.5, 33.6, 2.8, 0.6],
    [46.7, 24.7, 3.2, 0.8], [55.3, 25.2, 3.5, 0.95], [51.4, 35.7, 3.5, 0.8],
    [44.4, 33.3, 3.0, 0.7], [34.8, 32.1, 2.8, 0.85],
    // India & South Asia (very bright dense Indo-Gangetic plain!)
    [77.2, 28.6, 5.5, 1.0], [72.9, 19.1, 4.5, 0.95], [77.6, 13.0, 4.0, 0.95],
    [80.3, 13.1, 3.8, 0.85], [88.4, 22.6, 4.5, 0.95], [78.5, 17.4, 3.8, 0.85],
    [72.6, 23.0, 3.8, 0.85], [83.0, 25.3, 4.8, 0.9], [74.3, 31.5, 3.8, 0.85],
    [67.0, 24.9, 3.0, 0.75], [90.4, 23.8, 3.2, 0.8],
    // East & Southeast Asia
    [116.4, 39.9, 6.0, 1.0], [121.5, 31.2, 6.2, 1.0], [113.3, 23.1, 5.2, 1.0],
    [114.2, 22.3, 4.2, 0.95], [104.1, 30.6, 4.2, 0.8], [108.9, 34.3, 3.8, 0.75],
    [127.0, 37.6, 3.8, 0.95], [139.7, 35.7, 4.8, 1.0], [135.5, 34.7, 3.8, 0.95],
    [121.5, 25.0, 2.5, 0.85], [100.5, 13.8, 3.2, 0.8], [103.8, 1.3, 2.6, 0.85],
    [106.8, -6.2, 3.5, 0.85], [121.0, 14.6, 2.8, 0.8], [106.7, 10.8, 2.8, 0.7],
    // Australia & Oceania
    [151.2, -33.9, 3.0, 0.8], [145.0, -37.8, 2.6, 0.75], [153.0, -27.5, 2.4, 0.65],
    [115.9, -32.0, 2.0, 0.6], [174.8, -36.8, 1.8, 0.55]
  ];

  static _drawPolygons(ctx, w, h) {
    for (const poly of this.WORLD_POLYGONS) {
      ctx.beginPath();
      for (let i = 0; i < poly.length; i++) {
        const x = ((poly[i][0] + 180) / 360) * w;
        const y = ((90 - poly[i][1]) / 180) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // HIGH-RESOLUTION PROCEDURAL EARTH TEXTURE SUITE (Cached!)
  // Returns { dayMap, nightMap, specularMap, bumpMap, cloudMap }
  // ─────────────────────────────────────────────────────────────────────────
  static getEarthTextures() {
    if (this._cache.earthMaps) return this._cache.earthMaps;

    const w = 1024;
    const h = 512;

    // 1. Land mask canvas (blurred slightly for realistic continental shelves)
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w; maskCanvas.height = h;
    const mCtx = maskCanvas.getContext('2d');
    mCtx.fillStyle = '#000';
    mCtx.fillRect(0, 0, w, h);
    mCtx.fillStyle = '#fff';
    this._drawPolygons(mCtx, w, h);
    const rawMask = mCtx.getImageData(0, 0, w, h).data;

    // Create blurred shelf mask
    const shelfCanvas = document.createElement('canvas');
    shelfCanvas.width = w; shelfCanvas.height = h;
    const sCtx = shelfCanvas.getContext('2d');
    try { sCtx.filter = 'blur(7px)'; } catch (e) {}
    sCtx.drawImage(maskCanvas, 0, 0);
    const shelfData = sCtx.getImageData(0, 0, w, h).data;

    // 2. Output canvases
    const dayCanvas = document.createElement('canvas');
    dayCanvas.width = w; dayCanvas.height = h;
    const dayCtx = dayCanvas.getContext('2d');
    const dayImg = dayCtx.createImageData(w, h);

    const specCanvas = document.createElement('canvas');
    specCanvas.width = w; specCanvas.height = h;
    const specCtx = specCanvas.getContext('2d');
    const specImg = specCtx.createImageData(w, h);

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w; bumpCanvas.height = h;
    const bumpCtx = bumpCanvas.getContext('2d');
    const bumpImg = bumpCtx.createImageData(w, h);

    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = w; cloudCanvas.height = h;
    const cloudCtx = cloudCanvas.getContext('2d');
    const cloudImg = cloudCtx.createImageData(w, h);

    // Mountain ranges [lon, lat, rx, ry, height]
    const ranges = [
      [85, 32, 16, 6, 1.0],   // Himalayas / Tibet
      [-70, -25, 4, 24, 0.9], // Andes
      [-113, 46, 8, 16, 0.85],// Rockies
      [10, 46, 9, 3, 0.75],   // Alps
      [38, 9, 6, 9, 0.65],    // Ethiopian Highlands
      [142, 37, 4, 6, 0.5]    // Japan Alps
    ];

    for (let y = 0; y < h; y++) {
      const lat = 90 - (y / h) * 180;
      const absLat = Math.abs(lat);
      const latRad = (lat * Math.PI) / 180;
      const cosLat = Math.cos(latRad);

      for (let x = 0; x < w; x++) {
        const lon = (x / w) * 360 - 180;
        const idx = (y * w + x) * 4;

        // Multi-scale seamless FBM noise (wrap X at periodX)
        const n1 = this._fbm((x / w) * 10, (y / h) * 5, 4, 10, 101);
        const n2 = this._fbm((x / w) * 28, (y / h) * 14, 3, 28, 307);
        const nDetail = this._fbm((x / w) * 64, (y / h) * 32, 2, 64, 709);

        // Organic coastline jitter using noise
        const shelf = shelfData[idx] / 255;
        const maskVal = rawMask[idx] / 255;
        const coastalField = maskVal * 0.65 + shelf * 0.55 + (n2 - 0.5) * 0.32 + (nDetail - 0.5) * 0.14;
        const isLand = coastalField > 0.56;

        let r, g, b, spec, bump;

        if (!isLand) {
          // Ocean bathymetry (deep abyssal blue -> turquoise continental shelf)
          const depth = Math.max(0, Math.min(1, 1.0 - shelf * 1.4 + (n1 - 0.5) * 0.25));
          const polarIce = absLat > 78 ? Math.max(0, Math.min(1, (absLat - 78 + (n1 - 0.5) * 8) / 8)) : 0;

          r = 5 + (1 - depth) * 14 + nDetail * 5;
          g = 22 + (1 - depth) * 48 + nDetail * 8;
          b = 58 + (1 - depth) * 52 + nDetail * 10;

          if (polarIce > 0.1) {
            r = r * (1 - polarIce) + 215 * polarIce;
            g = g * (1 - polarIce) + 228 * polarIce;
            b = b * (1 - polarIce) + 238 * polarIce;
          }

          spec = 220 * (1 - polarIce * 0.9);
          bump = 18 + nDetail * 8;
        } else {
          // Mountain ridge contribution
          let mtn = 0;
          for (let k = 0; k < ranges.length; k++) {
            const rg = ranges[k];
            const dx = (lon - rg[0]) / rg[2];
            const dy = (lat - rg[1]) / rg[3];
            const d2 = dx * dx + dy * dy;
            if (d2 < 3.0) {
              mtn = Math.max(mtn, rg[4] * Math.exp(-d2 * 1.2) * (0.65 + nDetail * 0.7));
            }
          }

          // Latitude + moisture biomes
          const moisture = this._fbm((x / w) * 6 + 3.1, (y / h) * 3 + 1.4, 3, 6, 511);
          const aridityBand =
            (lon > -16 && lon < 60 && lat > 14 && lat < 33) ||     // Sahara & Arabia
            (lon > 116 && lon < 143 && lat < -19 && lat > -32) ||  // Australian Outback
            (lon > 65 && lon < 110 && lat > 36 && lat < 46) ||     // Central Asia / Gobi
            (lon > -118 && lon < -102 && lat > 22 && lat < 37);    // SW US / Mexico

          if (absLat > 68 || (lat > 60 && lon > -68 && lon < -16) || mtn > 0.72) {
            // Polar ice, Greenland, high snow caps
            r = 212 + nDetail * 30;
            g = 222 + nDetail * 25;
            b = 232 + nDetail * 20;
          } else if (aridityBand && moisture < 0.62) {
            // Warm sandy desert & rocky plateaus
            const dMix = n1 * 0.6 + n2 * 0.4;
            r = 158 + dMix * 48;
            g = 132 + dMix * 40;
            b = 88 + dMix * 28;
          } else if (absLat < 16 && moisture > 0.42) {
            // Lush equatorial rainforest (Amazon, Congo, SE Asia)
            r = 22 + n2 * 26;
            g = 68 + n1 * 34 + nDetail * 14;
            b = 28 + nDetail * 12;
          } else if (absLat < 42) {
            // Subtropical / temperate forests & savannas
            const dry = Math.max(0, 0.55 - moisture);
            r = 46 + dry * 95 + n2 * 25;
            g = 86 + dry * 30 + n1 * 28;
            b = 36 + dry * 20 + nDetail * 10;
          } else {
            // Boreal taiga & northern tundra
            const t = (absLat - 42) / 26;
            r = 44 + t * 52 + n2 * 22;
            g = 72 + t * 18 + n1 * 22;
            b = 42 + t * 24 + nDetail * 10;
          }

          // Blend rocky gray/brown mountain slopes
          if (mtn > 0.28 && mtn <= 0.72) {
            const mt = (mtn - 0.28) / 0.44;
            r = r * (1 - mt * 0.6) + (115 + nDetail * 25) * mt * 0.6;
            g = g * (1 - mt * 0.6) + (104 + nDetail * 22) * mt * 0.6;
            b = b * (1 - mt * 0.6) + (90 + nDetail * 20) * mt * 0.6;
          }

          // Subtle crisp coastline rim highlight
          if (coastalField < 0.61) {
            r = r * 0.8 + 45 * 0.2;
            g = g * 0.8 + 90 * 0.2;
            b = b * 0.8 + 75 * 0.2;
          }

          spec = 12;
          bump = Math.min(255, 75 + n1 * 45 + n2 * 40 + nDetail * 28 + mtn * 120);
        }

        dayImg.data[idx] = Math.max(0, Math.min(255, r));
        dayImg.data[idx + 1] = Math.max(0, Math.min(255, g));
        dayImg.data[idx + 2] = Math.max(0, Math.min(255, b));
        dayImg.data[idx + 3] = 255;

        specImg.data[idx] = spec;
        specImg.data[idx + 1] = spec;
        specImg.data[idx + 2] = spec;
        specImg.data[idx + 3] = 255;

        bumpImg.data[idx] = bump;
        bumpImg.data[idx + 1] = bump;
        bumpImg.data[idx + 2] = bump;
        bumpImg.data[idx + 3] = 255;

        // Clouds: swirling trade-wind / mid-latitude bands + FBM
        const swirl = Math.sin(latRad * 3.0 + n1 * 3.5) * 0.08;
        const c1 = this._fbm((x / w) * 8 + swirl * 6, (y / h) * 4, 5, 8, 919);
        const c2 = this._fbm((x / w) * 18 - swirl * 4, (y / h) * 9, 4, 18, 1213);
        const itczBoost = Math.exp(-Math.pow((absLat - 4) / 10, 2)) * 0.14;
        const stormBelt = Math.exp(-Math.pow((absLat - 50) / 14, 2)) * 0.16;
        const cloudVal = (c1 * 0.65 + c2 * 0.35 + itczBoost + stormBelt) - 0.52;
        const cloudAlpha = Math.max(0, Math.min(1, cloudVal * 3.2)) * (0.45 + 0.55 * Math.max(0.15, cosLat));

        cloudImg.data[idx] = 242;
        cloudImg.data[idx + 1] = 247;
        cloudImg.data[idx + 2] = 255;
        cloudImg.data[idx + 3] = Math.floor(cloudAlpha * 230);
      }
    }

    dayCtx.putImageData(dayImg, 0, 0);
    specCtx.putImageData(specImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
    cloudCtx.putImageData(cloudImg, 0, 0);

    // 3. Night-lights canvas (warm golden clusters + sparkling highways on real land!)
    const nightCanvas = document.createElement('canvas');
    nightCanvas.width = w; nightCanvas.height = h;
    const nCtx = nightCanvas.getContext('2d');
    nCtx.fillStyle = '#000';
    nCtx.fillRect(0, 0, w, h);

    for (const [lon, lat, radDeg, inten] of this.CITY_CLUSTERS) {
      const cx = ((lon + 180) / 360) * w;
      const cy = ((90 - lat) / 180) * h;
      const rPx = (radDeg / 360) * w * 1.4;

      // Warm radial metropolitan glow
      const grad = nCtx.createRadialGradient(cx, cy, 0, cx, cy, rPx);
      grad.addColorStop(0, `rgba(255, 224, 155, ${0.85 * inten})`);
      grad.addColorStop(0.35, `rgba(255, 178, 72, ${0.42 * inten})`);
      grad.addColorStop(1, 'rgba(255, 130, 30, 0)');
      nCtx.fillStyle = grad;
      nCtx.beginPath();
      nCtx.arc(cx, cy, rPx, 0, Math.PI * 2);
      nCtx.fill();

      // Fine sparkling satellite towns
      const seed = Math.round((lon + 200) * 10 + (lat + 100) * 100);
      for (let s = 0; s < 26; s++) {
        const ang = this._hash(s, seed, 43) * Math.PI * 2;
        const dist = Math.pow(this._hash(s, seed, 89), 0.7) * rPx * 1.15;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.78;
        const bright = 0.35 + this._hash(s, seed, 131) * 0.65;
        nCtx.fillStyle = `rgba(255, 232, 175, ${bright * inten})`;
        nCtx.fillRect(px, py, s % 5 === 0 ? 1.8 : 1.0, s % 5 === 0 ? 1.8 : 1.0);
      }
    }

    // Mask night lights strictly onto land so oceans stay dark!
    nCtx.globalCompositeOperation = 'destination-in';
    nCtx.drawImage(maskCanvas, 0, 0);
    nCtx.globalCompositeOperation = 'source-over';

    const makeTex = (canvas, isColor = true) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 8;
      if (isColor && THREE.sRGBEncoding) {
        tex.encoding = THREE.LinearEncoding; // keep custom shader linear-consistent
      }
      tex.needsUpdate = true;
      return tex;
    };

    this._cache.earthMaps = {
      dayMap: makeTex(dayCanvas, true),
      nightMap: makeTex(nightCanvas, true),
      specularMap: makeTex(specCanvas, false),
      bumpMap: makeTex(bumpCanvas, false),
      cloudMap: makeTex(cloudCanvas, true)
    };

    return this._cache.earthMaps;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CUSTOM GLSL DAY/NIGHT EARTH SHADER (Terminator scattering, ocean glint, night lights)
  // ─────────────────────────────────────────────────────────────────────────
  static createEarthMesh(radius, sunDirection = new THREE.Vector3(100, 40, 80), segments = 64) {
    // Fast-path when served over HTTP(S): use real NASA GMAT Blue Marble / Black Marble immediately
    // without blocking the main thread on the 1024x512 procedural FBM generator!
    const isHttp = window.location && /^https?:/.test(window.location.protocol) && typeof THREE.TextureLoader === 'function';
    let maps;
    if (isHttp) {
      if (!this._cache.placeholderTex) {
        const pc = document.createElement('canvas');
        pc.width = 4; pc.height = 2;
        const pctx = pc.getContext('2d');
        pctx.fillStyle = '#071b33';
        pctx.fillRect(0, 0, 4, 2);
        this._cache.placeholderTex = new THREE.CanvasTexture(pc);
        const bc = document.createElement('canvas');
        bc.width = 4; bc.height = 2;
        const bctx = bc.getContext('2d');
        bctx.fillStyle = '#000';
        bctx.fillRect(0, 0, 4, 2);
        this._cache.placeholderDarkTex = new THREE.CanvasTexture(bc);
      }
      maps = {
        dayMap: this._cache.gmatEarthDay || this._cache.placeholderTex,
        nightMap: this._cache.gmatEarthNight || this._cache.placeholderDarkTex,
        specularMap: this._cache.placeholderDarkTex,
        bumpMap: this._cache.placeholderDarkTex,
        cloudMap: this._cache.placeholderDarkTex
      };
    } else {
      maps = this.getEarthTextures();
    }
    const sunDirNorm = sunDirection.clone().normalize();
    const group = new THREE.Group();

    const earthMat = new THREE.ShaderMaterial({
      uniforms: {
        dayTex: { value: maps.dayMap },
        nightTex: { value: maps.nightMap },
        specTex: { value: maps.specularMap },
        bumpTex: { value: maps.bumpMap },
        sunDir: { value: sunDirNorm }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D dayTex;
        uniform sampler2D nightTex;
        uniform sampler2D specTex;
        uniform sampler2D bumpTex;
        uniform vec3 sunDir;

        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 L = normalize(sunDir);
          vec3 V = normalize(cameraPosition - vWorldPos);

          // Cheap derivative-free bump perturbation for terrain crispness
          float bCenter = texture2D(bumpTex, vUv).r;
          float bRight  = texture2D(bumpTex, vUv + vec2(0.000976, 0.0)).r;
          float bUp     = texture2D(bumpTex, vUv + vec2(0.0, 0.001953)).r;
          vec3 upRef = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(upRef, N));
          vec3 B = normalize(cross(N, T));
          vec3 Nbumped = normalize(N - (T * (bRight - bCenter) + B * (bUp - bCenter)) * 3.8);

          float NdotL = dot(Nbumped, L);
          float rawNdotL = dot(N, L);

          // Smooth day/night terminator blend
          float dayFactor = smoothstep(-0.18, 0.22, rawNdotL);
          float diffuse = max(NdotL, 0.0);

          vec3 dayColor = texture2D(dayTex, vUv).rgb;
          vec3 nightColor = texture2D(nightTex, vUv).rgb;
          float oceanMask = texture2D(specTex, vUv).r;

          // Subtle warm sunlight tint + ambient earthshine on dark side
          vec3 litDay = dayColor * (diffuse * 1.18 + 0.045);

          // Blinn-Phong specular sunglint on oceans
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * oceanMask * smoothstep(0.0, 0.25, rawNdotL);
          litDay += vec3(0.95, 0.92, 0.85) * spec * 0.65;

          // Atmospheric twilight scattering band along the terminator
          float twilight = exp(-pow(rawNdotL * 4.5, 2.0)) * 0.42;
          litDay += vec3(0.95, 0.38, 0.14) * twilight * (0.35 + 0.65 * dayFactor);

          // City lights glow purely on the night side
          float nightMask = smoothstep(0.08, -0.22, rawNdotL);
          vec3 cityGlow = nightColor * nightMask * 1.65;

          // Subtle orbital blue Fresnel horizon rim (ISS-style aerial perspective)
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
          vec3 rimColor = mix(vec3(0.06, 0.18, 0.42), vec3(0.32, 0.68, 1.0), smoothstep(-0.3, 0.35, rawNdotL));
          float rimStrength = fresnel * (0.28 + 0.62 * smoothstep(-0.35, 0.4, rawNdotL));

          vec3 finalColor = litDay * dayFactor + dayColor * 0.025 * (1.0 - dayFactor) + cityGlow + rimColor * rimStrength;
          gl_FragColor = vec4(finalColor, 1.0);
        }
      `
    });

    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments), earthMat);
    earthMesh.name = 'vyoma_earth_surface';
    group.add(earthMesh);

    // Animated independent cloud deck slightly above surface
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: {
        cloudTex: { value: maps.cloudMap },
        sunDir: { value: sunDirNorm }
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D cloudTex;
        uniform vec3 sunDir;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        void main() {
          vec4 c = texture2D(cloudTex, vUv);
          float rawNdotL = dot(normalize(vWorldNormal), normalize(sunDir));
          float lit = smoothstep(-0.22, 0.35, rawNdotL);
          float twilight = exp(-pow(rawNdotL * 5.0, 2.0)) * 0.25;
          vec3 col = c.rgb * (lit * 1.08 + 0.05) + vec3(1.0, 0.48, 0.22) * twilight;
          gl_FragColor = vec4(col, c.a * (0.18 + 0.78 * lit));
        }
      `
    });
    const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, segments, segments), cloudMat);
    cloudMesh.name = 'vyoma_earth_clouds';
    group.add(cloudMesh);

    // Outer Rayleigh atmospheric halo (BackSide Fresnel scattering)
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        sunDir: { value: sunDirNorm }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 sunDir;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          // On a BackSide sphere, dot(-N, V) is 0 at the outer edge and ~0.43 at Earth's horizon.
          // Map 0 -> 0.50 smoothly so the glow peaks right along Earth's horizon and fades into space.
          float d = max(dot(-N, V), 0.0);
          float rim = clamp(d / 0.52, 0.0, 1.0);
          float intensity = pow(rim, 2.4) * 1.15;
          float nDotL = dot(N, normalize(sunDir));
          float sunSide = smoothstep(-0.35, 0.38, nDotL);
          vec3 dayBlue = vec3(0.24, 0.66, 1.0);
          vec3 nightBlue = vec3(0.05, 0.14, 0.35);
          vec3 duskTint = vec3(1.0, 0.42, 0.16);
          float dusk = exp(-pow(nDotL * 4.0, 2.0)) * 0.45;
          vec3 glow = mix(nightBlue, dayBlue, sunSide) + duskTint * dusk;
          gl_FragColor = vec4(glow, intensity * (0.24 + 0.85 * sunSide));
        }
      `
    });
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.11, segments, segments), atmoMat);
    atmoMesh.name = 'vyoma_earth_atmosphere';
    group.add(atmoMesh);

    group.userData = {
      surface: earthMesh,
      clouds: cloudMesh,
      atmosphere: atmoMesh,
      material: earthMat,
      updateSunDir: (dir) => {
        const d = dir.clone().normalize();
        earthMat.uniforms.sunDir.value.copy(d);
        cloudMat.uniforms.sunDir.value.copy(d);
        atmoMat.uniforms.sunDir.value.copy(d);
      }
    };

    // Auto-upgrade to real NASA GMAT Blue Marble + Black Marble textures when served over HTTP(S)
    if (window.location && /^https?:/.test(window.location.protocol) && typeof THREE.TextureLoader === 'function') {
      const loader = new THREE.TextureLoader();
      if (!this._cache.gmatEarthDay) {
        this._cache.gmatEarthDay = loader.load('data/graphics/texture/ModifiedBlueMarble.jpg', (tex) => {
          tex.anisotropy = 8;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          earthMat.uniforms.dayTex.value = tex;
        }, undefined, () => { /* keep procedural fallback */ });
      } else {
        earthMat.uniforms.dayTex.value = this._cache.gmatEarthDay;
      }

      if (!this._cache.gmatEarthNight) {
        this._cache.gmatEarthNight = loader.load('data/graphics/texture/ModifiedBlueMarble_night.jpg', (tex) => {
          tex.anisotropy = 8;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          earthMat.uniforms.nightTex.value = tex;
        }, undefined, () => { /* keep procedural fallback */ });
      } else {
        earthMat.uniforms.nightTex.value = this._cache.gmatEarthNight;
      }
    }

    return group;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // HIGH-RESOLUTION CRATERED MOON TEXTURE SUITE (Cached!)
  // ─────────────────────────────────────────────────────────────────────────
  static getMoonTextures() {
    if (this._cache.moonMaps) return this._cache.moonMaps;

    const w = 1024;
    const h = 512;

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = w; albedoCanvas.height = h;
    const aCtx = albedoCanvas.getContext('2d');
    const aImg = aCtx.createImageData(w, h);

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w; bumpCanvas.height = h;
    const bCtx = bumpCanvas.getContext('2d');
    const bImg = bCtx.createImageData(w, h);

    // Prominent lunar maria (approximate selenographic locations)
    const maria = [
      [-45, 18, 24, 18, 0.55], // Oceanus Procellarum
      [-16, 33, 17, 14, 0.52], // Mare Imbrium
      [18, 28, 12, 10, 0.50],  // Mare Serenitatis
      [31, 8, 14, 11, 0.52],   // Mare Tranquillitatis
      [57, 17, 9, 7, 0.54],    // Mare Crisium
      [48, -4, 10, 9, 0.45],   // Mare Fecunditatis
      [-20, -21, 12, 9, 0.44], // Mare Nubium
      [-38, -24, 9, 8, 0.42],  // Mare Humorum
      [2, 2, 10, 8, 0.40]      // Sinus Medii
    ];

    // Pre-generate deterministic impact craters
    const craters = [];
    for (let i = 0; i < 240; i++) {
      const lon = this._hash(i, 1, 777) * 360 - 180;
      const lat = Math.asin(this._hash(i, 2, 777) * 2 - 1) * (180 / Math.PI);
      const rad = i < 18 ? (4.5 + this._hash(i, 3, 777) * 9.0) : (0.9 + Math.pow(this._hash(i, 3, 777), 2) * 5.0);
      const hasRays = i < 5;
      craters.push({ lon, lat, rad, hasRays });
    }

    for (let y = 0; y < h; y++) {
      const lat = 90 - (y / h) * 180;
      const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      for (let x = 0; x < w; x++) {
        const lon = (x / w) * 360 - 180;
        const idx = (y * w + x) * 4;

        const n1 = this._fbm((x / w) * 12, (y / h) * 6, 4, 12, 202);
        const n2 = this._fbm((x / w) * 36, (y / h) * 18, 3, 36, 404);

        // Highlands base regolith tone
        let shade = 158 + (n1 - 0.5) * 44 + (n2 - 0.5) * 26;
        let elev = 128 + (n1 - 0.5) * 55 + (n2 - 0.5) * 32;

        // Darken basaltic maria plains
        for (let m = 0; m < maria.length; m++) {
          const mr = maria[m];
          const dx = (lon - mr[0]) / mr[2];
          const dy = (lat - mr[1]) / mr[3];
          const d2 = dx * dx + dy * dy;
          if (d2 < 2.2) {
            const blend = Math.exp(-d2 * 1.45) * (0.7 + 0.5 * n1);
            shade -= blend * 92 * mr[4];
            elev -= blend * 40;
          }
        }

        // Layer impact craters (darkened basin + bright ejecta rim)
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dLon = (lon - cr.lon) * cosLat;
          const dLat = lat - cr.lat;
          const d = Math.sqrt(dLon * dLon + dLat * dLat) / cr.rad;
          if (d < 1.9) {
            if (d < 0.85) {
              const bowl = 1.0 - (d / 0.85) * (d / 0.85);
              elev -= bowl * 36;
              shade -= bowl * 14;
            } else if (d < 1.25) {
              const rim = Math.exp(-Math.pow((d - 1.0) * 5.0, 2));
              elev += rim * 32;
              shade += rim * 26;
            } else if (cr.hasRays) {
              const ang = Math.atan2(dLat, dLon);
              const ray = Math.max(0, Math.sin(ang * 11 + c) * Math.cos(ang * 5 - c));
              shade += ray * Math.max(0, 1.0 - (d - 1.25) / 0.65) * 32;
            }
          }
        }

        shade = Math.max(38, Math.min(238, shade));
        elev = Math.max(0, Math.min(255, elev));

        // Slight warm-grey lunar regolith chromaticity
        aImg.data[idx] = shade;
        aImg.data[idx + 1] = shade * 0.985;
        aImg.data[idx + 2] = shade * 0.96;
        aImg.data[idx + 3] = 255;

        bImg.data[idx] = elev;
        bImg.data[idx + 1] = elev;
        bImg.data[idx + 2] = elev;
        bImg.data[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    const map = new THREE.CanvasTexture(albedoCanvas);
    map.anisotropy = 8;
    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.anisotropy = 8;

    this._cache.moonMaps = { map, bumpMap };
    return this._cache.moonMaps;
  }

  static createMoonMesh(radius, segments = 48) {
    // Fast-path on HTTP(S): load real NASA GMAT Moon mosaic without blocking on procedural crater FBM
    const isHttp = window.location && /^https?:/.test(window.location.protocol) && typeof THREE.TextureLoader === 'function';
    const mat = new THREE.MeshStandardMaterial({
      color: isHttp ? 0xd1d5db : 0xffffff,
      roughness: 0.94,
      metalness: 0.02
    });
    if (!isHttp) {
      const maps = this.getMoonTextures();
      mat.map = maps.map;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = radius * 0.045;
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments), mat);
    mesh.name = 'vyoma_moon';

    // Auto-upgrade to real NASA GMAT Moon mosaic when served over HTTP(S)
    if (isHttp) {
      if (!this._cache.gmatMoonMap) {
        const loader = new THREE.TextureLoader();
        this._cache.gmatMoonMap = loader.load('data/graphics/texture/Moon_HermesCelestiaMotherlode.jpg', (tex) => {
          tex.anisotropy = 8;
          mat.color.setHex(0xffffff);
          mat.map = tex;
          mat.needsUpdate = true;
        }, undefined, () => {
          const maps = this.getMoonTextures();
          mat.map = maps.map; mat.bumpMap = maps.bumpMap; mat.bumpScale = radius * 0.045;
          mat.needsUpdate = true;
        });
      } else {
        mat.color.setHex(0xffffff);
        mat.map = this._cache.gmatMoonMap;
        mat.needsUpdate = true;
      }
    }

    return mesh;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SPACECRAFT PBR TEXTURES (Crinkled Gold MLI Foil & GaAs Solar Array Cells)
  // ─────────────────────────────────────────────────────────────────────────
  static getMLIBumpTexture() {
    if (this._cache.mliBumpTex) return this._cache.mliBumpTex;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Faceted crinkled foil ridges
        const f1 = Math.abs(this._fbm(x / 18, y / 18, 3, 0, 31) - 0.5) * 2.0;
        const f2 = Math.abs(this._fbm(x / 7, y / 7, 2, 0, 73) - 0.5) * 2.0;
        const v = Math.floor(Math.max(0, Math.min(255, (1.0 - (f1 * 0.65 + f2 * 0.35)) * 255)));
        const idx = (y * size + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this._cache.mliBumpTex = tex;
    return tex;
  }

  static getSolarCellTextures() {
    if (this._cache.solarCellTex) {
      return { map: this._cache.solarCellTex, bumpMap: this._cache.solarCellBumpTex };
    }
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');

    const bCanvas = document.createElement('canvas');
    bCanvas.width = w; bCanvas.height = h;
    const bCtx = bCanvas.getContext('2d');

    // Deep dark backing substrate
    ctx.fillStyle = '#070f20';
    ctx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 4;
    const pad = 4;
    const cw = (w - pad * (cols + 1)) / cols;
    const ch = (h - pad * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (cw + pad);
        const y = pad + r * (ch + pad);

        // Triple-junction GaAs dark iridescent blue cell gradient
        const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
        grad.addColorStop(0, '#0f2557');
        grad.addColorStop(0.5, '#17387a');
        grad.addColorStop(1, '#0b1e48');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw, ch);

        // Corner bevel triangles (authentic space solar cell corners)
        ctx.fillStyle = '#c0c8d6';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + cw, y); ctx.lineTo(x + cw - 6, y); ctx.lineTo(x + cw, y + 6); ctx.closePath(); ctx.fill();

        // Fine silver micro-grid fingers
        ctx.strokeStyle = 'rgba(186, 206, 235, 0.35)';
        ctx.lineWidth = 0.8;
        for (let g = 1; g < 6; g++) {
          const gy = y + (ch / 6) * g;
          ctx.beginPath(); ctx.moveTo(x + 2, gy); ctx.lineTo(x + cw - 2, gy); ctx.stroke();
        }

        // Dual vertical silver busbars
        ctx.fillStyle = 'rgba(210, 224, 245, 0.72)';
        ctx.fillRect(x + cw * 0.25, y, 1.4, ch);
        ctx.fillRect(x + cw * 0.75, y, 1.4, ch);

        bCtx.fillStyle = '#d8d8d8';
        bCtx.fillRect(x, y, cw, ch);
      }
    }

    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = 8;
    const bumpMap = new THREE.CanvasTexture(bCanvas);
    this._cache.solarCellTex = map;
    this._cache.solarCellBumpTex = bumpMap;
    return { map, bumpMap };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // DEEP-SPACE ENVIRONMENT: SPECTRAL STARFIELD, MILKY WAY & SUN CORONA
  // ─────────────────────────────────────────────────────────────────────────
  static getStarSprite() {
    if (this._cache.starSprite) return this._cache.starSprite;
    const s = 64;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.45, 'rgba(200,220,255,0.28)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    this._cache.starSprite = new THREE.CanvasTexture(c);
    return this._cache.starSprite;
  }

  static getSunCoronaTexture() {
    if (this._cache.sunCoronaTex) return this._cache.sunCoronaTex;
    const s = 256;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
    g.addColorStop(0.08, 'rgba(255, 244, 210, 0.95)');
    g.addColorStop(0.22, 'rgba(255, 200, 130, 0.42)');
    g.addColorStop(0.55, 'rgba(130, 170, 255, 0.08)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Subtle crisp optical diffraction spikes
    ctx.save();
    ctx.translate(s / 2, s / 2);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 4);
      const sg = ctx.createLinearGradient(-s / 2, 0, s / 2, 0);
      sg.addColorStop(0, 'rgba(255,240,210,0)');
      sg.addColorStop(0.5, 'rgba(255,248,230,0.28)');
      sg.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(-s * 0.46, -1.2, s * 0.92, 2.4);
    }
    ctx.restore();

    this._cache.sunCoronaTex = new THREE.CanvasTexture(c);
    return this._cache.sunCoronaTex;
  }

  static createDeepSpaceBackdrop(sunPosition = new THREE.Vector3(100, 40, 80), starRadius = 620) {
    const group = new THREE.Group();
    const starSprite = this.getStarSprite();

    // 1. Subtle Milky Way Galactic Dust Band (inclined equirectangular sky sphere)
    const skyW = 1024;
    const skyH = 512;
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = skyW; skyCanvas.height = skyH;
    const sCtx = skyCanvas.getContext('2d');
    const sImg = sCtx.createImageData(skyW, skyH);

    for (let y = 0; y < skyH; y++) {
      const lat = 0.5 - y / skyH; // -0.5..0.5
      for (let x = 0; x < skyW; x++) {
        const u = x / skyW;
        // Inclined galactic plane curve
        const planeOffset = Math.sin(u * Math.PI * 2 + 0.8) * 0.16;
        const dPlane = lat - planeOffset;
        const band = Math.exp(-Math.pow(dPlane / 0.11, 2));
        const dust = this._fbm(u * 14, (y / skyH) * 7, 4, 14, 881);
        const rift = this._fbm(u * 26 + 1.3, (y / skyH) * 13, 3, 26, 991);
        const glow = band * Math.max(0, dust - 0.25) * (0.55 + 0.45 * (1 - rift * 0.65));

        const idx = (y * skyW + x) * 4;
        // Deep obsidian space + subtle indigo-amber Milky Way core
        const coreBoost = Math.exp(-Math.pow((u - 0.62) / 0.14, 2)) * band;
        sImg.data[idx] = Math.min(255, 2 + glow * 34 + coreBoost * 24);
        sImg.data[idx + 1] = Math.min(255, 4 + glow * 42 + coreBoost * 18);
        sImg.data[idx + 2] = Math.min(255, 11 + glow * 72 + coreBoost * 16);
        sImg.data[idx + 3] = 255;
      }
    }
    sCtx.putImageData(sImg, 0, 0);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(starRadius * 1.15, 32, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false })
    );
    group.add(skyMesh);

    // 2. Spectral-class Starfield (~2800 stars, concentrated along galactic plane)
    const count = 2800;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const spectralPalette = [
      [0.62, 0.78, 1.00], // O/B Blue-white
      [0.82, 0.88, 1.00], // A White-blue
      [1.00, 0.99, 0.96], // F Pure white
      [1.00, 0.93, 0.78], // G Sun-like warm white
      [1.00, 0.79, 0.56], // K Pale orange
      [0.98, 0.66, 0.48]  // M Soft red-orange
    ];

    for (let i = 0; i < count; i++) {
      const r = starRadius * (0.72 + Math.random() * 0.28);
      const theta = Math.random() * Math.PI * 2;
      let phi;
      if (i < count * 0.35) {
        // Concentrate 35% near inclined Milky Way plane
        const bandLat = (Math.random() - 0.5 + (Math.random() - 0.5)) * 0.28 + Math.sin(theta + 0.8) * 0.42;
        phi = Math.PI / 2 - Math.max(-1.45, Math.min(1.45, bandLat));
      } else {
        phi = Math.acos(Math.random() * 2 - 1);
      }

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = spectralPalette[Math.floor(Math.random() * spectralPalette.length)];
      const mag = 0.35 + Math.pow(Math.random(), 2.2) * 0.65;
      col[i * 3] = tint[0] * mag;
      col[i * 3 + 1] = tint[1] * mag;
      col[i * 3 + 2] = tint[2] * mag;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const starMat = new THREE.PointsMaterial({
      size: starRadius * 0.0085,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    group.add(new THREE.Points(starGeo, starMat));

    // 3. Bright Hero Stars (slightly larger crisp points)
    const heroCount = 120;
    const hPos = new Float32Array(heroCount * 3);
    const hCol = new Float32Array(heroCount * 3);
    for (let i = 0; i < heroCount; i++) {
      const r = starRadius * 0.88;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      hPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      hPos[i * 3 + 1] = r * Math.cos(phi);
      hPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = spectralPalette[i % spectralPalette.length];
      hCol[i * 3] = tint[0]; hCol[i * 3 + 1] = tint[1]; hCol[i * 3 + 2] = tint[2];
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    hGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    group.add(new THREE.Points(hGeo, new THREE.PointsMaterial({
      size: starRadius * 0.017,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })));

    // 4. Distant Sun Disc & Soft Corona Lens Sprite aligned with sunLight direction
    const sunDir = sunPosition.clone().normalize().multiplyScalar(starRadius * 0.9);
    const sunSpriteMat = new THREE.SpriteMaterial({
      map: this.getSunCoronaTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sunSprite = new THREE.Sprite(sunSpriteMat);
    sunSprite.position.copy(sunDir);
    sunSprite.scale.set(starRadius * 0.24, starRadius * 0.24, 1);
    group.add(sunSprite);

    // 5. Real NASA GMAT HYG v3 Astronomical Star Catalog + Constellations (when served via HTTP/HTTPS)
    if (window.location && /^https?:/.test(window.location.protocol) && typeof fetch === 'function') {
      this._attachGMATStarCatalog(group, starRadius, starSprite);
    }

    return group;
  }

  // Convert astronomical B-V color index (ci) to RGB [0..1] (Ballesteros approximation)
  static _bvToRGB(ci) {
    const bv = Math.max(-0.4, Math.min(2.0, isNaN(ci) ? 0.3 : ci));
    const t = 4600 * (1.0 / (0.92 * bv + 1.7) + 1.0 / (0.92 * bv + 0.62));
    let r, g, b;
    if (t >= 6600) {
      r = 0.78 + 0.22 * Math.exp(-(t - 6600) / 5000);
      g = 0.85 + 0.15 * Math.exp(-(t - 6600) / 8000);
      b = 1.0;
    } else if (t >= 4500) {
      r = 1.0;
      g = 0.84 + 0.16 * ((t - 4500) / 2100);
      b = 0.68 + 0.32 * ((t - 4500) / 2100);
    } else {
      r = 1.0;
      g = 0.65 + 0.19 * Math.max(0, (t - 3000) / 1500);
      b = 0.45 + 0.23 * Math.max(0, (t - 3000) / 1500);
    }
    return [r, g, b];
  }

  static _attachGMATStarCatalog(targetGroup, starRadius, starSprite) {
    if (!this._cache.hygStarsPromise) {
      this._cache.hygStarsPromise = fetch('data/graphics/stars/inp_StarsHYGv3.txt')
        .then(r => r.ok ? r.text() : null)
        .then(txt => {
          if (!txt) return null;
          const lines = txt.split(/\r?\n/);
          const ra = [];
          const dec = [];
          const mag = [];
          const ci = [];
          // Parse up to ~6500 brightest naked-eye stars (mag <= 6.2)
          for (let i = 1; i < lines.length && ra.length < 6500; i++) {
            const p = lines[i].split('\t');
            if (p.length < 4) continue;
            const m = parseFloat(p[2]);
            if (isNaN(m) || m > 6.3) continue;
            const raH = parseFloat(p[0]);
            const decD = parseFloat(p[1]);
            if (isNaN(raH) || isNaN(decD)) continue;
            ra.push((raH * 15.0 * Math.PI) / 180.0);
            dec.push((decD * Math.PI) / 180.0);
            mag.push(m);
            ci.push(parseFloat(p[3]));
          }
          return { ra, dec, mag, ci };
        })
        .catch(() => null);
    }

    this._cache.hygStarsPromise.then(data => {
      if (!data || data.ra.length === 0) return;
      const n = data.ra.length;
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      const r = starRadius * 0.94;
      for (let i = 0; i < n; i++) {
        const cDec = Math.cos(data.dec[i]);
        // Equatorial J2000 -> Three.js Y-up
        pos[i * 3] = r * cDec * Math.cos(data.ra[i]);
        pos[i * 3 + 1] = r * Math.sin(data.dec[i]);
        pos[i * 3 + 2] = -r * cDec * Math.sin(data.ra[i]);

        const rgb = this._bvToRGB(data.ci[i]);
        const brightness = Math.max(0.2, Math.min(1.0, Math.pow(10, -0.18 * (data.mag[i] + 0.5))));
        col[i * 3] = rgb[0] * brightness;
        col[i * 3 + 1] = rgb[1] * brightness;
        col[i * 3 + 2] = rgb[2] * brightness;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({
        size: starRadius * 0.011,
        map: starSprite,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      pts.name = 'vyoma_gmat_hyg_stars';
      targetGroup.add(pts);
    });

    // Subtle real constellation asterisms from GMAT inp_Constellation.txt
    if (!this._cache.constellationPromise) {
      this._cache.constellationPromise = fetch('data/graphics/stars/inp_Constellation.txt')
        .then(r => r.ok ? r.text() : null)
        .then(txt => {
          if (!txt) return null;
          const lines = txt.split(/\r?\n/);
          const segs = [];
          for (const raw of lines) {
            const line = raw.trim();
            if (!line || line.startsWith('#') || line.startsWith('N')) continue;
            const nums = line.split('#')[0].trim().split(/\s+/).map(Number);
            if (nums.length >= 4 && nums.every(v => !isNaN(v))) {
              segs.push(nums[0], nums[1], nums[2], nums[3]);
            }
          }
          return segs;
        })
        .catch(() => null);
    }

    this._cache.constellationPromise.then(segs => {
      if (!segs || segs.length < 4) return;
      const numSegs = Math.floor(segs.length / 4);
      const verts = new Float32Array(numSegs * 6);
      const r = starRadius * 0.96;
      const toVec = (decDeg, raH) => {
        const decR = (decDeg * Math.PI) / 180.0;
        const raR = (raH * 15.0 * Math.PI) / 180.0;
        return [r * Math.cos(decR) * Math.cos(raR), r * Math.sin(decR), -r * Math.cos(decR) * Math.sin(raR)];
      };
      for (let i = 0; i < numSegs; i++) {
        const a = toVec(segs[i * 4], segs[i * 4 + 1]);
        const b = toVec(segs[i * 4 + 2], segs[i * 4 + 3]);
        verts[i * 6] = a[0]; verts[i * 6 + 1] = a[1]; verts[i * 6 + 2] = a[2];
        verts[i * 6 + 3] = b[0]; verts[i * 6 + 4] = b[1]; verts[i * 6 + 5] = b[2];
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.14,
        depthWrite: false
      }));
      lines.name = 'vyoma_gmat_constellations';
      targetGroup.add(lines);
    });
  }

  /**
   * Create textured Solar System planet mesh using NASA GMAT textures when on HTTP(S)
   */
  static createPlanetMesh(bodyKey, radius = 1.0, segments = 40) {
    const info = (typeof ASTRO_CONSTANTS !== 'undefined' && ASTRO_CONSTANTS.SOLAR_SYSTEM)
      ? ASTRO_CONSTANTS.SOLAR_SYSTEM[bodyKey]
      : null;
    if (bodyKey === 'EARTH') {
      return this.createEarthMesh(radius, new THREE.Vector3(-1, 0.15, 0), segments);
    }

    const group = new THREE.Group();
    const fallbackColor = info ? info.color : 0x94a3b8;
    const isSun = bodyKey === 'SUN';

    const mat = isSun
      ? new THREE.MeshBasicMaterial({ color: fallbackColor })
      : new THREE.MeshStandardMaterial({ color: fallbackColor, roughness: 0.85, metalness: 0.05 });

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments), mat);
    group.add(sphere);

    if (isSun) {
      const corona = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.getSunCoronaTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      corona.scale.set(radius * 5.2, radius * 5.2, 1);
      group.add(corona);
    }

    if (bodyKey === 'SATURN') {
      const ringGeo = new THREE.RingGeometry(radius * 1.35, radius * 2.35, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd6be8a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.62
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2 - 0.46;
      group.add(ring);
    }

    if (info && info.texture && window.location && /^https?:/.test(window.location.protocol) && typeof THREE.TextureLoader === 'function') {
      const loader = new THREE.TextureLoader();
      loader.load(info.texture, (tex) => {
        tex.anisotropy = 4;
        mat.map = tex;
        if (!isSun) mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      }, undefined, () => { /* keep fallback color */ });
    }

    return group;
  }

  /**
   * Vue-Cesium-inspired 3D Ground Station Visibility Dome Ring on Earth surface
   */
  static createGroundCoverageRing(latDeg, lonDeg, earthRadiusUnits, angularRadiusDeg = 18, colorHex = 0x10b981) {
    const phi0 = (latDeg * Math.PI) / 180.0;
    const lam0 = (lonDeg * Math.PI) / 180.0;
    const alpha = (angularRadiusDeg * Math.PI) / 180.0;
    const r = earthRadiusUnits * 1.008;

    const pts = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const az = (i / steps) * 2 * Math.PI;
      const lat = Math.asin(Math.sin(phi0) * Math.cos(alpha) + Math.cos(phi0) * Math.sin(alpha) * Math.cos(az));
      const lon = lam0 + Math.atan2(Math.sin(az) * Math.sin(alpha) * Math.cos(phi0), Math.cos(alpha) - Math.sin(phi0) * Math.sin(lat));
      pts.push(new THREE.Vector3(
        r * Math.cos(lat) * Math.cos(lon),
        r * Math.sin(lat),
        -r * Math.cos(lat) * Math.sin(lon)
      ));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.6 }));
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PROCEDURAL SPACE ENVIRONMENT MAP (PMREM) FOR REALISTIC PBR REFLECTIONS
  // Makes Gold MLI foil, solar arrays, titanium nozzles & aluminum gleam!
  // ─────────────────────────────────────────────────────────────────────────
  static applySpaceEnvMap(renderer, scene) {
    if (!renderer || !scene || !THREE.PMREMGenerator) return;
    try {
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x050b18);

      // Bright key sun reflection panel
      const sunPanel = new THREE.Mesh(
        new THREE.SphereGeometry(4, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff3dd })
      );
      sunPanel.position.set(16, 8, 12);
      envScene.add(sunPanel);

      // Broad Earthshine cyan-blue bounce dome below
      const earthBounce = new THREE.Mesh(
        new THREE.SphereGeometry(14, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x1e6ea8 })
      );
      earthBounce.position.set(-4, -18, 2);
      envScene.add(earthBounce);

      // Subtle violet rim bounce for metallic silhouette readability
      const rimBounce = new THREE.Mesh(
        new THREE.SphereGeometry(6, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x263d6a })
      );
      rimBounce.position.set(-14, 10, -12);
      envScene.add(rimBounce);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(envScene, 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();
    } catch (e) {
      // Fallback gracefully on constrained WebGL contexts
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CRISP FLOATING 3D TEXT LABEL SPRITE (L1-L5, EARTH, MOON, PERIGEE, APOGEE)
  // ─────────────────────────────────────────────────────────────────────────
  static createLabelSprite(text, color = '#00f0ff', scale = 1.0) {
    const canvas = document.createElement('canvas');
    const w = 256;
    const h = 64;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);
    ctx.font = 'bold 28px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle dark pill backdrop for contrast against stars & orbits
    const tw = Math.min(w - 16, ctx.measureText(text).width + 28);
    ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect((w - tw) / 2, 12, tw, 40, 8) : ctx.rect((w - tw) / 2, 12, tw, 40);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, 33);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.4 * scale, 0.6 * scale, 1);
    sprite.renderOrder = 20;
    return sprite;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // AUTHENTIC CRTBP HILL'S ZERO-VELOCITY CONTOURS (Marching Squares on 2Ω = C_J)
  // Returns array of line segments: [[x0, y0, x1, y1], ...] in synodic DU
  // ─────────────────────────────────────────────────────────────────────────
  static computeZVCContours(mu, cjTarget, bounds = { xMin: -1.45, xMax: 1.45, yMin: -1.3, yMax: 1.3 }, nx = 96, ny = 88) {
    const dx = (bounds.xMax - bounds.xMin) / nx;
    const dy = (bounds.yMax - bounds.yMin) / ny;

    const field = new Float32Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) {
      const y = bounds.yMin + j * dy;
      for (let i = 0; i <= nx; i++) {
        const x = bounds.xMin + i * dx;
        const r1 = Math.sqrt((x + mu) * (x + mu) + y * y);
        const r2 = Math.sqrt((x - 1 + mu) * (x - 1 + mu) + y * y);
        const twoOmega = x * x + y * y + (2 * (1 - mu)) / Math.max(0.025, r1) + (2 * mu) / Math.max(0.025, r2);
        field[j * (nx + 1) + i] = twoOmega - cjTarget;
      }
    }

    const segments = [];
    const interp = (xA, yA, vA, xB, yB, vB) => {
      const denom = vB - vA;
      const t = Math.abs(denom) > 1e-10 ? Math.max(0, Math.min(1, -vA / denom)) : 0.5;
      return [xA + t * (xB - xA), yA + t * (yB - yA)];
    };

    for (let j = 0; j < ny; j++) {
      const y0 = bounds.yMin + j * dy;
      const y1 = y0 + dy;
      for (let i = 0; i < nx; i++) {
        const x0 = bounds.xMin + i * dx;
        const x1 = x0 + dx;

        const v00 = field[j * (nx + 1) + i];         // bottom-left
        const v10 = field[j * (nx + 1) + i + 1];     // bottom-right
        const v11 = field[(j + 1) * (nx + 1) + i + 1]; // top-right
        const v01 = field[(j + 1) * (nx + 1) + i];   // top-left

        const mask =
          (v00 > 0 ? 1 : 0) |
          (v10 > 0 ? 2 : 0) |
          (v11 > 0 ? 4 : 0) |
          (v01 > 0 ? 8 : 0);
        if (mask === 0 || mask === 15) continue;

        const bottom = () => interp(x0, y0, v00, x1, y0, v10);
        const right  = () => interp(x1, y0, v10, x1, y1, v11);
        const top    = () => interp(x0, y1, v01, x1, y1, v11);
        const left   = () => interp(x0, y0, v00, x0, y1, v01);

        const push = (a, b) => segments.push([a[0], a[1], b[0], b[1]]);
        switch (mask) {
          case 1: case 14: push(left(), bottom()); break;
          case 2: case 13: push(bottom(), right()); break;
          case 3: case 12: push(left(), right()); break;
          case 4: case 11: push(right(), top()); break;
          case 5: push(left(), top()); push(bottom(), right()); break;
          case 6: case 9: push(bottom(), top()); break;
          case 7: case 8: push(left(), top()); break;
          case 10: push(left(), bottom()); push(right(), top()); break;
        }
      }
    }
    return segments;
  }

  // Soft additive glow sprite for thrusters, beacons & satellites
  static getGlowSprite() {
    if (this._cache.glowSprite) return this._cache.glowSprite;
    const s = 64;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    this._cache.glowSprite = new THREE.CanvasTexture(c);
    return this._cache.glowSprite;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // DRAW WORLD COASTLINES ON 2D CANVAS (for Module F Ground Track Map)
  // ─────────────────────────────────────────────────────────────────────────
  static drawWorldMap2D(ctx, w, h) {
    // Ocean depth gradient
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, '#071426');
    oceanGrad.addColorStop(0.2, '#040c1a');
    oceanGrad.addColorStop(0.5, '#051122');
    oceanGrad.addColorStop(0.8, '#040c1a');
    oceanGrad.addColorStop(1, '#071426');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle lat/lon graticule
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 12) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += h / 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // Equator accent
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.18)';
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    // Real filled continents with crisp coastline outline
    ctx.fillStyle = '#0e283b';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.0;
    for (const poly of this.WORLD_POLYGONS) {
      ctx.beginPath();
      for (let i = 0; i < poly.length; i++) {
        const px = ((poly[i][0] + 180) / 360) * w;
        const py = ((90 - poly[i][1]) / 180) * h;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Sub-solar day/night terminator overlay (approximate live UTC solar declination & hour angle)
    const now = new Date();
    const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
    const dayOfYear = (now - startOfYear) / 86400000;
    const declDeg = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365.25);
    const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const subSolarLon = (12 - utcHours) * 15;
    const declRad = (declDeg * Math.PI) / 180;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 3, 12, 0.44)';
    ctx.beginPath();
    const step = 4;
    for (let x = 0; x <= w; x += step) {
      const lon = (x / w) * 360 - 180;
      const ha = ((lon - subSolarLon) * Math.PI) / 180;
      const latRad = Math.atan(-Math.cos(ha) / (Math.tan(declRad) || 0.001));
      const latDeg = (latRad * 180) / Math.PI;
      const y = ((90 - latDeg) / 180) * h;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const nightAtNorthPole = declDeg < 0;
    ctx.lineTo(w, nightAtNorthPole ? 0 : h);
    ctx.lineTo(0, nightAtNorthPole ? 0 : h);
    ctx.closePath();
    ctx.fill();

    // Subtle amber terminator line
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) {
      const lon = (x / w) * 360 - 180;
      const ha = ((lon - subSolarLon) * Math.PI) / 180;
      const latRad = Math.atan(-Math.cos(ha) / (Math.tan(declRad) || 0.001));
      const latDeg = (latRad * 180) / Math.PI;
      const y = ((90 - latDeg) / 180) * h;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Sub-solar yellow dot
    const ssX = ((((subSolarLon + 180) % 360) + 360) % 360) / 360 * w;
    const ssY = ((90 - declDeg) / 180) * h;
    ctx.fillStyle = 'rgba(255, 224, 102, 0.75)';
    ctx.beginPath(); ctx.arc(ssX, ssY, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SpaceRealism;
}
