// Gradnja kula u Three backendu (Odbrana kulama): jasno oznaceno tlo. Oko svakog junaka koji drzi kulu u ruci
// polja u dometu gradnje svetle po tlu (prate visinu terena): slobodna zeleno, zauzeta ili zabranjena crveno, a na
// izabranom mestu stoji providna kula (duh) u boji ishoda: zeleno moze, zuto zatvara put, crveno ne moze. Krug dometa
// kule crta draw.js (isti za oba backenda). Samo CITA stanje (s.td.grid, s.td.cell): pravila gradnje su u simulaciji.
//
// r.dress('build', { nav, grid, cell, picks: [{ x, z, reach, spot: { cx, cz, n, ok, closes } }] }) svaki frejm dok
// neko gradi; bez poziva se sve sakrije.
const MAX_TILES = 900;
const OK = [0.36, 1, 0.55],
  NO = [1, 0.3, 0.26],
  WARN = [1, 0.82, 0.3];

const TILE_VS = `
attribute vec4 iTile; // x, y, z, slobodno (1) ili ne (0)
uniform float uTime;
varying vec2 vUv;
varying float vOk;
void main() {
  vUv = uv;
  vOk = iTile.w;
  vec3 p = vec3(position.x + iTile.x, iTile.y, position.z + iTile.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const TILE_FS = `
uniform vec3 uOk;
uniform vec3 uNo;
uniform float uTime;
varying vec2 vUv;
varying float vOk;
void main() {
  // zaobljen kvadrat sa svetlijom ivicom: polje se cita i na travi i na kamenu
  vec2 q = abs(vUv - 0.5) * 2.0;
  float e = max(q.x, q.y);
  float fill = 1.0 - smoothstep(0.86, 0.96, e);
  float edge = smoothstep(0.7, 0.88, e) * fill;
  vec3 c = mix(uNo, uOk, vOk);
  float a = fill * (vOk > 0.5 ? 0.16 : 0.22) + edge * 0.55;
  a *= 0.85 + 0.15 * sin(uTime * 3.0);
  gl_FragColor = vec4(c * 1.6, a);
}`;

export function createBuild(ctx) {
  const { THREE, scene, shared } = ctx;
  const group = new THREE.Group();
  scene.add(group);

  // ---------------- polja u dometu (instancirani kvadrati na tlu)
  const tileGeo = new THREE.PlaneGeometry(0.94, 0.94);
  tileGeo.rotateX(-Math.PI / 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = tileGeo.index;
  geo.setAttribute('position', tileGeo.attributes.position);
  geo.setAttribute('uv', tileGeo.attributes.uv);
  const tiles = new Float32Array(MAX_TILES * 4),
    tileAttr = new THREE.InstancedBufferAttribute(tiles, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iTile', tileAttr);
  geo.instanceCount = 0;
  const tileMesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      vertexShader: TILE_VS,
      fragmentShader: TILE_FS,
      uniforms: {
        uTime: shared.uTime,
        uOk: { value: new THREE.Color().fromArray(OK) },
        uNo: { value: new THREE.Color().fromArray(NO) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  tileMesh.frustumCulled = false;
  tileMesh.renderOrder = 4;
  group.add(tileMesh);

  // ---------------- duh kule: providno telo i krov koji svetle u boji ishoda (bazen, jedan po graditelju)
  const ghosts = [];
  function ghost(i) {
    if (ghosts[i]) return ghosts[i];
    const m = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      roughness: 0.4,
    });
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.7, 8), m);
    body.position.y = 0.85;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.0, 8), m);
    roof.position.y = 2.2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 8), m);
    base.position.y = 0.06;
    g.add(body, roof, base);
    g.renderOrder = 6;
    group.add(g);
    return (ghosts[i] = { g, m });
  }

  return {
    group,
    update(t, cam, level, opts = {}) {
      const { nav, grid, cell, picks = [] } = opts;
      let n = 0;
      if (grid)
        for (const p of picks) {
          const R = p.reach ?? 3.5;
          for (let z = Math.floor(p.z - R); z <= Math.ceil(p.z + R); z++)
            for (let x = Math.floor(p.x - R); x <= Math.ceil(p.x + R); x++) {
              if (n >= MAX_TILES) break;
              if (x < 0 || z < 0 || x >= grid.w || z >= grid.h) continue;
              if ((x + 0.5 - p.x) ** 2 + (z + 0.5 - p.z) ** 2 > R * R) continue;
              const i = z * grid.w + x,
                ok = !!grid.zone[i] && !cell?.has(i);
              tiles.set([x + 0.5, (nav?.height?.(x + 0.5, z + 0.5) ?? 0) + 0.06, z + 0.5, ok ? 1 : 0], n * 4);
              n++;
            }
        }
      geo.instanceCount = n;
      tileMesh.visible = n > 0;
      if (n) {
        tileAttr.clearUpdateRanges();
        tileAttr.addUpdateRange(0, n * 4);
        tileAttr.needsUpdate = true;
      }
      picks.forEach((p, i) => {
        const gh = ghost(i),
          sp = p.spot;
        gh.g.visible = !!sp;
        if (!sp) return;
        const cx = sp.cx + sp.n / 2,
          cz = sp.cz + sp.n / 2,
          c = !sp.ok ? NO : sp.closes ? WARN : OK,
          k = sp.n / 2;
        gh.m.color.setRGB(c[0], c[1], c[2]);
        gh.m.emissive.setRGB(c[0], c[1], c[2]);
        gh.m.opacity = 0.32 + 0.1 * Math.sin(t * 4);
        gh.g.position.set(cx, nav?.height?.(cx, cz) ?? 0, cz);
        gh.g.scale.set(k, k, k);
      });
      for (let i = picks.length; i < ghosts.length; i++) ghosts[i].g.visible = false;
    },
  };
}
