// Every surface asks room() whether this pixel is in the black room (0) or the white one (1).
// Changing rooms is a circle that opens from the stage, so letters, dots and walls all turn at the same edge.
export const ROOM_GLSL = /* glsl */ `
uniform float uRoomA, uRoomB, uOpen; uniform vec2 uRes, uHub;
float room() {
  if (uRoomA == uRoomB) return uRoomA;
  float d = distance(gl_FragCoord.xy, uHub) / length(uRes), w = 1.5 / length(uRes);
  return mix(uRoomB, uRoomA, smoothstep(uOpen - w, uOpen + w, d));
}
const vec3 INK = vec3(0.043), PAPER = vec3(0.955);
vec3 gold(float r) { return mix(vec3(1.0, 0.835, 0.04), vec3(0.965, 0.745, 0.0), r); }`

export const walls = {
  vertex: `varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  uniform float uDraw, uTime, uPulse; uniform vec3 uCell, uLow;
  varying vec3 vP, vN;
  float line(float c, float px) { float a = fwidth(c), d = abs(fract(c - 0.5) - 0.5); return 1.0 - smoothstep(a * (px - 0.5), a * (px + 0.5), d); }
  float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
  void main() {
    vec3 c = (vP - uLow) / uCell; vec2 q; 
    if (abs(vN.x) > 0.5) q = c.zy; else if (abs(vN.y) > 0.5) q = c.xz; else q = c.xy;
    float g = max(line(q.x, 0.75), line(q.y, 0.75));
    // the box's own edges are a little stronger
    vec3 e = min(abs(vP - uLow), abs(vP + uLow * vec3(1.0, 0.0, 1.0) - vec3(0.0, uLow.y + uCell.y * 3.0, 0.0)));
    float depth = smoothstep(9.5, -3.0, vP.z);
    float r = room();
    vec3 bg = mix(INK, PAPER, r);
    // soft light on the back wall and floor
    float glow = exp(-length(vec2(vP.x * 0.22, (vP.y - 1.4) * 0.3))) * smoothstep(-2.0, -13.0, vP.z);
    bg += mix(0.022, 0.03, r) * glow;
    float draw = smoothstep(uDraw - 0.12, uDraw, 1.0 - (vP.z + 13.0) / 26.0);
    g *= depth * (1.0 - (1.0 - draw) * step(uDraw, 1.0));
    vec3 col = mix(bg, mix(vec3(0.26), vec3(0.80), r), g * mix(0.62, 0.85, r));
    // sparks that run along the floor and ceiling, faster while you scroll (not on the walls, where the text is)
    if (abs(vN.y) > 0.5) {
      float id = floor(q.x + 0.5) + 50.0 * sign(vN.y), on = line(q.x, 1.3);
      float run = fract(vP.z / 26.0 - uTime * (0.07 + 0.06 * hash(id)) - uPulse * 0.1 + hash(id + 3.0));
      col = mix(col, gold(r), on * smoothstep(0.965, 1.0, run) * depth * step(0.3, hash(id + 7.0)));
    }
    gl_FragColor = vec4(col, 1.0);
  }`,
}

export const disc = {
  vertex: `varying vec3 vP, vN; void main() { vP = position; vN = normalize(normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  uniform float uSpin, uShade, uSpread, uRadius, uRing, uThick;
  varying vec3 vP, vN;
  float ring(float r, float at, float px) { float a = fwidth(r); return 1.0 - smoothstep(a * (px - 0.5), a * (px + 0.5), abs(r - at)); }
  void main() {
    float rm = room(), r = length(vP.xz), a = atan(vP.x, vP.z);
    vec3 col;
    if (vN.y > 0.5) {
      float lit = 0.5 + 0.5 * vP.z / uRadius;
      col = mix(vec3(0.085 + 0.025 * lit), vec3(0.885 + 0.03 * lit), rm);
      vec3 mark = mix(vec3(0.42), vec3(0.45), rm);
      float spun = a - uSpin;
      // grooves: one solid, one of fine dots, and a scale that turns with the stage
      col = mix(col, mark, ring(r, 2.62, 0.6) * 0.55);
      col = mix(col, mark, ring(r, 1.9, 0.9) * step(0.5, fract(spun * 22.0)) * 0.9);
      float tick = fract(spun * 72.0 / 6.28318), long_ = step(fract(spun * 8.0 / 6.28318), 0.111);
      float w = fwidth(spun * 72.0 / 6.28318);
      col = mix(col, mark, (1.0 - smoothstep(0.018, 0.018 + w, abs(tick - 0.5))) * step(3.80 - 0.1 * long_, r) * step(r, 3.88) * 0.75);
      // the letters' shadow
      float s = exp(-pow((r - uRing + 0.28) / 0.34, 2.0)) * smoothstep(uSpread + 0.12, uSpread - 0.06, abs(a));
      col *= 1.0 - s * uShade * mix(0.55, 0.28, rm);
      col = mix(col, mark, smoothstep(uRadius - 0.03, uRadius - 0.012, r) * 0.8);
    } else {
      float side = 0.5 + 0.5 * dot(normalize(vec2(vN.x, vN.z)), normalize(vec2(-0.75, 0.65)));
      col = mix(vec3(0.07 + 0.17 * side), vec3(0.62 + 0.2 * side), rm);
      // strobe dots, like the edge of a record deck: you can see it turning
      float v = -vP.y / uThick;
      float f = fract((a - uSpin) * 90.0 / 3.14159) - 0.5;
      float d = length(vec2(f * uRadius * 3.14159 / 90.0, (v - 0.5) * uThick));
      float dotM = 1.0 - smoothstep(0.026, 0.026 + fwidth(d) * 1.2, d);
      float lead = step(abs(fract((a - uSpin) / 6.28318 * 8.0) - 0.5), 0.066);
      col = mix(col, mix(mix(vec3(0.52), vec3(0.30), rm), gold(rm), lead), dotM * 0.95);
    }
    gl_FragColor = vec4(col, 1.0);
  }`,
}

export const letter = {
  vertex: /* glsl */ `
  varying vec3 vN, vP; varying float vFace;
  void main() {
    vFace = step(0.9, normal.z);
    vN = normalize(mat3(modelMatrix) * normal);
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  uniform float uHot, uGold;
  varying vec3 vN, vP; varying float vFace;
  void main() {
    float r = room(), hot = max(uHot, uGold);
    vec3 n = normalize(vN), face = mix(vec3(0.965), vec3(0.04), r);
    vec3 col;
    if (vFace > 0.5) col = mix(face, gold(r), hot);
    else {
      // tops catch the light, undersides fall away, and the body darkens towards the back
      float up = max(n.y, 0.0), left = max(-n.x, 0.0), right = max(n.x, 0.0), down = max(-n.y, 0.0);
      float s = 0.30 + 0.34 * up + 0.10 * left - 0.14 * right - 0.14 * down;
      float back = clamp(-vP.z * 1.3, 0.0, 1.0);
      vec3 dark = vec3(s * (1.0 - 0.45 * back)), light = vec3(mix(0.42, 0.80, smoothstep(0.1, 0.62, s + left * 0.3)) * (1.0 - 0.08 * back) - up * 0.36);
      col = mix(dark, light, r);
      col = mix(col, gold(r) * (0.35 + s * 0.9), hot);
      // a thin bright edge where the face meets the body
      col = mix(col, mix(vec3(0.80), vec3(0.62), r), step(0.35, n.z * step(vP.z, 0.001) * step(-0.02, vP.z)) * 0.7 * (1.0 - hot));
    }
    gl_FragColor = vec4(col, 1.0);
  }`,
}

export const tag = {
  vertex: `varying vec3 vN; varying vec2 vUv2; uniform vec2 uSize; void main() { vN = normalize(normalMatrix * normal); vUv2 = position.xy / uSize + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  uniform sampler2D uMap; varying vec3 vN; varying vec2 vUv2;
  void main() {
    float r = room();
    vec3 card = mix(vec3(0.95), vec3(0.06), r), text = mix(vec3(0.05), vec3(0.95), r);
    vec4 t = texture2D(uMap, vUv2);
    vec3 col = abs(vN.z) > 0.6 ? mix(mix(card, text, t.r), gold(r), t.g) : mix(vec3(0.5), vec3(0.34), r) * (0.75 + 0.5 * max(vN.y, 0.0));
    gl_FragColor = vec4(col, 1.0);
  }`,
}

/** The real photo. It comes out of the dots as a half-tone whose points grow until they close; its colours are not changed. */
export const photo = {
  vertex: `varying vec2 vUv2; void main() { vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `precision highp float;
  uniform sampler2D uMap; uniform float uShow, uAspect; varying vec2 vUv2;
  void main() {
    vec4 t = texture2D(uMap, vUv2);
    vec2 g = vUv2 * vec2(uAspect, 1.0) * 92.0, c = floor(g);
    float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), order = 0.55 * (1.0 - vUv2.y) + 0.45 * n;
    float r = clamp(uShow * 1.7 - 0.7 * order, 0.0, 1.0) * 0.86;
    gl_FragColor = t * (1.0 - smoothstep(r - 0.12, r, length(fract(g) - 0.5))) * step(0.001, uShow);
  }`,
}

/** A website in its window. It grows out of the dots of code; the address bar turns yellow while the pointer is on the window. */
export const site = {
  vertex: photo.vertex,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  uniform sampler2D uMap; uniform float uShow, uAspect, uKind, uHot; varying vec2 vUv2; // 0 page, 1 address bar, 2 plate behind both
  void main() {
    vec4 t = texture2D(uMap, vUv2);
    vec2 g = vUv2 * vec2(uAspect, 1.0) * (uKind == 1.0 ? 5.0 : 46.0), c = floor(g);
    float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), order = 0.6 * vUv2.x + 0.4 * n;
    float r = clamp(uShow * 1.7 - 0.7 * order, 0.0, 1.0) * 0.8;
    if (length(fract(g) - 0.5) > r || uShow < 0.001) discard;
    if (uKind == 2.0) {
      vec2 q = abs(vUv2 - 0.5) * vec2(uAspect, 1.0) - vec2(uAspect, 1.0) * 0.5 + 0.045;
      if (length(max(q, 0.0)) > 0.045) discard;
      t.rgb = mix(INK, PAPER, room());
    }
    if (uKind == 1.0) { // red = text, green = the pill
      if (t.g < 0.5) discard;
      t.rgb = mix(mix(vec3(0.043), vec3(1.0, 0.835, 0.04), uHot), mix(vec3(0.955), vec3(0.043), uHot), t.r);
    }
    gl_FragColor = vec4(t.rgb, 1.0);
  }`,
}

/** A white card with a logo in its own colours, the same in both rooms. */
export const sign = {
  vertex: `varying vec3 vN, vV; varying vec2 vUv2; uniform vec2 uSize; void main() { vN = normal; vV = normalize(normalMatrix * normal); vUv2 = position.xy / uSize + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `precision highp float;
  uniform sampler2D uMap; varying vec3 vN, vV; varying vec2 vUv2;
  void main() {
    vec3 col = vN.z > 0.5 ? texture2D(uMap, vUv2).rgb : vN.z < -0.5 ? vec3(0.9) : vec3(1.0, 0.835, 0.04) * (0.62 + 0.38 * max(vV.y, 0.0));
    gl_FragColor = vec4(col, 1.0);
  }`,
}

export const dots = {
  vertex: /* glsl */ `
  precision highp float;
  attribute vec4 aFrom, aTo;   // xyz position, w dot size (negative = gold); all divided by uRange
  attribute vec4 aRand;
  uniform float uMix, uTime, uIntro, uFromScale, uToScale, uFromY, uToY, uFromTurn, uToTurn, uRange, uSizeRange, uPixel, uKind, uSpin, uPulseAge, uTint, uVeil, uWinFrom, uWinTo; uniform vec3 uWin[2];
  uniform vec2 uMouse, uPulseAt, uPhotoMid, uPhotoSize; uniform sampler2D uPhoto;
  varying float vGold, vShade, vPx; varying vec4 vTint;

  vec3 turn(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
  float ease(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
  vec3 drift(vec3 p, float t) {
    return vec3(sin(p.y * 2.7 + t) + sin(p.z * 3.9 - t * 0.6), sin(p.z * 3.1 - t * 0.8) + sin(p.x * 2.3 + t * 0.5), sin(p.x * 3.3 + t * 0.7) + sin(p.y * 1.9 - t)) * 0.5;
  }
  // between stops the dots are thrown off by the turning stage
  vec3 swarm() {
    vec4 r = aRand; float spin = uSpin * 1.6 + uTime;
    if (uKind < 0.5) {            // whirlwind
      float y = pow(r.z, 1.3) * 3.5, a = r.x * 6.2832 + spin * (1.3 - 0.25 * y) + y * 0.9, R = (0.35 + 0.62 * y) * (0.8 + 0.4 * r.y);
      return vec3(cos(a) * R, 0.1 + y, sin(a) * R);
    }
    if (uKind < 1.5) {            // a record: thin grooves over the stage
      float g = floor(r.y * 9.0), R = 1.0 + g * 0.34 + (r.z - 0.5) * 0.05, a = r.x * 6.2832 + spin * (1.5 - g * 0.12);
      return vec3(cos(a) * R, 0.75 + g * 0.06 + sin(a * 3.0 + uTime * 2.0 + g) * 0.16, sin(a) * R);
    }
    if (uKind < 2.5) {            // double helix
      float y = fract(r.z + uTime * 0.06) * 3.6, s = step(0.5, r.x) * 3.1416, a = y * 2.4 + spin * 1.2 + s;
      vec3 j = (vec3(r.x, r.y, r.w) - 0.5) * 0.34;
      return vec3(cos(a) * 1.55, y, sin(a) * 1.55) + j;
    }
    float a = r.x * 6.2832 + spin * 0.5, b = acos(2.0 * r.y - 1.0), R = 1.75 + 0.16 * sin(a * 4.0 + b * 5.0 + uTime * 3.0);   // a breathing globe
    return vec3(sin(b) * cos(a) * R, 1.75 + cos(b) * R, sin(b) * sin(a) * R);
  }
  void main() {
    vec3 A = aFrom.xyz * uRange, B = aTo.xyz * uRange;
    // the two browser windows can move on their own; the one in front has z > 0
    A += uWinFrom * (A.z > 0.0 ? uWin[0] : uWin[1]); B += uWinTo * (B.z > 0.0 ? uWin[0] : uWin[1]);
    A = turn(A * uFromScale, uFromTurn); B = turn(B * uToScale, uToTurn);
    A.y += uFromY; B.y += uToY;
    A += drift(A * 2.0 + aRand.yzw * 6.0, uTime * 0.9) * 0.004;
    B += drift(B * 2.0 + aRand.yzw * 6.0, uTime * 0.9) * 0.004;
    float big = step(0.1, abs(aTo.w) * uSizeRange);
    B.y += big * abs(sin(uTime * 2.4)) * 0.2;                // the one who takes the seat
    float gone = ease(clamp(uMix / 0.42 * 1.55 - aRand.x * 0.55, 0.0, 1.0));
    float back = ease(clamp((uMix - 0.54) / 0.46 * 1.55 - aRand.w * 0.55, 0.0, 1.0));
    vec3 q = mix(mix(A, swarm(), gone), B, back);
    float fly = gone * (1.0 - back);
    vTint = vec4(0.0);
    if (uTint > 0.0) { vec4 c = texture2D(uPhoto, (aFrom.xy * uRange + uPhotoMid) / uPhotoSize + 0.5); vTint = vec4(c.rgb / max(c.a, 0.05), uTint * (1.0 - gone)); }

    // arrival: dots rise out of the stage in a spiral
    float k = ease(clamp(uIntro * 1.8 - aRand.y * 0.8, 0.0, 1.0)), ang = aRand.x * 6.2832 + (1.0 - k) * 5.0;
    q = mix(vec3(cos(ang) * 3.4 * aRand.z, -0.22 + aRand.w * 0.18, sin(ang) * 3.4 * aRand.z), q, k);

    float size = mix(abs(aFrom.w) * uFromScale, abs(aTo.w) * uToScale, back) * uSizeRange;
    size = mix(size, 0.006 + 0.016 * aRand.w * aRand.w, fly);
    vGold = mix(step(aFrom.w, 0.0), step(aTo.w, 0.0), back);
    vShade = mix(clamp(0.84 + q.z * 0.28, 0.36, 1.0), 1.0, max(vGold * 0.7, fly * 0.5)) * (1.0 - uVeil * (1.0 - gone));

    vec2 d = q.xy - uMouse;
    float near = exp(-dot(d, d) / 0.07) * (1.0 - big);
    q.xy += normalize(d + 0.0001) * near * 0.17; q.z += near * 0.4;
    float w = length(q.xy - uPulseAt) - uPulseAge * 4.2, wave = exp(-w * w * 14.0) * exp(-uPulseAge * 1.6) * step(0.0, uPulseAge);
    q.z += wave * 0.4; q.y += wave * 0.12; size *= 1.0 + wave * 0.9;

    vec4 mv = viewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    vPx = max(min(size, max(size, 0.0)) * uPixel / -mv.z, 1.0);
    gl_PointSize = vPx + 1.0;
  }`,
  fragment: /* glsl */ `precision highp float; ${ROOM_GLSL}
  varying float vGold, vShade, vPx; varying vec4 vTint;
  void main() {
    float r = length(gl_PointCoord - 0.5) * (vPx + 1.0), a = clamp(vPx * 0.5 - r + 0.5, 0.0, 1.0);
    if (a <= 0.0) discard;
    float rm = room();
    gl_FragColor = vec4(mix(mix(mix(PAPER, INK, rm), gold(rm), vGold), vTint.rgb, vTint.a), a * vShade);
  }`,
}
