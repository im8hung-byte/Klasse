import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const GUIDE_DIR = path.resolve('public/assets/images/_tmp_guides');
fs.mkdirSync(GUIDE_DIR, { recursive: true });

const IMG_DIR = path.resolve('public/assets/images');

function dataUrl(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const HTML = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>body{margin:0;background:#fff;}</style></head>
<body>
<canvas id="c" width="1376" height="768"></canvas>
<script>
// Exact 3D perspective camera + modular 50-inch timber cassette renderer (zero text labels)
const W = 1376, H = 768;
const BAY = 50;      // inches
const LOW_H = 90;    // inches
const UP_H = 26;     // inches
const SLOPE = 0.02;  // exact 2% CAD roof pitch!

function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function cross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function dot(a, b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function norm(a) { const l = Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }

function makeCamera(eye, target, fovDeg) {
  const fwd = norm(sub(target, eye));
  const up0 = [0, 1, 0];
  const right = norm(cross(fwd, up0));
  const up = cross(right, fwd);
  const f = (H * 0.5) / Math.tan((fovDeg * Math.PI / 180) * 0.5);
  return {
    eye, fwd, right, up, f,
    project(p) {
      const v = sub(p, eye);
      const z = dot(v, fwd);
      const x = dot(v, right);
      const y = dot(v, up);
      return [W * 0.5 + (x / z) * f, H * 0.5 - (y / z) * f, z];
    }
  };
}

function poly(ctx, pts, fill, stroke, lw=1.2) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function quad3(ctx, cam, p0, p1, p2, p3, fill, stroke, lw=1.2) {
  poly(ctx, [cam.project(p0), cam.project(p1), cam.project(p2), cam.project(p3)], fill, stroke, lw);
}

function lerp3(a, b, t) { return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }
function bilerp3(p00, p10, p11, p01, u, v) {
  return lerp3(lerp3(p00, p10, u), lerp3(p01, p11, u), v);
}

function drawSkyAndGround(ctx, horizonY, mountains=true, isGravel=false) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#BCD6EE');
  sky.addColorStop(1, '#E6F1FA');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  if (mountains) {
    ctx.fillStyle = '#9EB4C8';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= W; x += 60) {
      const mh = 55 + Math.sin(x * 0.0055) * 32 + Math.cos(x * 0.013) * 18;
      ctx.lineTo(x, horizonY - mh);
    }
    ctx.lineTo(W, horizonY);
    ctx.closePath();
    ctx.fill();
  }

  const g = ctx.createLinearGradient(0, horizonY, 0, H);
  if (isGravel) {
    g.addColorStop(0, '#9DA88A');
    g.addColorStop(0.45, '#B6B4AE');
    g.addColorStop(1, '#8C9B60');
  } else {
    g.addColorStop(0, '#6F9342');
    g.addColorStop(1, '#587A30');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, W, H - horizonY);
}

function drawBay3D(ctx, cam, p00, p10, p11, p01, code, shade=1.0) {
  const tone = (r, g, b) => \`rgb(\${Math.round(r*shade)},\${Math.round(g*shade)},\${Math.round(b*shade)})\`;
  const frameCol = tone(155, 102, 56);
  const frameEdge = tone(72, 46, 24);
  // Outer 2x4 frame
  quad3(ctx, cam, p00, p10, p11, p01, frameCol, frameEdge, 1.4);

  const mU = 0.075, mV = 0.042;
  const i00 = bilerp3(p00, p10, p11, p01, mU, mV);
  const i10 = bilerp3(p00, p10, p11, p01, 1-mU, mV);
  const i11 = bilerp3(p00, p10, p11, p01, 1-mU, 1-mV);
  const i01 = bilerp3(p00, p10, p11, p01, mU, 1-mV);

  if (code === 'SO') {
    quad3(ctx, cam, i00, i10, i11, i01, tone(166, 112, 64), tone(84, 52, 26), 1.1);
  } else if (code === 'GL') {
    // Dark shaded warm oiled-cedar interior room (NEVER bright open sky!)
    quad3(ctx, cam, i00, i10, i11, i01, tone(46, 36, 28), tone(36, 26, 18), 1.2);
    // Subtle dark interior rear cedar panel glow + glass highlight diagonal
    const g00 = bilerp3(i00, i10, i11, i01, 0.08, 0.08);
    const g10 = bilerp3(i00, i10, i11, i01, 0.92, 0.08);
    const g11 = bilerp3(i00, i10, i11, i01, 0.92, 0.88);
    const g01 = bilerp3(i00, i10, i11, i01, 0.08, 0.88);
    quad3(ctx, cam, g00, g10, g11, g01, 'rgba(92,62,38,0.45)', null);
    const r0 = cam.project(bilerp3(i00, i10, i11, i01, 0.12, 0.85));
    const r1 = cam.project(bilerp3(i00, i10, i11, i01, 0.55, 0.12));
    ctx.strokeStyle = 'rgba(210,232,248,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.stroke();
  } else if (code === 'LV') {
    quad3(ctx, cam, i00, i10, i11, i01, tone(54, 34, 18), tone(65, 40, 20), 1.0);
    const slats = 18;
    for (let s = 0; s < slats; s++) {
      const v0 = (s + 0.12) / slats;
      const v1 = (s + 0.62) / slats;
      quad3(
        ctx, cam,
        bilerp3(i00, i10, i11, i01, 0.02, v0),
        bilerp3(i00, i10, i11, i01, 0.98, v0),
        bilerp3(i00, i10, i11, i01, 0.98, v1),
        bilerp3(i00, i10, i11, i01, 0.02, v1),
        tone(174, 114, 60), null
      );
    }
  } else if (code === 'DR') {
    // Flush solid oiled-cedar entry door with brushed stainless handle
    quad3(ctx, cam, i00, i10, i11, i01, tone(148, 96, 52), tone(60, 38, 18), 1.5);
    const h0 = cam.project(bilerp3(i00, i10, i11, i01, 0.78, 0.48));
    const h1 = cam.project(bilerp3(i00, i10, i11, i01, 0.88, 0.48));
    ctx.strokeStyle = '#DCE2E6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(h1[0], h1[1]); ctx.stroke();
  } else if (code === 'SV') {
    // Service wall: pale birch removable utility hatch with upper & lower ventilation grilles (matching base_rear_9bay_cad_v2.jpg!)
    quad3(ctx, cam, i00, i10, i11, i01, tone(212, 184, 138), tone(95, 68, 40), 1.2);
    // Top & bottom recessed cedar louver vents inside SV hatch
    for (const [va, vb] of [[0.72, 0.90], [0.10, 0.28]]) {
      quad3(
        ctx, cam,
        bilerp3(i00, i10, i11, i01, 0.14, va),
        bilerp3(i00, i10, i11, i01, 0.86, va),
        bilerp3(i00, i10, i11, i01, 0.86, vb),
        bilerp3(i00, i10, i11, i01, 0.14, vb),
        tone(112, 70, 38), tone(66, 40, 20), 0.9
      );
    }
  }
}

function drawUpperBay3D(ctx, cam, p00, p10, p11, p01, shade=1.0) {
  const tone = (r, g, b) => \`rgb(\${Math.round(r*shade)},\${Math.round(g*shade)},\${Math.round(b*shade)})\`;
  quad3(ctx, cam, p00, p10, p11, p01, tone(152, 98, 54), tone(70, 44, 22), 1.3);
  const i00 = bilerp3(p00, p10, p11, p01, 0.08, 0.15);
  const i10 = bilerp3(p00, p10, p11, p01, 0.92, 0.15);
  const i11 = bilerp3(p00, p10, p11, p01, 0.92, 0.85);
  const i01 = bilerp3(p00, p10, p11, p01, 0.08, 0.85);
  quad3(ctx, cam, i00, i10, i11, i01, tone(54, 62, 56), tone(36, 40, 36), 1.0);
}

// Coordinate system:
// X: West (-halfW) to East (+halfW)
// Z: North/Rear (-halfD) to South/Front (+halfD)
// Y: 0 = top of plinth, LOW_H = 90, LOW_H+UP_H = 116
// Exact 2% roof slope: North rear top of upper wall is at Y = 116 + 6 (fascia), South front is higher by (depthIn * 0.02)!
function roofYAtZ(z, halfD) {
  const distFromNorth = z - (-halfD); // 0 at North rear, 2*halfD at South front
  return LOW_H + UP_H + 6 + distFromNorth * SLOPE;
}

function drawHouseBox3D(ctx, cam, walls, opts) {
  const baysX = walls.front.length;
  const baysZ = walls.right.length;
  const spanX = baysX * BAY;
  const spanZ = baysZ * BAY;
  const halfW = spanX / 2;
  const halfD = spanZ / 2;
  const plinthH = opts.plinthH ?? 10;
  const plinthPad = opts.plinthPad ?? 14;

  // Concrete plinth / curb
  const px0 = -halfW - plinthPad, px1 = halfW + plinthPad;
  const pz0 = -halfD - plinthPad, pz1 = halfD + plinthPad;
  quad3(ctx, cam, [px0,0,pz1], [px1,0,pz1], [px1,0,pz0], [px0,0,pz0], '#CBC8C0', '#8D8A82', 1.2);
  if (opts.showFront) quad3(ctx, cam, [px0,-plinthH,pz1], [px1,-plinthH,pz1], [px1,0,pz1], [px0,0,pz1], '#B8B5AD', '#7B7870', 1.2);
  if (opts.showEast) quad3(ctx, cam, [px1,-plinthH,pz1], [px1,-plinthH,pz0], [px1,0,pz0], [px1,0,pz1], '#A5A29A', '#706D65', 1.2);
  if (opts.showRear) quad3(ctx, cam, [px1,-plinthH,pz0], [px0,-plinthH,pz0], [px0,0,pz0], [px1,0,pz0], '#B0ADA5', '#76736B', 1.2);
  if (opts.showWest) quad3(ctx, cam, [px0,-plinthH,pz0], [px0,-plinthH,pz1], [px0,0,pz1], [px0,0,pz0], '#A7A49C', '#706D65', 1.2);

  const upperTop = LOW_H + UP_H; // STRICTLY LEVEL 116" on ALL 4 WALLS!

  // 1. SOUTH FRONT WALL (z = +halfD, x goes -halfW -> +halfW)
  if (opts.showFront) {
    for (let i = 0; i < baysX; i++) {
      const x0 = -halfW + i * BAY, x1 = x0 + BAY;
      drawBay3D(ctx, cam, [x0,0,halfD], [x1,0,halfD], [x1,LOW_H,halfD], [x0,LOW_H,halfD], walls.front[i], 1.0);
      drawUpperBay3D(ctx, cam, [x0,LOW_H,halfD], [x1,LOW_H,halfD], [x1,upperTop,halfD], [x0,upperTop,halfD], 1.0);
    }
    // Level top header frieze above strictly level 50x26" clerestories up to roof plane
    const ryF = roofYAtZ(halfD, halfD);
    quad3(ctx, cam, [-halfW,upperTop,halfD], [halfW,upperTop,halfD], [halfW,ryF,halfD], [-halfW,ryF,halfD], '#9A6537', '#52341A', 1.2);
  }

  // 2. EAST RIGHT WALL (x = +halfW, bays ordered South->North: index 0 at +halfD, last at -halfD)
  if (opts.showEast) {
    for (let i = 0; i < baysZ; i++) {
      const z0 = halfD - i * BAY, z1 = z0 - BAY;
      drawBay3D(ctx, cam, [halfW,0,z0], [halfW,0,z1], [halfW,LOW_H,z1], [halfW,LOW_H,z0], walls.right[i], 0.88);
      // STRICTLY EQUAL-HEIGHT LEVEL 50x26" CLERESTORY (NEVER TAPERED!)
      drawUpperBay3D(ctx, cam, [halfW,LOW_H,z0], [halfW,LOW_H,z1], [halfW,upperTop,z1], [halfW,upperTop,z0], 0.88);
    }
    // Subtle 2% tapered cedar header band strictly ABOVE the level clerestories!
    const ryS = roofYAtZ(halfD, halfD);
    const ryN = roofYAtZ(-halfD, halfD);
    quad3(ctx, cam, [halfW,upperTop,halfD], [halfW,upperTop,-halfD], [halfW,ryN,-halfD], [halfW,ryS,halfD], '#8B5B32', '#4D3018', 1.2);
  }

  // 3. NORTH REAR WALL (z = -halfD, looking from North: East (+halfW) is LEFT, West (-halfW) is RIGHT!)
  if (opts.showRear) {
    for (let i = 0; i < baysX; i++) {
      const x0 = halfW - i * BAY, x1 = x0 - BAY;
      drawBay3D(ctx, cam, [x0,0,-halfD], [x1,0,-halfD], [x1,LOW_H,-halfD], [x0,LOW_H,-halfD], walls.rear[i], 0.96);
      drawUpperBay3D(ctx, cam, [x0,LOW_H,-halfD], [x1,LOW_H,-halfD], [x1,upperTop,-halfD], [x0,upperTop,-halfD], 0.96);
    }
    const ryN = roofYAtZ(-halfD, halfD);
    quad3(ctx, cam, [halfW,upperTop,-halfD], [-halfW,upperTop,-halfD], [-halfW,ryN,-halfD], [halfW,ryN,-halfD], '#8E5E35', '#4D3018', 1.2);
  }

  // 4. WEST LEFT WALL (x = -halfW, looking from West: North (-halfD) is LEFT, South (+halfD) is RIGHT!)
  if (opts.showWest) {
    for (let i = 0; i < baysZ; i++) {
      const z0 = -halfD + i * BAY, z1 = z0 + BAY;
      drawBay3D(ctx, cam, [-halfW,0,z0], [-halfW,0,z1], [-halfW,LOW_H,z1], [-halfW,LOW_H,z0], walls.left[i], 0.90);
      drawUpperBay3D(ctx, cam, [-halfW,LOW_H,z0], [-halfW,LOW_H,z1], [-halfW,upperTop,z1], [-halfW,upperTop,z0], 0.90);
    }
    const ryN = roofYAtZ(-halfD, halfD);
    const ryS = roofYAtZ(halfD, halfD);
    quad3(ctx, cam, [-halfW,upperTop,-halfD], [-halfW,upperTop,halfD], [-halfW,ryS,halfD], [-halfW,ryN,-halfD], '#8B5B32', '#4D3018', 1.2);
  }

  // 5. LITERAL 2% MONO-SLOPE CORRUGATED ZINC ROOF + EXPOSED 2x6 RAFTERS + 6" REAR GUTTER
  const ovSide = 22, ovFront = 26, ovRear = 18;
  const rx0 = -halfW - ovSide, rx1 = halfW + ovSide;
  const rzN = -halfD - ovRear, rzS = halfD + ovFront;
  const yN = roofYAtZ(rzN, halfD);
  const yS = roofYAtZ(rzS, halfD);
  const roofThick = 7;

  // Exposed front overhang underside & 2x6 rafter tails (when South front visible)
  if (opts.showFront) {
    quad3(ctx, cam, [rx0, yS-roofThick, rzS], [rx1, yS-roofThick, rzS], [rx1, roofYAtZ(halfD, halfD), halfD], [rx0, roofYAtZ(halfD, halfD), halfD], '#734A28', '#422814', 1.0);
    for (let r = 0; r <= baysX * 2; r++) {
      const rx = -halfW + (r / (baysX * 2)) * spanX;
      const pA = cam.project([rx, yS - roofThick, rzS]);
      const pB = cam.project([rx, roofYAtZ(halfD, halfD), halfD]);
      ctx.strokeStyle = '#5B391C'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(pA[0], pA[1]); ctx.lineTo(pB[0], pB[1]); ctx.stroke();
    }
  }

  // Roof top surface (corrugated zinc)
  quad3(ctx, cam, [rx0, yS, rzS], [rx1, yS, rzS], [rx1, yN, rzN], [rx0, yN, rzN], '#C6CDD2', '#5F676E', 1.4);
  // Corrugation ribs running North-South
  const ribCount = Math.round((rx1 - rx0) / 10);
  ctx.strokeStyle = 'rgba(72,80,88,0.45)';
  ctx.lineWidth = 1;
  for (let k = 1; k < ribCount; k++) {
    const rx = rx0 + (k / ribCount) * (rx1 - rx0);
    const a = cam.project([rx, yS, rzS]);
    const b = cam.project([rx, yN, rzN]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  // Roof fascia edges (thin clean corrugated zinc profile)
  if (opts.showFront) quad3(ctx, cam, [rx0, yS-roofThick, rzS], [rx1, yS-roofThick, rzS], [rx1, yS, rzS], [rx0, yS, rzS], '#8E979E', '#464D53', 1.2);
  if (opts.showEast) quad3(ctx, cam, [rx1, yS-roofThick, rzS], [rx1, yN-roofThick, rzN], [rx1, yN, rzN], [rx1, yS, rzS], '#7D868D', '#434A50', 1.2);
  if (opts.showWest) quad3(ctx, cam, [rx0, yN-roofThick, rzN], [rx0, yS-roofThick, rzS], [rx0, yS, rzS], [rx0, yN, rzN], '#7D868D', '#434A50', 1.2);
  if (opts.showRear) {
    quad3(ctx, cam, [rx1, yN-roofThick, rzN], [rx0, yN-roofThick, rzN], [rx0, yN, rzN], [rx1, yN, rzN], '#9BA4AB', '#4A5258', 1.2);
    // Continuous 6" half-round galvanized gutter directly along low North rear eave
    quad3(ctx, cam, [rx1, yN-roofThick-6, rzN-4], [rx0, yN-roofThick-6, rzN-4], [rx0, yN-roofThick, rzN-4], [rx1, yN-roofThick, rzN-4], '#B9C1C7', '#555D63', 1.3);
  }
}

function drawDetachedCarportNW(ctx, cam, houseHalfW, houseHalfD) {
  // Detached 2-car carport strictly 15 ft (180 in) West of house West wall (-houseHalfW)
  const gap = 180;
  const cw = 330; // ~27.5 ft wide
  const cd = 220; // ~18.4 ft deep
  const xRight = -houseHalfW - gap;
  const xLeft = xRight - cw;
  const zFront = houseHalfD - 10;
  const zRear = zFront - cd;
  const postH = 104;

  // Gravel pad
  quad3(ctx, cam, [xLeft-24, -1, zFront+20], [xRight+24, -1, zFront+20], [xRight+24, -1, zRear-20], [xLeft-24, -1, zRear-20], '#B9B8B2', '#82817B', 1.1);

  // Vehicles parked nose-out facing SOUTH (+Z):
  // Inner East bay (near xRight): Portimao Blue BMW G80 M3 Competition sedan
  const drawCar = (cx, cz, w, l, hBody, hCab, colBody, colCab) => {
    const x0=cx-w/2, x1=cx+w/2, z0=cz-l/2, z1=cz+l/2;
    // Lower body
    quad3(ctx, cam, [x0,10,z0], [x1,10,z0], [x1,hBody,z0], [x0,hBody,z0], colBody, '#111', 1.2); // rear face
    quad3(ctx, cam, [x0,10,z0], [x0,10,z1], [x0,hBody,z1], [x0,hBody,z0], colBody, '#111', 1.2); // west side
    quad3(ctx, cam, [x1,10,z0], [x1,10,z1], [x1,hBody,z1], [x1,hBody,z0], colBody, '#111', 1.2); // east side
    quad3(ctx, cam, [x0,hBody,z0], [x1,hBody,z0], [x1,hBody,z1], [x0,hBody,z1], colBody, '#111', 1.0);
    // Greenhouse cabin
    const c0 = z0 + l*0.18, c1 = z1 - l*0.26;
    quad3(ctx, cam, [x0+8,hBody,c0], [x1-8,hBody,c0], [x1-10,hCab,c0+14], [x0+10,hCab,c0+14], '#2A333B', '#111', 1.1);
    quad3(ctx, cam, [x0+10,hCab,c0+14], [x1-10,hCab,c0+14], [x1-10,hCab,c1-12], [x0+10,hCab,c1-12], colCab, '#111', 1.1);
    // Tail lights on North rear face (z0)
    quad3(ctx, cam, [x0+4, hBody-12, z0-1], [x0+22, hBody-12, z0-1], [x0+22, hBody-5, z0-1], [x0+4, hBody-5, z0-1], '#C62828', null);
    quad3(ctx, cam, [x1-22, hBody-12, z0-1], [x1-4, hBody-12, z0-1], [x1-4, hBody-5, z0-1], [x1-22, hBody-5, z0-1], '#C62828', null);
  };

  // Inner East bay: Portimao Blue BMW G80 M3 Comp (low sporty sedan)
  drawCar(xRight - 88, (zFront+zRear)/2, 74, 184, 34, 54, '#164BB5', '#1B2028');
  // Outer West bay: Gloss Black 6th-gen Ford Police Interceptor Utility (taller SUV)
  drawCar(xLeft + 88, (zFront+zRear)/2, 80, 196, 44, 70, '#1C1E22', '#17191D');

  // Red & Blue trail bikes parked beside inner East steel post
  quad3(ctx, cam, [xRight+8, 12, zRear+40], [xRight+24, 12, zRear+40], [xRight+24, 44, zRear+95], [xRight+8, 44, zRear+95], '#C62828', '#333', 1.1);
  quad3(ctx, cam, [xRight+28, 12, zRear+40], [xRight+44, 12, zRear+40], [xRight+44, 44, zRear+95], [xRight+28, 44, zRear+95], '#1565C0', '#333', 1.1);

  // 6 dark steel HSS posts (3 cols x 2 rows)
  const postXs = [xLeft+12, (xLeft+xRight)/2, xRight-12];
  const postZs = [zRear+12, zFront-12];
  for (const px of postXs) {
    for (const pz of postZs) {
      quad3(ctx, cam, [px-4,0,pz], [px+4,0,pz], [px+4,postH,pz], [px-4,postH,pz], '#303438', '#151719', 1.1);
    }
  }

  // Timber beams & mono-slope corrugated zinc carport roof
  quad3(ctx, cam, [xLeft-10, postH, zFront+10], [xRight+10, postH, zFront+10], [xRight+10, postH-5, zRear-10], [xLeft-10, postH-5, zRear-10], '#C6CDD2', '#555E66', 1.3);
  quad3(ctx, cam, [xRight+10, postH-13, zRear-10], [xLeft-10, postH-13, zRear-10], [xLeft-10, postH-5, zRear-10], [xRight+10, postH-5, zRear-10], '#8F5B30', '#4A2E17', 1.2);
}

window.renderGuide = function(name) {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  if (name === 'base_west_270_guide') {
    drawSkyAndGround(ctx, 480, true, false);
    const cam = makeCamera([-720, 62, 0], [0, 62, 0], 29);
    const walls = {
      front: ['SO','SO','SO','GL','DR','GL','LV','LV','LV'],
      right: ['SO','LV','SO','GL','LV','SO'],
      rear: ['SO','SO','SV','SV','DR','SV','SV','SO','SO'],
      left: ['SO','LV','GL','SO','LV','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showWest: true, plinthH: 10, plinthPad: 16 });
    // Downspout on far left (North rear gutter end)
    const dsTop = cam.project([-225-22, roofYAtZ(-150-18, 150)-7, -150-18]);
    const dsBot = cam.project([-225-6, 0, -150-6]);
    ctx.strokeStyle = '#9EA7AE'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(dsTop[0], dsTop[1]); ctx.lineTo(dsBot[0], dsTop[1]+16); ctx.lineTo(dsBot[0], dsBot[1]); ctx.stroke();
  }

  if (name === 'base_nw_315_guide') {
    drawSkyAndGround(ctx, 320, true, false);
    // Elevated NW 315° camera looking Southeast at North Rear 9-bay wall (left) + West 6-bay wall (right) + Detached 2-car carport (right foreground)
    const cam = makeCamera([-660, 290, -680], [-110, 48, 0], 39);
    const walls = {
      front: ['SO','SO','SO','GL','DR','GL','LV','LV','LV'],
      right: ['SO','LV','SO','GL','LV','SO'],
      rear: ['SO','SO','SV','SV','DR','SV','SV','SO','SO'],
      left: ['SO','LV','GL','SO','LV','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showRear: true, showWest: true, plinthH: 10, plinthPad: 14 });
    drawDetachedCarportNW(ctx, cam, 9*BAY/2, 6*BAY/2);
  }

  if (name === 'hall_rear_6bay_guide') {
    drawSkyAndGround(ctx, 470, true, false);
    const cam = makeCamera([0, 62, -620], [0, 62, 0], 31);
    const walls = {
      front: ['GL','GL','DR','GL','LV','SO'],
      right: ['SO','LV','GL','SO'],
      rear: ['SO','SV','SV','SO','LV','SO'],
      left: ['SO','LV','SO','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showRear: true, plinthH: 10, plinthPad: 14 });
  }

  if (name === 'estate_rear_8bay_guide') {
    drawSkyAndGround(ctx, 470, true, true);
    const cam = makeCamera([0, 64, -790], [0, 64, 0], 32);
    const walls = {
      front: ['SO','LV','SO','DR','GL','GL','LV','SO'],
      right: ['SO','LV','GL','SO','LV','SO','GL','LV','SO'],
      rear: ['SO','SO','LV','SV','DR','SV','SO','SO'],
      left: ['SO','GL','SO','LV','SO','LV','GL','LV','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showRear: true, plinthH: 11, plinthPad: 16 });
  }

  if (name === 'mini_se_45_guide') {
    drawSkyAndGround(ctx, 475, true, false);
    const cam = makeCamera([355, 62, 365], [-10, 62, -5], 34);
    const walls = {
      front: ['GL','DR','GL','LV'],
      right: ['SO','LV','SO'],
      rear: ['SO','SV','SO','SO'],
      left: ['SO','GL','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showFront: true, showEast: true, plinthH: 11, plinthPad: 14 });
  }

  if (name === 'hall_se_45_guide') {
    drawSkyAndGround(ctx, 475, true, false);
    const cam = makeCamera([460, 64, 495], [-15, 62, -5], 35);
    const walls = {
      front: ['GL','GL','DR','GL','LV','SO'],
      right: ['SO','LV','GL','SO'],
      rear: ['SO','SV','SV','SO','LV','SO'],
      left: ['SO','LV','SO','SO'],
    };
    drawHouseBox3D(ctx, cam, walls, { showFront: true, showEast: true, plinthH: 11, plinthPad: 14 });
  }

  return canvas.toDataURL('image/png');
};

// Also inspect exact image sizes and sample pixel strips to locate exact glass pane rectangles
window.inspectImage = async function(src) {
  const img = new Image();
  img.src = src;
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  // Scan horizontal line at y = 0.62*H to find bright blue/sky/green non-wood regions (low R-B difference or high blue)
  const yMid = Math.round(c.height * 0.60);
  const nonWoodRuns = [];
  let inRun = false, start = 0;
  for (let x = 0; x < c.width; x++) {
    const i = (yMid * c.width + x) * 4;
    const r = data[i], g = data[i+1], b = data[i+2];
    // Cedar wood has warm R > G > B and R - B > 25; glass interior is dark (r<85) OR bright blue/harbour (b > 110 && r-b < 25)
    const isWarmWood = (r > 90 && r - b > 35 && r > g && g > b);
    const isGlass = !isWarmWood && x > c.width * 0.12 && x < c.width * 0.88;
    if (isGlass && !inRun) { inRun = true; start = x; }
    if (!isGlass && inRun) {
      if (x - start > 50) nonWoodRuns.push([start, x - 1]);
      inRun = false;
    }
  }
  return { width: c.width, height: c.height, yMid, nonWoodRuns };
};
</script>
</body>
</html>`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.setContent(HTML);

const guides = [
  'base_west_270_guide',
  'base_nw_315_guide',
  'hall_rear_6bay_guide',
  'estate_rear_8bay_guide',
  'mini_se_45_guide',
  'hall_se_45_guide',
];

for (const g of guides) {
  const url = await page.evaluate((name) => window.renderGuide(name), g);
  const b64 = url.replace(/^data:image\/png;base64,/, '');
  const outPath = path.join(GUIDE_DIR, `${g}.png`);
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  console.log('Wrote guide:', outPath);
}

for (const fname of [
  'mini_4x3_fixed_1798809428163.jpg',
  'pavilion_6x4_front_verified.jpg',
  'base_east_90_verified.jpg',
]) {
  const info = await page.evaluate((src) => window.inspectImage(src), dataUrl(path.join(IMG_DIR, fname)));
  console.log(fname, JSON.stringify(info));
}

await browser.close();
