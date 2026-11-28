/* Rosemary Host background: the app's Ferrofluid effect in the rose colours */
(function () {
  var bg = document.querySelector('.bg');
  if (!bg) return;
  var cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
  if (!gl) return;
  var VERT = 'attribute vec2 position;attribute vec2 uv;varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,0.0,1.0);}';
  var FRAG = `
precision highp float;

uniform vec3  iResolution;
uniform vec2  iMouse;
uniform float iTime;

uniform vec3  uColor0;
uniform vec3  uColor1;
uniform vec3  uColor2;
uniform vec3  uColor3;
uniform vec3  uColor4;
uniform vec3  uColor5;
uniform vec3  uColor6;
uniform vec3  uColor7;
uniform float uColorCount;

uniform vec3  uMouseColor;
uniform vec2  uFlow;
uniform float uSpeed;
uniform float uScale;
uniform float uTurbulence;
uniform float uFluidity;
uniform float uRimWidth;
uniform float uSharpness;
uniform float uShimmer;
uniform float uGlow;
uniform float uOpacity;
uniform float uMouseEnabled;
uniform float uMouseStrength;
uniform float uMouseRadius;

varying vec2 vUv;

#define PI 3.14159265

vec3 palette(float h) {
  float count = max(uColorCount, 1.0);
  if (count <= 1.0) return uColor0;
  float t = clamp(h, 0.0, 0.999999) * (count - 1.0);
  float seg = floor(t);
  float f = fract(t);
  vec3 cA = uColor0;
  vec3 cB = uColor1;
  if (seg >= 1.0) { cA = uColor1; cB = uColor2; }
  if (seg >= 2.0) { cA = uColor2; cB = uColor3; }
  if (seg >= 3.0) { cA = uColor3; cB = uColor4; }
  if (seg >= 4.0) { cA = uColor4; cB = uColor5; }
  if (seg >= 5.0) { cA = uColor5; cB = uColor6; }
  if (seg >= 6.0) { cA = uColor6; cB = uColor7; }
  return mix(cA, cB, f);
}

float hash(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float smin(float a, float b, float k) {
  float r = exp2(-a / k) + exp2(-b / k);
  return -k * log2(r);
}

float sinlerp(float a, float b, float w) {
  return mix(a, b, (sin(w * PI - PI / 2.0) + 1.0) / 2.0);
}

float vn(vec2 p, float s, float seed) {
  vec2 cellp = floor(p / s);
  vec2 relp = mod(p, s);
  float g1 = hash(vec3(cellp, seed));
  float g2 = hash(vec3(cellp.x + 1.0, cellp.y, seed));
  float g3 = hash(vec3(cellp.x + 1.0, cellp.y + 1.0, seed));
  float g4 = hash(vec3(cellp.x, cellp.y + 1.0, seed));
  float bx = sinlerp(g1, g2, relp.x / s);
  float tx = sinlerp(g4, g3, relp.x / s);
  return sinlerp(bx, tx, relp.y / s);
}

float dbn(vec2 p, float s, float seed) {
  float o = s / 2.0;
  float n0 = vn(p, s, seed);
  float n1 = vn(p + vec2(o, o), s, seed + 0.1);
  float n2 = vn(p + vec2(-o, o), s, seed + 0.2);
  float n3 = vn(p + vec2(o, -o), s, seed + 0.3);
  float n4 = vn(p + vec2(-o, -o), s, seed + 0.4);
  return (2.0 * n0 + 1.5 * n1 + 1.25 * n2 + 1.125 * n3 + n4) / 7.0;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  float ref = 700.0 / max(uScale, 0.05);
  vec2 p = fragCoord / iResolution.y * ref;

  float spd = 200.0 * uSpeed;
  float t = iTime;

  vec2 dir = uFlow;
  vec2 perp = vec2(-dir.y, dir.x);

  float distort1 = vn(p + perp * (t * spd), 60.0, 10.0) * 50.0 * uTurbulence;
  float distort2 = vn(p - perp * (t * spd), 120.0, 15.0) * 100.0 * uTurbulence;

  float peaks = dbn(p + distort1 + dir * (t * spd * 0.5), 40.0, 1.0);
  float peaks2 = dbn(p + distort2 - dir * (t * spd * 0.5), 40.0, 0.0);

  float mapeaks = smin(peaks, peaks2, max(uFluidity, 0.001));

  float mGlow = 0.0;
  if (uMouseEnabled > 0.5) {
    vec2 mp = iMouse / iResolution.y * ref;
    float md = length(p - mp) / ref;
    float rr = max(uMouseRadius, 0.02);
    mGlow = exp(-md * md / (rr * rr)) * uMouseStrength;
  }

  float band = (uRimWidth - abs((mapeaks - 0.4) * 2.0)) * 5.0;
  float ltn = clamp(band - vn(p + dir * (t * spd * 0.5), 60.0, 12.0) * uShimmer, 0.0, 1.0);
  ltn = pow(ltn, uSharpness) * uGlow;
  ltn *= clamp(1.0 - mGlow, 0.0, 1.0);

  float h = clamp(0.5 + (peaks - peaks2) * 0.8, 0.0, 1.0);
  vec3 col = palette(h);

  vec3 outc = col * ltn;
  float a = clamp(max(outc.r, max(outc.g, outc.b)), 0.0, 1.0);
  fragColor = vec4(outc, a * uOpacity);
}

void main() {
  vec4 color;
  mainImage(color, vUv * iResolution.xy);
  gl_FragColor = color;
}
`;
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  var pr;
  try {
    pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
  } catch (e) { if (window.console) console.warn('ferrofluid off', e); return; }
  gl.useProgram(pr);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 3, -1, 2, 0, -1, 3, 0, 2]), gl.STATIC_DRAW);
  var lp = gl.getAttribLocation(pr, 'position'), lu = gl.getAttribLocation(pr, 'uv');
  gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(lu); gl.vertexAttribPointer(lu, 2, gl.FLOAT, false, 16, 8);
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  var U = function (n) { return gl.getUniformLocation(pr, n); };
  var cols = [hex('#A95765'), hex('#CD8989'), hex('#D99A9A')];
  for (var i = 0; i < 8; i++) gl.uniform3fv(U('uColor' + i), cols[Math.min(i, 2)]);
  gl.uniform1f(U('uColorCount'), 3);
  gl.uniform3fv(U('uMouseColor'), [0.8, 0.5, 0.55]);
  gl.uniform2f(U('uFlow'), 0, -1);
  gl.uniform1f(U('uSpeed'), 0.35);
  gl.uniform1f(U('uScale'), 1.6);
  gl.uniform1f(U('uTurbulence'), 1);
  gl.uniform1f(U('uFluidity'), 0.1);
  gl.uniform1f(U('uRimWidth'), 0.2);
  gl.uniform1f(U('uSharpness'), 2.5);
  gl.uniform1f(U('uShimmer'), 1.5);
  gl.uniform1f(U('uGlow'), 2);
  gl.uniform1f(U('uOpacity'), 1);
  gl.uniform1f(U('uMouseEnabled'), 0);
  gl.uniform1f(U('uMouseStrength'), 1);
  gl.uniform1f(U('uMouseRadius'), 0.35);
  gl.uniform2f(U('iMouse'), 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  function size() {
    var d = 0.6;
    cv.width = Math.max(1, Math.floor(innerWidth * d));
    cv.height = Math.max(1, Math.floor(innerHeight * d));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform3f(U('iResolution'), cv.width, cv.height, 1);
  }
  addEventListener('resize', size);
  size();
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches, id = 0;
  var last = 0;
  function frame(t) {
    if (t - last < 33) { if (!still && !document.hidden) id = requestAnimationFrame(frame); return; }
    last = t;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U('iTime'), t * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still && !document.hidden) id = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !still) { cancelAnimationFrame(id); id = requestAnimationFrame(frame); } });
  bg.insertBefore(cv, bg.firstChild);
  bg.classList.add('gl');
  id = requestAnimationFrame(frame);
})();
