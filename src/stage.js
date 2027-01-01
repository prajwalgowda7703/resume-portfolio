// Five sheets of glass and one line of light, drawn with plain WebGL.
// Everything the glass bends or tints comes from a formula, so each frame is a single cheap pass.

const PANES = 5
const PANE_W = 1.5
const PANE_H = 1.9
const PANE_D = 0.07
const CORNER = 0.16
const EYE = 9
const FOV = (30 * Math.PI) / 180
const VISIBLE_H = 2 * EYE * Math.tan(FOV / 2)

const TINTS = [
  [1.0, 0.71, 0.3], // amber: papers
  [0.36, 0.65, 1.0], // blue: deblurring
  [1.0, 0.47, 0.46], // coral: segmentation
  [0.26, 0.8, 0.66], // teal: wireless
  [0.66, 0.54, 1.0], // violet: captions
]

const AMBIENT = /* glsl */ `
  uniform vec2 uSize;
  uniform vec4 uPools[5]; // x, y, width, strength, in screen units
  uniform vec3 uTints[5];
  uniform float uNight;
  uniform vec3 uRoom; // colour the room leans towards
  uniform float uRoomMix;

  // The light in the room at a point on screen. y runs up, x is corrected for shape.
  vec3 ambient(vec2 p) {
    float floorLine = smoothstep(-0.36, 0.12, p.y);
    vec3 day = mix(vec3(0.905, 0.915, 0.935), vec3(0.968, 0.970, 0.978), floorLine);
    vec3 night = mix(vec3(0.075, 0.080, 0.105), vec3(0.030, 0.033, 0.046), floorLine);
    vec3 colour = mix(day, night, uNight);
    float glow = exp(-dot(p - vec2(0.28, 0.02), p - vec2(0.28, 0.02)) * 1.7);
    colour = mix(colour, mix(colour * mix(vec3(1.0), uRoom, 0.34), colour + uRoom * 0.10, uNight), uRoomMix * glow);
    for (int i = 0; i < 5; i++) {
      vec2 d = (p - uPools[i].xy) / vec2(uPools[i].z, uPools[i].z * 0.24);
      float pool = exp(-dot(d, d)) * uPools[i].w;
      vec3 lit = mix(colour * mix(vec3(1.0), uTints[i], 0.62) + uTints[i] * 0.05, colour + uTints[i] * 0.30, uNight);
      colour = mix(colour, lit, pool);
    }
    return colour;
  }
`

const ROOM_VS = `#version 300 es
in vec2 aPos; out vec2 vClip;
void main() { vClip = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`

const ROOM_FS = `#version 300 es
precision highp float;
in vec2 vClip; out vec4 outColour;
${AMBIENT}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 p = vClip * vec2(uSize.x / uSize.y, 1.0) * 0.5;
  outColour = vec4(ambient(p) + (grain(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`

const GLASS_VS = `#version 300 es
in vec3 aPos; in vec3 aNormal; in float aSide;
uniform mat4 uModel; uniform mat4 uCamera;
out vec2 vLocal; out vec3 vNormal; out vec3 vWorld; out float vSide; out vec2 vScreen;
uniform vec2 uSize;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz; vLocal = aPos.xy; vSide = aSide;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uCamera * world;
  vScreen = gl_Position.xy / gl_Position.w * vec2(uSize.x / uSize.y, 1.0) * 0.5;
}`

const GLASS_FS = `#version 300 es
precision highp float;
in vec2 vLocal; in vec3 vNormal; in vec3 vWorld; in float vSide; in vec2 vScreen;
out vec4 outColour;
uniform int uPass; uniform int uKind;
uniform sampler2D uPicture; uniform vec4 uTileA; uniform vec4 uTileB; uniform float uSwap; uniform float uReal;
uniform vec3 uTint; uniform float uShow; uniform float uDetail; uniform float uValue; uniform float uTime; uniform float uHover;
${AMBIENT}

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float oval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float fill(float d, float s) { return smoothstep(s, -s, d); }

// What is etched into the glass. x is ink, y is how much of it is lit.
vec2 etching(vec2 p, float s) {
  if (uKind == 0) { // a page, with the cited line lit
    float pitch = 0.118;
    float row = floor((0.74 - p.y) / pitch);
    if (row < 0.0 || row > 11.0) return vec2(0.0);
    float y = 0.74 - (row + 0.5) * pitch - p.y;
    float full = 1.08 * (0.72 + 0.28 * hash(vec2(row, 2.0)));
    if (mod(row, 4.0) == 3.0) full = 1.08 * (0.34 + 0.2 * hash(vec2(row, 5.0)));
    float bar = fill(box(vec2(p.x + 0.54 - full * 0.5, y), vec2(full * 0.5, 0.021), 0.021), s);
    float near = 1.0 - smoothstep(0.0, 0.9, abs(row - uValue));
    float mark = fill(box(vec2(p.x + 0.54 - full * 0.5, y), vec2(full * 0.5 + 0.045, 0.05), 0.03), s) * near;
    return vec2(max(bar * 0.5, mark * 0.30 + bar * near), mark);
  }
  if (uKind == 1) { // a scan, sharp or blurred
    float b = s + uValue * 0.17;
    float skull = abs(oval(p, vec2(0.49, 0.63))) - 0.027;
    float brain = oval(p, vec2(0.42, 0.55));
    float a = atan(p.y * 0.78, p.x);
    float r = length(p * vec2(1.0, 0.78));
    float clear = 1.0 - smoothstep(0.0, 0.16, uValue);
    float folds = smoothstep(0.35, 0.95, sin(a * 17.0 + 5.0 * r + 2.0 * sin(a * 5.0))) * smoothstep(0.20, 0.33, r) * (1.0 - smoothstep(0.38, 0.41, r));
    float core = min(oval(p - vec2(-0.10, 0.05), vec2(0.052, 0.19)), oval(p - vec2(0.10, 0.05), vec2(0.052, 0.19)));
    float ink = fill(skull, b) * 0.95 + fill(brain, b) * 0.26 + folds * clear * 0.38 + fill(core, b) * 0.5;
    return vec2(ink, fill(skull, b) * clear);
  }
  if (uKind == 2) { // a structure and its outline: large and clear, then small and faint
    float body = abs(oval(p, vec2(0.58, 0.62))) - 0.011;
    vec2 q = p - mix(vec2(0.10, 0.06), vec2(-0.13, -0.09), uValue);
    float turn = mix(0.5, -0.4, uValue);
    q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
    float a = atan(q.y, q.x);
    float shape = mix(0.29 + 0.05 * cos(a * 2.0) + 0.03 * sin(a * 3.0), 0.115 + 0.035 * cos(a * 2.0) + 0.012 * sin(a * 3.0), uValue);
    float organ = length(q) - shape;
    vec2 off = q - mix(vec2(0.008, -0.006), vec2(0.046, 0.030), uValue);
    float b2 = atan(off.y, off.x);
    float guess = length(off) - mix(shape * 1.02, 0.128 + 0.016 * cos(b2 * 2.0 + 0.8), uValue);
    float line = fill(abs(guess) - 0.011, s);
    return vec2(max(fill(body, s) * 0.5 + fill(organ, s + uValue * 0.02) * mix(0.42, 0.26, uValue), line), line);
  }
  if (uKind == 3) { // 64 elements; the lit ones are the measurements spent so far
    vec2 g = (p / 1.16 + 0.5) * 8.0;
    vec2 id = floor(g);
    if (id.x < 0.0 || id.x > 7.0 || id.y < 0.0 || id.y > 7.0) return vec2(0.0);
    vec2 c = (fract(g) - 0.5) * 1.16 / 8.0;
    float number = (7.0 - id.y) * 8.0 + id.x;
    float on = smoothstep(number, number + 1.0, uValue) * (0.84 + 0.16 * cos(number * 0.42 - uTime * 2.4));
    float tile = fill(box(c, vec2(0.054), 0.014), s);
    return vec2(tile * (0.16 + 0.78 * on), tile * on);
  }
  // a picture with its caption underneath
  float frame = box(p - vec2(0.0, 0.22), vec2(0.56, 0.44), 0.05);
  float sky = fill(frame, s) * 0.12;
  float sun = fill(length(p - vec2(0.25, 0.40)) - 0.085, s) * 0.55;
  float back = p.y - (0.10 + 0.13 * sin(p.x * 3.4 + 0.5));
  float front = p.y - (-0.02 + 0.10 * sin(p.x * 4.6 + 3.3));
  float picture = fill(frame, s) * max(sun, max(fill(back, s) * 0.28, fill(front, s) * 0.48));
  float row = floor((-0.36 - p.y) / 0.135);
  float bars = 0.0;
  if (row >= 0.0 && row < 3.0) {
    float y = -0.36 - (row + 0.5) * 0.135 - p.y;
    float lang = floor(uValue + 0.5);
    float len = 1.12 * (0.52 + 0.46 * hash(vec2(row, lang + 3.0)));
    if (row == 2.0) len *= 0.5;
    float cut = 0.12 + 0.5 * hash(vec2(row + 4.0, lang));
    bars = fill(box(vec2(p.x + 0.56 - len * 0.5, y), vec2(len * 0.5, 0.03), 0.03), s);
    bars *= smoothstep(0.014, 0.014 + s, abs(p.x + 0.56 - len * cut));
  }
  return vec2(max(sky + picture, bars), bars);
}

void main() {
  vec3 eye = normalize(vec3(0.0, 0.0, ${EYE.toFixed(1)}) - vWorld);
  vec3 n = normalize(vNormal);
  float facing = dot(n, eye);
  if (vSide > 0.5 && facing < 0.0) discard;

  if (uPass == 0) { // light passing through is tinted by multiplying what is behind
    float depth = vSide > 0.5 ? 0.9 : mix(0.46, 0.30, clamp(facing, 0.0, 1.0));
    vec3 through = mix(vec3(1.0), uTint, depth * uShow);
    outColour = vec4(mix(through, mix(vec3(1.0), 0.45 + 0.55 * uTint, depth * uShow), uNight), 1.0);
    return;
  }

  vec3 deep = uTint * uTint * mix(0.42, 1.0, uNight); // ink in daylight
  if (vSide > 0.5) { // cut edges gather light
    float shine = pow(max(dot(n, normalize(vec3(-0.35, 0.85, 0.5))), 0.0), 2.0);
    float up = vLocal.y / 1.9 + 0.5;
    vec3 edge = mix(uTint * 0.96, vec3(1.0), clamp(0.12 + 0.34 * up + 0.5 * shine, 0.0, 1.0));
    float a = (0.58 + 0.34 * shine) * uShow;
    outColour = vec4(edge * a, a);
    return;
  }

  float s = max(length(fwidth(vLocal)) * 0.75, 0.0015);
  float d = box(vLocal, vec2(${(PANE_W / 2).toFixed(3)}, ${(PANE_H / 2).toFixed(3)}), ${CORNER.toFixed(3)});
  // Frost: the room seen through the sheet, shifted by its angle and lifted.
  vec3 room = ambient(vScreen + n.xy * 0.10);
  vec3 body = mix(mix(room, vec3(1.0), 0.5), room * 1.5 + uTint * 0.05, uNight);
  float haze = mix(0.20, 0.12, uNight) + 0.14 * uDetail;
  // A tall window reflected across the face. It slides as the sheet turns.
  float across = vLocal.x * 0.9 + vLocal.y * 0.42 + n.x * 2.6 + 0.55;
  float window = smoothstep(0.0, 0.10, across) * (1.0 - smoothstep(0.42, 0.56, across)) + 0.55 * smoothstep(0.66, 0.72, across) * (1.0 - smoothstep(0.78, 0.88, across));
  float fresnel = pow(1.0 - clamp(facing, 0.0, 1.0), 3.0);
  float sheen = window * (0.15 + 0.16 * vLocal.y / ${(PANE_H / 2).toFixed(3)}) * mix(1.0, 0.45, uNight) * (1.0 - 0.55 * uDetail) + fresnel * 0.34;
  float rim = smoothstep(-0.020 - s, -0.008, d);
  float lit = 0.5 + 0.5 * clamp(vLocal.y * 1.1 - vLocal.x * 0.6, -1.0, 1.0);
  float inner = smoothstep(-0.16, 0.0, d) * 0.20;

  vec3 colour = body * haze;
  float alpha = haze;
  colour += uTint * inner + vec3(1.0) * (max(sheen, 0.0) + rim * (0.34 + 0.56 * lit) + uHover * 0.06);
  alpha += inner * 0.7 + max(sheen, 0.0) + rim * (0.34 + 0.56 * lit) + uHover * 0.06;

  vec2 e = etching(vLocal * mix(1.0, 1.0, uDetail), s);
  float strength = mix(0.24 + 0.4 * uHover, 1.0, uDetail);
  vec3 ink = mix(mix(deep, deep * 0.62, e.y), mix(uTint * 0.85 + 0.15, vec3(1.0), e.y * 0.75), uNight);
  float ia = clamp(e.x, 0.0, 1.0) * strength;
  // Once a project is in front, its etching gives way to a real example.
  vec2 middle = uKind == 4 ? vec2(0.0, 0.22) : vec2(0.0);
  vec2 half_ = uKind == 4 ? vec2(0.56, 0.44) : vec2(0.60, 0.7895);
  float shown = uReal * fill(box(vLocal - middle, half_, 0.07), s);
  ia *= uKind == 4 ? 1.0 - shown : 1.0 - uReal;
  colour = colour * (1.0 - ia) + ink * ia;
  alpha = alpha * (1.0 - ia) + ia;
  if (shown > 0.0) {
    vec2 uv = clamp((vLocal - middle) / (2.0 * half_) + 0.5, 0.004, 0.996);
    uv.y = 1.0 - uv.y;
    vec3 picture = mix(texture(uPicture, uTileA.xy + uv * uTileA.zw).rgb, texture(uPicture, uTileB.xy + uv * uTileB.zw).rgb, uSwap);
    picture = picture * mix(1.0, 0.92, uNight) + max(sheen, 0.0) * 0.35;
    colour = mix(colour, picture, shown);
    alpha = mix(alpha, 1.0, shown);
  }
  outColour = vec4(colour, clamp(alpha, 0.0, 1.0)) * uShow;
}`

const LINE_VS = `#version 300 es
in vec2 aPos;
uniform mat4 uCamera; uniform vec3 uFrom; uniform vec3 uTo; uniform vec2 uSize; uniform float uWidth;
out float vAlong; out float vSide;
void main() {
  vAlong = aPos.x; vSide = aPos.y;
  vec4 a = uCamera * vec4(uFrom, 1.0); vec4 b = uCamera * vec4(uTo, 1.0);
  vec4 c = mix(a, b, aPos.x);
  vec2 dir = normalize((b.xy / b.w - a.xy / a.w) * uSize + 1e-5);
  c.xy += vec2(-dir.y, dir.x) * aPos.y * uWidth / uSize * c.w;
  gl_Position = c;
}`

const LINE_FS = `#version 300 es
precision highp float;
in float vAlong; in float vSide; out vec4 outColour;
uniform vec3 uColourA; uniform vec3 uColourB; uniform float uAlpha; uniform float uLength; uniform float uStart; uniform float uTime; uniform float uNight; uniform vec2 uFade;
void main() {
  float travelled = uStart + vAlong * uLength;
  float behind = fract(uTime * 0.34 - travelled / 5.2);
  float pulse = exp(-behind * 7.0) * smoothstep(0.0, 0.035, behind) * 1.25;
  float x = abs(vSide);
  float core = 1.0 - smoothstep(0.05, 0.10, x);
  float halo = exp(-x * x * 7.0);
  vec3 tone = mix(uColourA, uColourB, vAlong);
  vec3 colour = mix(mix(tone, vec3(1.0), pulse * core * 0.35), mix(tone, vec3(1.0), core * (0.35 + 0.65 * pulse)), uNight);
  float a = core * (0.78 + 0.22 * pulse) + halo * (mix(0.10, 0.22, uNight) + pulse * mix(0.34, 0.5, uNight));
  a *= uAlpha * smoothstep(uFade.x, uFade.y, vAlong) ;
  a = clamp(a, 0.0, 1.0);
  outColour = vec4(colour * a, a * mix(1.0, 0.75, uNight));
}`

// Small matrix helpers, column major.
function perspective(aspect) {
  const f = 1 / Math.tan(FOV / 2)
  const near = 0.5
  const far = 60
  // The camera sits at z = EYE and looks along -z, so its move is folded in here.
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far) - EYE * ((far + near) / (near - far)), EYE,
  ])
}
function model(out, [x, y, z], turnY, turnX, size) {
  const cy = Math.cos(turnY)
  const sy = Math.sin(turnY)
  const cx = Math.cos(turnX)
  const sx = Math.sin(turnX)
  out.set([
    cy * size, 0, -sy * size, 0,
    sy * sx * size, cx * size, cy * sx * size, 0,
    sy * cx * size, -sx * size, cy * cx * size, 0,
    x, y, z, 1,
  ])
  return out
}

function sheet() {
  const outline = []
  const w = PANE_W / 2 - CORNER
  const h = PANE_H / 2 - CORNER
  const corners = [[w, h, 0], [-w, h, 1], [-w, -h, 2], [w, -h, 3]]
  for (const [cx, cy, q] of corners) {
    for (let i = 0; i <= 10; i++) {
      const a = (q + i / 10) * (Math.PI / 2)
      outline.push([cx + Math.cos(a) * CORNER, cy + Math.sin(a) * CORNER, Math.cos(a), Math.sin(a)])
    }
  }
  const data = []
  const z = PANE_D / 2
  const push = (x, y, zz, nx, ny, nz, side) => data.push(x, y, zz, nx, ny, nz, side)
  outline.forEach(([x, y, nx, ny], i) => {
    const [x2, y2, nx2, ny2] = outline[(i + 1) % outline.length]
    push(x, y, z, nx, ny, 0, 1); push(x, y, -z, nx, ny, 0, 1); push(x2, y2, z, nx2, ny2, 0, 1)
    push(x2, y2, z, nx2, ny2, 0, 1); push(x, y, -z, nx, ny, 0, 1); push(x2, y2, -z, nx2, ny2, 0, 1)
  })
  outline.forEach(([x, y], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length]
    push(0, 0, z, 0, 0, 1, 0); push(x, y, z, 0, 0, 1, 0); push(x2, y2, z, 0, 0, 1, 0)
  })
  return new Float32Array(data)
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)

export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  if (!gl) throw new Error('WebGL is not available')

  function program(vertex, fragment) {
    const p = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(p, shader)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'The glass could not be prepared')
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i)
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name)
    }
    return { p, u }
  }
  const room = program(ROOM_VS, ROOM_FS)
  const glass = program(GLASS_VS, GLASS_FS)
  const line = program(LINE_VS, LINE_FS)

  function mesh(target, data, layout, stride) {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (const [name, size, offset] of layout) {
      const at = gl.getAttribLocation(target.p, name)
      if (at < 0) continue
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4)
    }
    return { vao, count: data.length / stride }
  }
  const full = mesh(room, new Float32Array([-1, -1, 3, -1, -1, 3]), [['aPos', 2, 0]], 2)
  const pane = mesh(glass, sheet(), [['aPos', 3, 0], ['aNormal', 3, 3], ['aSide', 1, 6]], 7)
  const strip = mesh(line, new Float32Array([0, -1, 1, -1, 0, 1, 0, 1, 1, -1, 1, 1]), [['aPos', 2, 0]], 2)
  gl.enable(gl.BLEND)

  const flatTints = new Float32Array(TINTS.flat())
  const pools = new Float32Array(PANES * 4)
  const matrix = new Float32Array(16)
  // Real examples: one picture for each sheet, cut into equal tiles.
  const blank = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, blank)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  const pictures = Array.from({ length: PANES }, () => ({ texture: null, ready: 0, columns: 1, rows: 1, from: 0, to: 0, swap: 1 }))
  const tile = ({ columns, rows }, n) => [(n % columns) / columns, Math.floor(n / columns) / rows, 1 / columns, 1 / rows]
  const poses = Array.from({ length: PANES }, () => ({ at: [0, 0, 0], turnY: 0, turnX: 0, size: 1, show: 1, detail: 0, lift: 0 }))
  const values = [3, 0.45, 0, 16, 0]
  const goals = [...values]
  let camera = perspective(1)
  let width = 1
  let height = 1
  let aspect = 1
  let quality = 1.5
  let time = 0
  let stop = 0
  let stopGoal = 0
  let night = 0
  let nightGoal = 0
  let hovered = -1
  let textEnd = [400, 400]
  const rooms = Array(PANES).fill(330)
  let roomGoals = [...rooms]
  let drift = null // how far each sheet is scrolled from its resting place, in px, when it moves with the page
  let fold = 0 // height of the first screen, when it is shorter than the canvas
  const tilt = { x: 0, y: 0, toX: 0, toY: 0 }
  const roomTint = [1, 1, 1]
  let roomMix = 0
  let first = true

  function resize() {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    const ratio = Math.min(devicePixelRatio || 1, quality)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    aspect = width / height
    camera = perspective(aspect)
  }

  // Where each sheet stands, for any scroll position.
  function arrange() {
    const wide = aspect > 1
    const view = VISIBLE_H * aspect
    const closing = stop > 5.5
    const t = closing ? 0 : ease(clamp(stop, 0, 1))
    // In the opening and closing views, fit the glass between the words and the labels.
    const unit = VISIBLE_H / height
    const top = (height / 2 - (closing ? textEnd[1] : textEnd[0]) - 24) * unit
    const floor = (72 + Math.max(0, height - (fold || height)) - height / 2) * unit
    const scale = clamp(Math.min(view / (wide ? 6.7 : 3.7), (top - floor) / (PANE_H * 1.09)), 0.3, 1.16)
    const gap = (closing ? 0.56 : 0.9) * scale * (wide ? 1 : 0.7)
    const low = wide && !closing ? floor + PANE_H * 0.545 * scale : (top + floor) / 2
    const columnX = wide ? Math.min(1.72, view * 0.225) : 0
    const wideSize = clamp(view / 5.6, 1.05, 1.42)

    poses.forEach((pose, i) => {
      const away = i + 1 - stop
      const lift = pose.lift
      // On a phone, each sheet fills the space between the navigation and its own text.
      const space = Math.max(0, rooms[i] - 72 - 20)
      const columnY = wide ? 0 : (height / 2 - 72 - space / 2) * unit
      const columnSize = wide ? wideSize : Math.min(0.78, (view * 0.56) / PANE_W, (space * unit) / (PANE_H * 1.04))
      const fits = wide || space > 80 ? 1 : 0
      const railX = (i - 2) * gap
      // Turn each sheet to match the angle it is seen from, so all five look alike.
      const railTurn = mix(-0.9, -0.66, lift) - Math.atan(railX / EYE) + tilt.x * 0.07
      pose.at[0] = mix(railX, columnX, t)
      const back = -Math.min(2, Math.abs(away)) * 0.9
      // Moving with the page means the same distance on screen, however far back the sheet stands.
      const columnAt = drift ? (columnY - drift[i] * unit) * (EYE - back) / EYE : columnY - away * (wide ? 3.9 : 5)
      pose.at[1] = mix(low + lift * 0.14, columnAt, t)
      pose.at[2] = mix(lift * 0.3, back, t)
      pose.turnY = mix(railTurn, -0.20 + away * 0.24 + tilt.x * 0.16, t)
      pose.turnX = mix(tilt.y * 0.04, clamp(away, -1, 1) * 0.34 + tilt.y * 0.10, t)
      pose.size = mix(scale * (wide ? 1 : 1.08), columnSize, t)
      pose.detail = t * clamp(1.3 - Math.abs(away) * 1.3, 0, 1)
      pose.show = mix(1, clamp(2.1 - Math.abs(away), 0, 1) * fits, t)
    })
    return { t, low, scale, closing, wide }
  }

  function drawLine(from, to, a, b, alpha, start, size, fade = [-1, 0]) {
    if (alpha < 0.01) return start
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
    gl.uniform3fv(line.u.uFrom, from)
    gl.uniform3fv(line.u.uTo, to)
    gl.uniform3fv(line.u.uColourA, a)
    gl.uniform3fv(line.u.uColourB, b)
    gl.uniform1f(line.u.uAlpha, alpha)
    gl.uniform1f(line.u.uLength, length)
    gl.uniform1f(line.u.uStart, start)
    gl.uniform1f(line.u.uWidth, size)
    gl.uniform2fv(line.u.uFade, fade)
    gl.drawArrays(gl.TRIANGLES, 0, strip.count)
    return start + length
  }

  function shareRoom(u) {
    gl.uniform2f(u.uSize, width, height)
    gl.uniform4fv(u.uPools, pools)
    gl.uniform3fv(u.uTints, flatTints)
    gl.uniform1f(u.uNight, night)
    gl.uniform3fv(u.uRoom, roomTint)
    gl.uniform1f(u.uRoomMix, roomMix)
  }

  const dayLine = TINTS.map((c) => c.map((v) => v * v * 0.5 + v * 0.36))
  const startTone = () => (night > 0.5 ? [0.82, 0.86, 0.95] : [0.40, 0.45, 0.62])

  function frame(delta, moving, direct) {
    const settle = (speed) => (first || direct ? 1 : 1 - Math.exp(-delta * speed))
    stop = Math.abs(stopGoal - stop) > 2.5 ? stopGoal : mix(stop, stopGoal, settle(13))
    night = mix(night, nightGoal, settle(7))
    tilt.x = mix(tilt.x, tilt.toX, settle(6))
    tilt.y = mix(tilt.y, tilt.toY, settle(6))
    rooms.forEach((v, i) => { rooms[i] = mix(v, roomGoals[i], settle(10)) })
    values.forEach((v, i) => { values[i] = mix(v, goals[i], settle(9)) })
    poses.forEach((pose, i) => { pose.lift = mix(pose.lift, hovered === i ? 1 : 0, settle(11)) })
    pictures.forEach((p) => {
      p.swap = direct ? 1 : Math.min(1, p.swap + delta / 0.2)
      if (p.texture) p.ready = direct ? 1 : Math.min(1, p.ready + delta / 0.3)
    })
    first = false
    if (moving) time += delta

    const { t, low, scale, closing, wide } = arrange()
    const active = clamp(Math.round(stop) - 1, 0, PANES - 1)
    const lean = hovered >= 0 && t < 0.5 ? hovered : active
    for (let k = 0; k < 3; k++) roomTint[k] = mix(roomTint[k], TINTS[lean][k], settle(6))
    roomMix = mix(roomMix, t > 0.3 && !closing ? 1 : hovered >= 0 ? 0.7 : 0, settle(6))

    // Each sheet throws its colour on the floor.
    poses.forEach((pose, i) => {
      const [x, y, z] = pose.at
      const depth = EYE - z
      const k = 1 / (2 * depth * Math.tan(FOV / 2))
      const ground = mix(low - PANE_H * 0.5 * scale - 0.12, y - PANE_H * 0.5 * pose.size - 0.22, t)
      pools[i * 4] = (x + mix(0.42 * scale, 0, t)) * k
      pools[i * 4 + 1] = ground * k
      pools[i * 4 + 2] = pose.size * mix(0.155, 0.24, t)
      pools[i * 4 + 3] = (0.78 + 0.22 * pose.lift + 0.06 * Math.sin(time * 0.7 + i * 1.3)) * pose.show
    })

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.blendFunc(gl.ONE, gl.ZERO)
    gl.useProgram(room.p)
    shareRoom(room.u)
    gl.bindVertexArray(full.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // The line of light: in from the edge, through every sheet, out the other side.
    const tones = mix(0, 1, night) > 0.5 ? TINTS : dayLine
    const far = VISIBLE_H * aspect
    const entry = [mix(-far * 0.75, poses[0].at[0], t), mix(low, poses[0].at[1] + 4, t), 0]
    const exit = [mix(far * 0.75, poses[4].at[0], t), mix(low, poses[4].at[1] - 4, t), 0]
    const points = [entry, ...poses.map((p) => p.at), exit]
    const size = mix(26, 24, t)
    function segment(i, alpha, lengths) {
      const a = i === 0 ? startTone() : tones[i - 1]
      drawLine(points[i], points[i + 1], a, a, alpha, lengths[i], size)
    }
    const lengths = [0]
    for (let i = 0; i < 6; i++) lengths.push(lengths[i] + Math.hypot(...points[i + 1].map((v, k) => v - points[i][k])))

    function useLine() {
      gl.useProgram(line.p)
      gl.uniformMatrix4fv(line.u.uCamera, false, camera)
      gl.uniform2f(line.u.uSize, width, height)
      gl.uniform1f(line.u.uTime, time)
      gl.uniform1f(line.u.uNight, night)
      gl.bindVertexArray(strip.vao)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    }
    useLine()
    // On a phone the words sit below the sheet, so the line ends there.
    for (let i = 0; i <= 5; i++) segment(i, wide ? 1 : mix(1, clamp(stop - i, 0, 1), t), lengths)

    // Sheets, farthest first. The nearer half of the line is drawn again over each one.
    for (let i = PANES - 1; i >= 0; i--) {
      const pose = poses[i]
      if (pose.show < 0.01) continue
      gl.useProgram(glass.p)
      shareRoom(glass.u)
      gl.uniformMatrix4fv(glass.u.uCamera, false, camera)
      gl.uniformMatrix4fv(glass.u.uModel, false, model(matrix, pose.at, pose.turnY, pose.turnX, pose.size))
      gl.uniform3fv(glass.u.uTint, TINTS[i])
      gl.uniform1f(glass.u.uShow, pose.show)
      gl.uniform1f(glass.u.uDetail, pose.detail)
      gl.uniform1f(glass.u.uValue, values[i])
      gl.uniform1f(glass.u.uTime, time)
      gl.uniform1f(glass.u.uHover, pose.lift)
      gl.uniform1i(glass.u.uKind, i)
      const picture = pictures[i]
      gl.bindTexture(gl.TEXTURE_2D, picture.texture ?? blank)
      gl.uniform1i(glass.u.uPicture, 0)
      gl.uniform4fv(glass.u.uTileA, tile(picture, picture.from))
      gl.uniform4fv(glass.u.uTileB, tile(picture, picture.to))
      gl.uniform1f(glass.u.uSwap, picture.swap)
      gl.uniform1f(glass.u.uReal, picture.texture ? picture.ready * pose.detail : 0)
      gl.bindVertexArray(pane.vao)
      gl.uniform1i(glass.u.uPass, 0)
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR)
      gl.drawArrays(gl.TRIANGLES, 0, pane.count)
      gl.uniform1i(glass.u.uPass, 1)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArrays(gl.TRIANGLES, 0, pane.count)
      if (t < 0.98) {
        useLine()
        segment(i, 1 - t, lengths)
      }
    }
  }

  const near = (a, b, e = 0.0015) => Math.abs(a - b) < e
  resize()

  return {
    frame,
    resize,
    setStop(v) { stopGoal = v },
    setText(opening, ending, firstScreen) { textEnd = [opening, ending]; fold = firstScreen },
    setDrift(v) { drift = v },
    setRooms(tops) { roomGoals = tops },
    setNight(v) { nightGoal = v ? 1 : 0 },
    setHover(i) { hovered = i },
    setTilt(x, y) { tilt.toX = x; tilt.toY = y },
    setValue(i, v) { goals[i] = v },
    setPicture(i, bitmap, columns = 1, rows = 1) {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value)
      Object.assign(pictures[i], { texture, columns, rows })
    },
    setTile(i, n) {
      const p = pictures[i]
      if (n === p.to) return
      Object.assign(p, { from: p.to, to: n, swap: 0 })
    },
    lower() {
      if (quality <= 0.75) return
      quality = Math.max(0.75, quality - 0.25)
      resize()
    },
    get settled() {
      return !first && near(stop, stopGoal) && near(night, nightGoal) && near(tilt.x, tilt.toX) && near(tilt.y, tilt.toY)
        && pictures.every((p) => p.swap === 1 && (!p.texture || p.ready === 1)) && rooms.every((v, i) => near(v, roomGoals[i], 0.5)) && values.every((v, i) => near(v, goals[i])) && poses.every((p, i) => near(p.lift, hovered === i ? 1 : 0))
    },
    // Screen box of a sheet in the opening view, for its label and link.
    place(i) {
      const { at, size, turnY } = poses[i]
      const k = height / (2 * (EYE - at[2]) * Math.tan(FOV / 2))
      return { x: width / 2 + at[0] * k, y: height / 2 - at[1] * k, w: PANE_W * size * k * Math.cos(turnY) + 24, h: PANE_H * size * k }
    },
  }
}
