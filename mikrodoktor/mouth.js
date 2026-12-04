'use strict';
// Mikro-Doktor: buzia jako plac budowy — dziąsło (teren), ślina (jeziorko na języku; tu toną wypstrykane łobuzy), warga, policzki, tło „za buzią”,
// lampa dentysty jak słońce (tarcza na górze kadru + światło kierunkowe, które wędruje przez poziom).
// Teren: gumY(x, z) — wysokość dziąsła (bakterie chodzą po nim): pagórek pod każdym zębem; LANE_Z — „droga” przed zębami.
// wymaga: T, tex/mesh (lib/3d/shapes.js), rnd/rr, clamp; TY, TOOTH_P (teeth.js)
const SHORE = 3.4, LANE_Z = 5.2, ROAD_Z = 7.6, LAKE = { x0: -20, x1: 20, z0: 7.6 + SHORE, z1: 20 + SHORE, y: -1.05 };   // SHORE: szerokość drogi dla pojazdów (ROAD_Z) między pasem łobuzów (LANE_Z) a brzegiem śliny
const sstep = (a, b, v) => { const t = clamp((v - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };
function gumY(x, z) {
  // fale dziąsła: każdy ząb stoi na własnym pagórku, między zębami łagodne doliny; korona zaczyna się trochę nad grzbietem (widać korzeń)
  let h = 0; const A = TY - .4;
  for (const cx of TOOTH_X) { const e = Math.hypot((x - cx)/4.25, z/3.75), d = Math.max(0, e - .84); h = Math.max(h, A*Math.exp(-d*d/.13)); }
  h *= 1 - sstep(22, 27, Math.abs(x));
  h += .25*Math.sin(x*.65)*Math.exp(-(((z - 6.6 - SHORE)/1.2)**2));             // drobne fale przy brzegu śliny
  h -= 2.1*sstep(5.8 + SHORE, 8.4 + SHORE, z);                                         // spadek do jeziorka śliny (z przodu)
  h += 3.2*sstep(-5, -8.5, z) - 9*sstep(-9.5, -14.5, z);                // warga z tyłu (za nią widać gabinet i lampę)
  h += 7*sstep(26, 35, Math.abs(x));                                   // policzki po bokach
  return h;
}
// aksamit: miękka poświata na krawędziach (rim) dopisana do Phonga
function velvet(mat, rim) {
  mat.onBeforeCompile = sh => { sh.uniforms.rimCol = { value: new T.Color(rim) };
    const rimGl = 'float rimK = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.2); outgoingLight += rimCol*rimK*.5;\n';
    const at = sh.fragmentShader.includes('#include <envmap_fragment>') ? '#include <envmap_fragment>' : 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';      // Phong / Standard (r128)
    sh.fragmentShader = 'uniform vec3 rimCol;\n' + sh.fragmentShader.replace(at, rimGl + at); };
  return mat;
}
function buildMouth(scene, lite) {
  const W = { lamp: null };
  // tło za buzią: jasny gabinet (gradient na całym ekranie)
  scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff7e8'); gr.addColorStop(.45, '#ffe6d2'); gr.addColorStop(1, '#f6b4b4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new T.Fog(0xffe3d6, 70, 170);
  // dziąsło / język: jedna siatka z kolorami wierzchołków (różowe dziąsło, ciemniejszy język pod śliną, warga)
  const NX = lite ? 150 : 240, NZ = lite ? 80 : 120, gx0 = -46, gx1 = 46, gz0 = -15, gz1 = 26 + SHORE;
  const geo = new T.PlaneGeometry(gx1 - gx0, gz1 - gz0, NX, NZ); geo.rotateX(-PI/2); geo.translate((gx0 + gx1)/2, 0, (gz0 + gz1)/2);
  const p = geo.attributes.position, col = new Float32Array(p.count*3), cG = new T.Color(0xec8596), cT = new T.Color(0xd9607c), cL = new T.Color(0xe8798a), cC = new T.Color(0xf7b0b6), tmp = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = gumY(x, z) + (z > 9 + SHORE ? Math.sin(x*1.7)*Math.sin(z*1.3)*.08 : 0); p.setY(i, y);
    tmp.copy(cG).lerp(cT, sstep(7 + SHORE, 10 + SHORE, z)).lerp(cL, sstep(-6, -10, z)*.8).lerp(cC, sstep(25, 33, Math.abs(x))*.6);
    let ao = 1; for (const cx of TOOTH_X) { const e = Math.hypot((x - cx)/4.3, z/3.8) - .93; if (e > -.2) ao = Math.min(ao, 1 - .34*Math.exp(-e*e/.012)); }   /* cień w zagłębieniu u podstawy zęba */
    const n = ao*(.8 + .28*clamp(y + .2, 0, 1.8)/1.8)*(.97 + .03*Math.sin(x*3.1 + z*2.3)*Math.sin(z*4.7 - x*1.3));   /* grzbiety jaśniejsze, doliny głębsze */ col[i*3] = tmp.r*n; col[i*3 + 1] = tmp.g*n; col[i*3 + 2] = tmp.b*n; }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const bump = tex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,240,244' : '214,150,160'},${rr(.08, .22)})`; g.beginPath(); g.arc(rnd()*w, rnd()*h, rr(.8, 2.6), 0, TAU); g.fill(); } }, 22, 12);   // drobny „meszek”
  const gum = new T.Mesh(geo, velvet(lite ? new T.MeshPhongMaterial({ vertexColors: true, map: bump, shininess: 18, specular: 0x2a1a1e }) : new T.MeshStandardMaterial({ vertexColors: true, map: bump, roughness: .38, metalness: 0, envMapIntensity: .5 }), 0xffc4d0));   /* mokre dziąsło: gładkie, z odbiciem lampy */ gum.receiveShadow = true; scene.add(gum); W.gum = gum;
  // jeziorko śliny na języku: półprzezroczyste, błyszczące, z falami (wierzchołki ruszane w updateMouth)
  const lg = new T.PlaneGeometry(LAKE.x1 - LAKE.x0 + 30, LAKE.z1 - LAKE.z0 + 10, 40, 16); lg.rotateX(-PI/2); lg.translate((LAKE.x0 + LAKE.x1)/2, LAKE.y, (LAKE.z0 + LAKE.z1)/2 + 3);
  const lake = new T.Mesh(lg, lite ? new T.MeshPhongMaterial({ color: 0x58c6ee, emissive: 0x0c3a52, transparent: true, opacity: .74, shininess: 140, specular: 0xffffff, depthWrite: false }) : new T.MeshStandardMaterial({ color: 0x58c6ee, emissive: 0x0c3a52, transparent: true, opacity: .78, roughness: .06, metalness: 0, envMapIntensity: 1.1, depthWrite: false })); lake.renderOrder = 1; scene.add(lake); W.lake = lake;
  W.lakeBase = Float32Array.from(lg.attributes.position.array);
  // bąbelki śliny
  const bubM = new T.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: .55, shininess: 150, specular: 0xffffff }), bubG = new T.SphereGeometry(1, 12, 8);
  W.bubbles = []; for (let i = 0; i < 16; i++) { const b = new T.Mesh(bubG, bubM); const s = rr(.15, .5); b.scale.setScalar(s); b.position.set(rr(LAKE.x0, LAKE.x1), LAKE.y + s*.3, rr(LAKE.z0 + 1, LAKE.z1)); scene.add(b); W.bubbles.push(b); }
  // lampa dentysty: tarcza na górze kadru (ustawiana w updateMouth wg postępu poziomu), poświata
  const lamp = new T.Group(); lamp.scale.setScalar(1.5); scene.add(lamp); W.lamp = lamp;
  const housing = mesh(new T.CylinderGeometry(7, 8.5, 2.4, 40), new T.MeshBasicMaterial({ color: 0x9aa7ad, fog: false }), 0, 0, -.8, lamp); housing.rotation.x = PI/2;
  const faceT = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(.55, '#fff6c8'); r.addColorStop(1, '#ffd98a'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 7; i++) { const a = i/7*TAU, x = i ? 64 + Math.cos(a)*34 : 64, y = i ? 64 + Math.sin(a)*34 : 64; g.fillStyle = '#ffffff'; g.strokeStyle = '#e8c070'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill(); g.stroke(); } });
  const face = mesh(new T.CircleGeometry(6.2, 40), new T.MeshBasicMaterial({ map: faceT, fog: false }), 0, 0, .5, lamp);
  mesh(new T.RingGeometry(6.1, 8.4, 40), new T.MeshBasicMaterial({ color: 0x6f7d84, fog: false }), 0, 0, .55, lamp);
  mesh(new T.RingGeometry(8.2, 8.7, 40), new T.MeshBasicMaterial({ color: 0x4a565c, fog: false }), 0, 0, .56, lamp);
  mesh(new T.BoxGeometry(2, 30, 2), new T.MeshBasicMaterial({ color: 0x8a979d, fog: false }), 0, 19, -1.4, lamp);
  const glowT = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,252,230,1)'); r.addColorStop(.25, 'rgba(255,240,190,.6)'); r.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, opacity: .9 })); glow.scale.setScalar(44); glow.position.z = 1; lamp.add(glow); W.glow = glow; W.lampFace = face;
  // pachołki stawia game.js (CREW.cone)
  return W;
}
// Lampa-słońce: k = postęp poziomu 0..1 → tarcza przesuwa się po górze kadru z lewej na prawo, światło kierunkowe razem z nią
function updateMouth(W, dt, t, k, camera, sun, on) {
  const a = W.lake.geometry.attributes.position, b = W.lakeBase;
  for (let i = 0; i < a.count; i++) a.array[i*3 + 1] = b[i*3 + 1] + Math.sin(b[i*3]*.7 + t*1.6)*.05 + Math.sin(b[i*3 + 2]*.9 - t*1.2)*.05;
  a.needsUpdate = true; W.lake.geometry.computeVertexNormals();
  W.bubbles.forEach((bb, i) => { bb.position.y = LAKE.y + .1 + Math.sin(t*1.3 + i)*.06; });
  const v = new T.Vector3(-.55 + 1.2*k, .8, .985).unproject(camera), d = v.sub(camera.position).normalize();
  W.lamp.position.copy(camera.position).addScaledVector(d, 140); W.lamp.lookAt(camera.position);
  const dim = on ? 1 : .35; W.lampFace.material.color.setRGB(1.7*dim, 1.66*dim, 1.5*dim);   // jaśniejsza niż biel — świeci w poświacie W.glow.material.opacity = .9*dim;
  sun.position.set(-34 + 80*k, 58, -16 + 10*Math.sin(k*PI)); sun.intensity = (.55 + .25*Math.sin(k*PI))*(on ? 1 : .5);
}
