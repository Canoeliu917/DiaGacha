'use strict';

// Static, pre-posed yarn. All distances (including radii) use the scene coordinates.
// Rigid rods do not move. The model covers yarn cores, not individual surface fibres.
const EPS = 1e-10;
const clamp01 = x => Math.max(0, Math.min(1, x));
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function makeCapsule(a, b, radius, wa, wb, owner, index, arc, rest) {
  return { a, b, radius, wa, wb, owner, index, arc, rest, lo: [0, 0, 0], hi: [0, 0, 0] };
}

function capsuleBounds(s) {
  for (let k = 0; k < 3; k++) {
    s.lo[k] = Math.min(s.a[k], s.b[k]) - s.radius;
    s.hi[k] = Math.max(s.a[k], s.b[k]) + s.radius;
  }
}

function boundsFrom(children, node) {
  for (let k = 0; k < 3; k++) {
    let lo = Infinity, hi = -Infinity;
    for (const c of children) {
      lo = Math.min(lo, c.lo[k]);
      hi = Math.max(hi, c.hi[k]);
    }
    node.lo[k] = lo;
    node.hi[k] = hi;
  }
}

function buildTree(items) {
  if (!items.length) return null;
  const node = { lo: [], hi: [], size: items.length };
  boundsFrom(items, node);
  if (items.length <= 4) {
    node.items = items;
    return node;
  }
  const spans = node.hi.map((v, k) => v - node.lo[k]);
  const axis = spans.indexOf(Math.max(...spans));
  items.sort((a, b) => (a.lo[axis] + a.hi[axis]) - (b.lo[axis] + b.hi[axis]));
  const mid = Math.floor(items.length / 2);
  node.children = [buildTree(items.slice(0, mid)), buildTree(items.slice(mid))];
  return node;
}

function refit(node) {
  if (!node) return;
  if (node.items) {
    node.items.forEach(capsuleBounds);
    boundsFrom(node.items, node);
  } else {
    node.children.forEach(refit);
    boundsFrom(node.children, node);
  }
}

function overlap(a, b) {
  return a.lo[0] <= b.hi[0] && a.hi[0] >= b.lo[0] &&
         a.lo[1] <= b.hi[1] && a.hi[1] >= b.lo[1] &&
         a.lo[2] <= b.hi[2] && a.hi[2] >= b.lo[2];
}

function visitPairs(a, b, fn) {
  if (!a || !b || !overlap(a, b)) return;
  if (a === b && a.children) {
    const [l, r] = a.children;
    visitPairs(l, l, fn);
    visitPairs(l, r, fn);
    visitPairs(r, r, fn);
  } else if (a.items && b.items) {
    for (let i = 0; i < a.items.length; i++) {
      const first = a === b ? i + 1 : 0;
      for (let j = first; j < b.items.length; j++) {
        if (overlap(a.items[i], b.items[j])) fn(a.items[i], b.items[j]);
      }
    }
  } else if (a.children && (!b.children || a.size >= b.size)) {
    for (const child of a.children) visitPairs(child, b, fn);
  } else {
    for (const child of b.children) visitPairs(a, child, fn);
  }
}

// Find the closest pair on the finite centre-line segments, including both caps.
// This catches a rod through the middle of an edge even when both vertices clear it.
function capsuleContact(p, q, project) {
  const ax = p.b[0] - p.a[0], ay = p.b[1] - p.a[1], az = p.b[2] - p.a[2];
  const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2];
  const rx = p.a[0] - q.a[0], ry = p.a[1] - q.a[1], rz = p.a[2] - q.a[2];
  const aa = ax*ax + ay*ay + az*az, bb = bx*bx + by*by + bz*bz;
  const ab = ax*bx + ay*by + az*bz;
  const ar = ax*rx + ay*ry + az*rz, br = bx*rx + by*ry + bz*rz;
  let u = 0, v = 0;
  if (aa <= EPS) {
    if (bb > EPS) v = clamp01(br / bb);
  } else if (bb <= EPS) {
    u = clamp01(-ar / aa);
  } else {
    const det = aa*bb - ab*ab;
    u = det > EPS*aa*bb ? clamp01((ab*br - bb*ar) / det) : 0;
    v = (ab*u + br) / bb;
    if (v < 0) { v = 0; u = clamp01(-ar / aa); }
    if (v > 1) { v = 1; u = clamp01((ab - ar) / aa); }
  }
  let nx = rx + u*ax - v*bx, ny = ry + u*ay - v*by, nz = rz + u*az - v*bz;
  let normalLength = Math.hypot(nx, ny, nz);
  const penetration = p.radius + q.radius - normalLength;
  if (penetration <= 0 || !project) return Math.max(0, penetration);
  if (normalLength < EPS) {
    // Exact crossing has no unique normal. Choose a perpendicular deterministically.
    nx = ay*bz - az*by; ny = az*bx - ax*bz; nz = ax*by - ay*bx;
    normalLength = Math.hypot(nx, ny, nz);
    if (normalLength < EPS) {
      const d = aa > bb ? [ax, ay, az] : [bx, by, bz];
      const norm2 = Math.max(aa, bb);
      const k = Math.abs(d[2]) < Math.sqrt(norm2)*0.9 || norm2 <= EPS ? 2 : 0;
      const f = norm2 <= EPS ? 0 : d[k] / norm2;
      nx = Number(k === 0) - f*d[0]; ny = -f*d[1]; nz = Number(k === 2) - f*d[2];
      normalLength = Math.hypot(nx, ny, nz);
    }
  }
  const weights = [p.wa*(1-u), p.wb*u, -q.wa*(1-v), -q.wb*v];
  const effMass = weights[0]*(1-u) + weights[1]*u - weights[2]*(1-v) - weights[3]*v;
  if (effMass > EPS) {
    const factor = penetration / (normalLength*effMass);
    const points = [p.a, p.b, q.a, q.b];
    for (let k = 0; k < 4; k++) {
      const w = weights[k]*factor;
      points[k][0] += nx*w; points[k][1] += ny*w; points[k][2] += nz*w;
    }
  }
  return penetration;
}

function restoreLength(c, strength) {
  const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], dz = c.b[2] - c.a[2];
  const d = Math.hypot(dx, dy, dz), w = c.wa + c.wb;
  if (d <= EPS || w === 0) return;
  const s = strength*(d - c.rest)/(d*w);
  c.a[0] += c.wa*s*dx; c.a[1] += c.wa*s*dy; c.a[2] += c.wa*s*dz;
  c.b[0] -= c.wb*s*dx; c.b[1] -= c.wb*s*dy; c.b[2] -= c.wb*s*dz;
}

function solve(scene) {
  const ropes = [];
  const segments = [], bends = [], ownerInfo = [], pinRecords = [];
  for (const [owner, input] of scene.ropes.entries()) {
    const pts = input.points.map(p => p.slice());
    const radius = input.radius, last = pts.length - 1;
    if (!(radius > 0) || last < 1) throw Error('Rope requires a positive radius and at least two points: ' + input.name);
    const fixed = new Set(input.pins ?? [0, last]);
    const w = pts.map((_, i) => fixed.has(i) ? 0 : 1);
    for (const i of fixed) {
      if (!Number.isInteger(i) || i < 0 || i > last) throw Error('Invalid pin: '+input.name+'['+i+']');
      pinRecords.push([pts[i], input.points[i]]);
    }
    let arc = 0;
    for (let i = 0; i < last; i++) {
      const rest = length(pts[i], pts[i+1]);
      segments.push(makeCapsule(pts[i], pts[i+1], radius, w[i], w[i+1], owner, i, arc, rest));
      arc += rest;
      if (i + 2 <= last) bends.push({a: pts[i], b: pts[i+2], wa: w[i], wb: w[i+2], rest: length(pts[i], pts[i+2])});
    }
    ownerInfo.push({total: arc, closed: length(pts[0], pts[last]) < radius*0.001});
    ropes.push({name: input.name, radius, points: pts});
  }
  const rods = (scene.rods || []).map((s, i) => {
    if (!(s.radius > 0)) throw Error('Rod requires a positive radius: '+s.name);
    return makeCapsule(s.a, s.b, s.radius, 0, 0, -1, i, 0, length(s.a, s.b));
  });
  for (const s of [...segments, ...rods]) capsuleBounds(s);
  const rt = buildTree(rods.slice()), yt = buildTree(segments.slice());
  const tolerance = scene.solver?.tolerance ?? 0.1;
  const maxIterations = scene.solver?.maxIterations ?? 200;
  const lengthTolerance = scene.solver?.lengthTolerance ?? 0.04;
  function measure(project = false) {
    refit(yt);
    const residual = {rod: 0, self: 0, inter: 0};
    const counts = {rod: 0, self: 0, inter: 0};
    const over = {rod: 0, self: 0, inter: 0};
    const worst = {};
    function check(p, q, kind) {
      const d = capsuleContact(p, q, project);
      if (d > EPS) counts[kind]++;
      if (d > tolerance) over[kind]++;
      if (d > residual[kind]) {
        residual[kind] = d;
        worst[kind] = [ropes[p.owner].name+':'+p.index, (q.owner < 0 ? scene.rods[q.index].name : ropes[q.owner].name+':'+q.index)];
      }
    }
    visitPairs(yt, rt, (p,q)=>check(p,q,'rod'));
    visitPairs(yt, yt, (p,q)=>{
      if (p.owner !== q.owner) return check(p,q,'inter');
      const l = p.index < q.index ? p : q, r = l === p ? q : p;
      const info = ownerInfo[p.owner];
      let gap = r.arc - l.arc - l.rest;
      if (info.closed) gap = Math.min(gap, info.total - r.arc - r.rest + l.arc);
      // Consecutive capsules describe a single solid tube, so their end spheres
      // must overlap. Exclude its immediate intrinsic arc neighbourhood only.
      if (gap > p.radius + q.radius + EPS) check(p,q,'self');
    });
    return {residual, counts, over, worst};
  }
  function stretch() {
    let maxStretchRatio = 0, maxCompressionRatio = 0, maxLengthError = 0;
    for (const s of segments) {
      const e = length(s.a,s.b)-s.rest;
      maxLengthError = Math.max(maxLengthError, Math.abs(e));
      if (s.rest <= EPS) continue;
      maxStretchRatio = Math.max(maxStretchRatio, e/s.rest);
      maxCompressionRatio = Math.max(maxCompressionRatio, -e/s.rest);
    }
    return {maxStretchRatio, maxCompressionRatio, maxLengthError};
  }
  let contacts = measure(), lengths = stretch(), iterations = 0;
  function contactOK() { return Math.max(...Object.values(contacts.residual)) <= tolerance; }
  function lengthsOK() { return Math.max(lengths.maxStretchRatio, lengths.maxCompressionRatio) <= lengthTolerance; }
  const initialMaxPenetration = {...contacts.residual};
  while (iterations < maxIterations && !(contactOK() && lengthsOK())) {
    const forward = iterations % 2 === 0;
    for (let k = 0; k < bends.length; k++) restoreLength(bends[forward ? k : bends.length-k-1], 0.08);
    for (let k = 0; k < segments.length; k++) restoreLength(segments[forward ? k : segments.length-k-1], 0.94);
    measure(true);
    iterations++;
    if (iterations === maxIterations || iterations % 4 === 0) {
      contacts = measure(); lengths = stretch();
    }
  }
  const metric = {
    iterations, segments: segments.length, rods: rods.length, pinned: pinRecords.length,
    tolerance, lengthTolerance, initialMaxPenetration,
    maxRodPenetration: contacts.residual.rod, maxSelfPenetration: contacts.residual.self,
    maxInterRopePenetration: contacts.residual.inter,
    penetratingPairs: contacts.counts, pairsOverTolerance: contacts.over, worstPairs: contacts.worst,
    maxPinDrift: pinRecords.reduce((m,[p,q]) => Math.max(m,length(p,q)),0),
    ...lengths, collisionPass: contactOK(), lengthPass: lengthsOK(), pass: contactOK() && lengthsOK()
  };
  return {ropes, metrics: metric};
}

module.exports = {solve};
