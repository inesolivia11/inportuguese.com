// The in.portuguese 3D Lisbon street, from Inês's approved test page (inportuguese-diorama-3d-test.html).
// Her chosen options are fixed: New look, Lisboa colours, Placa card, cream hero, Push-in camera, Scene After.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function startDiorama() {
(function () {
  var stage = document.getElementById('stage3d');
  if (!stage) return;
  var reduceM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = Math.min(screen.width, screen.height) < 700;

  // ---------- state: look (current / new) + camera (push / focus), kept in the hash ----------
  
  var LOOK = 'new';
  var MODE = 'push';
  var BG = 'cream';
  // After = the clarity pass: bigger people, spotlight on the speakers, leader lines, marked phrases, reading order, fitted model
  var CLEAR = true;
  var REST = false; // test only: no push-in, to check the resting frame
  // Colours: orig = today's cream/yellow street, lisboa = real Lisbon facade colours, brand = brand tones + one rosa
  var PAL = 'lisboa';
  var PALS = ['orig', 'lisboa', 'brand'];
  // Card under the scene: current (as before) / placa (the model's exhibit label) / legenda (a caption, no box)
  var CARD = 'placa';
  function writeHash() { return; try { history.replaceState(null, '', '#' + LOOK + '-' + MODE + '-' + BG + (CLEAR ? '' : '-before') + '-' + PAL + '-' + (CARD === 'current' ? 'cardcur' : CARD)); } catch (e) {} }
  document.body.classList.toggle('clear', CLEAR);

  // ---------- contact-hardening soft shadows (PCSS) for the new look, behind a per-material define ----------
  var PCSS = [
    '#ifdef USE_PCSS',
    '#define PCSS_N 24',
    '#define PCSS_SEARCH 0.017',
    '#define PCSS_K 0.092',
    '#define PCSS_MIN 0.00032',
    'vec2 pcssDisk( int i, float rot ) { float r = sqrt( ( float( i ) + .5 ) / float( PCSS_N ) ); float t = float( i ) * 2.39996323 + rot; return vec2( cos( t ), sin( t ) ) * r; }',
    'float PCSS( sampler2D sm, vec4 sc ) {',
    '  float rot = 6.2831853 * fract( 52.9829189 * fract( dot( floor( sc.xy * 4096. ), vec2( .06711056, .00583715 ) ) ) );',
    '  float bs = 0., bn = 0.;',
    '  for ( int i = 0; i < PCSS_N; i ++ ) { float d = unpackRGBAToDepth( texture2D( sm, sc.xy + pcssDisk( i, rot ) * PCSS_SEARCH ) ); if ( d < sc.z ) { bs += d; bn += 1.; } }',
    '  if ( bn < .5 ) return 1.;',
    '  float r = clamp( ( sc.z - bs / bn ) * PCSS_K, PCSS_MIN, PCSS_SEARCH );',
    '  float s = 0.;',
    '  for ( int i = 0; i < PCSS_N; i ++ ) s += step( sc.z, unpackRGBAToDepth( texture2D( sm, sc.xy + pcssDisk( i, rot + 1.7 ) * r ) ) );',
    '  return s / float( PCSS_N );',
    '}',
    '#endif', ''].join('\n');
  var chunk = T.ShaderChunk.shadowmap_pars_fragment;
  chunk = chunk.replace('#ifdef USE_SHADOWMAP', '#ifdef USE_SHADOWMAP\n' + PCSS);
  chunk = chunk.replace('#if defined( SHADOWMAP_TYPE_PCF )', '#ifdef USE_PCSS\n\t\t\treturn mix( 1.0, PCSS( shadowMap, shadowCoord ), shadowIntensity );\n\t\t#endif\n\t\t#if defined( SHADOWMAP_TYPE_PCF )');
  T.ShaderChunk.shadowmap_pars_fragment = chunk;

  var renderer;
  try { renderer = new T.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  // Render scale. On standard (1x) screens the street is drawn at 2x and scaled down (supersampling): the slow idle
  // sway moves the camera all the time, and at 1x the fine patterns (roof tiles, azulejos, calçada, railings) are close
  // to the pixel size, so they shimmer as they slide across the pixels. Drawing at 2x and averaging removes that.
  // If a computer can't keep up (checked once the scene is running), it steps back down towards its native ratio.
  var dpr = window.devicePixelRatio || 1, prNative = Math.min(2, dpr), pr = dpr < 1.5 ? 2 : prNative;
  // On computers the street is drawn at up to 3x within a fixed pixel budget (about a 4K frame), so a small street on a
  // sharp screen is supersampled too: its windows and railings are only a few pixels wide there and would otherwise
  // shimmer during the sway. Phones (touch screens) keep their own ratio to save battery.
  // Phones draw at their full screen ratio (up to 3): drawing at 2 on a 3x screen and stretching it makes thin lines
  // (poles, window frames) wobble as the camera drifts.
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches, prCap = coarse ? Math.min(3, Math.max(prNative, dpr)) : 3;
  function pickPr(w, h) { var want = Math.sqrt(8.3e6 / Math.max(1, w * h)); return Math.max(prNative, Math.min(prCap, Math.floor(want * 2) / 2)); }
  var perf = { n: 0, t: 0, checks: 0 };
  if (/[?&]pr=1(&|$)/.test(location.search)) { pr = prNative; prCap = prNative; } // test switch: draw at the screen's own ratio
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  stage.insertBefore(renderer.domElement, stage.firstChild);
  window.__diorama = true;

  var scene = new T.Scene();
  var cam = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  function col(hex) { return new T.Color(hex); }
  function mat(hex, o) { o = o || {}; return new T.MeshStandardMaterial({ color: col(hex), roughness: o.r == null ? .88 : o.r, metalness: o.m || 0, flatShading: !!o.flat, map: o.map || null, emissive: o.em ? col(o.em) : new T.Color(0), emissiveIntensity: o.ei || 0, side: o.side || T.FrontSide }); }
  function texMat(t, o) { o = o || {}; return new T.MeshStandardMaterial({ map: t, roughness: o.r == null ? .85 : o.r, metalness: 0 }); }
  // sc draws the same picture on a sharper canvas (used for the building fronts, so they stay crisp when zoomed in)
  function tex(w, h, draw, linear, sc) { sc = sc || 1; var c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc); var g = c.getContext('2d'); if (sc !== 1) g.scale(sc, sc); draw(g, w, h); var t = new T.CanvasTexture(c); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; }

  // ---------- look variants: every difference between Current and New is registered here ----------
  var variants = [], bevels = [], onlyCur = [], onlyNew = [];
  // variant(material, newProps): remembers the material's current values so the switch can flip both ways
  function variant(m, neu, list) {
    var cur = {}, n = {};
    Object.keys(neu).forEach(function (k) {
      var v = m[k]; cur[k] = v && v.isColor ? v.clone() : v;
      n[k] = (k === 'color' || k === 'emissive') && typeof neu[k] === 'string' ? col(neu[k]) : neu[k];
    });
    (list || variants).push({ m: m, cur: cur, neu: n }); return m;
  }
  // greenVariant: extra changes so the new-look model reads on the green hero (only touches new-look-only objects)
  var greenVariants = [];
  function greenVariant(m, neu) { return variant(m, neu, greenVariants); }
  function applyVariants(list, on) { list.forEach(function (v) { var src = on ? v.neu : v.cur; Object.keys(src).forEach(function (k) { var val = src[k]; if (val && val.isColor) v.m[k].copy(val); else v.m[k] = val; }); }); }
  // bevel(mesh): swaps a sharp box for a rounded one in the new look
  function bevel(o, maxR) {
    var g = o.geometry; if (!g || g.type !== 'BoxGeometry') return o;
    var p = g.parameters, mn = Math.min(p.width, p.height, p.depth); if (mn < .09) return o;
    var r = Math.min(maxR || .055, mn * .22);
    bevels.push({ o: o, sharp: g, round: new RoundedBoxGeometry(p.width, p.height, p.depth, 3, r) });
    return o;
  }
  // PARENT: when set, mesh() adds into that group instead of the scene (used for the Before / After café corner)
  var PARENT = null;
  function mesh(geo, m, x, y, z) { var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; (PARENT || scene).add(o); bevel(o); return o; }

  // ---------- lights ----------
  var PI = Math.PI;
  var hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
  var amb = new T.AmbientLight(0xffffff, 1); scene.add(amb);
  var sun = new T.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  var sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  var LOOKS = {
    // the original rig, converted to physical light units (x PI) so it renders as before
    current: { sky: '#fffdf2', ground: '#7ea357', hemi: .62 * PI, amb: .18 * PI, sun: '#fff3d2', sunI: 1.05 * PI, sunPos: [-9, 22, 13], env: 0, tm: T.NoToneMapping, exp: 1, map: 2048 },
    // late-afternoon key from the front-left, cool mint fill in the shade, soft studio reflections
    new: { sky: '#c9e0d6', ground: '#efe5c6', hemi: .6, amb: 0, sun: '#ffe4bd', sunI: 4.1, sunPos: [-13, 14.5, 6.5], env: .3, tm: T.NeutralToneMapping, exp: 1.1, map: small ? 2048 : 4096 }
  };
  var pmrem = new T.PMREMGenerator(renderer);
  var envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ---------- textures ----------
  var PX = 64;
  function azulejo(g, w, h, t) {
    t = t || {};
    var s = 16;
    if (t.relief) {
      // relief tiles: one glazed colour per tile, lit top-left and shaded bottom-right, with pale joints
      g.fillStyle = t.joint || '#e9e3d2'; g.fillRect(0, 0, w, h);
      for (var ry = 0; ry < h; ry += s) for (var rx = 0; rx < w; rx += s) {
        var k = ((rx / s * 7 + ry / s * 3) % 5) * .035;
        g.fillStyle = t.fg; g.fillRect(rx + 1, ry + 1, s - 2, s - 2);
        g.fillStyle = 'rgba(255,255,255,' + (.1 + k) + ')'; g.fillRect(rx + 1, ry + 1, s - 2, 3); g.fillRect(rx + 1, ry + 1, 3, s - 2);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(rx + 1, ry + s - 4, s - 2, 3); g.fillRect(rx + s - 4, ry + 1, 3, s - 2);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(rx + s / 2, ry + s / 2, 2.2, 0, 7); g.fill();
      }
      return;
    }
    g.fillStyle = t.bg || '#fffdf2'; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += s) for (var x = 0; x < w; x += s) {
      g.fillStyle = t.fg || '#3a5683';
      g.beginPath(); g.moveTo(x + s / 2, y + 2); g.lineTo(x + s - 2, y + s / 2); g.lineTo(x + s / 2, y + s - 2); g.lineTo(x + 2, y + s / 2); g.closePath(); g.fill();
      g.fillStyle = t.bg || '#fffdf2'; g.beginPath(); g.arc(x + s / 2, y + s / 2, 2.6, 0, 7); g.fill();
      g.fillStyle = t.fg || '#3a5683'; g.fillRect(x, y, 2, 2);
    }
  }
  // roughness map from a list of glass rectangles: walls matte, glass glossy
  function roughTex(w, h, glass, base) {
    return tex(w, h, function (g) { g.fillStyle = base || 'rgb(220,220,220)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(118,118,118)'; glass.forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); }); }, true);
  }
  function facade(wU, hU, o) {
    var glass = [];
    var t = tex(Math.round(wU * PX), Math.round(hU * PX), function (g, w, h) {
      if (o.tiles) azulejo(g, w, h, o.tile); else { g.fillStyle = o.base; g.fillRect(0, 0, w, h); }
      var floorH = 1.15 * PX, ground = (o.ground || 1.35) * PX, TRIM = o.trim || '#fffdf2';
      // stone ground storey (soco): a lioz band from the pavement to the first floor, capped by a stone string course
      if (o.soco) {
        g.fillStyle = o.soco; g.fillRect(0, h - ground, w, ground);
        g.fillStyle = 'rgba(0,0,0,.07)'; for (var sj = h - ground + 22; sj < h - 10; sj += 22) g.fillRect(0, sj, w, 2);
        g.fillStyle = TRIM; g.fillRect(0, h - ground - 6, w, 7); g.fillStyle = 'rgba(18,56,42,.22)'; g.fillRect(0, h - ground + 1, w, 3);
      }
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(18,56,42,.10)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // corner pilasters (cunhais) in stone, so each wall has a clear edge
      if (o.cantaria) { g.fillStyle = TRIM; g.fillRect(0, 0, 8, h - ground); g.fillRect(w - 8, 0, 8, h - ground); g.fillStyle = 'rgba(18,56,42,.16)'; g.fillRect(8, 0, 2, h - ground); g.fillRect(w - 10, 0, 2, h - ground); }
      g.fillStyle = TRIM; g.fillRect(0, 0, w, 12); g.fillStyle = 'rgba(18,56,42,.18)'; g.fillRect(0, 12, w, 3);
      var cols = Math.max(1, Math.floor(wU / .95)), cw = w / cols;
      for (var top = 30; top + floorH * .62 < h - ground; top += floorH) {
        for (var c = 0; c < cols; c++) {
          var ww = .42 * PX, wh = .66 * PX, x = c * cw + (cw - ww) / 2;
          if (o.cantaria) { g.fillStyle = TRIM; g.fillRect(x - 5, top - 6, ww + 10, wh + 6); g.fillStyle = 'rgba(18,56,42,.14)'; g.fillRect(x - 5, top - 6, ww + 10, 2); }
          if (o.shut) { g.fillStyle = o.shut; g.fillRect(x - 13, top, 8, wh); g.fillRect(x + ww + 5, top, 8, wh); if (o.cantaria) { g.fillStyle = 'rgba(0,0,0,.18)'; [x - 13, x + ww + 5].forEach(function (sx) { for (var sl = top + 5; sl < top + wh - 2; sl += 6) g.fillRect(sx + 1, sl, 6, 1.5); }); } }
          var gg = g.createLinearGradient(x, top, x + ww, top + wh); gg.addColorStop(0, '#3b6a54'); gg.addColorStop(.5, '#1d4535'); gg.addColorStop(1, '#12382a');
          g.fillStyle = gg; g.fillRect(x, top, ww, wh);
          g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x + 3, top + wh - 4); g.lineTo(x + ww * .55, top + 3); g.lineTo(x + ww * .75, top + 3); g.lineTo(x + 3 + ww * .2, top + wh - 4); g.fill();
          g.strokeStyle = '#fffdf2'; g.lineWidth = 2; g.strokeRect(x, top, ww, wh); g.beginPath(); g.moveTo(x + ww / 2, top); g.lineTo(x + ww / 2, top + wh); g.stroke();
          g.fillStyle = TRIM; g.fillRect(x - 6, top + wh, ww + 12, 5); g.fillStyle = 'rgba(18,56,42,.25)'; g.fillRect(x - 6, top + wh + 5, ww + 12, 2);
          glass.push([x + 1, top + 1, ww - 2, wh - 2]);
        }
      }
      var gy = h - ground;
      g.fillStyle = 'rgba(18,56,42,.12)'; g.fillRect(0, gy - 4, w, 4);
      if (o.shop) {
        g.fillStyle = '#12382a'; g.fillRect(10, gy + 6, w - 20, 18);
        g.fillStyle = '#f7e89c'; g.font = '600 12px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(o.shop.split('').join(String.fromCharCode(8202)), w / 2, gy + 15.5);
        var sg = g.createLinearGradient(0, gy + 30, 0, h); sg.addColorStop(0, '#fffdf2'); sg.addColorStop(1, '#efd97a');
        g.fillStyle = sg; g.fillRect(14, gy + 30, w - 28, h - gy - 44);
        g.strokeStyle = '#12382a'; g.lineWidth = 4; g.strokeRect(14, gy + 30, w - 28, h - gy - 44);
        for (var m = 14 + (w - 28) / 3; m < w - 20; m += (w - 28) / 3) { g.beginPath(); g.moveTo(m, gy + 30); g.lineTo(m, h - 14); g.stroke(); }
        glass.push([16, gy + 32, w - 32, h - gy - 48]);
      } else {
        var dw = .55 * PX, dx = w / 2 - dw / 2;
        if (o.cantaria) { g.fillStyle = TRIM; g.beginPath(); g.moveTo(dx - 5, h - 10); g.lineTo(dx - 5, gy + 30); g.arc(dx + dw / 2, gy + 30, dw / 2 + 5, Math.PI, 0); g.lineTo(dx + dw + 5, h - 10); g.fill(); }
        g.fillStyle = o.door || '#1a4734'; g.beginPath(); g.moveTo(dx, h - 10); g.lineTo(dx, gy + 30); g.arc(dx + dw / 2, gy + 30, dw / 2, Math.PI, 0); g.lineTo(dx + dw, h - 10); g.fill();
        g.fillStyle = '#efd97a'; g.fillRect(dx + dw - 10, gy + 54, 4, 4);
        for (var k = 0; k < 2; k++) { var wx = k ? w * .78 - 14 : w * .22 - 14; if (w < 150) continue; g.fillStyle = '#1d4535'; g.fillRect(wx, gy + 20, 28, 36); g.strokeStyle = '#12382a'; g.lineWidth = 2; for (var b = 5; b < 28; b += 6) { g.beginPath(); g.moveTo(wx + b, gy + 20); g.lineTo(wx + b, gy + 56); g.stroke(); } glass.push([wx, gy + 20, 28, 36]); }
      }
      g.fillStyle = 'rgba(18,56,42,.22)'; g.fillRect(0, h - 10, w, 10);
    }, false, 2);
    if (!o.noRough) t.userData.rough = roughTex(Math.round(wU * PX), Math.round(hU * PX), glass);
    return t;
  }
  // ---------- the pastelaria shopfront (Lisboa / Brand) ----------
  // A painted timber shopfront in a lioz stone surround: stone pilasters and doorstep, panelled stall risers under the
  // windows of warm lit glass and a glazed door with a transom. The side wall gets a blue-and-white azulejo panel.
  // Drawn at 150 px per unit (the other facades use 64) so the door details read. Returns the colour map with a roughness map (glass glossy) and a glow mask (lit windows) in userData.
  function shopfront(wU, hU, o, which) {
    var S = 150, W = Math.round(wU * S), H = Math.round(hU * S), glass = [];
    var FR = o.base, FD = '#12382a', ST = o.trim || '#eee8da', GOLD = '#d9bf6a', IN0 = .215, IN1 = wU - .215;
    // bays from the street end (u = 0 is the street side on both faces)
    var bays = which === 'front'
      ? (function () { var dw = .86, ww = (IN1 - IN0 - dw - .14) / 2; return [{ k: 'win', a: IN0, b: IN0 + ww }, { k: 'door', a: IN0 + ww + .07, b: IN0 + ww + .07 + dw }, { k: 'win', a: IN1 - ww, b: IN1 }]; })()
      : [{ k: 'win', a: IN0, b: IN1 - .87 }, { k: 'tiles', a: IN1 - .8, b: IN1 }];
    function X(u) { return u * S; } function Y(v) { return (hU - v) * S; }
    function R(g, x0, y0, x1, y1) { g.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); }
    function panel(g, x0, y0, x1, y1) { g.fillStyle = 'rgba(0,0,0,.22)'; R(g, x0, y0, x1, y1); g.fillStyle = FR; R(g, x0 + .012, y0 + .012, x1 - .012, y1 - .012); g.fillStyle = 'rgba(255,255,255,.16)'; R(g, x0 + .012, y1 - .024, x1 - .012, y1 - .012); g.fillStyle = 'rgba(0,0,0,.12)'; R(g, x0 + .05, y0 + .05, x1 - .05, y1 - .05); g.fillStyle = FR; R(g, x0 + .06, y0 + .06, x1 - .06, y1 - .06); }
    function shine(g, x0, y0, x1, y1) { g.save(); g.beginPath(); g.rect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); g.clip(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); var w = x1 - x0; g.moveTo(X(x0 + w * .1), Y(y0)); g.lineTo(X(x0 + w * .42), Y(y1)); g.lineTo(X(x0 + w * .56), Y(y1)); g.lineTo(X(x0 + w * .24), Y(y0)); g.fill(); g.restore(); }
    function circ(g, u, v, r, c) { g.fillStyle = c; g.beginPath(); g.arc(X(u), Y(v), r * S, 0, 7); g.fill(); }
    function draw(g) {
      glass.length = 0;
      g.fillStyle = ST; g.fillRect(0, 0, W, H);
      // fascia band (the fascia boards cover it in After) with a gold bead under it
      g.fillStyle = FD; R(g, 0, 2.28, wU, hU); g.fillStyle = GOLD; R(g, .2, 2.245, wU - .2, 2.28);
      // stone pilasters with joints, and the plinth line
      g.fillStyle = 'rgba(18,56,42,.16)'; for (var j = .45; j < 2.2; j += .45) { R(g, 0, j, .2, j + .012); R(g, wU - .2, j, wU, j + .012); }
      // painted timber frame
      g.fillStyle = 'rgba(18,56,42,.3)'; R(g, .2, .1, wU - .2, 2.245); g.fillStyle = FR; R(g, IN0, .115, IN1, 2.235);
      bays.forEach(function (b) {
        if (b.k === 'win') {
          panel(g, b.a + .05, .17, b.b - .05, .54);
          g.fillStyle = 'rgba(0,0,0,.25)'; R(g, b.a, .57, b.b, .6); g.fillStyle = 'rgba(255,255,255,.18)'; R(g, b.a, .6, b.b, .612);
          var wg = g.createLinearGradient(0, Y(1.96), 0, Y(.62)); wg.addColorStop(0, '#f3d79a'); wg.addColorStop(1, '#cf9b52'); g.fillStyle = wg; R(g, b.a + .05, .62, b.b - .05, 1.96); shine(g, b.a + .05, .62, b.b - .05, 1.96);
          g.fillStyle = 'rgba(0,0,0,.3)'; R(g, b.a + .035, .62, b.a + .05, 1.96); R(g, b.b - .05, .62, b.b - .035, 1.96);
          glass.push([X(b.a + .05), Y(1.96), X(b.b - .05) - X(b.a + .05), Y(.62) - Y(1.96)]);
        } else if (b.k === 'door') {
          g.fillStyle = ST; R(g, b.a - .04, 0, b.b + .04, .115); g.fillStyle = 'rgba(18,56,42,.25)'; R(g, b.a - .04, .1, b.b + .04, .115);
          g.fillStyle = 'rgba(0,0,0,.3)'; R(g, b.a + .03, .115, b.b - .03, 1.97);
          g.fillStyle = FR; R(g, b.a + .045, .115, b.b - .045, 1.955);
          panel(g, b.a + .09, .18, b.b - .09, .6);
          var dg = g.createLinearGradient(0, Y(1.88), 0, Y(.68)); dg.addColorStop(0, '#f4d896'); dg.addColorStop(1, '#b98a45'); g.fillStyle = dg; R(g, b.a + .1, .68, b.b - .1, 1.88);
          g.fillStyle = 'rgba(90,58,24,.35)'; R(g, b.a + .1, .68, b.b - .1, .98); circ(g, (b.a + b.b) / 2, 1.7, .08, 'rgba(255,240,190,.8)');
          shine(g, b.a + .1, .68, b.b - .1, 1.88); glass.push([X(b.a + .1), Y(1.88), X(b.b - .1) - X(b.a + .1), Y(.68) - Y(1.88)]);
          // "ABERTO" plate on its string, and a brass handle
          var cu = (b.a + b.b) / 2; g.strokeStyle = 'rgba(40,30,20,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(cu - .12), Y(1.36)); g.lineTo(X(cu), Y(1.52)); g.lineTo(X(cu + .12), Y(1.36)); g.stroke();
          g.fillStyle = '#fffdf2'; R(g, cu - .2, 1.22, cu + .2, 1.37); g.fillStyle = '#870903'; g.font = '700 ' + Math.round(.085 * S) + 'px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ABERTO', X(cu), Y(1.295));
          g.fillStyle = GOLD; R(g, b.b - .17, .98, b.b - .14, 1.2); circ(g, b.b - .155, 1.09, .03, GOLD);
          // transom with the street number
          g.fillStyle = '#1d3a30'; R(g, b.a + .08, 2.0, b.b - .08, 2.2); g.fillStyle = GOLD; g.font = '600 ' + Math.round(.1 * S) + 'px Unbounded, sans-serif'; g.fillText('12', X(cu), Y(2.1));
        } else {
          // azulejo panel in a stone frame: blue-and-white tiles round a cartouche with a coffee cup
          g.fillStyle = ST; R(g, b.a, .115, b.b, 2.235);
          var x0 = b.a + .06, x1 = b.b - .06, y0 = .45, y1 = 2.0, ts = .1;
          g.fillStyle = '#fffdf2'; R(g, x0, y0, x1, y1);
          for (var tv = y0; tv < y1 - .001; tv += ts) for (var tu = x0; tu < x1 - .001; tu += ts) {
            g.fillStyle = '#3a5683'; g.beginPath(); g.moveTo(X(tu + ts / 2), Y(tv + .012)); g.lineTo(X(tu + ts - .012), Y(tv + ts / 2)); g.lineTo(X(tu + ts / 2), Y(tv + ts - .012)); g.lineTo(X(tu + .012), Y(tv + ts / 2)); g.closePath(); g.fill();
            circ(g, tu + ts / 2, tv + ts / 2, .018, '#fffdf2');
          }
          g.strokeStyle = '#3a5683'; g.lineWidth = .03 * S; g.strokeRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1));
          var mc = (x0 + x1) / 2, mv = 1.25; g.fillStyle = '#fffdf2'; g.beginPath(); g.ellipse(X(mc), Y(mv), .27 * S, .36 * S, 0, 0, 7); g.fill(); g.strokeStyle = '#3a5683'; g.lineWidth = .025 * S; g.stroke();
          g.fillStyle = '#3a5683'; g.beginPath(); g.moveTo(X(mc - .13), Y(mv + .07)); g.lineTo(X(mc + .13), Y(mv + .07)); g.lineTo(X(mc + .1), Y(mv - .1)); g.lineTo(X(mc - .1), Y(mv - .1)); g.closePath(); g.fill();
          g.lineWidth = .028 * S; g.beginPath(); g.arc(X(mc + .14), Y(mv), .045 * S, -1.3, 1.3); g.stroke(); R(g, mc - .16, mv - .14, mc + .16, mv - .12);
          g.lineWidth = .02 * S; g.lineCap = 'round'; [-.05, .04].forEach(function (d) { g.beginPath(); g.moveTo(X(mc + d), Y(mv + .1)); g.bezierCurveTo(X(mc + d - .04), Y(mv + .15), X(mc + d + .04), Y(mv + .19), X(mc + d), Y(mv + .24)); g.stroke(); });
          g.fillStyle = 'rgba(18,56,42,.2)'; R(g, b.a, .44, b.b, .45);
        }
      });
      g.fillStyle = 'rgba(18,56,42,.2)'; R(g, 0, 0, wU, .04);
    }
    var t = tex(W, H, draw);
    // repaint once the brand fonts arrive (the first paint can fall back to a system face)
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 16px Unbounded'), document.fonts.load('700 13px Inter')]).then(function () { draw(t.image.getContext('2d')); t.needsUpdate = true; });
    t.userData.rough = roughTex(W, H, glass);
    t.userData.glow = tex(W, H, function (g) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; glass.forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); }); });
    return t;
  }
  // calçada portuguesa: limestone with a wave. Current: a faint green wave on cream. Lisboa: black basalt on white
  // limestone, like the real pavements. Brand: the same, with the wave in deep brand green
  // calçada portuguesa (Inês's choice): the whole square paved in small hand-laid limestone stones, each a slightly
  // different shape and shade, with fine joints between them. High resolution so it stays crisp when the camera zooms in.
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function calcadaTex(stones, joint) {
    var t = tex(1024, 1024, function (g, w, h) {
      var r = rnd(7), C = 28;
      g.fillStyle = joint; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += C) for (var x = ((y / C) % 2) * C / 2 - C; x < w + C; x += C) {
        var j = function () { return (r() - .5) * 5; }, pad = 2.6;
        g.fillStyle = stones[Math.floor(r() * stones.length)];
        g.beginPath(); g.moveTo(x + pad + j(), y + pad + j()); g.lineTo(x + C - pad + j(), y + pad + j()); g.lineTo(x + C - pad + j(), y + C - pad + j()); g.lineTo(x + pad + j(), y + C - pad + j()); g.closePath(); g.fill();
        // a soft lighter top edge on each stone, so the paving reads as cut stone and not as a printed grid
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + pad + 2, y + pad + 1, C - pad * 2 - 4, 2);
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4.5, 3.5); return t;
  }
  var calcadaT = {
    // one clean stone colour (Inês, Dec 21: mixed shades looked dirty); light joints so the stones still read
    orig: calcadaTex(['#fbf8f0'], '#a99e83'),
    lisboa: calcadaTex(['#fbf8f0'], '#a99e83'),
    brand: calcadaTex(['#fbf8f0'], '#a99e83')
  };
  var calcada = calcadaT.orig;
  // the tram lane: grass between and beside the rails, like Lisbon's green tram tracks
  function grassTex(base, dark, light) {
    var t = tex(512, 512, function (g, w, h) {
      var r = rnd(11); g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 260; i++) { g.fillStyle = r() > .5 ? dark : light; g.globalAlpha = .18 + r() * .2; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); g.fill(); }
      g.lineCap = 'round'; g.lineWidth = 1.6;
      for (i = 0; i < 2600; i++) { var x = r() * w, y = r() * h, l = 3 + r() * 6, a = -Math.PI / 2 + (r() - .5) * .9; g.strokeStyle = r() > .45 ? dark : light; g.globalAlpha = .35 + r() * .4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  // ---------- base ----------
  var BX = 18, BZ = 14;
  var calcadaM = variant(texMat(calcada, { r: .95 }), { color: '#f7f0dc', roughness: 1 });
  // current: one green slab on a darker foot
  var oldFoot = mesh(new T.BoxGeometry(BX + .7, .55, BZ + .7), mat('#12382a', { r: .95 }), 0, -1.5, 0); oldFoot.castShadow = false; bevels.pop();
  var oldBaseG = mat('#1a4734');
  var oldBase = mesh(new T.BoxGeometry(BX, 1.2, BZ), [oldBaseG, oldBaseG, calcadaM, oldBaseG, oldBaseG, oldBaseG], 0, -.6, 0); oldBase.castShadow = false; bevels.pop();
  onlyCur.push(oldFoot, oldBase);
  // new: a model-maker's plinth: limestone lip carrying the street, a recessed green body, a wide dark foot
  (function () {
    var stoneM = mat('#efe5c6', { r: .78 }), bodyM = mat('#1a4734', { r: .62 }), footM = mat('#12382a', { r: .7 }), brassM = mat('#d9bf6a', { r: .32, m: .85 });
    // on the green hero a green body would vanish: the plinth becomes stone, like a museum plinth
    greenVariant(bodyM, { color: '#e3d6af', roughness: .74 }); greenVariant(footM, { color: '#c9b98b', roughness: .7 });
    var lip = new T.Mesh(new RoundedBoxGeometry(BX + .16, .34, BZ + .16, 3, .07), [stoneM, stoneM, calcadaM, stoneM, stoneM, stoneM]); lip.position.y = -.17; lip.castShadow = true; lip.receiveShadow = true;
    var body = new T.Mesh(new RoundedBoxGeometry(BX - .24, 1.02, BZ - .24, 3, .12), bodyM); body.position.y = -.84; body.receiveShadow = true;
    var band = new T.Mesh(new RoundedBoxGeometry(BX + .26, .05, BZ + .26, 2, .02), brassM); band.position.y = -1.36; band.receiveShadow = true;
    var foot = new T.Mesh(new RoundedBoxGeometry(BX + .56, .32, BZ + .56, 3, .12), footM); foot.position.y = -1.54; foot.receiveShadow = true;
    [lip, body, band, foot].forEach(function (o) { scene.add(o); onlyNew.push(o); });
  })();
  // soft shadow of the whole model on the "table" (the page), cast away from the sun
  var shadowU = { uView: { value: new T.Vector2(1, 1) }, uFadeOn: { value: 0 } };
  var gShadow = (function () {
    var PW = BX + 9, PD = BZ + 9, S = 18, w = Math.round(PW * S), h = Math.round(PD * S);
    var t = tex(w, h, function (g) {
      g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 3.2 * S; g.shadowOffsetX = w; g.fillStyle = '#fff';
      var rw = (BX + .6) * S, rh = (BZ + .6) * S;
      g.beginPath(); g.roundRect ? g.roundRect((w - rw) / 2 - w, (h - rh) / 2, rw, rh, .5 * S) : g.rect((w - rw) / 2 - w, (h - rh) / 2, rw, rh); g.fill();
    });
    var m = greenVariant(new T.MeshBasicMaterial({ color: col('#0d2a1f'), map: t, transparent: true, opacity: .62, depthWrite: false }), { color: '#020d08', opacity: .82 });
    // After: the shadow fades out well before the stage edge, so the model can keep its narrow, crisp edge fade
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uView = shadowU.uView; sh.uniforms.uFadeOn = shadowU.uFadeOn;
      sh.fragmentShader = 'uniform vec2 uView; uniform float uFadeOn;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'if ( uFadeOn > .5 ) { vec2 e = abs( gl_FragCoord.xy / uView * 2. - 1. ); float d = pow( pow( e.x, 4. ) + pow( e.y, 4. ), .25 ); diffuseColor.a *= 1. - smoothstep( .68, .92, d ); }\n#include <opaque_fragment>');
    };
    var p = new T.Mesh(new T.PlaneGeometry(PW, PD), m); p.rotation.x = -Math.PI / 2; p.position.set(.9, -1.705, -.5); p.renderOrder = -1;
    scene.add(p); onlyNew.push(p); return p;
  })();

  var curbM = mat('#fffdf2', { r: .7 });
  // the kerb runs out to the plinth's outer edge on both tram sides, so the stone rim looks the same on each side
  // (before, the wave pattern showed on the rim of one side only, as a row of dots)
  mesh(new T.BoxGeometry(BX + .16, .08, .26), curbM, 0, .04, BZ / 2 - .05);
  mesh(new T.BoxGeometry(.26, .08, BZ + .16), curbM, BX / 2 - .05, .04, 0);

  // ---------- tram path (front-left edge, round corner, front-right edge) ----------
  var BASALT = ['#2d302e', '#383b38', '#252826', '#40433f', '#313431'], LIME = ['#fbf8f0'];
  // paveTex: hand-set stones over a W x D patch (world units). kind(x, z) -> 'd' basalt, 'l' limestone, null = leave the street below showing
  function paveTex(W, D, kind, seed, stone, ppu) {
    var PPU = ppu || 150, C = (stone || .16) * PPU;
    var t = tex(Math.round(W * PPU), Math.round(D * PPU), function (g, w, h) {
      var r = rnd(seed || 3);
      for (var y = 0, row = 0; y < h; y += C, row++) for (var x = (row % 2) * C / 2 - C; x < w + C; x += C) {
        var k = kind((x + C / 2) / PPU, (y + C / 2) / PPU); if (!k) { r(); continue; }
        var dk = k === 'd', pad = 2;
        g.fillStyle = dk ? '#57554e' : '#a99e83'; g.fillRect(x - .5, y - .5, C + 1, C + 1);
        var j = function () { return (r() - .5) * 4.8; };
        g.fillStyle = (dk ? BASALT : LIME)[Math.floor(r() * (dk ? BASALT.length : LIME.length))];
        g.beginPath(); g.moveTo(x + pad + j(), y + pad + j()); g.lineTo(x + C - pad + j(), y + pad + j()); g.lineTo(x + C - pad + j(), y + C - pad + j()); g.lineTo(x + pad + j(), y + C - pad + j()); g.closePath(); g.fill();
        g.fillStyle = dk ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.4)'; g.fillRect(x + pad + 2, y + pad + 1, C - pad * 2 - 4, 2);
        g.fillStyle = dk ? 'rgba(0,0,0,.25)' : 'rgba(0,0,0,0)'; g.fillRect(x + pad + 2, y + C - pad - 3, C - pad * 2 - 4, 2);
      }
    });
    return t;
  }
  function paveMat(t) { return new T.MeshStandardMaterial({ map: t, roughness: .9, transparent: false, alphaTest: .5 }); }
  // the tram street: beige calçada along the street, with a thin basalt border on both edges.
  // One texture tile = one wave length along the street (u) and the full street width (v)
  var STREET_L = 2.72, STREET_W = 2.55;
  function streetTex() {
    // calm version (Inês, Dec 21): plain beige calçada like the plaza, with one thin line of basalt on each edge
    var t = paveTex(STREET_L, STREET_W, function (x, z) {
      // canvas top (z = 0) is the OUTER edge of the street (texture v = 1). The kerb covers its last .25, so the outer
      // line sits just inside the kerb; the inner line runs along the plaza edge
      return 'l'; // no border lines (Inês, Dec 21)
    }, 7, .1133, 240);
    t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; return t;
  }
  // STREET_GRASS: green tram track (grass between and beside the rails), back by Inês's request on Dec 21 to compare.
  // Set it to false to go back to the calçada street.
  var STREET_GRASS = true, paralelosT;
  if (STREET_GRASS) {
    paralelosT = { orig: grassTex('#86ab5c', '#6d874b', '#a3c477'), lisboa: grassTex('#7ea357', '#62803f', '#9dbf70') }; paralelosT.brand = paralelosT.lisboa;
    // the lane UVs run 0..1 per street length / width; the grass was drawn for one tile per 2 world units
    ['orig', 'lisboa'].forEach(function (k) { paralelosT[k].repeat.set(STREET_L / 2, STREET_W / 2); });
  } else { var waveT = streetTex(); paralelosT = { orig: waveT, lisboa: waveT, brand: waveT }; }
  var paralelos = paralelosT.orig;
  // the street and rails run right to the edges of the base (Inês, Dec 21); the overhead wire, its poles and the tram's
  // run keep their old span, between WA and WB along the path
  var Z0 = 5.6, X1 = 7.6, R = 1.6, XA = -BX / 2 - .08, ZB = -BZ / 2 - .08, laneM = null;
  var segA = (X1 - R) - XA, arc = Math.PI * R / 2, segB = (Z0 - R) - ZB, PATH = segA + arc + segB, WA = -8 - XA, WB = PATH - (-5.8 - ZB);
  function at(s) {
    if (s <= segA) return { x: XA + s, z: Z0, a: 0 };
    s -= segA;
    if (s <= arc) { var th = s / R; return { x: X1 - R + Math.sin(th) * R, z: Z0 - R + Math.cos(th) * R, a: th }; }
    s -= arc; return { x: X1, z: Z0 - R - s, a: Math.PI / 2 };
  }
  function offPts(off, n, s0, s1) { s0 = s0 || 0; s1 = s1 === undefined ? PATH : s1; var p = []; for (var i = 0; i <= n; i++) { var q = at(s0 + (s1 - s0) * i / n); p.push(new T.Vector3(q.x + Math.sin(q.a) * off, 0, q.z + Math.cos(q.a) * off)); } return p; }
  (function () {
    // the setts run from the plaza out to the kerb on both straight sides, so each side of the tram line looks the same
    var pts = [], uv = [], idx = [], N = 80, half = 1.15, out = 1.4;
    for (var i = 0; i <= N; i++) { var s = PATH * i / N, q = at(s), nx = Math.sin(q.a), nz = Math.cos(q.a);
      pts.push(q.x - nx * half, .012, q.z - nz * half, q.x + nx * out, .012, q.z + nz * out); uv.push(s / STREET_L, 0, s / STREET_L, 1); if (i < N) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    laneM = variant(texMat(paralelos, { r: .95 }), { color: '#f7f0dc', roughness: 1 });
    var lane = new T.Mesh(g, laneM); lane.receiveShadow = true; scene.add(lane);
    // the outside of the round corner, between the curve and the plinth corner: plain beige calçada like the plaza
    var cx = X1 - R, cz = Z0 - R, ro = R + out - .12, CN = 48, wp = [], wu = [], wi = [];
    function fuv(x, z) { if (STREET_GRASS) wu.push(x / STREET_L, z / STREET_W); else wu.push((x + BX / 2 + .08) / (BX + .16), 1 - (z + BZ / 2 + .08) / (BZ + .16)); }
    wp.push(X1 + out, .007, Z0 + out); fuv(X1 + out, Z0 + out);
    for (var j = 0; j <= CN; j++) { var th = Math.PI / 2 * j / CN, ax = cx + Math.sin(th) * ro, az = cz + Math.cos(th) * ro; wp.push(ax, .007, az); fuv(ax, az); if (j < CN) wi.push(0, 2 + j, 1 + j); }
    var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
    var wedge = new T.Mesh(wg, STREET_GRASS ? laneM : calcadaM); wedge.receiveShadow = true; scene.add(wedge);
  })();
  var railM = variant(mat('#4a5f55', { r: .35, m: .6 }), { color: '#b9c0b6', roughness: .22, metalness: 1 });
  [-.42, .42].forEach(function (off) { var c = new T.CatmullRomCurve3(offPts(off, 60)); var r = new T.Mesh(new T.TubeGeometry(c, 160, .045, 6, false), railM); r.position.y = .04; r.receiveShadow = true; scene.add(r); });
  var wireC = new T.CatmullRomCurve3(offPts(0, 60, WA, WB).map(function (v) { return new T.Vector3(v.x, 3.75, v.z); }));
  // the overhead wire; After uses one ~40% finer so it weighs less over the middle of the street
  var wireM = mat('#12382a');
  var wireBefore = new T.Mesh(new T.TubeGeometry(wireC, 160, .022, 4, false), wireM); scene.add(wireBefore);
  var wireAfter = new T.Mesh(new T.TubeGeometry(wireC, 160, .013, 4, false), wireM); scene.add(wireAfter);
  var aoHide = [wireBefore, wireAfter]; // thin things kept out of the half-resolution AO pass (they flicker there)
  var poleM = variant(mat('#12382a', { r: .6, m: .3 }), { roughness: .34, metalness: .7 });
  // three poles: both ends of the wire and the outside of the curve (it holds the curve). Each arm runs along the path normal to the wire.
  [WA, segA + arc / 2, WB].forEach(function (s) { var q = at(s), nx = Math.sin(q.a), nz = Math.cos(q.a);
    var px = q.x + nx * 1.3, pz = q.z + nz * 1.3; mesh(new T.CylinderGeometry(.06, .08, 4.1, 8), poleM, px, 2.05, pz);
    var arm = mesh(new T.BoxGeometry(1.35, .05, .05), poleM, (px + q.x) / 2, 3.8, (pz + q.z) / 2); arm.rotation.y = q.a - Math.PI / 2; });

  // ---------- buildings ----------
  var ROOFS = ['#e04b3f', '#d6523c', '#e5613f', '#cd4839', '#df5844', '#d24d3d'];
  // facade materials swap their texture per palette (setPalette); the layout is the same, so one roughness map serves all
  var palMats = [], capMats = [];
  function facadeMat(t, set) { var m = variant(texMat(t), { roughness: 1, roughnessMap: t.userData.rough }); palMats.push({ m: m, set: set, v: variants[variants.length - 1] }); return m; }
  function building(o, i) {
    var fw = facade(o.w, o.h, o), fd = facade(o.d, o.h, o), sw = { orig: fw }, sd = { orig: fd };
    PALS.forEach(function (p) {
      if (p === 'orig') return; var q = Object.assign({}, o, BPAL[p][i], { noRough: true });
      if (o.shop) { sw[p] = shopfront(o.w, o.h, q, 'front'); sd[p] = shopfront(o.d, o.h, q, 'side'); }
      else { sw[p] = facade(o.w, o.h, q); sd[p] = facade(o.d, o.h, q); }
    });
    var ms = [facadeMat(fd, sd), facadeMat(fd, sd), mat('#fffdf2'), mat('#fffdf2'), facadeMat(fw, sw), facadeMat(fw, sw)];
    mesh(new T.BoxGeometry(o.w, o.h, o.d), ms, o.x + o.w / 2, o.h / 2, o.z + o.d / 2);
    var capM = mat('#fffdf2', { r: .7 }); capMats.push({ m: capM, c: { orig: '#fffdf2', lisboa: (BPAL.lisboa[i].trim || STONE.lisboa), brand: (BPAL.brand[i].trim || STONE.brand) } });
    mesh(new T.BoxGeometry(o.w + .16, .14, o.d + .16), capM, o.x + o.w / 2, o.h + .07, o.z + o.d / 2);
    if (o.roof !== false) {
      var roofM = variant(mat('#e04b3f', { r: .8, flat: true }), { color: ROOFS[i % ROOFS.length], roughness: .46 });
      var r = mesh(new T.ConeGeometry(1, o.rh || 1.3, 4), roofM, o.x + o.w / 2, o.h + .14 + (o.rh || 1.3) / 2, o.z + o.d / 2); r.rotation.y = Math.PI / 4; r.scale.set((o.w + .1) / Math.SQRT2, 1, (o.d + .1) / Math.SQRT2);
      onlyCur.push(r); // the new look gets tiled roofs instead (see "Portuguese tiled roofs")
    }
  }
  var B = [
    { x: -8.6, z: -6.8, w: 3.4, d: 3.3, h: 5.2, base: '#f7e89c', shut: '#6d874b' },
    { x: -5.2, z: -6.8, w: 3, d: 3.3, h: 7, tiles: true, shut: null, rh: 1.6 },
    { x: -2.2, z: -6.8, w: 3.2, d: 3.3, h: 4.6, base: '#fffdf2', shut: '#1a4734' },
    { x: 1, z: -6.8, w: 2.8, d: 3.3, h: 6, base: '#efd97a', shut: '#6d874b' },
    { x: 3.8, z: -6.8, w: 2.5, d: 3.3, h: 3.9, base: '#fff6d6', shut: '#3a5683' },
    { x: 3.6, z: -3.1, w: 2.6, d: 3.4, h: 4.4, tiles: true, rh: 1.2, ridge: 'z' },
    { x: -8.6, z: -2.9, w: 4.4, d: 3.2, h: 2.7, base: '#fffdf2', shop: 'PASTELARIA', ground: 2.7, roof: false }
  ];
  // per-palette overrides, same order as B. No colour family repeats between neighbours (0|1|2|3|4 along the back
  // row, 5 in front of 4, the shop in front of 0). Walls behind the laundry and the window ladies are picked so
  // their clothes still read: building 2 holds red/yellow/green/blue laundry + the lady in blue, building 3 blue/white/
  // green/red laundry + the lady in red. Every wall gets stone trim, corner pilasters and a stone ground storey.
  var STONE = { lisboa: '#eee8da', brand: '#f3eee0' }, SOCO = { lisboa: '#bdb6a5', brand: '#c4bdab' };
  function pal(p, list) { return list.map(function (o) { return Object.assign({ cantaria: !o.shop, trim: STONE[p], soco: o.shop ? null : SOCO[p] }, o); }); }
  var BPAL = {
    lisboa: pal('lisboa', [
      { base: '#df9c8b', shut: '#1a4734' },                                         // 0 rosa-velho, green shutters
      { tile: { bg: '#fffdf2', fg: '#3a5683' }, door: '#12382a' },                   // 1 blue azulejo (the only blue)
      { base: '#a9c7b6', shut: '#7a4a2e', door: '#7a4a2e' },                         // 2 verde-água, brown shutters
      { base: '#d9a443', shut: '#1a4734' },                                         // 3 deep ochre, green shutters
      { base: '#a4493b', shut: '#f3ede0', door: '#12382a', trim: '#f3ede0' },        // 4 Pombaline red, white shutters
      { tile: { relief: true, fg: '#2e6b55', joint: '#e6e0cf' }, door: '#5b3420' },  // 5 green relief tiles
      { base: '#1f5641' }                                                            // 6 pastelaria: dark green shopfront
    ]),
    brand: pal('brand', [
      { base: '#a9ba8c', shut: '#1a4734' },                                         // 0 sage
      { tile: { bg: '#fffdf2', fg: '#3a5683' }, door: '#12382a' },                   // 1 blue azulejo
      { base: '#fbf6e8', shut: '#6d874b', trim: '#d8d0bc' },                         // 2 paper white, darker stone trim
      { base: '#efd97a', shut: '#1a4734' },                                         // 3 brand yellow
      { base: '#2f5c47', shut: '#f7e89c', door: '#12382a' },                         // 4 deep green, yellow shutters
      { tiles: false, base: '#e7ad9c', shut: '#1a4734' },                           // 5 rosa, the one off-brand colour
      { base: '#1f5641' }                                                            // 6 pastelaria: dark green shopfront
    ])
  };
  B.forEach(building);
  var ironM = mat('#1f2723', { r: .45, m: .5 }), ironG = [];
  // Wrought iron is painted into a see-through texture on flat panels, not built from hair-thin bars: real bars are
  // thinner than a pixel at this distance, so they flicker as the camera moves. The texture is mipmapped and its
  // edges use the multisampling (alpha to coverage), so the railings stay smooth and steady.
  var RAIL_W = .7, railT = tex(512, 256, function (g, w, h) {
    g.clearRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#1f2723';
    // few, bold bars: thin closely spaced bars beat against the screen pixels and twitch as the camera sways
    // a faint dark screen behind the bars keeps the balcony reading as iron from far away, without fine flicker
    g.fillStyle = 'rgba(31,39,35,.72)'; g.fillRect(0, 30, w, h - 60); g.fillStyle = '#1f2723';
    g.fillRect(0, 0, w, 30); g.fillRect(0, h - 30, w, 18);
    var n = 5, step = w / n;
    for (var i = 0; i < n; i++) {
      var x = i * step; g.fillRect(x + step / 2 - 9, 30, 18, h - 60);
      g.lineWidth = 10; g.beginPath(); g.arc(x, 30 + 36, 30, 0, Math.PI); g.stroke();
    }
  });
  railT.wrapS = T.RepeatWrapping; railT.premultiplyAlpha = false;
  var railM = new T.MeshStandardMaterial({ map: railT, roughness: .45, metalness: .5, side: T.DoubleSide, transparent: true, depthWrite: false }), railG = [];
  // a railing panel of width L and height H, standing on its bottom edge at the origin, facing +z
  function railPanel(L, H) { var g = new T.PlaneGeometry(L, H); var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / RAIL_W); g.translate(0, H / 2, 0); return g; }

  // wrought-iron balconies under chosen upper-floor windows (new look). [building, face, floor from the top, window columns or null for all]
  (function () {
    var slabM = mat('#ebe4d2', { r: .75 }), slabG = [], potG = [], flG = [], leafG = [], fr = rnd(17);
    function windows(o, face) { var L = face === 'front' ? o.w : o.d, cols = Math.max(1, Math.floor(L / .95)), r = []; for (var c = 0; c < cols; c++) r.push((c + .5) * L / cols); return r; }
    function balcony(o, face, k, only) {
      var bottom = o.h - (30 / PX + k * 1.15) - .66, y = bottom - .015, W = .7, Dp = .26, H = .36;
      windows(o, face).forEach(function (u, c) {
        if (only && only.indexOf(c) < 0) return;
        var x, z, ry;
        if (face === 'front') { x = o.x + u; z = o.z + o.d; ry = 0; } else { x = o.x + o.w; z = o.z + o.d - u; ry = Math.PI / 2; }
        // local frame: along the wall on x, out of the wall on +z; then turned to the face
        function put(g) { g.rotateY(ry); g.translate(x, 0, z); return g; }
        var sg = new T.BoxGeometry(W + .06, .05, Dp + .02); sg.translate(0, y - .025, (Dp + .02) / 2 + .006); slabG.push(put(sg));
        var fp = railPanel(W, H); fp.translate(0, y, Dp - .01); railG.push(put(fp));
        [-1, 1].forEach(function (sd) { var sp = railPanel(Dp - .01, H); sp.rotateY(Math.PI / 2); sp.translate(sd * W / 2, y, (Dp - .01) / 2); railG.push(put(sp)); });
        // a flower box on the rail: geraniums, as on every Lisbon balcony
        var pg = new T.BoxGeometry(W - .14, .09, .1); pg.translate(0, y + H + .055, Dp + .03); potG.push(put(pg));
        for (var f = 0; f < 4; f++) {
          var fx0 = -W / 2 + .14 + f * (W - .28) / 3;
          var lg = new T.SphereGeometry(.075, 10, 8); lg.scale(1, .75, 1); lg.translate(fx0, y + H + .13, Dp + .03); leafG.push(put(lg));
          var fg2 = new T.SphereGeometry(.05, 10, 8); fg2.translate(fx0 + (fr() - .5) * .04, y + H + .19, Dp + .05); flG.push(put(fg2));
        }
      });
    }
    balcony(B[0], 'front', 1); balcony(B[1], 'front', 2); balcony(B[2], 'front', 1, [0, 1]); balcony(B[3], 'front', 0);
    balcony(B[5], 'front', 1); balcony(B[5], 'side', 1);
    [[potG, mat('#c46a3d', { r: .8 })], [leafG, mat('#4f7f3c', { r: .85 })], [flG, mat('#e0413a', { r: .6 })]].forEach(function (q) { var o = new T.Mesh(mergeGeometries(q[0]), q[1]); o.castShadow = true; scene.add(o); onlyNew.push(o); });
    var sl = new T.Mesh(mergeGeometries(slabG), slabM); sl.castShadow = true; sl.receiveShadow = true; scene.add(sl); onlyNew.push(sl);
  })();

  // ---------- new look: Portuguese tiled roofs (telhado de quatro águas, telha de canudo) ----------
  // Low hipped roofs cut exactly to each building's footprint (plus a small eave), ridges parallel to the street.
  // The barrel tiles (concave channels under convex covers) are painted once into a shared colour + normal map, with
  // UVs in world units so every roof has the same tile size. Ridges and hips carry a row of cover tiles, and a dark
  // band at the eave shows the tile ends. All the roofs are one merged mesh (one draw call), the chimneys another.
  var RT = { PW: 64, CH: 48, NP: 8, NC: 10, pair: .3, course: .24 }; // texture: 8 tile pairs x 10 courses
  RT.TU = RT.NP * RT.pair; RT.TV = RT.NC * RT.course;
  var roofTex = (function () {
    var W = RT.PW * RT.NP, H = RT.CH * RT.NC, PW = RT.PW, CH = RT.CH;
    function hash(a, b, c) { var x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); }
    var PAL = ['#c4643c', '#bf5e3b', '#c86a40', '#ba5a38', '#c66741', '#c0603c'].map(function (h) { var c = parseInt(h.slice(1), 16); return [c >> 16, c >> 8 & 255, c & 255]; });
    // one colour per tile: close terracotta shades, with only a rare, gentle darker or lighter tile
    var cols = [];
    for (var k = 0; k < 2; k++) for (var i = 0; i < RT.NP; i++) for (var j = 0; j < RT.NC; j++) {
      var r = hash(i, j, k), c = r < .03 ? [172, 86, 56] : r > .975 ? [206, 120, 80] : PAL[Math.floor(hash(j + 9, i, k + 3) * PAL.length)];
      cols[(k * RT.NP + i) * RT.NC + j] = c;
    }
    var hgt = new Float32Array(W * H), alb = new Uint8ClampedArray(W * H * 4);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var pi = Math.floor(x / PW), lx = x - pi * PW;
      // cover centred at 48 (half-width 19, it laps over the channel edges), channel centred at 16
      var dc = ((lx - 48 + 96) % 64) - 32, cover = Math.abs(dc) < 19;
      var ip = cover ? (lx < 16 ? (pi + RT.NP - 1) % RT.NP : pi) : pi;
      var prof = cover ? .55 + .45 * Math.sqrt(1 - dc * dc / 361) : .1 + .25 * Math.min(1, (lx - 16) * (lx - 16) / 484);
      // courses: covers sit half a course off the channels, and each column is nudged so the joints don't line up
      var yy = (y + (cover ? 24 : 0) + (ip * 7) % 11) % H, j2 = Math.floor(yy / CH), t = (yy - j2 * CH) / (CH - 1);
      hgt[y * W + x] = prof + .16 * t; // each tile rises toward its lower lip, then steps down onto the next course
      var c = cols[((cover ? 1 : 0) * RT.NP + ip) * RT.NC + j2];
      var sh = (.7 + .36 * prof) * (t < .16 ? .58 + .42 * t / .16 : 1) * (t > .93 ? 1.07 : 1) * (1 + (hash(x, y, 9) - .5) * .035);
      var o = (y * W + x) * 4; alb[o] = c[0] * sh; alb[o + 1] = c[1] * sh; alb[o + 2] = c[2] * sh; alb[o + 3] = 255;
    }
    var map = tex(W, H, function (g) { g.putImageData(new ImageData(alb, W, H), 0, 0); });
    // normal map from the height field (tangent space: +x along u, +y up the slope = up the canvas)
    var nrm = new Uint8ClampedArray(W * H * 4), A = 9;
    for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
      var hx = (hgt[y2 * W + (x2 + 1) % W] - hgt[y2 * W + (x2 + W - 1) % W]) * .5 * A;
      var hy = (hgt[((y2 + 1) % H) * W + x2] - hgt[((y2 + H - 1) % H) * W + x2]) * .5 * A;
      var nx = -hx, ny = hy, l = Math.sqrt(nx * nx + ny * ny + 1), q = (y2 * W + x2) * 4;
      nrm[q] = (nx / l * .5 + .5) * 255; nrm[q + 1] = (ny / l * .5 + .5) * 255; nrm[q + 2] = (1 / l * .5 + .5) * 255; nrm[q + 3] = 255;
    }
    var nmap = tex(W, H, function (g) { g.putImageData(new ImageData(nrm, W, H), 0, 0); }, true);
    [map, nmap].forEach(function (t) { t.wrapS = t.wrapT = T.RepeatWrapping; });
    return { map: map, nmap: nmap };
  })();
  var roofTileM = new T.MeshStandardMaterial({ map: roofTex.map, normalMap: roofTex.nmap, roughness: .8, vertexColors: true });
  // hipRoof: adds one roof to a geometry builder. Local frame: ridge along x, eave half-sizes b (along) and a (across)
  function roofBuilder() { return { p: [], n: [], uv: [], c: [], k: [], bi: [] }; }
  function roofMesh(G, m) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(G.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(G.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(G.c, 3));
    var o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o;
  }
  function hipRoof(G, o) {
    var b = o.L / 2, a = o.S / 2, R = o.rise, r = Math.max(b * .44, b - a), E = .07, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0);
    var tint = o.tint, du = o.uOff || 0;
    function W(p) { return [o.cx + p[0] * cs + p[2] * sn, o.y0 + p[1], o.cz - p[0] * sn + p[2] * cs]; }
    function WN(n) { return [n[0] * cs + n[2] * sn, n[1], -n[0] * sn + n[2] * cs]; }
    function sub(p, q) { return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; }
    function cross(p, q) { return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; }
    function norm(p) { var l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }
    function vert(p, n, u, v, k) { var w = W(p), wn = WN(n); G.p.push(w[0], w[1], w[2]); G.n.push(wn[0], wn[1], wn[2]); G.uv.push(u, v); G.c.push(tint[0] * k, tint[1] * k, tint[2] * k); G.k.push(k); G.bi.push(o.bi); }
    // a flat face: triangles fanned from the first point; uvf gives [u, v] for a local point
    function face(pts, uvf, k) {
      var n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
      for (var i = 1; i < pts.length - 1; i++) [pts[0], pts[i], pts[i + 1]].forEach(function (p) { var t = uvf(p); vert(p, n, t[0], t[1], k); });
    }
    var E1 = [-b, 0, a], E2 = [b, 0, a], E3 = [b, 0, -a], E4 = [-b, 0, -a], R1 = [-r, R, 0], R2 = [r, R, 0];
    // u along each eave, v up the slope from the eave; both in tile-texture repeats
    var sides = [
      { pts: [E1, E2, R2, R1], uv: function (p) { return [p[0] / RT.TU + du, Math.hypot(a - p[2], p[1]) / RT.TV]; } },
      { pts: [E3, E4, R1, R2], uv: function (p) { return [-p[0] / RT.TU + du, Math.hypot(a + p[2], p[1]) / RT.TV]; } },
      { pts: [E2, E3, R2], uv: function (p) { return [-p[2] / RT.TU + du, Math.hypot(b - p[0], p[1]) / RT.TV]; } },
      { pts: [E4, E1, R1], uv: function (p) { return [p[2] / RT.TU + du, Math.hypot(b + p[0], p[1]) / RT.TV]; } }
    ];
    sides.forEach(function (s) {
      face(s.pts, s.uv, 1);
      // eave band: the tile ends, a little below the eave line, in the shadow part of the texture
      var P = s.pts[0], Q = s.pts[1], Pd = [P[0], -E, P[2]], Qd = [Q[0], -E, Q[2]];
      face([Pd, Qd, Q, P], function (p) { return [s.uv([p[0], 0, p[2]])[0], p[1] / RT.TV]; }, .62);
    });
    face([[-b, -E, -a], [b, -E, -a], [b, -E, a], [-b, -E, a]], function () { return [0, 0]; }, .4); // underside, so the roof casts its shadow
    // ridge and hip lines: a row of half-round cover tiles, using one cover column of the texture
    var U0 = 30 / (RT.PW * RT.NP), U1 = 66 / (RT.PW * RT.NP), CR = .075, NS = 6;
    function cap(P, Q) {
      var d = norm(sub(Q, P)), len = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]);
      var up = norm([-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]]), side = cross(d, up), ring = [];
      for (var k = 0; k <= NS; k++) {
        var th = Math.PI * k / NS, c = Math.cos(th), s2 = Math.sin(th);
        var off = [side[0] * c * CR + up[0] * (s2 * CR * .8 - CR * .3), side[1] * c * CR + up[1] * (s2 * CR * .8 - CR * .3), side[2] * c * CR + up[2] * (s2 * CR * .8 - CR * .3)];
        ring.push({ off: off, n: norm([side[0] * c + up[0] * s2, side[1] * c + up[1] * s2, side[2] * c + up[2] * s2]), u: U0 + (U1 - U0) * k / NS });
      }
      function at(e, end) { var B0 = end ? Q : P; return [B0[0] + e.off[0], B0[1] + e.off[1], B0[2] + e.off[2]]; }
      for (var k2 = 0; k2 < NS; k2++) {
        var e0 = ring[k2], e1 = ring[k2 + 1], v1 = len / RT.TV;
        [[e0, 0], [e0, 1], [e1, 1], [e0, 0], [e1, 1], [e1, 0]].forEach(function (q) { vert(at(q[0], q[1]), q[0].n, q[0].u, q[1] ? v1 : 0, .9); });
      }
    }
    cap(R1, R2); cap(E1, R1); cap(E4, R1); cap(E2, R2); cap(E3, R2);
    // roof height above the eave at a local point (for chimneys)
    return function (x, z) { return Math.max(0, Math.min(R * (a - Math.abs(z)) / a, R * (b - Math.abs(x)) / (b - r))); };
  }
  var PITCH = Math.tan(27 * Math.PI / 180), EAVE = .15;
  // neighbours get visibly different tile batches (warmer / browner / rosier), never two alike side by side
  var ROOF_TINT = [[1.05, 1.0, .93], [.86, .8, .78], [1.02, .97, .97], [1.1, 1.06, 1.0], [.9, .86, .84], [1.04, .98, .92]];
  // Lisboa / Brand: neighbours differ in hue (golden, aged grey-brown, rosy), which survives the tone mapping better than brightness
  var ROOF_WIDE = [[1.2, 1.08, .55], [.36, .34, .38], [1.05, .6, .75], [.55, .45, .38], [1.3, 1.2, .95], [1.0, .56, .7]];
  var ROOF_TINTS = { orig: ROOF_TINT, lisboa: ROOF_WIDE, brand: ROOF_WIDE }, roofG = null, roofsMesh = null;
  function tintRoofs(p) {
    if (!roofsMesh) return;
    var tt = ROOF_TINTS[p], ca = roofsMesh.geometry.attributes.color;
    for (var v = 0; v < roofG.k.length; v++) { var t = tt[roofG.bi[v] % tt.length], k = roofG.k[v]; ca.setXYZ(v, t[0] * k, t[1] * k, t[2] * k); }
    ca.needsUpdate = true;
  }
  var CHIMNEYS = { 0: [[.5, .55]], 1: [[-.35, .5]], 3: [[.25, .5]], 5: [[.3, -.45]] }; // [along ridge, across] as fractions of the half-sizes
  (function () {
    var G = roofBuilder(), chim = [];
    B.forEach(function (o, i) {
      if (o.roof === false) return;
      var rz = o.ridge === 'z', L = (rz ? o.d : o.w) + 2 * EAVE, S = (rz ? o.w : o.d) + 2 * EAVE, y0 = o.h + .145;
      var spec = { cx: o.x + o.w / 2, cz: o.z + o.d / 2, y0: y0, L: L, S: S, rise: S / 2 * PITCH, rot: rz ? Math.PI / 2 : 0, tint: ROOF_TINT[i % ROOF_TINT.length], uOff: i * .37, bi: i };
      var surf = hipRoof(G, spec);
      (CHIMNEYS[i] || []).forEach(function (c) {
        var lx = c[0] * (L / 2 - .4), lz = c[1] * (S / 2 - .4), top = surf(lx, lz) + .36, cs = Math.cos(spec.rot), sn = Math.sin(spec.rot);
        var wx = spec.cx + lx * cs + lz * sn, wz = spec.cz - lx * sn + lz * cs;
        var body = new T.BoxGeometry(.2, top + .05, .2); body.translate(wx, y0 - .05 + (top + .05) / 2, wz); chim.push(body);
        var capG = new T.BoxGeometry(.28, .05, .28); capG.translate(wx, y0 + top + .025, wz); chim.push(capG);
      });
    });
    var roofs = roofMesh(G, roofTileM); scene.add(roofs); onlyNew.push(roofs); roofG = G; roofsMesh = roofs;
    var ch = new T.Mesh(mergeGeometries(chim), mat('#fffdf2', { r: .7 })); ch.castShadow = true; ch.receiveShadow = true; scene.add(ch); onlyNew.push(ch);
  })();
  // awning on the pastelaria
  // green-and-cream awning (Lisbon pastelarias), with a scalloped darker hem
  var awn = tex(256, 64, function (g, w, h) { for (var x = 0; x < w; x += 32) { g.fillStyle = '#1f5641'; g.fillRect(x, 0, 16, h); g.fillStyle = '#f3ead2'; g.fillRect(x + 16, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 6, w, 6); });
  var awM = texMat(awn, { r: .9 });
  var aw1 = mesh(new T.BoxGeometry(4.2, .06, 1), awM, -6.4, 2.05, .75); aw1.rotation.x = .38;
  var aw2 = mesh(new T.BoxGeometry(1, .06, 3), awM, -3.7, 2.05, -1.3); aw2.rotation.z = -.38;

  // kiosk
  // the kiosk only stands in Before; After leaves the square to the little park (see setClear)
  // PARK: where the After park sits, as an offset from its first layout. It is pushed back toward the houses and a
  // touch right; the park's lawn, tree, bench and the dog conversation all move with it
  var PARK = { x: -.17, z: -.75 };
  var kiosk = new T.Group(); scene.add(kiosk); PARENT = kiosk;
  mesh(new T.CylinderGeometry(.85, .85, 1.7, 6), mat('#1a4734', { r: .6, flat: true }), .6, .85, 1.6);
  mesh(new T.CylinderGeometry(.92, .92, .5, 6), variant(mat('#f7e89c', { r: .7, flat: true, em: '#f7e89c', ei: .12 }), { emissiveIntensity: .32 }), .6, 1.25, 1.6);
  mesh(new T.ConeGeometry(1.15, .8, 6), variant(mat('#f7e89c', { r: .6, flat: true }), { roughness: .42 }), .6, 2.1, 1.6);
  mesh(new T.SphereGeometry(.1, 8, 8), variant(mat('#f7e89c'), { roughness: .25, metalness: .6, color: '#e8cc6a' }), .6, 2.55, 1.6);
  PARENT = null;

  // Before / After containers for the clarity pass (café corner, bench, laundry); setClear shows one or the other
  // esplanada: tables + umbrellas (Before; After builds its own café corner, see "After: the café corner")
  var cafeBefore = new T.Group(), cafeAfter = new T.Group(); scene.add(cafeBefore); scene.add(cafeAfter);
  PARENT = cafeBefore;
  function umbrella(x, z, c) {
    mesh(new T.CylinderGeometry(.035, .035, 2.4, 6), mat('#12382a'), x, 1.2, z);
    mesh(new T.ConeGeometry(.95, .34, 8, 1, true), mat(c, { r: .85, flat: true, side: T.DoubleSide }), x, 2.42, z);
    mesh(new T.CylinderGeometry(.42, .42, .05, 16), mat('#fffdf2', { r: .5 }), x, .72, z);
    mesh(new T.CylinderGeometry(.05, .05, .7, 6), mat('#12382a'), x, .36, z);
    [[.75, 0], [-.75, 0], [0, .75]].forEach(function (c2) { mesh(new T.BoxGeometry(.32, .45, .32), mat('#6d874b', { r: .7 }), x + c2[0], .23, z + c2[1]); });
  }
  umbrella(-6.8, 2.5, '#e04b3f'); umbrella(-4.4, 2.9, '#fffdf2');
  PARENT = null;

  // trees and lamps
  var leafM = mat('#7ea357', { r: .9, flat: true }), leafM2 = mat('#6d874b', { r: .9, flat: true });
  // Lisbon trees: a jacaranda in flower (purple) in the little park, and an orange tree on the miradouro
  var jacM = [mat('#9a7fd2', { r: .9, flat: true }), mat('#b69be6', { r: .9, flat: true }), mat('#7f63bb', { r: .9, flat: true })];
  var orM = mat('#4f7f3c', { r: .85, flat: true }), orM2 = mat('#5f9447', { r: .85, flat: true }), fruitM = mat('#f2942a', { r: .5 });
  function tree(x, z, s, kind, y0) {
    y0 = y0 || 0;
    var bark = kind === 'jac' ? mat('#5b4a3d', { r: .9 }) : mat('#4a5f55');
    mesh(new T.CylinderGeometry(.09 * s, .13 * s, 1.6 * s, 7), bark, x, y0 + .8 * s, z);
    if (kind === 'jac') {
      // a wide, airy crown: several flattened clouds of blossom
      var jr = rnd(21);
      for (var ji = 0; ji < 22; ji++) {
        var ja = ji * 2.399, jd = .25 + jr() * .75, jx = Math.cos(ja) * jd * .95, jz = Math.sin(ja) * jd * .8, jy = 2.05 + (1 - jd) * .45 + jr() * .25;
        var m = mesh(new T.IcosahedronGeometry((.22 + jr() * .16) * s, 0), jacM[ji % 3], x + jx * s, y0 + jy * s, z + jz * s); m.scale.y = .78; m.rotation.set(jr() * 3, jr() * 3, 0);
      }
      [[-.35, .25], [.38, -.2]].forEach(function (b) { var br = mesh(new T.CylinderGeometry(.035 * s, .05 * s, .7 * s, 5), bark, x + b[0] * .5 * s, y0 + 1.75 * s, z + b[1] * .5 * s); br.rotation.z = -b[0] * 1.3; br.rotation.x = b[1] * 1.3; });
    } else if (kind === 'orange') {
      mesh(new T.IcosahedronGeometry(.8 * s, 1), orM, x, y0 + 2 * s, z);
      mesh(new T.IcosahedronGeometry(.55 * s, 1), orM2, x + .3 * s, y0 + 2.35 * s, z + .2 * s);
      // oranges sit on the surface of the crown, mostly on the sides we see
      var fg = [];
      for (var i = 0; i < 16; i++) {
        var a = i * 2.399 + .4, e = -.35 + ((i * 7) % 11) / 11 * 1.05, r = .8 * s * .97;
        var g = new T.SphereGeometry(.075 * s, 8, 6); g.translate(x + Math.cos(a) * Math.cos(e) * r, y0 + 2 * s + Math.sin(e) * r, z + Math.sin(a) * Math.cos(e) * r); fg.push(g);
      }
      var fr = new T.Mesh(mergeGeometries(fg), fruitM); fr.castShadow = true; (PARENT || scene).add(fr);
    } else {
      mesh(new T.IcosahedronGeometry(.85 * s, 1), leafM, x, y0 + 2 * s, z);
      mesh(new T.IcosahedronGeometry(.6 * s, 1), leafM2, x + .45 * s, y0 + 2.3 * s, z - .3 * s);
      mesh(new T.IcosahedronGeometry(.55 * s, 1), leafM, x - .35 * s, y0 + 2.55 * s, z + .2 * s);
    }
  }
  // the jacaranda shades the little park in the middle (see "the park"); the orange tree stands on the miradouro
  tree(-1.2 + PARK.x, -.3 + PARK.z, 1.05, 'jac'); tree(4.32, .9, .5, 'orange', .74);
  var lampM = variant(mat('#f7e89c', { em: '#f7e89c', ei: .45, r: .4 }), { emissive: '#ffe7a3', emissiveIntensity: 1.5 });
  function lamp(x, z) { mesh(new T.CylinderGeometry(.05, .07, 2.6, 8), poleM, x, 1.3, z); mesh(new T.BoxGeometry(.32, .42, .32), lampM, x, 2.72, z); mesh(new T.ConeGeometry(.28, .2, 4), mat('#12382a'), x, 3.03, z).rotation.y = Math.PI / 4; }
  lamp(-2, 3.6);

  // ---------- Lisbon details (new look): basalt calçada waves, a basalt border along the street, a miradouro ----------
  var lisbon = new T.Group(); scene.add(lisbon); onlyNew.push(lisbon);
  function flat(W, D, m, x, y, z) { var p = new T.Mesh(new T.PlaneGeometry(W, D), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; lisbon.add(p); return p; }
  // iron railings and balconies are built from thin bars, merged into one mesh per material
  function bar(w, h, d, x, y, z, ry) { var g = new T.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); ironG.push(g); }
  // railing from (xa, za) to (xb, zb) at base height y
  function railing(xa, za, xb, zb, y, h) {
    var L = Math.hypot(xb - xa, zb - za), ry = -Math.atan2(zb - za, xb - xa), cx = (xa + xb) / 2, cz = (za + zb) / 2;
    var g = railPanel(L, h); g.rotateY(ry); g.translate(cx, y, cz); railG.push(g);
    // a solid handrail and two end posts give it body; these are thick enough to stay steady
    bar(L + .04, .045, .045, cx, y + h, cz, ry);
    [[xa, za], [xb, zb]].forEach(function (e) { bar(.045, h, .045, e[0], y + h / 2, e[1]); });
  }
  // the miradouro: a raised terrace of sandstone blocks with steps up from the square, an iron railing along the
  // street, a bench, a potted orange tree and a coin telescope. The ground rises here, as Lisbon climbs its hills
  (function () {
    var x0 = 3.95, x1 = 6.08, z0 = .62, z1 = 2.2, H = .46;
    var keep = PARENT; PARENT = lisbon;
    var blockT = tex(512, 128, function (g, w, h) {
      var r = rnd(4); g.fillStyle = '#b9a47c'; g.fillRect(0, 0, w, h);
      for (var y = 0, row = 0; y < h; y += 32, row++) for (var x = -(row % 2) * 40; x < w; x += 80) {
        var c = ['#dccaa2', '#d3bf95', '#e2d2ad', '#cdb88d'][Math.floor(r() * 4)]; g.fillStyle = c; g.fillRect(x + 2, y + 2, 76, 28);
        g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 2, y + 2, 76, 3); g.fillStyle = 'rgba(70,50,20,.14)'; g.fillRect(x + 2, y + 27, 76, 3);
      }
    });
    blockT.wrapS = blockT.wrapT = T.RepeatWrapping; blockT.repeat.set(1.3, 1);
    var wallM = new T.MeshStandardMaterial({ map: blockT, roughness: .9 }), capM = mat('#efe6cf', { r: .7 }), stepM = mat('#e3d6b6', { r: .8 });
    var wall = new T.Mesh(new T.BoxGeometry(x1 - x0, H, z1 - z0), [wallM, wallM, capM, capM, wallM, wallM]); wall.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2); wall.castShadow = true; wall.receiveShadow = true; lisbon.add(wall);
    // stone coping round the edge, and the terrace floor in limestone with a basalt border
    [[x1 - x0 + .08, .05, .12, (x0 + x1) / 2, z1 - .02], [.12, .05, z1 - z0 + .08, x1 - .02, (z0 + z1) / 2]].forEach(function (c) { mesh(new T.BoxGeometry(c[0], c[1], c[2]), capM, c[3], H + .025, c[4]); });
    var TW = x1 - x0 - .08, TD = z1 - z0 - .08;
    flat(TW, TD, paveMat(paveTex(TW, TD, function (x, z) { return (x < .17 || z < .17 || x > TW - .17 || z > TD - .17) ? 'd' : 'l'; }, 13)), (x0 + x1) / 2 - .02, H + .002, (z0 + z1) / 2 - .02);
    // three steps down to the square, on the side facing the tourists, between low cheek walls
    var SZ0 = 1.0, SZ1 = 1.8;
    for (var k = 0; k < 3; k++) { var sh = H * (k + 1) / 4, sd = .24 * (3 - k); mesh(new T.BoxGeometry(sd, sh, SZ1 - SZ0), stepM, x0 - sd / 2, sh / 2, (SZ0 + SZ1) / 2); }
    [SZ0 - .07, SZ1 + .07].forEach(function (z) { var cw = new T.Mesh(new T.BoxGeometry(.72, H * .5, .14), [wallM, wallM, capM, capM, wallM, wallM]); cw.position.set(x0 - .36, H * .25, z); cw.castShadow = true; cw.receiveShadow = true; lisbon.add(cw); });
    railing(x0 + .04, z1 - .05, x1 - .05, z1 - .05, H + .05, .4);
    railing(x1 - .05, z0 + .25, x1 - .05, z1 - .05, H + .05, .4);
    // a green park bench looking out over the street
    var benchM = mat('#2f6b4f', { r: .6 }), legM = mat('#1f2723', { r: .45, m: .5 });
    var bx = 5.1, bz = 1.05;
    [0, 1, 2].forEach(function (i) { mesh(new T.BoxGeometry(1, .035, .08), benchM, bx, H + .3, bz + .02 + i * .09); });
    [0, 1].forEach(function (i) { var b = mesh(new T.BoxGeometry(1, .08, .03), benchM, bx, H + .48 + i * .11, bz - .05); b.rotation.x = -.15; });
    [-.42, .42].forEach(function (dx) { mesh(new T.BoxGeometry(.04, .3, .3), legM, bx + dx, H + .15, bz + .1); mesh(new T.BoxGeometry(.04, .3, .03), legM, bx + dx, H + .45, bz - .06); });
    // potted orange tree at the top of the steps
    mesh(new T.CylinderGeometry(.2, .15, .28, 12), mat('#c46a3d', { r: .8 }), 4.32, H + .14, .9);
    // coin telescope at the corner, looking out over the street
    var telM = mat('#3a5683', { r: .4, m: .4 });
    mesh(new T.CylinderGeometry(.035, .05, .5, 8), telM, 5.8, H + .25, 1.9);
    var tb = mesh(new T.CylinderGeometry(.06, .075, .3, 10), telM, 5.8, H + .55, 1.96); tb.rotation.x = Math.PI / 2 - .25;
    PARENT = keep;
  })();
  PARENT = cafeBefore;
  mesh(new T.BoxGeometry(1.4, .12, .42), mat('#6d874b', { r: .7 }), -.6, .5, 3.9);
  [-1.15, -.05].forEach(function (x) { mesh(new T.BoxGeometry(.08, .5, .38), mat('#12382a'), x, .25, 3.9); });
  // After: the classic Portuguese park bench, wooden slats with gaps on a black cast-iron frame, facing the street.
  // It sits in the little park, at the end of the gravel path
  PARENT = cafeAfter;
  (function () {
    var BX = .6 + PARK.x, BZ = .45 + PARK.z, L = 1.5, ironM = mat('#1c201e', { r: .5, m: .35 }), woodA = mat('#c98a4b', { r: .62 }), woodB = mat('#bb7b3e', { r: .62 });
    [-.56, .56].forEach(function (dx) {
      var x = BX + dx;
      mesh(new T.BoxGeometry(.05, .44, .05), ironM, x, .215, BZ + .17).rotation.x = -.18;
      mesh(new T.BoxGeometry(.05, .97, .05), ironM, x, .475, BZ - .17).rotation.x = -.17;
      mesh(new T.BoxGeometry(.05, .04, .4), ironM, x, .41, BZ + .01);
      mesh(new T.BoxGeometry(.04, .04, .44), ironM, x, .14, BZ).rotation.x = .55;
      mesh(new T.BoxGeometry(.1, .025, .12), ironM, x, .012, BZ + .2); mesh(new T.BoxGeometry(.1, .025, .12), ironM, x, .012, BZ - .1);
    });
    for (var i = 0; i < 5; i++) { var sl = mesh(new T.BoxGeometry(L, .035, .064), i % 2 ? woodB : woodA, BX, .45 - (i === 4 ? .015 : 0), BZ - .15 + i * .083); sl.rotation.x = i === 4 ? .35 : 0; }
    [.58, .69, .8, .91].forEach(function (y, i) { var sl = mesh(new T.BoxGeometry(L, .07, .03), i % 2 ? woodA : woodB, BX, y, BZ - .2 - (y - .55) * .18); sl.rotation.x = -.18; });
  })();
  // After: the park. A small Lisbon jardim in the middle of the square: a lawn inside a low stone kerb, a sandy gravel
  // path that runs in from the street to the bench, one shade tree, and the dog conversation on the path. The lawn and
  // path are one painted plane (a single draw call). No border: it sits straight into the paving.
  (function () {
    var X0 = -2.0, X1 = 1.4, Z0 = -.5, Z1 = 2.3, W = X1 - X0, D = Z1 - Z0, K = .08, PXU = 150;
    var lawn = tex(Math.round(W * PXU), Math.round(D * PXU), function (g, w, h) {
      // no border: the lawn is a soft rounded patch set straight into the paving (outside the corners stays transparent)
      g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, .4 * PXU); else g.rect(0, 0, w, h); g.clip();
      g.fillStyle = '#86ad5c'; g.fillRect(0, 0, w, h);
      // soft mowing stripes and a little texture so the lawn doesn't read as flat paint
      for (var y = 0; y < h; y += 28) { g.fillStyle = (y / 28) % 2 ? 'rgba(255,255,220,.06)' : 'rgba(30,70,30,.05)'; g.fillRect(0, y, w, 28); }
      for (var i = 0; i < 900; i++) { var r = Math.sin(i * 12.9898) * 43758.5453; r -= Math.floor(r); var r2 = Math.sin(i * 78.233) * 43758.5453; r2 -= Math.floor(r2); g.fillStyle = i % 2 ? 'rgba(40,80,30,.18)' : 'rgba(220,240,170,.16)'; g.fillRect(r * w, r2 * h, 2, 5); }
      // gravel path: canvas x = world x, canvas y = world z
      function P(x, z) { return [(x - X0) * PXU, (z - Z0) * PXU]; }
      var pts = [P(X0 - .2, 1.95), P(-.9, 1.85), P(-.1, 1.6), P(.45, 1.15), P(.6, .75)];
      function stroke(width, col) { g.strokeStyle = col; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < pts.length - 1; k++) { var mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2; g.quadraticCurveTo(pts[k][0], pts[k][1], mx, my); } g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); g.stroke(); }
      stroke(.62 * PXU, '#6f9448'); stroke(.55 * PXU, '#dcc596');
      // the clearing in front of the bench
      var c = P(.6, .8); g.fillStyle = '#6f9448'; g.beginPath(); g.ellipse(c[0], c[1], .82 * PXU, .36 * PXU, 0, 0, 7); g.fill();
      g.fillStyle = '#dcc596'; g.beginPath(); g.ellipse(c[0], c[1], .78 * PXU, .32 * PXU, 0, 0, 7); g.fill();
    });
    var top = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: lawn, roughness: 1, alphaTest: .5 }));
    top.rotation.x = -Math.PI / 2; top.position.set((X0 + X1) / 2 + PARK.x, .016, (Z0 + Z1) / 2 + PARK.z); top.receiveShadow = true; PARENT.add(top);
  })();
  PARENT = null;

  // ---------- people ----------
  var SKIN = ['#f2d4b6', '#e0b48e', '#b97f57', '#8a5a3c'];
  // shoes: dark brown with a pale sole so they read against the dark green trousers (Inês, Dec 22)
  // café sitters and their chairs are turned this much towards the viewer, so their feet show beside the tables
  var CAFE_TURN = .6;
  var shoeM = mat('#7a4626', { r: .5 }), soleM = mat('#f4ecda', { r: .8 });
  function figure(o) {
    var g = new T.Group(), s = o.s || 1;
    var top = mat(o.top, { r: .85 }), bottom = mat(o.bottom || '#12382a', { r: .85 }), skin = mat(o.skin || SKIN[0], { r: .6 }), hair = mat(o.hair || '#2b211b', { r: .95 });
    function part(geo, m, x, y, z, parent) { var me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; (parent || g).add(me); return me; }
    var pose = o.pose || 'stand', seated = pose === 'sit', lean = pose === 'lean';
    var hip = lean ? 0 : seated ? .5 : .54;
    g.legs = [];
    if (seated) {
      // seated feet sit a little apart and forward, in their own colour, so they show beside the café tables
      var sM = o.shoe ? mat(o.shoe, { r: .5 }) : shoeM;
      [-.08, .08].forEach(function (x) {
        var th = part(new T.CylinderGeometry(.07, .066, .3, 8), bottom, x, .5, .14); th.rotation.x = Math.PI / 2;
        // o.cross (+1 / -1): the leg on that side swings out sideways, so its shoe shows beside the chair (the camera
        // side), as people sit at a café table; the other foot stays under the table
        if (o.cross && Math.sign(x) === o.cross) {
          var sx = o.cross;
          var cs = part(new T.CylinderGeometry(.062, .056, .5, 8), bottom, sx * .23, .27, .3); cs.rotation.z = sx * .7;
          var cf = part(new T.BoxGeometry(.17, .11, .3), sM, sx * .41, .07, .34); cf.rotation.y = sx * .5;
          var cl = part(new T.BoxGeometry(.175, .035, .305), soleM, sx * .41, .018, .34); cl.rotation.y = sx * .5;
          return;
        }
        var shin = part(new T.CylinderGeometry(.062, .056, .46, 8), bottom, x * 1.2, .25, .3); shin.rotation.x = -.12;
        // the feet keep a fixed height above the café deck: scalePeople lowers and enlarges seated people in the After
        // scene, which used to push their shoes under the floor (see scalePeople)
        var f1 = part(new T.BoxGeometry(.15, .1, .27), sM, x * 1.35, .065, .38), f2 = part(new T.BoxGeometry(.155, .032, .275), soleM, x * 1.35, .016, .38);
        f1.userData.wy = .115; f2.userData.wy = .066; g.feet = (g.feet || []).concat([f1, f2]);
      });
    } else if (!lean) {
      [-.08, .08].forEach(function (x) {
        var p = new T.Group(); p.position.set(x, hip, 0); g.add(p); g.legs.push(p);
        part(new T.CylinderGeometry(.068, .058, .5, 8), bottom, 0, -.25, 0, p);
        part(new T.BoxGeometry(.13, .08, .23), shoeM, 0, -.49, .045, p); part(new T.BoxGeometry(.135, .028, .235), soleM, 0, -.534, .045, p);
      });
    }
    if (o.skirt) part(new T.CylinderGeometry(.15, .2, .3, 12), bottom, 0, hip - .1, 0);
    part(new T.CylinderGeometry(.155, .135, .44, 14), top, 0, hip + .22, 0);
    var sh = part(new T.SphereGeometry(.155, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), top, 0, hip + .44, 0); sh.scale.y = .5;
    if (o.apron) part(new T.BoxGeometry(.22, .4, .02), mat('#fffdf2', { r: .9 }), 0, hip + .12, .14);
    if (o.pack) part(new T.BoxGeometry(.24, .3, .13), mat(o.pack, { r: .8 }), 0, hip + .26, -.2);
    part(new T.CylinderGeometry(.045, .05, .06, 8), skin, 0, hip + .5, 0);
    part(new T.SphereGeometry(.12, 18, 14), skin, 0, hip + .62, 0);
    var cap = part(new T.SphereGeometry(.127, 18, 10, 0, Math.PI * 2, 0, Math.PI * .56), hair, 0, hip + .63, -.014); cap.rotation.x = -.42;
    if (o.hairdo === 'long') part(new T.BoxGeometry(.24, .26, .08), hair, 0, hip + .52, -.09);
    if (o.hairdo === 'bun') part(new T.SphereGeometry(.065, 10, 8), hair, 0, hip + .72, -.1);
    // hats are built to read as hats at page size: a crown that sits wider than the head, a clear brim or peak, and
    // a colour that stands apart from the hair and the clothes
    if (o.hat === 'flat') {
      // flat cap: a soft flattened crown tipped forward, with a peak sticking out over the face
      var hcM = mat(o.hatCol || '#8b6b4a', { r: .95 });
      var crown = part(new T.SphereGeometry(.145, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hcM, 0, hip + .705, .012); crown.scale.y = .5; crown.rotation.x = .14;
      part(new T.CylinderGeometry(.145, .145, .02, 18), hcM, 0, hip + .708, .012).rotation.x = .14;
      var peak = part(new T.CylinderGeometry(.12, .12, .016, 16, 1, false, -Math.PI / 2, Math.PI), hcM, 0, hip + .7, .07); peak.rotation.x = .22;
    }
    if (o.hat === 'bucket') {
      // bucket hat: a tall crown, a contrasting band and a wide brim all round
      var hbM = mat(o.hatCol || '#e04b3f', { r: .9 }), bandM = mat(o.bandCol || '#fffdf2', { r: .9 });
      part(new T.CylinderGeometry(.108, .128, .11, 18), hbM, 0, hip + .755, 0);
      part(new T.CylinderGeometry(.13, .13, .028, 18), bandM, 0, hip + .712, 0);
      part(new T.CylinderGeometry(.215, .2, .018, 24), hbM, 0, hip + .697, 0);
    }
    function arm(side, a) {
      var p = new T.Group(); p.position.set(side * .19, hip + .41, 0); g.add(p);
      p.rotation.set(a[0], 0, side * a[1]);
      part(new T.CylinderGeometry(.046, .04, .25, 8), top, 0, -.12, 0, p);
      var e = new T.Group(); e.position.y = -.24; p.add(e); e.rotation.x = a[2];
      part(new T.CylinderGeometry(.04, .035, .22, 8), o.short ? skin : top, 0, -.11, 0, e);
      var hand = part(new T.SphereGeometry(.043, 10, 8), skin, 0, -.23, 0, e);
      return { p: p, e: e, hand: hand };
    }
    var rest = [0, .1, -.12];
    g.armR = arm(1, o.ar || rest); g.armL = arm(-1, o.al || rest);
    if (o.phone) part(new T.BoxGeometry(.03, .14, .07), mat('#12382a', { r: .3 }), 0, -.02, 0, g.armR.hand);
    if (o.map) { var mp = part(new T.BoxGeometry(.4, .27, .012), texMat(mapTex, { r: .9 }), 0, hip + .26, .32); mp.rotation.x = -.75; }
    g.position.set(o.x, o.y || 0, o.z); g.rotation.y = o.rot || 0; g.scale.setScalar(s);
    g.userData = { baseY: o.y || 0, headY: hip + .78, s: s, ground: !lean && !o.y, walk: 0, y0: o.y || 0, s0: s, seated: seated, lean: lean };
    scene.add(g);
    return g;
  }
  var mapTex = tex(128, 86, function (g, w, h) {
    g.fillStyle = '#fef5cb'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7ea357'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(40, 40, 70, 80, w, 30); g.stroke();
    g.strokeStyle = '#3a5683'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 0); g.lineTo(60, h); g.moveTo(90, 0); g.lineTo(80, h); g.stroke();
    g.fillStyle = '#e04b3f'; g.beginPath(); g.arc(86, 34, 6, 0, 7); g.fill();
  });

  // pastelaria take-away counter with pastéis de nata (Before; After moves it out from under the awning)
  cafeBefore.add(aw1);
  PARENT = cafeBefore;
  mesh(new T.BoxGeometry(1.35, .86, .38), mat('#fffdf2', { r: .7 }), -6.4, .43, 1.02);
  mesh(new T.BoxGeometry(1.45, .06, .46), mat('#1a4734', { r: .5 }), -6.4, .89, 1.02);
  var nataM = mat('#efd97a', { r: .7 }), burnM = mat('#b8742e', { r: .8 });
  [-.45, -.25, -.05, .3].forEach(function (dx, i) { mesh(new T.CylinderGeometry(.075, .06, .05, 12), nataM, -6.4 + dx, .945, 1.02 + (i % 2 ? .07 : -.05)); mesh(new T.CylinderGeometry(.04, .04, .012, 10), burnM, -6.4 + dx, .975, 1.02 + (i % 2 ? .07 : -.05)); });
  mesh(new T.CylinderGeometry(.05, .04, .08, 10), mat('#fffdf2', { r: .4 }), -6.0, .96, 1.0);

  // table props
  function cup(x, z) { mesh(new T.CylinderGeometry(.045, .035, .07, 10), mat('#fffdf2', { r: .4 }), x, .78, z); mesh(new T.CylinderGeometry(.08, .08, .01, 14), mat('#fffdf2', { r: .4 }), x, .75, z); }
  cup(-6.65, 2.4); cup(-4.2, 2.95); cup(-4.6, 2.8);
  mesh(new T.BoxGeometry(.16, .015, .1), mat('#12382a', { r: .5 }), -4.4, .755, 3.05);
  PARENT = null;

  // pull the phone guy's chair out from under the umbrella so he can be seen
  cafeBefore.children.forEach(function (o) { if (o.isMesh && Math.abs(o.position.x + 6.05) < .01 && Math.abs(o.position.z - 2.5) < .01 && Math.abs(o.position.y - .23) < .02) o.position.x = -5.72; });

  // ---------- After: the café corner, built to read at a glance ----------
  // a wooden deck groups the tables into one terrace, umbrellas sit high and small enough to show the faces under
  // them, real bistro chairs instead of blocks, props at the same scale as the grown-up people, and a shop that
  // says what it is (fascia boards, a hanging cup sign, a warm window and a roof you can see against the page)
  PARENT = cafeAfter;
  var canopyMs = []; // umbrella canopies that turn see-through while a conversation behind them plays (m.thru)
  var shopOrig = [], shopExtras = [], parapetM = null, copingM = null; // Current colours: flat glow planes over the shop glass; Lisboa / Brand: the A-frame sign
  (function () {
    var frameM = mat('#12382a', { r: .42, m: .25 }), seatM = mat('#1a4734', { r: .55 }), chairM = mat('#3a5683', { r: .45, m: .2 }), chairSeatM = mat('#4a6a9a', { r: .5 }), creamM = mat('#fffdf2', { r: .45 });
    // deck
    var deckT = tex(640, 264, function (g, w, h) {
      g.fillStyle = '#e4c896'; g.fillRect(0, 0, w, h);
      for (var y = 0, r = 0; y < h; y += 22, r++) {
        g.fillStyle = r % 2 ? 'rgba(255,248,226,.18)' : 'rgba(150,104,60,.08)'; g.fillRect(0, y, w, 22);
        g.fillStyle = 'rgba(122,81,50,.32)'; g.fillRect(0, y, w, 2);
        for (var x = (r * 157) % 210; x < w; x += 210) g.fillRect(x, y, 2, 22);
      }
    });
    var deckSide = mat('#c9a676', { r: .8 });
    var DX0 = -8.15, DX1 = -3.1, DZ0 = 1.9, DZ1 = 3.98;
    mesh(new T.BoxGeometry(DX1 - DX0, .05, DZ1 - DZ0), [deckSide, deckSide, texMat(deckT, { r: .82 }), deckSide, deckSide, deckSide], (DX0 + DX1) / 2, .025, (DZ0 + DZ1) / 2);
    // two low planters mark the street edge of the terrace
    [[-7.8, 3.66], [-3.42, 3.66]].forEach(function (p) {
      mesh(new T.BoxGeometry(.5, .34, .5), seatM, p[0], .22, p[1]);
      mesh(new T.IcosahedronGeometry(.3, 1), leafM2, p[0], .5, p[1]);
    });
    // umbrellas + tables
    function umbrella(x, z, c, trim) {
      mesh(new T.CylinderGeometry(.032, .032, 2.85, 6), frameM, x, 1.45, z);
      var cm = mat(c, { r: .85, flat: true, side: T.DoubleSide }), tm = mat(trim, { r: .85, flat: true, side: T.DoubleSide });
      [cm, tm].forEach(function (q) { q.transparent = true; canopyMs.push(q); });
      mesh(new T.ConeGeometry(.8, .28, 8, 1, true), cm, x, 2.86, z);
      mesh(new T.CylinderGeometry(.8, .8, .08, 8, 1, true), tm, x, 2.68, z);
      mesh(new T.SphereGeometry(.05, 8, 6), frameM, x, 3.02, z);
      mesh(new T.CylinderGeometry(.44, .44, .045, 20), creamM, x, .75, z);
      var rim = mesh(new T.TorusGeometry(.44, .022, 6, 28), frameM, x, .75, z); rim.rotation.x = Math.PI / 2;
      mesh(new T.CylinderGeometry(.035, .035, .72, 6), frameM, x, .38, z);
      mesh(new T.CylinderGeometry(.22, .24, .03, 16), frameM, x, .065, z);
    }
    umbrella(-6.8, 2.5, '#e04b3f', '#fffdf2'); umbrella(-4.4, 2.9, '#1a4734', '#f7e89c');
    // bistro chairs: round seat, thin legs, an open hoop back so the sitter stays visible. a = facing direction
    function chair(x, z, a) {
      var g = new T.Group(); g.position.set(x, .05, z); g.rotation.y = a; PARENT.add(g);
      function p(geo, m, px, py, pz) { var o = new T.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; }
      p(new T.CylinderGeometry(.22, .22, .04, 18), chairSeatM, 0, .34, 0);
      [[-.14, -.14], [.14, -.14], [-.14, .14], [.14, .14]].forEach(function (l) { p(new T.CylinderGeometry(.016, .016, .34, 5), chairM, l[0], .17, l[1]); });
      [-.15, .15].forEach(function (sx) { p(new T.CylinderGeometry(.017, .017, .46, 5), chairM, sx, .56, -.25).rotation.x = -.12; });
      var hoop = p(new T.TorusGeometry(.15, .02, 6, 16, Math.PI), chairM, 0, .76, -.275); hoop.rotation.x = -.12;
      p(new T.CylinderGeometry(.016, .016, .3, 5), chairM, 0, .58, -.255).rotation.z = Math.PI / 2;
    }
    function facing(x, z, tx, tz, extra) { chair(x, z, Math.atan2(tx - x, tz - z) + (extra || 0)); }
    chair(-6.05, 2.5, -Math.PI / 2 + CAFE_TURN); facing(-7.55, 2.5, -6.8, 2.5, .25); facing(-6.8, 3.28, -6.8, 2.5, -.35);
    chair(-3.65, 2.9, -Math.PI / 2 + CAFE_TURN); chair(-5.15, 2.9, Math.PI / 2 - CAFE_TURN); facing(-4.4, 3.68, -4.4, 2.9, .3);
    // cups and the bill everyone is fighting over
    function cup(x, z) { mesh(new T.CylinderGeometry(.11, .11, .014, 16), creamM, x, .78, z); mesh(new T.CylinderGeometry(.068, .052, .1, 12), creamM, x, .835, z); mesh(new T.CylinderGeometry(.056, .056, .006, 12), mat('#5a3a26', { r: .3 }), x, .884, z); }
    cup(-4.12, 2.95); cup(-4.68, 2.82);
    mesh(new T.BoxGeometry(.26, .018, .17), frameM, -4.4, .782, 3.1).rotation.y = .2;
    mesh(new T.BoxGeometry(.13, .008, .19), creamM, -4.42, .795, 3.1).rotation.y = .32;
    [[-4.3, 3.02], [-4.27, 3.07]].forEach(function (c) { mesh(new T.CylinderGeometry(.035, .035, .012, 12), mat('#d9bf6a', { r: .3, m: .8 }), c[0], .805, c[1]); });
    // no take-away counter: the customer orders from her table
    // the front awning is shorter, so the waiter behind the counter is no longer hidden under it
    var awS = mesh(new T.BoxGeometry(4.2, .06, .62), awM, -6.4, 2.12, .59); awS.rotation.x = .38;
    // shop: fascia boards with the name, a roof that reads against the page, a warm window
    var fasciaT = tex(1024, 104, function (g, w, h) {
      g.fillStyle = '#12382a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(247,232,156,.55)'; g.lineWidth = 3; g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = '#f7e89c'; g.font = '600 50px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '10px';
      g.fillText('PASTELARIA', w / 2 + 5, h / 2 + 3);
    });
    var fasciaM = texMat(fasciaT, { r: .6 });
    mesh(new T.BoxGeometry(4.0, .4, .05), [frameM, frameM, frameM, frameM, fasciaM, frameM], -6.4, 2.47, .33);
    mesh(new T.BoxGeometry(.05, .4, 2.9), [fasciaM, frameM, frameM, frameM, frameM, frameM], -4.17, 2.47, -1.3);
    // the shop keeps a flat, untiled roof in both looks (the only exception to the tiled roofs).
    // Current colours: a red slab. Lisboa / Brand: a terrace roof behind a stone parapet (platibanda) with a coping,
    // pale grey roofing, the bakery oven's metal flue, a skylight and a small vent
    shopOrig.push(mesh(new T.BoxGeometry(4.3, .05, 3.1), variant(mat('#d6523c', { r: .8, flat: true }), { roughness: .5 }), -6.4, 2.865, -1.3));
    (function () {
      var rg = new T.Group(); PARENT.add(rg); shopExtras.push(rg); var keep = PARENT; PARENT = rg;
      var CX = -6.4, CZ = -1.3, Y0 = 2.84, HX = 2.25, HZ = 1.65, PH = .24, PT = .1;
      parapetM = mat('#e3dccb', { r: .8 }); copingM = mat('#eee8da', { r: .7 });
      var memT = tex(256, 192, function (g, w, h) {
        g.fillStyle = '#a19e95'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 700; i++) { var r = Math.sin(i * 12.9898) * 43758.5453; r -= Math.floor(r); var r2 = Math.sin(i * 78.233) * 43758.5453; r2 -= Math.floor(r2); g.fillStyle = i % 2 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.1)'; g.fillRect(r * w, r2 * h, 2, 2); }
        g.fillStyle = 'rgba(0,0,0,.09)'; for (var x = 0; x < w; x += 42) g.fillRect(x, 0, 2, h);
      });
      mesh(new T.BoxGeometry(2 * HX - .1, .02, 2 * HZ - .1), texMat(memT, { r: .95 }), CX, Y0 + .01, CZ);
      [1, -1].forEach(function (sg) {
        mesh(new T.BoxGeometry(2 * HX, PH, PT), parapetM, CX, Y0 + PH / 2, CZ + sg * (HZ - PT / 2));
        mesh(new T.BoxGeometry(PT, PH, 2 * HZ - 2 * PT), parapetM, CX + sg * (HX - PT / 2), Y0 + PH / 2, CZ);
        mesh(new T.BoxGeometry(2 * HX + .08, .045, PT + .07), copingM, CX, Y0 + PH + .022, CZ + sg * (HZ - PT / 2));
        mesh(new T.BoxGeometry(PT + .07, .045, 2 * HZ + .08), copingM, CX + sg * (HX - PT / 2), Y0 + PH + .022, CZ);
      });
      var metalM = mat('#9aa09d', { r: .35, m: .7 }), glassM = mat('#2e5446', { r: .12, m: .2 });
      // oven flue: a round metal chimney with a conical rain cap
      mesh(new T.CylinderGeometry(.075, .075, .78, 12), metalM, -7.85, Y0 + .39, -2.35);
      mesh(new T.CylinderGeometry(.09, .09, .04, 12), metalM, -7.85, Y0 + .5, -2.35);
      mesh(new T.ConeGeometry(.15, .1, 12), metalM, -7.85, Y0 + .86, -2.35);
      // skylight over the shop, and a small vent box
      mesh(new T.BoxGeometry(.72, .12, .56), parapetM, -5.45, Y0 + .06, -1.05);
      var sk = mesh(new T.BoxGeometry(.6, .05, .44), glassM, -5.45, Y0 + .13, -1.05); sk.rotation.x = -.12;
      mesh(new T.BoxGeometry(.24, .2, .24), metalM, -7.15, Y0 + .1, -.45);
      PARENT = keep;
    })();
    var glowM = new T.MeshBasicMaterial({ color: col('#ffe39a'), transparent: true, opacity: .3, depthWrite: false, toneMapped: false });
    var gw = new T.Mesh(new T.PlaneGeometry(3.96, 1.95), glowM); gw.position.set(-6.4, 1.22, .305); PARENT.add(gw);
    var gs = new T.Mesh(new T.PlaneGeometry(2.76, 1.95), glowM); gs.position.set(-4.195, 1.22, -1.3); gs.rotation.y = Math.PI / 2; PARENT.add(gs);
    shopOrig.push(gw, gs);
    // hanging sign at the corner: a coffee cup, readable from the street
    var signT = tex(256, 256, function (g, w) {
      g.beginPath(); g.arc(w / 2, w / 2, 122, 0, 7); g.fillStyle = '#f7e89c'; g.fill();
      g.beginPath(); g.arc(w / 2, w / 2, 110, 0, 7); g.fillStyle = '#12382a'; g.fill();
      g.fillStyle = '#f7e89c'; g.strokeStyle = '#f7e89c'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(74, 116); g.lineTo(166, 116); g.lineTo(156, 168); g.quadraticCurveTo(152, 182, 138, 182); g.lineTo(102, 182); g.quadraticCurveTo(88, 182, 84, 168); g.closePath(); g.fill();
      g.lineWidth = 11; g.beginPath(); g.arc(170, 138, 17, -1.3, 1.3); g.stroke();
      g.fillRect(64, 192, 112, 9);
      g.lineWidth = 8; [100, 128].forEach(function (x) { g.beginPath(); g.moveTo(x, 100); g.bezierCurveTo(x - 12, 86, x + 12, 76, x, 60); g.stroke(); });
    });
    var signM = new T.MeshStandardMaterial({ map: signT, transparent: true, alphaTest: .5, roughness: .55, side: T.DoubleSide });
    var sign = new T.Mesh(new T.PlaneGeometry(.62, .62), signM); sign.position.set(-4.12, 1.98, .92); sign.rotation.y = Math.PI / 2; PARENT.add(sign);
    mesh(new T.CylinderGeometry(.018, .018, .78, 5), frameM, -4.12, 2.33, .7).rotation.x = Math.PI / 2;
    [.74, 1.1].forEach(function (z) { mesh(new T.CylinderGeometry(.008, .008, .06, 4), frameM, -4.12, 2.3, z); });
    // Lisboa / Brand: a chalkboard A-frame on the pavement by the door, with today's prices
    var boardT = tex(220, 330, function (g, w, h) {
      g.fillStyle = '#8a5a32'; g.fillRect(0, 0, w, h); g.fillStyle = '#26332d'; g.fillRect(14, 14, w - 28, h - 28);
      g.fillStyle = 'rgba(255,255,255,.05)'; for (var i = 0; i < 40; i++) g.fillRect(20 + (i * 37) % (w - 50), 20 + (i * 53) % (h - 50), 24, 2);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#f7e89c'; g.font = 'italic 700 36px "Inter Variable", Inter, sans-serif'; g.fillText('Pastéis', w / 2, 60); g.fillText('de Nata', w / 2, 100);
      g.fillStyle = 'rgba(243,239,226,.9)'; g.fillRect(52, 126, w - 104, 3);
      // a little nata: golden custard with dark caramel spots in a flaky crust
      g.fillStyle = '#c98b3c'; g.beginPath(); g.ellipse(w / 2, 186, 52, 30, 0, 0, 7); g.fill();
      g.fillStyle = '#f0c25a'; g.beginPath(); g.ellipse(w / 2, 184, 40, 21, 0, 0, 7); g.fill();
      g.fillStyle = '#6b3a17'; [[-14, -6, 7], [10, 2, 6], [20, -9, 4], [-4, 8, 5], [-22, 4, 4]].forEach(function (d) { g.beginPath(); g.arc(w / 2 + d[0], 184 + d[1], d[2], 0, 7); g.fill(); });
      g.fillStyle = '#f3efe2'; g.font = '700 32px "Inter Variable", Inter, sans-serif'; g.fillText('1,30 €', w / 2, 262);
    });
    var woodM = mat('#8a5a32', { r: .8 }), boardM = texMat(boardT, { r: .9 });
    var af = new T.Group(); af.position.set(-3.3, 0, .9); af.rotation.y = .45; af.scale.setScalar(1.3); PARENT.add(af); shopExtras.push(af);
    [[1, boardM], [-1, woodM]].forEach(function (q) {
      var bd = new T.Mesh(new T.BoxGeometry(.4, .6, .025), q[0] > 0 ? [woodM, woodM, woodM, woodM, q[1], woodM] : woodM);
      bd.position.set(0, .29, q[0] * .085); bd.rotation.x = -q[0] * .28; bd.castShadow = true; bd.receiveShadow = true; af.add(bd);
    });
    // Lisboa / Brand: a glass pastry counter under the awning, full of pastéis de nata
    (function () {
      var pc = new T.Group(); pc.position.set(-4.95, 0, .58); PARENT.add(pc); shopExtras.push(pc);
      function p(geo, m, x, y, z) { var o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; pc.add(o); return o; }
      var baseM = mat('#1f5641', { r: .5 }), topM = mat('#d9bf6a', { r: .3, m: .8 }), glassC = new T.MeshStandardMaterial({ color: col('#dff1ea'), transparent: true, opacity: .28, roughness: .05, metalness: .1, depthWrite: false });
      var crustM = mat('#c98b3c', { r: .7 }), custM = mat('#f0c25a', { r: .6 }), cakeM = mat('#e9d3b0', { r: .7 }), cocoaM = mat('#6b3a17', { r: .7 });
      p(new T.BoxGeometry(1.05, .62, .46), baseM, 0, .31, 0);
      p(new T.BoxGeometry(1.09, .03, .5), topM, 0, .635, 0);
      p(new T.BoxGeometry(1.02, .015, .4), creamM, 0, .66, 0);
      var gl = p(new T.BoxGeometry(1.03, .34, .44), glassC, 0, .82, 0); gl.castShadow = false;
      [-1, 1].forEach(function (sx) { p(new T.BoxGeometry(.02, .34, .02), topM, sx * .51, .82, .21); });
      p(new T.BoxGeometry(1.06, .02, .46), topM, 0, .99, 0);
      for (var i = 0; i < 7; i++) for (var r = 0; r < 2; r++) {
        var x = -.4 + i * .135, z = -.08 + r * .14;
        p(new T.CylinderGeometry(.052, .042, .035, 12), crustM, x, .69, z);
        p(new T.CylinderGeometry(.042, .042, .012, 12), custM, x, .71, z);
      }
      [-.32, 0, .32].forEach(function (x, i) { p(new T.CylinderGeometry(.09, .09, .08, 14), i === 1 ? cocoaM : cakeM, x, .9 - .14 + .12, .02).position.y = 1.04; });
    })();
    if (document.fonts && document.fonts.load) document.fonts.load('600 50px Unbounded').then(function () {
      var c = fasciaT.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = '#12382a'; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = 'rgba(247,232,156,.55)'; g.lineWidth = 3; g.strokeRect(9, 9, c.width - 18, c.height - 18);
      g.fillStyle = '#f7e89c'; g.font = '600 50px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '10px';
      g.fillText('PASTELARIA', c.width / 2 + 5, c.height / 2 + 3); fasciaT.needsUpdate = true;
    });
  })();
  PARENT = null;
  var P = {};
  P.waiter = figure({ x: -6.4, z: .55, top: '#1a4734', bottom: '#12382a', apron: true, skin: SKIN[1], hair: '#2b211b', ar: [-.9, .15, -.6], al: [-.3, .1, -.2] });
  P.cust = figure({ x: -6.35, z: 1.55, rot: Math.PI, top: '#e04b3f', bottom: '#3a5683', skin: SKIN[0], hair: '#5a3a26', hairdo: 'long', ar: [-.7, .12, -.5] });
  P.viz1 = figure({ pose: 'lean', x: .47, y: 3.2, z: -3.38, top: '#3a5683', skin: SKIN[0], hair: '#c9c4b8', hairdo: 'bun', ar: [-1.25, .2, -.35], al: [-1.25, .2, -.35] });
  P.viz2 = figure({ pose: 'lean', x: 1.7, y: 3.45, z: -3.38, top: '#e04b3f', skin: SKIN[2], hair: '#2b211b', hairdo: 'bun', ar: [-2.4, .5, -.5], al: [-1.25, .2, -.35] });
  // the tourist and the local stand side by side as seen from the camera (about a metre apart across the view),
  // well left of the tram pole at the curve, turned toward each other and a little toward us. They stand far enough
  // back from the front track (z <= 2.9) that a passing tram hides no more than their feet
  P.tour = figure({ x: 3.22, z: 2.76, rot: 1.2, top: '#7ea357', bottom: '#fef5cb', skin: SKIN[0], hair: '#c98a4b', hat: 'bucket', pack: '#3a5683', map: true, short: true, ar: [-1.1, .18, -.55], al: [-1.1, .18, -.55] });
  P.local = figure({ x: 4.47, z: 2.61, rot: -.95, top: '#4a5f55', bottom: '#12382a', skin: SKIN[1], hair: '#c9c4b8', hat: 'flat', hatCol: '#8b6b4a', ar: [-2.35, .25, 0] });
  P.fr1 = figure({ pose: 'sit', shoe: '#5a2e18', x: -3.65, z: 2.9, rot: -Math.PI / 2 + CAFE_TURN, top: '#efd97a', bottom: '#3a5683', skin: SKIN[3], hair: '#12382a', ar: [-1.35, .05, -.1] });
  P.fr2 = figure({ pose: 'sit', shoe: '#c0392b', x: -5.15, z: 2.9, rot: Math.PI / 2 - CAFE_TURN, top: '#fffdf2', bottom: '#1a4734', skin: SKIN[0], hair: '#5a3a26', hairdo: 'long', ar: [-1.45, .05, -.05] });
  P.phone = figure({ pose: 'sit', shoe: '#f6f1e4', x: -5.72, z: 2.5, rot: -Math.PI / 2, top: '#3a5683', bottom: '#12382a', skin: SKIN[2], hair: '#12382a', phone: true, ar: [-1.7, .1, -2.3] });
  // After: the customer sits at the red table to order, and the phone guy paces the pavement just outside the café
  P.custA = figure({ pose: 'sit', shoe: '#2a2220', x: -6.05, z: 2.5, rot: -Math.PI / 2 + CAFE_TURN, top: '#e04b3f', bottom: '#3a5683', skin: SKIN[0], hair: '#5a3a26', hairdo: 'long', ar: [-2.5, .3, -.35], al: [-1.35, .05, -.1] });
  P.phoneA = figure({ x: -3.07, z: -.45, rot: .7, top: '#3a5683', bottom: '#12382a', skin: SKIN[2], hair: '#12382a', phone: true, ar: [-1.7, .1, -2.3], al: [.15, .12, -.25] });
  P.owner = figure({ x: -.25, z: 2.35, rot: -Math.PI / 2 - .2, top: '#6d874b', bottom: '#12382a', skin: SKIN[1], hair: '#2b211b', ar: [-.45, .12, -.3] });
  P.child = figure({ x: -1.55, z: 2.55, rot: Math.PI / 2 - .1, s: .66, top: '#e04b3f', bottom: '#fffdf2', skin: SKIN[0], hair: '#c98a4b', short: true, skirt: true, ar: [-1.2, .08, -.2] });

  var dog = new T.Group(); scene.add(dog);
  (function () {
    var furM = mat('#d6aa78', { r: .9 }), darkM = mat('#7a5132', { r: .9 });
    function d(geo, m, x, y, z) { var me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; dog.add(me); return me; }
    d(new T.BoxGeometry(.17, .16, .4), furM, 0, .27, 0);
    // the head hangs on a neck pivot so it can turn, nod and look up (see the dog animation in the loop)
    var hd = new T.Group(); hd.position.set(0, .36, .18); dog.add(hd); dog.head = hd;
    function h(geo, m, x, y, z) { var me = new T.Mesh(geo, m); me.position.set(x, y - .36, z - .18); me.castShadow = true; hd.add(me); return me; }
    h(new T.BoxGeometry(.16, .16, .17), furM, 0, .39, .25);
    h(new T.BoxGeometry(.09, .08, .1), furM, 0, .35, .36);
    h(new T.BoxGeometry(.04, .035, .03), mat('#12382a'), 0, .38, .415);
    dog.ears = [-.07, .07].map(function (x) { var e = h(new T.BoxGeometry(.045, .1, .06), darkM, x, .45, .21); e.rotation.z = x > 0 ? -.35 : .35; e.userData.z0 = e.rotation.z; return e; });
    [[-.055, .14], [.055, .14], [-.055, -.14], [.055, -.14]].forEach(function (p) { d(new T.CylinderGeometry(.03, .028, .2, 6), furM, p[0], .1, p[1]); });
    d(new T.BoxGeometry(.18, .03, .03), mat('#e04b3f'), 0, .37, .17);
    dog.tail = d(new T.CylinderGeometry(.022, .012, .18, 6), furM, 0, .37, -.24); dog.tail.rotation.x = -.7;
  })();
  dog.position.set(-.95, 0, 2.55); dog.rotation.y = -Math.PI / 2 + .25;

  // laundry under the neighbours' windows
  var cloth = [];
  function laundry(x0, x1, y, z, pal) {
    var rodM = mat('#4a5f55', { r: .5, m: .4 });
    [x0, x1].forEach(function (x) { mesh(new T.BoxGeometry(.03, .03, .42), rodM, x, y, z + .21); });
    [.16, .34].forEach(function (dz, li) {
      mesh(new T.CylinderGeometry(.008, .008, x1 - x0, 4), rodM, (x0 + x1) / 2, y, z + dz).rotation.z = Math.PI / 2;
      var cols = pal ? pal[li] : li ? ['#3a5683', '#fffdf2', '#e04b3f'] : ['#f7e89c', '#7ea357', '#fffdf2', '#3a5683'];
      var x = x0 + .08;
      cols.forEach(function (c, i) {
        var w = .16 + ((i * 7 + li * 3) % 3) * .05, h = .2 + ((i * 5 + li) % 3) * .06;
        if (x + w > x1 - .04) return;
        var geo = new T.BoxGeometry(w, h, .015); geo.translate(0, -h / 2, 0);
        var m = mesh(geo, mat(c, { r: .95, side: T.DoubleSide }), x + w / 2, y, z + dz);
        cloth.push(m); x += w + .05;
      });
    });
  }
  PARENT = cafeBefore;
  laundry(1.25, 2.2, 3.62, -3.5);
  laundry(-.05, .95, 3.38, -3.5);
  // After: same lines, mixed colours. Each line fits three pieces and the two lines hang one in front of the other,
  // so no colour repeats next to itself along a line or across the two lines. No white on the cream wall, no yellow on the yellow one
  // red is the lady in blue's strongest piece and blue is the lady in red's strongest piece, so each stands out from her own clothes
  PARENT = cafeAfter;
  laundry(1.25, 2.2, 3.62, -3.5, [['#3a5683', '#fffdf2', '#7ea357'], ['#e04b3f', '#3a5683', '#fffdf2']]);
  laundry(-.05, .95, 3.38, -3.5, [['#e04b3f', '#efd97a', '#7ea357'], ['#3a5683', '#e04b3f', '#efd97a']]);
  // one more line between the windows of the blue-tiled house, warm colours that read on white and blue
  PARENT = null;
  laundry(-3.95, -2.95, 4.62, -3.5, [['#e04b3f', '#efd97a', '#7ea357'], ['#efd97a', '#d98a3a', '#e04b3f']]);
  (function () {
    if (ironG.length) { var ir = new T.Mesh(mergeGeometries(ironG), ironM); ir.castShadow = true; ir.receiveShadow = true; scene.add(ir); onlyNew.push(ir); }
    var rl = new T.Mesh(mergeGeometries(railG), railM); rl.receiveShadow = true; scene.add(rl); onlyNew.push(rl); aoHide.push(rl);
  })();
  // rain cloud for the window scene
  var cloud = new T.Group(); scene.add(cloud);
  var cloudM = mat('#dfe4dc', { r: 1, flat: true });
  [[0, 0, 0, .85], [.8, -.15, .1, .65], [-.8, -.2, 0, .6], [.3, .35, -.1, .6], [-.35, .25, .15, .55]].forEach(function (c) { var m = new T.Mesh(new T.IcosahedronGeometry(c[3], 1), cloudM); m.position.set(c[0], c[1], c[2]); m.castShadow = true; cloud.add(m); });
  cloud.position.set(.4, 8.6, -5.2); cloud.scale.setScalar(.001);
  var drops = [];
  for (var di = 0; di < 9; di++) { var dm = new T.Mesh(new T.CylinderGeometry(.015, .015, .28, 4), mat('#3a5683', { r: .3 })); dm.position.set(-.9 + di * .23, 0, (di % 3) * .2 - .2); cloud.add(dm); drops.push(dm); }

  // ---------- tram ----------
  var tramGlass = [];
  var tramSide = tex(512, 230, function (g, w, h) {
    g.fillStyle = '#f7e89c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fffdf2'; g.fillRect(0, 22, w, 92);
    g.fillStyle = 'rgba(18,56,42,.25)'; g.fillRect(0, 112, w, 3);
    var people = ['#e04b3f', '#3a5683', '#6d874b', '#efd97a', '#fffdf2', '#7ea357', '#e04b3f'], skins = ['#f2d4b6', '#b97f57', '#e0b48e', '#8a5a3c'];
    for (var i = 0; i < 7; i++) {
      var x = 18 + i * 70; var gg = g.createLinearGradient(x, 32, x + 52, 104); gg.addColorStop(0, '#3b6a54'); gg.addColorStop(1, '#12382a');
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, 32, 54, 72, 8) : g.rect(x, 32, 54, 72); g.fillStyle = gg; g.fill(); g.clip();
      for (var k = 0; k < (i % 3 === 1 ? 1 : 2); k++) {
        var px = x + (k ? 38 : 16) + (i % 2) * 3, py = 72 + ((i + k) % 2) * 6;
        g.fillStyle = people[(i + k * 3) % 7]; g.beginPath(); g.ellipse(px, py + 30, 17, 22, 0, 0, 7); g.fill();
        g.fillStyle = skins[(i + k) % 4]; g.beginPath(); g.arc(px, py, 10, 0, 7); g.fill();
        g.fillStyle = '#2b211b'; g.beginPath(); g.arc(px, py - 3, 10, Math.PI, 0); g.fill();
      }
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 6, 36, 7, 64);
      tramGlass.push([x + 2, 34, 50, 68]);
    }
    g.fillStyle = '#fffdf2'; g.fillRect(36, 138, 210, 44); g.fillStyle = '#870903'; g.font = '600 22px Unbounded, sans-serif'; g.textBaseline = 'middle'; g.fillText('elétrico 28', 48, 161);
    g.fillStyle = '#6d874b'; g.fillRect(300, 130, 64, 100);
    g.fillStyle = '#1a4734'; g.font = '500 34px Unbounded, sans-serif'; g.fillText('28', 430, 172);
    g.fillStyle = '#1a4734'; g.fillRect(0, h - 22, w, 22);
  });
  var tramEnd = tex(160, 230, function (g, w, h) {
    g.fillStyle = '#f7e89c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#12382a'; g.fillRect(18, 6, w - 36, 22); g.fillStyle = '#f7e89c'; g.font = '600 13px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('28  CHIADO', w / 2, 17.5);
    var gg = g.createLinearGradient(0, 34, 0, 120); gg.addColorStop(0, '#3b6a54'); gg.addColorStop(1, '#12382a'); g.fillStyle = gg; g.fillRect(16, 34, w - 32, 82);
    g.fillStyle = '#4a5f55'; g.beginPath(); g.ellipse(w / 2, 118, 22, 26, 0, 0, 7); g.fill(); g.fillStyle = '#e0b48e'; g.beginPath(); g.arc(w / 2, 86, 12, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.24)'; g.beginPath(); g.moveTo(24, 110); g.lineTo(70, 38); g.lineTo(90, 38); g.lineTo(44, 110); g.fill();
    g.fillStyle = '#f7e89c'; g.fillRect(16, 116, w - 32, 4);
    g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(w / 2, 170, 11, 0, 7); g.fill();
    g.fillStyle = '#1a4734'; g.fillRect(0, h - 22, w, 22);
  });
  var tram = new T.Group(); scene.add(tram);
  // lacquered paint and glossy glass on the tram in the new look
  var sideM = variant(texMat(tramSide, { r: .5 }), { roughness: 1, roughnessMap: roughTex(512, 230, tramGlass, 'rgb(96,96,96)') });
  var endM = variant(texMat(tramEnd, { r: .5 }), { roughness: 1, roughnessMap: roughTex(160, 230, [[16, 34, 128, 82]], 'rgb(96,96,96)') });
  var body = new T.Mesh(new T.BoxGeometry(3.9, 1.75, 1.5), [endM, endM, mat('#fffdf2', { r: .6 }), mat('#12382a'), sideM, sideM]);
  body.position.y = 1.08; body.castShadow = true; body.receiveShadow = true; tram.add(body); bevel(body, .07);
  var roof = new T.Mesh(new T.BoxGeometry(3.4, .2, 1.24), mat('#fffdf2', { r: .6 })); roof.position.y = 2.05; roof.castShadow = true; tram.add(roof); bevel(roof, .05);
  var skirt = new T.Mesh(new T.BoxGeometry(3.7, .3, 1.36), mat('#12382a')); skirt.position.y = .2; tram.add(skirt); bevel(skirt, .05);
  var trolley = new T.Mesh(new T.CylinderGeometry(.03, .03, 1.9, 6), poleM); trolley.position.set(-.5, 2.85, 0); trolley.rotation.z = .9; tram.add(trolley);
  var headL = new T.Mesh(new T.SphereGeometry(.09, 10, 10), variant(mat('#fffdf2', { em: '#fff6d6', ei: .8 }), { emissiveIntensity: 2.6 })); headL.position.set(1.96, .62, 0); tram.add(headL);
  [body, roof, skirt, trolley, headL].forEach(function (o) { onlyCur.push(o); });

  // ---------- new look: a Lisbon "Remodelado" tram ----------
  // One plan shape (straight sides, rounded ends) extruded in bands: oxide underframe, yellow lower body,
  // white band up to a dark grey roof. Doors, windows and lettering are painted on two side planes (camera side
  // detailed, far side windows only), so the model stays around 35 small meshes with shared materials.
  var tramNew = new T.Group(); tram.add(tramNew); onlyNew.push(tramNew);
  var trolleyPivot = null, tPole = null, tShoe = null, sPole = null;
  var WIRE_Y = 3.75, POLE_REACH = 1.55, _pv = new T.Vector3(), _pt = new T.Vector3(), _UP = new T.Vector3(0, 1, 0);
  // aim the trolley pole from its roof base to the wire, a little behind the tram along the path. At the ends of the
  // run the target slides from behind to the new "behind", so the pole swings over like a conductor turning it.
  function aimPole(sTram, d, dt) {
    if (!tPole || !tramNew.visible) return;
    var want = Math.max(WA, Math.min(WB, sTram - d * POLE_REACH));
    sPole = sPole == null ? want : sPole + (want - sPole) * Math.min(1, dt * 2.5);
    var wq = at(sPole);
    tram.updateMatrixWorld(); trolleyPivot.getWorldPosition(_pv); _pv.y += .07;
    _pt.set(wq.x, WIRE_Y - .045, wq.z);
    var dv = _pt.clone().sub(_pv), len = dv.length();
    tPole.position.copy(_pv).addScaledVector(dv, .5); tPole.quaternion.setFromUnitVectors(_UP, dv.multiplyScalar(1 / len)); tPole.scale.set(1, len, 1);
    tShoe.position.copy(_pt); tShoe.rotation.set(0, wq.a, 0);
  }
  (function () {
    var yellowM = mat('#f2cd58', { r: .34 }), whiteM = mat('#fbf7ea', { r: .4 }), roofM2 = mat('#41474a', { r: .74 }),
      gearM = mat('#2b3033', { r: .6, m: .35 }), oxideM = mat('#4d2a20', { r: .7 }), metalM = mat('#2b3033', { r: .45, m: .5 });
    function plan(i) { var a = 1.7 - .8 * i, w = .71 - i, c = 2.2 - 2 * i, s = new T.Shape(); s.moveTo(-a, -w); s.lineTo(a, -w); s.quadraticCurveTo(c, 0, a, w); s.lineTo(-a, w); s.quadraticCurveTo(-c, 0, -a, -w); return s; }
    function add(o, shadow) { o.castShadow = shadow !== false; o.receiveShadow = true; tramNew.add(o); return o; }
    function box(w, h, d, m, x, y, z) { var o = add(new T.Mesh(new T.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); return o; }
    function slab(i, y0, y1, m, bev) {
      bev = bev || 0;
      var g = new T.ExtrudeGeometry(plan(i + bev), { depth: Math.max(.002, y1 - y0 - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 12 });
      g.rotateX(-Math.PI / 2); g.translate(0, y0 + bev, 0);
      return add(new T.Mesh(g, m));
    }
    slab(.07, .22, .44, oxideM);             // underframe
    slab(-.012, .42, .5, oxideM, .012);      // skirt rail
    slab(0, .49, 1.09, yellowM, .016);       // yellow lower body
    slab(0, 1.08, 1.86, whiteM);             // white band, windows to roof
    slab(-.035, 1.85, 2.0, roofM2, .065);    // dark roof, rounded overhang
    slab(.22, 1.99, 2.04, roofM2, .02);      // gentle arch of the roof

    // ---- painted side: x maps to canvas at 310 px per unit from x = -1.65; doors at both ends, six arched windows ----
    var PXU = 310.3, X0 = -1.65;
    function cx(x) { return (x - X0) * PXU; }
    function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
    function arched(g, x, y, w, h, rise) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + rise); g.quadraticCurveTo(x + w / 2, y - rise, x + w, y + rise); g.lineTo(x + w, y + h); g.closePath(); }
    function glassFill(g, x, y, w, h) { var gg = g.createLinearGradient(x, y, x + w * .8, y + h); gg.addColorStop(0, '#3e6355'); gg.addColorStop(.55, '#1f3a30'); gg.addColorStop(1, '#152c24'); g.fillStyle = gg; g.fillRect(x, y, w, h); }
    function shine(g, x, y, w, h) { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x + w * .12, y + h); g.lineTo(x + w * .55, y); g.lineTo(x + w * .78, y); g.lineTo(x + w * .35, y + h); g.fill(); }
    var people = ['#e04b3f', '#3a5683', '#6d874b', '#efd97a', '#fffdf2', '#7ea357'], skins = ['#f2d4b6', '#b97f57', '#e0b48e', '#8a5a3c'];
    var DOORS = [[-1.62, -1.1], [1.1, 1.62]], YEL = '#f2cd58', FRAME = '#5b3420';
    // upper plane: y 1.84 (top) .. 1.08 (bottom) -> 236 px
    function upper(detail) {
      var glass = [], paint = [];
      var t = tex(1024, 236, function (g, w, h) {
        var top = 46, bot = 218;
        // six arched windows with brown frames and amber transoms
        var x0 = cx(-1.0), x1 = cx(1.0), n = 6, pil = 20, ww = (x1 - x0 - pil * (n - 1)) / n;
        for (var i = 0; i < n; i++) {
          var x = x0 + i * (ww + pil);
          g.fillStyle = FRAME; arched(g, x - 4, top - 4, ww + 8, bot - top + 8, 8); g.fill();
          g.save(); arched(g, x, top, ww, bot - top, 7); g.clip();
          glassFill(g, x, top, ww, bot - top);
          if (detail) for (var k = 0; k < (i % 3 === 1 ? 1 : 2); k++) {
            var px = x + (k ? ww * .72 : ww * .3), py = top + (bot - top) * .66 + ((i + k) % 2) * 5;
            g.fillStyle = people[(i + k * 2) % 6]; g.beginPath(); g.ellipse(px, py + 30, 18, 24, 0, 0, 7); g.fill();
            g.fillStyle = skins[(i + k) % 4]; g.beginPath(); g.arc(px, py, 11, 0, 7); g.fill();
            g.fillStyle = '#2b211b'; g.beginPath(); g.arc(px, py - 3, 11, Math.PI, 0); g.fill();
          }
          var tg = g.createLinearGradient(0, top, 0, top + 40); tg.addColorStop(0, 'rgba(150,96,44,.95)'); tg.addColorStop(1, 'rgba(120,74,34,.9)');
          g.fillStyle = tg; g.fillRect(x, top - 10, ww, 48);
          g.fillStyle = FRAME; g.fillRect(x, top + 38, ww, 5);
          shine(g, x, top, ww, bot - top);
          g.restore();
          glass.push([x, top - 10, ww, bot - top + 10]);
        }
        // doors: two leaves each, white above the waist like the rest of the body (yellow below, on the lower plane)
        if (detail) DOORS.forEach(function (d) {
          var dx0 = cx(d[0]) + 4, dx1 = cx(d[1]) - 4, lw = (dx1 - dx0) / 2;
          g.fillStyle = '#fbf7ea'; g.fillRect(dx0, 30, dx1 - dx0, h - 30);
          g.strokeStyle = 'rgba(70,46,14,.7)'; g.lineWidth = 3; g.strokeRect(dx0, 30, dx1 - dx0, h - 28); g.beginPath(); g.moveTo(dx0 + lw, 30); g.lineTo(dx0 + lw, h); g.stroke();
          for (var k = 0; k < 2; k++) {
            var lx = dx0 + k * lw + 12, ly = 48, lww = lw - 24, lh = h - 60;
            g.save(); rr(g, lx, ly, lww, lh, 14); g.clip(); glassFill(g, lx, ly, lww, lh); shine(g, lx, ly, lww, lh); g.restore();
            g.strokeStyle = FRAME; g.lineWidth = 3; rr(g, lx, ly, lww, lh, 14); g.stroke();
            glass.push([lx, ly, lww, lh]);
          }
          g.fillStyle = '#2b3033'; g.font = '600 15px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(d[0] > 0 ? 'ENTRADA' : 'SAÍDA', (dx0 + dx1) / 2, 16);
        });
        if (detail) { g.fillStyle = '#870903'; g.font = '600 15px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('545', cx(0), 24); }
      });
      t.userData.glass = glass; t.userData.paint = paint;
      return t;
    }
    function sideMat(t) {
      var rough = tex(1024, 236, function (g, w, h) { g.fillStyle = 'rgb(102,102,102)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(87,87,87)'; t.userData.paint.forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); }); g.fillStyle = 'rgb(34,34,34)'; t.userData.glass.forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); }); }, true);
      return new T.MeshStandardMaterial({ map: t, roughness: 1, roughnessMap: rough, alphaTest: .5 });
    }
    var upNear = sideMat(upper(true)), upFar = sideMat(upper(false));
    // lower plane: y 1.08 .. .5 -> 180 px. Door leaves continue down with low windows; lettering on the yellow.
    var lower = tex(1024, 180, function (g, w, h) {
      g.strokeStyle = 'rgba(150,104,18,.32)'; g.lineWidth = 3;
      [cx(-1.02), cx(-.33), cx(.36), cx(1.02)].forEach(function (x) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, h - 8); g.stroke(); });
      DOORS.forEach(function (d) {
        var dx0 = cx(d[0]) + 4, dx1 = cx(d[1]) - 4, lw = (dx1 - dx0) / 2;
        g.strokeStyle = 'rgba(70,46,14,.7)'; g.lineWidth = 3; g.strokeRect(dx0, -2, dx1 - dx0, h - 4); g.beginPath(); g.moveTo(dx0 + lw, 0); g.lineTo(dx0 + lw, h); g.stroke();
        for (var k = 0; k < 2; k++) { var lx = dx0 + k * lw + 14, ly = 14, lww = lw - 28, lh = h - 44; g.fillStyle = '#3a2418'; rr(g, lx, ly, lww, lh, 12); g.fill(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(lx + 6, ly + 6, 5, lh - 12); }
      });
      g.fillStyle = '#870903'; g.font = '600 54px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('elétrico 28', cx(0), 96);
    });
    var lowM = new T.MeshStandardMaterial({ map: lower, roughness: .34, alphaTest: .5 });
    function sidePlane(m, y, h, z, flip) { var p = new T.Mesh(new T.PlaneGeometry(3.3, h), m); p.position.set(0, y, z); if (flip) p.rotation.y = Math.PI; return add(p, false); }
    sidePlane(upNear, 1.46, .76, .714); sidePlane(upFar, 1.46, .76, -.714, true);
    sidePlane(lowM, .79, .58, .716);
    // steps under the doors (camera side)
    DOORS.forEach(function (d) { box(.5, .05, .17, oxideM, (d[0] + d[1]) / 2, .3, .8); });

    // ---- rounded ends: three framed panes, lamps low on the dash, a destination box on the roof ----
    function endTex(driver) {
      return tex(128, 176, function (g, w, h) {
        g.fillStyle = FRAME; rr(g, 0, 0, w, h, 12); g.fill();
        g.save(); rr(g, 6, 6, w - 12, h - 12, 9); g.clip(); glassFill(g, 0, 0, w, h);
        if (driver) { g.fillStyle = '#4a5f55'; g.beginPath(); g.ellipse(w / 2, h * .92, 30, 36, 0, 0, 7); g.fill(); g.fillStyle = '#e0b48e'; g.beginPath(); g.arc(w / 2, h * .64, 15, 0, 7); g.fill(); g.fillStyle = '#4a5f55'; g.fillRect(w / 2 - 17, h * .64 - 20, 34, 9); }
        shine(g, 0, 0, w, h); g.restore();
      });
    }
    var endM = new T.MeshStandardMaterial({ map: endTex(false), roughness: .14, alphaTest: .5 }), drvM = new T.MeshStandardMaterial({ map: endTex(true), roughness: .14, alphaTest: .5 });
    var paneG = new T.PlaneGeometry(.4, .58);
    function onEnd(t, sg, off) {
      var u = 1 - t, px = u * u * 1.7 + 2 * u * t * 2.2 + t * t * 1.7, pz = -u * u * .71 + t * t * .71;
      var tx = 2 * u * .5 - 2 * t * .5, tz = 2 * u * .71 + 2 * t * .71, nl = Math.hypot(tx, tz), nx = sg * tz / nl, nz = -tx / nl;
      return { x: sg * px + nx * off, z: pz + nz * off, ry: Math.atan2(nx, nz) };
    }
    var headM = mat('#fffdf2', { em: '#fff2c4', ei: 2.6, r: .2 }), lampM2 = mat('#e0603f', { em: '#e0603f', ei: .9, r: .3 });
    // slatted grille slanting out under each end
    var grille = tex(128, 72, function (g, w, h) {
      g.fillStyle = '#4d2a20'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
      for (var x = 18; x < w - 10; x += 12) g.fillRect(x, 0, 5, h);
    });
    var grilleM = new T.MeshStandardMaterial({ map: grille, roughness: .7, alphaTest: .5, side: T.DoubleSide });
    var grilleG = new T.PlaneGeometry(.72, .36);
    [1, -1].forEach(function (sg) {
      var gp = new T.Group(); gp.position.set(sg * 1.9, .27, 0); gp.rotation.y = sg * Math.PI / 2; tramNew.add(gp);
      var gr = new T.Mesh(grilleG, grilleM); gr.rotation.x = -.18; gr.castShadow = true; gp.add(gr);
      [.17, .5, .83].forEach(function (t, k) { var e = onEnd(t, sg, .008), p = add(new T.Mesh(paneG, k === 1 ? drvM : endM), false); p.position.set(e.x, 1.44, e.z); p.rotation.y = e.ry; });
      var hl = onEnd(.5, sg, .02); add(new T.Mesh(new T.SphereGeometry(.07, 12, 10), headM), false).position.set(hl.x, .66, hl.z);
      [.36, .64].forEach(function (t) { var e = onEnd(t, sg, .015); add(new T.Mesh(new T.SphereGeometry(.035, 8, 6), lampM2), false).position.set(e.x, .6, e.z); });
      var dest = tex(256, 64, function (g, w, h) { g.fillStyle = '#1f2426'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7e89c'; g.font = '600 26px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sg > 0 ? '28  CHIADO' : '28  PRAZERES', w / 2, h / 2 + 1); });
      var dm = new T.MeshStandardMaterial({ map: dest, roughness: .3, emissive: col('#f7e89c'), emissiveMap: dest, emissiveIntensity: .35 });
      var b = add(new T.Mesh(new T.BoxGeometry(.09, .17, .6), [dm, gearM, gearM, gearM, gearM, gearM]));
      b.position.set(sg * 1.74, 2.085, 0); if (sg < 0) b.rotation.y = Math.PI;
    });

    // ---- roof gear: resistor box, hatches, trolley rails ----
    box(.9, .09, .36, gearM, -.55, 2.08, .06);
    box(.2, .05, .2, gearM, .75, 2.065, -.26);
    box(.2, .05, .2, gearM, -1.25, 2.065, .24);
    [-.09, .09].forEach(function (z) { box(1.0, .03, .04, gearM, .3, 2.055, z); });
    // wheels (two axles) under the skirt
    [-1.05, 1.05].forEach(function (x) { var wh = add(new T.Mesh(new T.CylinderGeometry(.17, .17, 1.3, 16), metalM)); wh.rotation.x = Math.PI / 2; wh.position.set(x, .17, 0); });
    // trolley pole: trails behind the direction of travel and reaches the overhead wire
    trolleyPivot = new T.Group(); trolleyPivot.position.set(.3, 2.06, 0); tramNew.add(trolleyPivot);
    var tb = new T.Mesh(new T.CylinderGeometry(.07, .09, .07, 10), gearM); tb.position.y = .035; tb.castShadow = true; trolleyPivot.add(tb);
    // the pole and its shoe live in the scene, aimed every frame at the wire (see aimPole), so they stay on it through the curve
    tPole = new T.Mesh(new T.CylinderGeometry(.018, .028, 1, 6), gearM); tPole.castShadow = true; scene.add(tPole); onlyNew.push(tPole);
    tShoe = new T.Mesh(new T.BoxGeometry(.14, .05, .07), gearM); tShoe.castShadow = true; scene.add(tShoe); onlyNew.push(tShoe);
  })();

  // ---------- people scale (After): the speakers are the subject, so everyone grows ----------
  // standing people grow from their feet; seated people sink so they stay on their chairs; people at windows grow less
  var K_STAND = 1.38, K_LEAN = 1.2, K_DOG = 1.3;
  // After: the counter sits forward of the awning, so its waiter and customer step forward with it
  P.waiter.userData.alt = { x: -7.02, z: 1.74, r: .26, x0: P.waiter.position.x, z0: P.waiter.position.z, r0: P.waiter.rotation.y };
  var pad = new T.Mesh(new T.BoxGeometry(.12, .16, .016), mat('#fffdf2', { r: .6 })); pad.position.set(0, -.06, .05); pad.rotation.x = .5; pad.castShadow = true; P.waiter.armR.hand.add(pad);
  // After: the child, the dog and its owner step right and a touch up the street so the bench no longer covers them
  // (they also step left, to leave room for the tree behind the "Na rua" pair)
  var WALK = { x: .15 + PARK.x, z: -.75 + PARK.z }, dog0 = dog.position.clone();
  [P.owner, P.child].forEach(function (g) { g.userData.alt = { x: g.position.x + WALK.x, z: g.position.z + WALK.z, r: g.rotation.y, x0: g.position.x, z0: g.position.z, r0: g.rotation.y }; });
  // the Before figure and its After replacement; the conversations point at whichever is showing
  var SWAP = [[P.cust, P.custA], [P.phone, P.phoneA]];
  function scalePeople(on) {
    Object.keys(P).forEach(function (k) {
      var u = P[k].userData, K = on ? (u.lean ? K_LEAN : K_STAND) : 1;
      u.s = u.s0 * K;
      u.baseY = u.y0 + (u.seated ? .5 * u.s0 * (1 - K) : 0);
      if (u.alt) { P[k].position.x = on ? u.alt.x : u.alt.x0; P[k].position.z = on ? u.alt.z : u.alt.z0; P[k].rotation.y = on ? u.alt.r : u.alt.r0; }
      P[k].position.y = u.baseY; P[k].scale.setScalar(u.s);
      if (P[k].feet) P[k].feet.forEach(function (m) { m.position.y = (m.userData.wy - u.baseY) / u.s; });
    });
    dog.scale.setScalar(on ? K_DOG : 1);
    if (typeof petOff === 'object' && petOff) { petOff.x = 0; petOff.z = 0; } // the child's petting step restarts from its new spot
    dog.position.set(dog0.x + (on ? WALK.x : 0), dog0.y, dog0.z + (on ? WALK.z : 0));
  }
  // leash from owner's hand to the dog's collar (one per scale, swapped with the switch)
  var leashM = mat('#e04b3f');
  function makeLeash() {
    scene.updateMatrixWorld(true);
    var a = P.owner.armR.hand.getWorldPosition(new T.Vector3()), b = dog.localToWorld(new T.Vector3(0, .37, .17));
    var mid = a.clone().lerp(b, .5); mid.y -= .18;
    var me = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 16, .01, 4, false), leashM); me.castShadow = true; scene.add(me); return me;
  }
  scalePeople(false); var leashBefore = makeLeash();
  scalePeople(true); var leashAfter = makeLeash();

  // ---------- conversations ----------
  var tramA = new T.Vector3(1.05, 2.3, 0), tramB = new T.Vector3(-.75, 2.3, 0);
  var M = [
    { where: 'Na pastelaria', en: 'At the pastry shop', push: .3, thru: true, audio: ['/audio/na-pastelaria.m4a?v=5'], note: 'Order with <b>queria</b> (I’d like), softer than <i>quero</i>. And in Lisbon, an espresso is <b>uma bica</b>.',
      lines: [{ who: P.cust, hl: ['Queria', 'uma bica'], pt: 'Queria uma bica e um pastel de nata.', tr: 'I’d like an espresso and a custard tart.' }, { who: P.waiter, pt: 'É pra já!', tr: 'Coming right up!' }] },
    { where: 'No elétrico', en: 'On the tram', audio: ['/audio/no-eletrico.m4a?v=4'], zoom: 5.9, note: 'To say yes, repeat the verb: <i>Vai sair?</i> <b>Vou, vou.</b> It sounds far more natural than a plain <i>sim</i>.',
      lines: [{ tram: tramA, pt: 'Vai sair na próxima?', tr: 'Are you getting off at the next one?' }, { tram: tramB, hl: ['Vou, vou'], pt: 'Vou, vou.', tr: 'Yes, yes.' }] },
    { where: 'À janela', en: 'At the window', audio: ['/audio/a-janela.m4a?v=5'], zoom: 4.3, note: '<b>Ó</b> is how you call out to someone, and <b>Ai</b> is the sigh that goes with every small drama.',
      lines: [{ who: P.viz1, hl: ['Ó'], pt: 'Ó vizinha, vem aí chuva!', tr: 'Hey neighbour, rain’s coming!' }, { who: P.viz2, hl: ['Ai'], pt: 'Ai, a minha roupa!', tr: 'Oh no, my washing!' }] },
    { where: 'Na rua', en: 'On the street', audio: ['/audio/na-rua.m4a?v=4'], note: '<b>É já ali</b> means “it’s just over there”. It might be two minutes away, or twenty minutes uphill.',
      lines: [{ who: P.tour, pt: 'Desculpe, o miradouro é longe?', tr: 'Excuse me, is the viewpoint far?' }, { who: P.local, hl: ['É já ali'], pt: 'Nada! É já ali.', tr: 'Not at all! It’s just over there.' }] },
    { where: 'Na esplanada', en: 'At the café terrace', audio: ['/audio/na-esplanada.m4a?v=4'], push: .3, note: 'Arguing over who pays is a ritual. <b>Deixa, esta é minha</b>: “leave it, I’ve got this one.”',
      lines: [{ who: P.fr1, hl: ['Deixa, esta é minha'], pt: 'Deixa, esta é minha.', tr: 'Leave it, this one’s on me.' }, { who: P.fr2, pt: 'Nem pensar! Pagaste da última vez.', tr: 'No way! You paid last time.' }] },
    { where: 'Ao telefone', en: 'On the phone', audio: ['/audio/ao-telefone.m4a?v=4'], zoom: 4.6, note: 'Answer the phone with <b>Estou?</b>, said <i>tou?</i>. It’s <b>a chegar</b>, not <i>chegando</i>. And no, he hasn’t left the café yet.',
      lines: [{ who: P.phone, hl: ['Tou?', 'a chegar'], pt: 'Tou? Sim, sim, tou quase a chegar!', tr: 'Hello? Yeah, yeah, I’m almost there!' }] },
    { where: 'No passeio', en: 'On the pavement', audio: ['/audio/no-passeio.m4a?v=4'], note: '<b>Fazer festinhas</b> means to pet. Little endings like <b>-inho</b> make everything sound softer.',
      lines: [{ who: P.child, hl: ['fazer festinhas'], pt: 'Posso fazer festinhas ao cão?', tr: 'Can I pet the dog?' }, { who: P.owner, hl: ['inho'], pt: 'Podes, podes. Ele é meiguinho.', tr: 'Sure, sure. He’s a softie.' }] }
  ];
  function swapFigures(on) {
    pad.visible = on;
    SWAP.forEach(function (p) { p[0].visible = !on; p[1].visible = on; });
    M.forEach(function (m) { m.lines.forEach(function (l) { SWAP.forEach(function (p) { if (l.who === p[0] || l.who === p[1]) l.who = on ? p[1] : p[0]; }); }); });
  }

  var says = document.getElementById('says');
  var bubbles = [0, 1].map(function (i) {
    var el = document.createElement('span'); el.className = 'say' + (i ? ' b' : '');
    el.innerHTML = '<span class="say-in"><b></b><span></span></span>'; says.appendChild(el);
    return { el: el, b: el.querySelector('b'), t: el.querySelector('.say-in > span'), w: 0, h: 0, line: null };
  });
  // leader lines (After): bubble tail -> speaker's head
  var SVGNS = 'http://www.w3.org/2000/svg', leadsSvg = document.createElementNS(SVGNS, 'svg'); leadsSvg.setAttribute('class', 'leads'); says.appendChild(leadsSvg);
  var leads = [0, 1].map(function () {
    var g = document.createElementNS(SVGNS, 'g'), ln = document.createElementNS(SVGNS, 'line'), dot = document.createElementNS(SVGNS, 'circle');
    dot.setAttribute('r', '2.75'); g.appendChild(ln); g.appendChild(dot); leadsSvg.appendChild(g); return { g: g, ln: ln, dot: dot };
  });
  // wraps the phrases the note explains in <mark> (After only)
  function marked(pt, hl) {
    var esc = function (x) { return x.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }, out = esc(pt);
    (hl || []).forEach(function (h) { var e = esc(h), i = out.indexOf(e); if (i >= 0) out = out.slice(0, i) + '<mark>' + e + '</mark>' + out.slice(i + e.length); });
    return out;
  }
  var ringM = new T.MeshBasicMaterial({ color: col('#e04b3f'), transparent: true, opacity: .5, depthWrite: false });
  var rings = [0, 1].map(function () { var r = new T.Mesh(new T.RingGeometry(.3, .38, 40), ringM); r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); return r; });

  var mNum = document.getElementById('mNum'), mWhere = document.getElementById('mWhere'), mWhereEn = document.getElementById('mWhereEn'), mNote = document.getElementById('mNote'), mSr = document.getElementById('mSr'), mTip = document.getElementById('mTip');
  var mDots = document.getElementById('mDots'), mPause = document.getElementById('mPause');
  var dots = M.map(function (m, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'm-dot'; b.setAttribute('aria-label', (i + 1) + ': ' + m.where); b.addEventListener('click', function () { go(i, true); }); mDots.appendChild(b); return b; });
  // timing per conversation (seconds from its start):
  //   ZOOM_IN   the camera starts pushing in
  //   START     each line appears, after most of the push
  //   HOLD      how long the view holds after the last line appears, by number of lines; then the camera pulls back
  //   BUBBLE_LAG the bubbles close this long after the pull-back starts
  //   OUT_TIME + PAUSE  the pull-back (~1.5s) and a rest on the whole street before the next conversation zooms in
  var cur = -1, mt = 0, applied = false, playing = !reduceM, ZOOM_IN = .25, START = [1.2, 2.6], HOLD = { 1: 4.2, 2: 4 }, BUBBLE_LAG = .75, OUT_TIME = 1.5, PAUSE = 1;
  function zoomOutAt(m) { var n = m.lines.length; return START[n - 1] + HOLD[n]; }
  function dur(m) { return zoomOutAt(m) + OUT_TIME + PAUSE - ZOOM_IN; }
  function talking(m, i) { return mt > START[i] && (!playing || mt < zoomOutAt(m) + BUBBLE_LAG); }
  function go(i, user) {
    cur = (i + M.length) % M.length; mt = 0; applied = false;
    bubbles.forEach(function (b) { b.el.classList.remove('on'); });
    var m = M[cur];
    dots.forEach(function (d, k) { if (k === cur) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); d.style.removeProperty('--p'); });
    mNote.classList.add('out'); mTip.hidden = true; if (typeof stopVoice === 'function') stopVoice(); if (M[cur].audio && typeof voicesOf === 'function') voicesOf(M[cur]);
    setTimeout(function () { mNum.textContent = (cur + 1) + '/' + M.length; mWhere.textContent = m.where; mWhereEn.textContent = m.en; mNote.innerHTML = m.note; mNote.classList.remove('out'); }, user ? 120 : 260);
    if (user) mSr.textContent = m.where + '. ' + m.lines.map(function (l) { return l.pt + ' (' + l.tr + ')'; }).join(' ') + ' ' + m.note.replace(/<[^>]+>/g, '');
  }
  function apply() {
    var m = M[cur];
    bubbles.forEach(function (b, i) {
      var l = m.lines[i]; b.line = l || null; if (!l) return;
      if (CLEAR) b.b.innerHTML = marked(l.pt, l.hl); else b.b.textContent = l.pt;
      b.t.textContent = l.tr; b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
    });
    applied = true;
  }
  function setPlaying(p) { playing = p; mPause.setAttribute('aria-pressed', p ? 'false' : 'true'); mPause.setAttribute('aria-label', p ? 'Pause conversations' : 'Play conversations'); }
  setPlaying(playing);
  document.getElementById('mPrev').addEventListener('click', function () { go(cur - 1, true); });
  document.getElementById('mNext').addEventListener('click', function () { go(cur + 1, true); });
  mPause.addEventListener('click', function () { setPlaying(!playing); });
  // Ouvir: plays Inês's recordings of the current conversation, one line after the other. The conversation stays on
  // screen while they play. Conversations without recordings yet show a short note instead.
  var mListen = document.getElementById('mListen'), listening = false, voice = null;
  function stopVoice() { if (voice) { voice.onended = null; voice.pause(); voice = null; } listening = false; mListen.classList.remove('is-on'); mListen.setAttribute('aria-pressed', 'false'); }
  // one file per conversation: both lines trimmed to the speech and joined with a short natural pause (originals in
  // assets-src/audio-original), so the reply's timing never depends on how busy the page is. Loaded when the conversation shows.
  function voicesOf(m) { if (!m._voices) m._voices = m.audio.map(function (u) { var a = new Audio(u); a.preload = 'auto'; return a; }); return m._voices; }
  function playLine(list, k) {
    if (k >= list.length) { stopVoice(); mt = Math.min(mt, dur(M[cur]) - 1.5); return; }
    voice = list[k]; voice.currentTime = 0; voice.onended = function () { setTimeout(function () { if (listening) playLine(list, k + 1); }, 120); };
    voice.play().catch(function () { stopVoice(); });
  }
  mListen.addEventListener('click', function () {
    var m = M[cur];
    if (!m.audio) { mTip.hidden = !mTip.hidden; return; }
    if (listening) { stopVoice(); return; }
    listening = true; mListen.classList.add('is-on'); mListen.setAttribute('aria-pressed', 'true'); playLine(voicesOf(m), 0);
  });
  // on page load, rest on the whole street for a second before the first conversation zooms in
  var INTRO = 1;
  go(0); mt = -INTRO;

  function anchor(l, out) {
    if (l.tram) return tram.localToWorld(out.copy(l.tram));
    var g = l.who; return out.set(g.position.x, g.position.y + g.userData.headY * g.userData.s + .02, g.position.z);
  }

  // ---------- render pipeline ----------
  // beauty (MSAA, linear HDR) -> [new: AO + bloom] -> [focus: tilt-shift blur] -> output (tone map, grade, grain, edge fade)
  var HF = { type: T.HalfFloatType };
  var rtBeauty = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: pr > prNative ? 2 : 4 }); // 2x drawing already smooths edges, so 2 MSAA samples are enough there
  var rtAO = new T.WebGLRenderTarget(2, 2);
  var rtB = new T.WebGLRenderTarget(2, 2, HF), rtC = new T.WebGLRenderTarget(2, 2, HF), rtD = new T.WebGLRenderTarget(2, 2, HF);
  var rtQ1 = new T.WebGLRenderTarget(2, 2, HF), rtQ2 = new T.WebGLRenderTarget(2, 2, HF);
  var white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  var VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
  function fx(frag, uniforms, opts) { return new T.ShaderMaterial(Object.assign({ uniforms: uniforms, vertexShader: VS, fragmentShader: frag, blending: T.NoBlending, depthTest: false, depthWrite: false, toneMapped: false }, opts || {})); }
  var fsq = new FullScreenQuad(null);
  function pass(m, target) { fsq.material = m; renderer.setRenderTarget(target); fsq.render(renderer); }

  // tilt-shift ("miniature focus"): blur grows outside an ellipse around the speakers
  var tiltSrc = [
    'uniform sampler2D tDiffuse; uniform vec2 uRes, uDir, uC, uE; uniform float uMax, uAmt; varying vec2 vUv;',
    'void main() {',
    '  vec2 p = vUv * uRes; vec2 q = ( p - uC ) / uE; float d = length( vec2( q.x * .8, q.y * 1.15 ) );',
    '  float r = uMax * uAmt * smoothstep( .9, 2.4, d );',
    '  vec4 c = texture2D( tDiffuse, vUv );',
    '  if ( r > .4 ) { vec4 acc = vec4( 0. ); float ws = 0.;',
    '    for ( int i = -7; i <= 7; i ++ ) { float t = float( i ) / 7.; float w = exp( -t * t * 2.2 ); acc += texture2D( tDiffuse, vUv + uDir * t * r / uRes ) * w; ws += w; }',
    '    c = acc / ws; }',
    '  gl_FragColor = c;',
    '}'].join('\n');
  function tiltMat(dir) { return fx(tiltSrc, { tDiffuse: { value: null }, uRes: { value: new T.Vector2() }, uDir: { value: new T.Vector2(dir[0], dir[1]) }, uC: { value: new T.Vector2() }, uE: { value: new T.Vector2(1, 1) }, uMax: { value: 9 }, uAmt: { value: 0 } }); }
  var bH = tiltMat([1, 0]), bV = tiltMat([0, 1]);

  // bloom: only the brightest highlights (lamps, headlight, sun on white), at quarter resolution
  var bloomExtract = fx([
    'uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr, uKnee; varying vec2 vUv;',
    'void main() {',
    '  vec4 c = ( texture2D( tSrc, vUv + uTexel * vec2( -1., -1. ) ) + texture2D( tSrc, vUv + uTexel * vec2( 1., -1. ) ) + texture2D( tSrc, vUv + uTexel * vec2( -1., 1. ) ) + texture2D( tSrc, vUv + uTexel * vec2( 1., 1. ) ) ) * .25;',
    '  float l = max( c.r, max( c.g, c.b ) );',
    '  gl_FragColor = vec4( c.rgb * smoothstep( uThr, uThr + uKnee, l ), 1. );',
    '}'].join('\n'), { tSrc: { value: null }, uTexel: { value: new T.Vector2() }, uThr: { value: 1.25 }, uKnee: { value: .6 } });
  var gaussSrc = [
    'uniform sampler2D tSrc; uniform vec2 uStep; varying vec2 vUv;',
    'void main() {',
    '  vec3 c = texture2D( tSrc, vUv ).rgb * .2270;',
    '  c += ( texture2D( tSrc, vUv + uStep * 1.3846 ).rgb + texture2D( tSrc, vUv - uStep * 1.3846 ).rgb ) * .3162;',
    '  c += ( texture2D( tSrc, vUv + uStep * 3.2308 ).rgb + texture2D( tSrc, vUv - uStep * 3.2308 ).rgb ) * .0703;',
    '  gl_FragColor = vec4( c, 1. );',
    '}'].join('\n');
  var gauss = fx(gaussSrc, { tSrc: { value: null }, uStep: { value: new T.Vector2() } });

  // combine: AO (tinted toward the brand green) and bloom over the beauty pass
  var combine = fx([
    'uniform sampler2D tBeauty, tAO, tBloom; uniform float uBloom; varying vec2 vUv;',
    'void main() {',
    '  vec4 c = texture2D( tBeauty, vUv );',
    '  c.rgb *= texture2D( tAO, vUv ).rgb;',
    '  c.rgb += texture2D( tBloom, vUv ).rgb * uBloom * c.a;',
    '  gl_FragColor = c;',
    '}'].join('\n'), { tBeauty: { value: null }, tAO: { value: white }, tBloom: { value: null }, uBloom: { value: .22 } });

  // output: un-premultiply, tone map + sRGB (from the renderer), then grade, vignette, grain and the soft edge
  var output = fx([
    'uniform sampler2D tSrc; uniform float uGrade, uEdge, uEdge0, uSeed, uSpot; uniform vec2 uAspect, uRes, uC, uE; uniform vec3 uWash; varying vec2 vUv;',
    'float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }',
    'void main() {',
    '  vec4 c = texture2D( tSrc, vUv );',
    '  float a = clamp( c.a, 0., 1. );',
    '  gl_FragColor = vec4( c.rgb / max( a, 1e-4 ), 1. );',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '  vec3 o = gl_FragColor.rgb;',
    '  if ( uGrade > .5 ) {',
    '    float l = dot( o, vec3( .2126, .7152, .0722 ) );',
    '    o *= mix( vec3( .93, 1.015, .975 ), vec3( 1.02, 1.005, .965 ), smoothstep( .08, .9, l ) );',
    '    o = mix( o, o * o * ( 3. - 2. * o ), .12 );',
    '    vec2 q = ( vUv - .5 ) * uAspect; o *= 1. - .1 * smoothstep( .18, .6, dot( q, q ) );',
    '    o += ( hash( gl_FragCoord.xy + uSeed ) + hash( gl_FragCoord.yx - uSeed * 1.7 ) - 1. ) * .022;',
    '  }',
    // spotlight: everything outside an ellipse around the speakers fades toward a soft, desaturated wash
    '  if ( uSpot > .001 ) {',
    '    vec2 q = ( vUv * uRes - uC ) / uE; float d = length( vec2( q.x * .8, q.y * 1.15 ) );',
    '    float k = uSpot * smoothstep( .8, 1.75, d );',
    '    float l = dot( o, vec3( .2126, .7152, .0722 ) );',
    '    o = mix( o, mix( vec3( l ), uWash, .42 ), k * .62 );',
    '  }',
    '  if ( uEdge > .5 ) { vec2 e = abs( vUv * 2. - 1. ); float d = pow( pow( e.x, 5. ) + pow( e.y, 5. ), .2 ); a *= 1. - smoothstep( uEdge0, .995, d ); }',
    '  gl_FragColor = vec4( clamp( o, 0., 1. ) * a, a );',
    '}'].join('\n'), { tSrc: { value: null }, uGrade: { value: 0 }, uEdge: { value: 0 }, uEdge0: { value: .86 }, uSeed: { value: 0 }, uSpot: { value: 0 }, uAspect: { value: new T.Vector2(1, 1) },
      uRes: { value: new T.Vector2(1, 1) }, uC: { value: new T.Vector2() }, uE: { value: new T.Vector2(1, 1) }, uWash: { value: new T.Vector3(1, .992, .949) } }, { toneMapped: true });

  // ambient occlusion (N8AO), loaded on its own so the scene shows even if it fails
  var aoPass = null, aoOverride = new T.MeshBasicMaterial({ side: T.DoubleSide });
  import('n8ao').then(function (mod) {
    aoPass = new mod.N8AOPass(scene, cam, Math.max(2, rtB.width), Math.max(2, rtB.height));
    var c = aoPass.configuration;
    c.transparencyAware = false;
    c.gammaCorrection = false;
    c.renderMode = 1; // AO only, multiplied in our combine pass
    c.colorMultiply = false;
    c.color = new T.Color().setRGB(0x12 / 255, 0x38 / 255, 0x2a / 255);
    c.aoRadius = 1.1; c.distanceFalloff = .6; c.intensity = 3.4;
    c.halfRes = true; c.depthAwareUpsampling = true;
    c.aoSamples = 16; c.denoiseSamples = 8; c.denoiseRadius = 10;
  }).catch(function (e) { console.warn('Ambient occlusion unavailable:', e); });

  var h1 = document.getElementById('h1-3d'), avoid = null;
  function measureAvoid() {
    avoid = null; if (!h1) return;
    // measure the text itself: the big headline can run past its own column into the scene
    var rg = document.createRange(); rg.selectNodeContents(h1);
    var a = rg.getBoundingClientRect(), b = stage.getBoundingClientRect();
    if (a.right > b.left && a.bottom > b.top && a.top < b.bottom) avoid = { x: a.right - b.left + 12, y: a.bottom - b.top + 8 };
  }

  // ---------- camera ----------
  // AZ0: the camera's fixed turn away from a straight 45° view (negative = facing the street fronts more)
  var AZ0 = -.16;
  var base = new T.Vector3(.3, 2.3, -.4), target = base.clone(), focus = new T.Vector3(), az = AZ0, W = 1, H = 1;
  var zk = 1, push = 0, edgeCrop = 0;
  // After: the resting frame is fitted to the model itself, so nothing is cut. The model sits against the right edge
  // of the stage (the page's content edge) and any spare width goes to the left, towards the headline.
  var hull = null, fit = null, E0 = .62;
  function collectHull() {
    scene.updateMatrixWorld(true);
    var pts = [], v = new T.Vector3(), skip = [gShadow, cloud, tPole, tShoe].concat(rings);
    (function walk(o) {
      if (!o.visible || skip.indexOf(o) >= 0) return;
      if (o.isMesh && o.geometry && o.geometry.attributes.position) {
        var pa = o.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 1500));
        for (var i = 0; i < pa.count; i += step) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); }
      }
      o.children.forEach(walk);
    })(scene);
    hull = new Float32Array(pts);
  }
  function fitFrame() {
    fit = null; if (!hull) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sE = Math.sin(E0), cE = Math.cos(E0);
    // a little room for the idle sway, so the edges don't graze the fade
    [-.07, 0, .07].forEach(function (da) {
      var A = Math.PI / 4 + AZ0 + da, ca = Math.cos(A), sa = Math.sin(A);
      for (var i = 0; i < hull.length; i += 3) {
        var dx = hull[i] - base.x, dy = hull[i + 1] - base.y, dz = hull[i + 2] - base.z;
        var vx = dx * ca - dz * sa, vy = -sE * sa * dx + cE * dy - sE * ca * dz;
        if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
      }
    });
    var mL = .02, mR = .025, mT = .03, mB = .05;
    var u = Math.max((x1 - x0) / (W * (1 - mL - mR)), (y1 - y0) / (H * (1 - mT - mB))) * 1.06; // ~6% smaller than a tight fit
    var R = x1 + mR * W * u, T0 = y1 + (H * u - (y1 - y0)) * (mT / (mT + mB));
    fit = { l: R - W * u, r: R, t: T0, b: T0 - H * u, x1: x1 };
  }
  function frame() {
    if (CLEAR && fit) { cam.left = fit.l * zk; cam.right = fit.r * zk; cam.top = fit.t * zk; cam.bottom = fit.b * zk; cam.updateProjectionMatrix(); return; }
    var aspect = W / H, size = (W < 560 ? 12.4 : 11) * zk, off = -.5 * zk;
    cam.left = -size * aspect + off; cam.right = size * aspect + off; cam.top = size; cam.bottom = -size; cam.updateProjectionMatrix();
  }
  var fC = new T.Vector2(), fE = new T.Vector2(200, 160), fAmt = 0, fInit = false;
  function resize() {
    measureAvoid(); W = stage.clientWidth; H = stage.clientHeight;
    pr = pickPr(W, H); renderer.setPixelRatio(pr);
    var smp = pr > prNative ? 2 : 4; if (rtBeauty.samples !== smp) { rtBeauty.samples = smp; rtBeauty.dispose(); }
    renderer.setSize(W, H, false);
    var w = Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr));
    [rtBeauty, rtB, rtC, rtD].forEach(function (t) { t.setSize(w, h); });
    shadowU.uView.value.set(w, h);
    rtAO.setSize(w, h);
    rtQ1.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); rtQ2.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    if (aoPass) aoPass.setSize(w, h);
    var m = Math.max(W, H); output.uniforms.uAspect.value.set(W / m, H / m);
    fitFrame(); frame(); if (applied) apply();
    reserveNote();
  }
  // new cards: the note reserves exactly the height of the longest note at the current width (no empty band, no jump)
  function reserveNote() {
    if (CARD === 'current') { mNote.style.minHeight = ''; return; }
    var c = mNote.cloneNode(false); c.removeAttribute('id'); c.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;min-height:0;width:' + mNote.clientWidth + 'px';
    mNote.parentNode.appendChild(c); var mx = 0;
    M.forEach(function (m) { c.innerHTML = m.note; mx = Math.max(mx, c.offsetHeight); }); c.remove();
    mNote.style.minHeight = mx + 'px';
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { reserveNote(); });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
  resize();

  // ---------- look switching ----------
  function setLook(L) {
    LOOK = L; var NEW = L === 'new', S = LOOKS[L];
    hemi.color.set(S.sky); hemi.groundColor.set(S.ground); hemi.intensity = S.hemi;
    amb.color.set('#fff6d6'); amb.intensity = S.amb;
    sun.color.set(S.sun); sun.intensity = S.sunI; sun.position.set(S.sunPos[0], S.sunPos[1], S.sunPos[2]);
    if (sun.shadow.mapSize.x !== S.map) { sun.shadow.mapSize.set(S.map, S.map); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    scene.environment = NEW ? envTex : null; scene.environmentIntensity = S.env;
    renderer.toneMapping = S.tm; renderer.toneMappingExposure = S.exp;
    applyVariants(variants, NEW); applyVariants(greenVariants, NEW && BG === 'green');
    bevels.forEach(function (b) { b.o.geometry = NEW ? b.round : b.sharp; });
    onlyCur.forEach(function (o) { o.visible = !NEW; }); onlyNew.forEach(function (o) { o.visible = NEW; });
    scene.traverse(function (o) {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        if (!m.isMeshStandardMaterial) return;
        if (NEW) m.defines.USE_PCSS = ''; else delete m.defines.USE_PCSS;
        m.needsUpdate = true;
      });
    });
    output.uniforms.uGrade.value = NEW ? 1 : 0; output.uniforms.uEdge.value = NEW ? 1 : 0;
    var g = BG === 'green'; output.uniforms.uWash.value.set(g ? .102 : 1, g ? .278 : .992, g ? .204 : .949);
    stage.classList.toggle('look-new', NEW);
    document.querySelectorAll('[data-look]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.look === L)); });
    collectHull(); fitFrame(); frame();
    writeHash();
  }
  // Before / After of the clarity pass
  function setClear(on) {
    CLEAR = on; document.body.classList.toggle('clear', on);
    scalePeople(on); leashBefore.visible = !on; leashAfter.visible = on;
    wireBefore.visible = !on; wireAfter.visible = on; cafeBefore.visible = !on; cafeAfter.visible = on; swapFigures(on); kiosk.visible = !on;
    ringM.opacity = on ? .85 : .5;
    output.uniforms.uEdge0.value = on ? .95 : .86; shadowU.uFadeOn.value = on ? 1 : 0;
    document.querySelectorAll('[data-clear]').forEach(function (x) { x.setAttribute('aria-pressed', String((x.dataset.clear === 'after') === on)); });
    collectHull(); fitFrame(); frame(); if (applied) apply();
    writeHash();
  }
  document.querySelectorAll('[data-clear]').forEach(function (b) { b.addEventListener('click', function () { var on = b.dataset.clear === 'after'; if (on !== CLEAR) setClear(on); }); });
  document.querySelectorAll('[data-look]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.look !== LOOK) setLook(b.dataset.look); }); });
  function setBg(v) {
    BG = v; document.body.classList.toggle('bg-green', v === 'green');
    document.querySelectorAll('[data-bg]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.bg === v)); });
    setLook(LOOK); measureAvoid(); if (applied) apply();
  }
  document.querySelectorAll('[data-bg]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.bg !== BG) setBg(b.dataset.bg); }); });
  document.body.classList.toggle('bg-green', BG === 'green');
  document.querySelectorAll('[data-bg]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.bg === BG)); });
  document.querySelectorAll('[data-cam]').forEach(function (b) {
    b.setAttribute('aria-pressed', String(b.dataset.cam === MODE));
    b.addEventListener('click', function () { MODE = b.dataset.cam; document.querySelectorAll('[data-cam]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); writeHash(); go(cur, true); });
  });
  function setPalette(p) {
    PAL = p;
    palMats.forEach(function (x) {
      var t = x.set[p], rough = t.userData.rough || x.set.orig.userData.rough, glow = t.userData.glow || null;
      x.m.map = t; x.v.neu.roughnessMap = rough; if (LOOK === 'new') x.m.roughnessMap = rough;
      x.m.emissiveMap = glow; x.m.emissive.set(glow ? '#ffcf7a' : '#000000'); x.m.emissiveIntensity = glow ? .3 : 0;
      x.m.needsUpdate = true;
    });
    shopOrig.forEach(function (o) { o.visible = p === 'orig'; }); shopExtras.forEach(function (o) { o.visible = p !== 'orig'; });
    if (copingM && p !== 'orig') { copingM.color.set(STONE[p]); parapetM.color.set(STONE[p]).multiplyScalar(.93); }
    capMats.forEach(function (x) { x.m.color.set(x.c[p]); });
    calcadaM.map = calcadaT[p]; calcadaM.needsUpdate = true;
    if (laneM) { laneM.map = paralelosT[p]; laneM.needsUpdate = true; }
    tintRoofs(p);
    document.querySelectorAll('[data-pal]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.pal === p)); });
    writeHash();
  }
  document.querySelectorAll('[data-pal]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.pal !== PAL) setPalette(b.dataset.pal); }); });
  function setCard(c) {
    CARD = c; ['placa', 'legenda'].forEach(function (k) { document.body.classList.toggle('card-' + k, c === k); });
    document.querySelectorAll('[data-card]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.card === c)); });
    reserveNote(); writeHash();
  }
  document.querySelectorAll('[data-card]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.card !== CARD) setCard(b.dataset.card); }); });
  setLook(LOOK); setClear(CLEAR); setPalette(PAL); setCard(CARD);

  function render(focusOn) {
    var NEW = LOOK === 'new', w = rtBeauty.width, h = rtBeauty.height;
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(rtBeauty); renderer.clear(); renderer.render(scene, cam);
    var src = rtBeauty;
    if (NEW) {
      if (aoPass) {
        var rv = rings.map(function (r) { return r.visible; });
        scene.overrideMaterial = aoOverride; gShadow.visible = false; rings.forEach(function (r) { r.visible = false; });
        var hv = aoHide.map(function (o) { var v = o.visible; o.visible = false; return v; });
        aoPass.render(renderer, rtAO, null);
        scene.overrideMaterial = null; gShadow.visible = true; rings.forEach(function (r, i) { r.visible = rv[i]; });
        aoHide.forEach(function (o, i) { o.visible = hv[i]; });
      }
      bloomExtract.uniforms.tSrc.value = rtBeauty.texture; bloomExtract.uniforms.uTexel.value.set(1 / w, 1 / h); pass(bloomExtract, rtQ1);
      var qw = rtQ1.width, qh = rtQ1.height;
      [1, 2.4].forEach(function (k) {
        gauss.uniforms.tSrc.value = rtQ1.texture; gauss.uniforms.uStep.value.set(k / qw, 0); pass(gauss, rtQ2);
        gauss.uniforms.tSrc.value = rtQ2.texture; gauss.uniforms.uStep.value.set(0, k / qh); pass(gauss, rtQ1);
      });
      combine.uniforms.tBeauty.value = rtBeauty.texture; combine.uniforms.tAO.value = aoPass ? rtAO.texture : white; combine.uniforms.tBloom.value = rtQ1.texture;
      pass(combine, rtB); src = rtB;
    }
    if (focusOn) {
      [bH, bV].forEach(function (mm) { var u = mm.uniforms; u.uRes.value.set(w, h); u.uC.value.copy(fC); u.uE.value.copy(fE); u.uAmt.value = fAmt; u.uMax.value = 7 * pr; });
      bH.uniforms.tDiffuse.value = src.texture; pass(bH, rtC);
      bV.uniforms.tDiffuse.value = rtC.texture; pass(bV, rtD); src = rtD;
    }
    output.uniforms.tSrc.value = src.texture; output.uniforms.uSeed.value = (output.uniforms.uSeed.value + 17.31) % 1000;
    pass(output, null);
  }


  var visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0 }).observe(stage);
  var petK = 0, petOff = { x: 0, z: 0 };
  var DRIFT = (location.search.match(/[?&]drift=(slow|still|normal)/) || [])[1] || 'still', swayT = 0; // default 'still' chosen by Inês, Dec 22
  var first = true, s = WA + 4, dir = 1, last = 0, clock = 0, v = new T.Vector3(), v2 = new T.Vector3();
  function loop(ts) {
    requestAnimationFrame(loop);
    var raw = last ? (ts - last) / 1000 : 0, dt = Math.min(.05, raw); last = ts;
    if (!visible || document.hidden || stage.offsetParent === null) return;
    clock += dt; mt += dt;
    // supersampling check, on real time (not the capped dt): after a short warm-up, measure ~1.5 s of frames. Slower
    // than 40 fps steps the render scale down; slower than 20 fps goes straight back to the screen's own ratio
    if (pr > prNative && perf.checks < 4 && raw > 0 && raw < 5) {
      perf.w = (perf.w || 0) + raw;
      if (perf.w > 1) {
        perf.n++; perf.t += raw;
        if (perf.n >= 45 || perf.t > 1.5) {
          var avg = perf.t / perf.n;
          if (avg > 1 / 40) { prCap = avg > 1 / 20 ? prNative : Math.max(prNative, pr - .5); resize(); }
          perf.n = 0; perf.t = 0; perf.w = 0; perf.checks++;
        }
      }
    }
    var m = M[cur];
    if (!applied && mt > .3) apply();
    if (playing && !listening && mt > dur(m)) go(cur + 1);
    if (dots[cur]) dots[cur].style.setProperty('--p', Math.max(0, Math.min(1, mt / dur(m))).toFixed(3));

    if (!reduceM) {
      s += dir * dt * 1.25;
      // keep the run inside the wire so the trailing pole always has wire to hold (and the tram stays on the plinth)
      if (s > WB - 1.75) { s = WB - 1.75; dir = -1; } if (s < WA + 1.75) { s = WA + 1.75; dir = 1; }
      dog.tail.rotation.z = Math.sin(clock * (cur === 6 ? 18 : 11)) * .65;
      // the dog: looks around and sniffs while idle; in the dog conversation it lifts its head to the child, ears
      // twitching, and the child steps in and pats it (Inês, Dec 22: "make the dog more lively")
      petK += ((cur === 6 ? 1 : 0) - petK) * Math.min(1, dt * 3);
      var look = Math.sin(clock * 1.1) * .7 + Math.sin(clock * 2.9) * .12, sniff = Math.max(0, Math.sin(clock * 1.3)) * .45;
      // happy wiggle with the tail, and a little hop every few seconds
      var hopT = (clock % 3.4) / 3.4, hop = hopT < .12 ? Math.sin(hopT / .12 * Math.PI) * .07 : 0;
      dog.rotation.z = Math.sin(clock * 11) * .05; dog.position.y = dog0.y + hop * dog.scale.x;
      dog.head.rotation.y = look * (1 - petK) - .55 * petK;
      dog.head.rotation.x = sniff * (1 - petK) - (.32 + Math.sin(clock * 5) * .04) * petK;
      dog.ears.forEach(function (e, i) { e.rotation.z = e.userData.z0 + Math.sin(clock * (petK > .5 ? 9 : 2.3) + i) * (.08 + .1 * petK); });
      var ch = P.child, off = petOff;
      ch.position.x -= off.x; ch.position.z -= off.z;
      var tx = dog.position.x - ch.position.x, tz = dog.position.z - ch.position.z, tl = Math.hypot(tx, tz) || 1;
      off.x = tx / tl * .2 * petK * ch.scale.x / .66; off.z = tz / tl * .2 * petK * ch.scale.x / .66;
      ch.position.x += off.x; ch.position.z += off.z;
      ch.armR.p.rotation.x = -1.2 + petK * (.25 + Math.sin(clock * 6) * .22);
      ch.armL.p.rotation.x = -petK * (.5 + Math.sin(clock * 6 + 1.6) * .15);
      cloth.forEach(function (c, i) { c.rotation.x = Math.sin(clock * 1.6 + i) * .12 + (cur === 2 ? Math.sin(clock * 4 + i) * .12 : 0); });
    }
    // heading along the path is (cos a, -sin a) in x/z, which is a rotation of +a about y
    var q = at(s); tram.position.set(q.x, 0, q.z); tram.rotation.y = q.a;
    aimPole(s, dir, first ? 1 : dt);
    // the rain cloud leaves with the bubbles, not at the start of the next conversation
    var cs = cloud.scale.x + ((cur === 2 && (!playing || mt < zoomOutAt(m) + BUBBLE_LAG) ? 1 : .001) - cloud.scale.x) * .04; cloud.scale.setScalar(cs);
    cloud.position.x = .4 + Math.sin(clock * .3) * .3;
    drops.forEach(function (d, i) { d.position.y = -1 - ((clock * 2.2 + i * .37) % 1.6); d.visible = cs > .6; });

    // who is talking
    focus.set(0, 0, 0); var nf = 0;
    Object.keys(P).forEach(function (k) { var g = P[k]; g.position.y = g.userData.baseY; g.scale.setScalar(g.userData.s); });
    rings.forEach(function (r) { r.visible = false; });
    m.lines.forEach(function (l, i) {
      var t = mt - START[i];
      anchor(l, v); focus.add(v); nf++;
      if (talking(m, i) && l.who) {
        var talk = !CLEAR && t < 1.6 && !reduceM ? Math.abs(Math.sin(t * 11)) * .035 : 0;
        l.who.scale.set(l.who.userData.s, l.who.userData.s * (1 + talk), l.who.userData.s);
        if (l.who.userData.ground) { var r = rings[i]; r.visible = true; r.position.set(l.who.position.x, .025, l.who.position.z); var k = 1 + Math.min(1, t * 3) * .15 + Math.sin(clock * 3) * .04; r.scale.setScalar(k * l.who.userData.s); }
      }
    });
    if (nf) focus.multiplyScalar(1 / nf);

    // push-in: full street between conversations, ease in ~25% while one is playing
    var inConv = !REST && mt > ZOOM_IN && (!playing || mt < zoomOutAt(m));
    var kp = 1 - Math.exp(-dt * (inConv ? 1.1 : 1.6)); if (first) kp = 1;
    push += ((inConv ? 1 : 0) - push) * kp;
    var pe = push * push * (3 - 2 * push);
    zk = 1 - (CLEAR && m.push ? m.push : .22) * pe; frame();
    var co = 1 - (m.thru ? .78 * pe : 0); canopyMs.forEach(function (q) { q.opacity = co; q.depthWrite = co > .99; });
    var kt = first ? 1 : 1 - Math.exp(-dt * 2.2); first = false;
    var gx = base.x + (focus.x - base.x) * .45 * pe, gz = base.z + (focus.z - base.z) * .45 * pe, gy = base.y + ((.5 + focus.y * .62) - base.y) * .45 * pe;
    // After: the model's right edge stays pinned to the content edge while pushing in, so the zoom grows to the left
    if (CLEAR && fit) {
      var pa = Math.PI / 4 + az, pc = Math.cos(pa), ps = Math.sin(pa);
      var shift = (gx - base.x) * pc - (gz - base.z) * ps, over = fit.x1 * (1 - zk) - shift;
      if (over > 0) { gx += pc * over; gz -= ps * over; }
      // ...but a conversation on the left wins over the pin: the camera pans until the speakers sit at least ~42%
      // into the stage. The right side may crop a little then; it is in the spotlight's fade anyway.
      var fv = (focus.x - gx) * pc - (focus.z - gz) * ps, minX = (fit.l + (fit.r - fit.l) * .42) * zk, need = (minX - fv) * pe;
      if (need > 0) { gx -= pc * need; gz += ps * need; }
      // when that pan crops the right side, soften the edge fade again (crisp at rest, soft while cropped)
      edgeCrop += (Math.min(1, Math.max(0, need) / 1.2) - edgeCrop) * (first ? 1 : 1 - Math.exp(-dt * 2.2));
      output.uniforms.uEdge0.value = .95 - .09 * edgeCrop;
    }
    target.x += (gx - target.x) * kt; target.z += (gz - target.z) * kt; target.y += (gy - target.y) * kt;

    // fixed view, with only the slow idle sway around it (no pointer tilt)
    // idle drift. Preview options for Inês: ?drift=slow (half the swing, about half the speed) and ?drift=still
    // (the drift pauses while a conversation is on screen and only moves between conversations)
    swayT += dt * (DRIFT === 'slow' ? .45 : DRIFT === 'still' ? (applied ? 0 : 1) : 1);
    az += (AZ0 + (reduceM ? 0 : Math.sin(swayT * .12) * (DRIFT === 'slow' ? .035 : .06)) - az) * .05;
    var A = Math.PI / 4 + az, E = .62, D = 40;
    cam.position.set(target.x + Math.sin(A) * Math.cos(E) * D, target.y + Math.sin(E) * D, target.z + Math.cos(A) * Math.cos(E) * D);
    cam.lookAt(target); cam.updateMatrixWorld();
    var focusOn = false;
    if (MODE === 'focus' || CLEAR) {
      // focus ellipse around the speakers (head to feet), in render-target pixels
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      m.lines.forEach(function (l) {
        [0, 1].forEach(function (f) {
          anchor(l, v2); if (f) v2.y -= (l.tram ? 2.2 : l.who.userData.headY * l.who.userData.s + .1);
          v2.project(cam); var px = (v2.x + 1) / 2 * W * pr, py = (v2.y + 1) / 2 * H * pr;
          x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        });
      });
      var pad = 70 * pr, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ex = (x1 - x0) / 2 + pad, ey = (y1 - y0) / 2 + pad * .8;
      var kf = fInit ? 1 - Math.exp(-dt * 3) : 1; fInit = true;
      fC.x += (cx - fC.x) * kf; fC.y += (cy - fC.y) * kf; fE.x += (ex - fE.x) * kf; fE.y += (ey - fE.y) * kf;
      fAmt = pe; focusOn = MODE === 'focus' && fAmt > .002;
    }
    // spotlight on the speakers (After): uses the same ellipse as the focus blur
    var ou = output.uniforms; ou.uSpot.value = CLEAR ? pe : 0;
    if (CLEAR) { ou.uRes.value.set(rtBeauty.width, rtBeauty.height); ou.uC.value.copy(fC); ou.uE.value.copy(fE); }
    render(focusOn);


    // place bubbles
    var pos = [];
    bubbles.forEach(function (b, i) {
      var l = b.line; if (!applied || !l) { b.el.classList.remove('on'); leads[i].g.classList.remove('on'); return; }
      anchor(l, v2).project(cam);
      pos[i] = { ax: (v2.x + 1) / 2 * W, ay: (1 - v2.y) / 2 * H };
      var on = talking(m, i); b.el.classList.toggle('on', on); leads[i].g.classList.toggle('on', on);
    });
    if (!applied) return;
    var n = m.lines.length, side = [];
    if (n === 2) { side[0] = pos[0].ax > pos[1].ax ? 1 : -1; side[1] = -side[0]; } else side[0] = pos[0].ax > W / 2 ? -1 : 1;
    var box = [];
    for (var i = 0; i < n; i++) {
      var b = bubbles[i], p = pos[i], left = side[i] > 0 ? p.ax - 24 : p.ax - b.w + 24;
      box[i] = { left: left, top: p.ay - b.h - 11 };
    }
    var minL = W > 900 ? 40 : 6;
    function clampX(j) { var lo = (avoid && box[j].top < avoid.y) ? Math.max(minL, avoid.x) : minL; box[j].left = Math.max(lo, Math.min(W - bubbles[j].w - 6, box[j].left)); }
    clampX(0); if (n === 2) clampX(1);
    if (n === 2) {
      var L = side[0] < 0 ? 0 : 1, Rr = 1 - L;
      var ovX = function () { return (box[L].left + bubbles[L].w + 8) - box[Rr].left; };
      var ovY = function () { return Math.min(box[L].top + bubbles[L].h, box[Rr].top + bubbles[Rr].h) - Math.max(box[L].top, box[Rr].top) + 6; };
      if (ovX() > 0 && ovY() > 0) {
        var o = ovX(); box[L].left -= o / 2; box[Rr].left += o / 2; clampX(L); clampX(Rr);
        if (ovX() > 0) { box[Rr].left += ovX(); clampX(Rr); }
        if (ovX() > 0) { box[L].left -= ovX(); clampX(L); }
        if (ovX() > 0 && ovY() > 0) box[0].top = Math.min(box[0].top, box[1].top - bubbles[0].h - 8);
      }
      // reading order (After): the first line always reads first. Speaker on the left: its bubble is never lower.
      // Speaker on the right: its bubble sits clearly higher, so the eye starts there.
      if (CLEAR) {
        var lift = side[0] > 0 ? bubbles[0].h * .6 : 0;
        box[0].top = Math.min(box[0].top, box[1].top - lift);
        if (box[0].top < 4) box[0].top = 4;
        box[1].top = Math.max(box[1].top, box[0].top + lift);
      }
    }
    // keep each bubble at a fixed offset from its speaker once it is placed (the tram scene flipped between two
    // layouts every few frames as the tram moved). Re-place only on a new conversation, or if the two would overlap.
    var lk = [], q;
    function lockAll() { for (q = 0; q < n; q++) { bubbles[q].mid = cur; bubbles[q].off = { x: box[q].left - pos[q].ax, y: box[q].top - pos[q].ay }; } }
    if (bubbles[0].mid !== cur || !bubbles[0].off || (n === 2 && (bubbles[1].mid !== cur || !bubbles[1].off))) lockAll();
    function place() {
      for (q = 0; q < n; q++) lk[q] = { left: pos[q].ax + bubbles[q].off.x, top: pos[q].ay + bubbles[q].off.y };
      // keep them on screen by sliding the pair together, so the edge never pushes one bubble into the other
      var need = 0, room = 0;
      for (q = 0; q < n; q++) { need = Math.max(need, minL - lk[q].left); room = Math.min(room, (W - bubbles[q].w - 6) - lk[q].left); }
      var sh = need > 0 ? need : room;
      for (q = 0; q < n; q++) lk[q].left = Math.max(minL, Math.min(W - bubbles[q].w - 6, lk[q].left + sh));
    }
    place();
    // if the speakers really moved into each other, re-place once, and not again for a while (no back and forth)
    if (n === 2 && lk[0].left < lk[1].left + bubbles[1].w + 6 && lk[1].left < lk[0].left + bubbles[0].w + 6 &&
        lk[0].top < lk[1].top + bubbles[1].h + 4 && lk[1].top < lk[0].top + bubbles[0].h + 4 &&
        (bubbles[0].relockAt === undefined || clock - bubbles[0].relockAt > 2.5)) {
      bubbles[0].relockAt = clock; lockAll(); place();
    }
    for (var j = 0; j < n; j++) {
      var bb = bubbles[j], lft = lk[j].left, tp = Math.max(4, lk[j].top);
      // glide with the camera: a light low-pass filter and sub-pixel moves on a GPU layer (.say has will-change),
      // so the bubble never steps whole pixels while the street drifts behind it (phones showed both as a twitch)
      var shown = bb.el.classList.contains('on');
      if (!shown || bb.sx === undefined || Math.abs(lft - bb.sx) > 120 || Math.abs(tp - bb.sy) > 120) { bb.sx = lft; bb.sy = tp; }
      else { bb.sx += (lft - bb.sx) * .25; bb.sy += (tp - bb.sy) * .25; }
      lft = bb.sx; tp = bb.sy;
      var tx = Math.round(Math.max(18, Math.min(bb.w - 18, pos[j].ax - lft)));
      bb.el.style.transform = 'translate3d(' + lft.toFixed(2) + 'px,' + tp.toFixed(2) + 'px,0)';
      if (bb.tx !== tx) { bb.el.style.setProperty('--tx', tx + 'px'); bb.tx = tx; }
      if (CLEAR) {
        // leader: from the tip of the tail to just above the head
        var lx0 = lft + tx, ly0 = tp + bb.h + 7, hx = pos[j].ax, hy = pos[j].ay - 6, dx = hx - lx0, dy = hy - ly0, dl = Math.hypot(dx, dy), cut = dl > 8 ? (dl - 5) / dl : 0;
        var ld = leads[j];
        ld.ln.setAttribute('x1', lx0.toFixed(1)); ld.ln.setAttribute('y1', ly0.toFixed(1));
        ld.ln.setAttribute('x2', (lx0 + dx * cut).toFixed(1)); ld.ln.setAttribute('y2', (ly0 + dy * cut).toFixed(1));
        ld.dot.setAttribute('cx', hx.toFixed(1)); ld.dot.setAttribute('cy', hy.toFixed(1));
      }
    }
  }
  requestAnimationFrame(loop);
})();
}
