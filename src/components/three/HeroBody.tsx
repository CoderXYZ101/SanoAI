"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * Landing-page hero: a particle "scan" of a human body with the specialties lit up and linked, which is
 * exactly what SanoAI does with a person's records (connect findings across specialties, and mark what is
 * missing). Values on the labels come from the fictional sample patient. ~2.4k points, one small shader.
 */

const TEAL = "#2ccbc8";
const MINT = "#6fede3";
const GOLD = "#ffc85c";

type V3 = [number, number, number];
/** [centre, radii, point count, optional z-rotation] — front-facing body, ~5 units tall, feet at y≈-2.9 */
const PARTS: { c: V3; r: V3; n: number; rz?: number }[] = [
  { c: [0, 1.74, 0], r: [0.3, 0.37, 0.32], n: 280 }, // head
  { c: [0, 1.32, 0], r: [0.12, 0.17, 0.12], n: 40 }, // neck
  { c: [0, 0.78, 0], r: [0.52, 0.62, 0.27], n: 520 }, // chest
  { c: [0, 0.02, 0], r: [0.42, 0.5, 0.25], n: 300 }, // abdomen
  { c: [0, -0.52, 0], r: [0.47, 0.32, 0.27], n: 200 }, // pelvis
  { c: [-0.62, 1.08, 0], r: [0.2, 0.2, 0.2], n: 70 }, // shoulders
  { c: [0.62, 1.08, 0], r: [0.2, 0.2, 0.2], n: 70 },
  { c: [-0.76, 0.52, 0], r: [0.11, 0.5, 0.11], n: 130, rz: 0.07 }, // upper arms
  { c: [0.76, 0.52, 0], r: [0.11, 0.5, 0.11], n: 130, rz: -0.07 },
  { c: [-0.88, -0.3, 0], r: [0.09, 0.48, 0.09], n: 110, rz: 0.06 }, // forearms
  { c: [0.88, -0.3, 0], r: [0.09, 0.48, 0.09], n: 110, rz: -0.06 },
  { c: [-0.2, -1.3, 0], r: [0.17, 0.66, 0.17], n: 200, rz: 0.03 }, // thighs
  { c: [0.2, -1.3, 0], r: [0.17, 0.66, 0.17], n: 200, rz: -0.03 },
  { c: [-0.2, -2.38, 0], r: [0.12, 0.56, 0.12], n: 170 }, // shins
  { c: [0.2, -2.38, 0], r: [0.12, 0.56, 0.12], n: 170 },
];
const SHIFT_Y = 0.42; // centres the figure in the frame

/** Organs: viewer-facing positions (the heart is on the person's left = viewer's right). */
interface Organ {
  id: string;
  p: V3;
  label: string;
  note: string;
  tone: "ok" | "high" | "low" | "missing";
  side: "l" | "r";
}
const ORGANS: Organ[] = [
  { id: "brain", p: [0, 1.76, 0.05], label: "Neurology", note: "headaches noted", tone: "ok", side: "l" },
  { id: "thyroid", p: [0, 1.3, 0.12], label: "Thyroid", note: "TSH 5.9 ↑", tone: "high", side: "l" },
  { id: "t4", p: [0.3, 1.4, 0.2], label: "Free T4", note: "not in records", tone: "missing", side: "r" },
  { id: "heart", p: [0.17, 0.86, 0.14], label: "Heart", note: "LDL 162 ↑", tone: "high", side: "r" },
  { id: "pancreas", p: [-0.06, 0.16, 0.12], label: "Glucose", note: "118 ↑", tone: "high", side: "l" },
  { id: "gut", p: [0.04, -0.34, 0.15], label: "Vitamin B12", note: "190 ↓", tone: "low", side: "r" },
];
const EDGES: [string, string][] = [
  ["brain", "thyroid"],
  ["thyroid", "heart"],
  ["heart", "pancreas"],
  ["pancreas", "gut"],
  ["thyroid", "t4"],
  ["gut", "brain"],
];
const COLORS: Record<Organ["tone"], string> = { ok: TEAL, high: "#ff9d5c", low: "#6db7ff", missing: GOLD };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function BodyPoints({ count, reduced }: { count: number; reduced: boolean }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const rand = seeded(7);
    const scale = count / PARTS.reduce((a, p) => a + p.n, 0);
    const pos: number[] = [];
    const seed: number[] = [];
    for (const p of PARTS) {
      const n = Math.max(8, Math.round(p.n * scale));
      const cr = Math.cos(p.rz ?? 0);
      const sr = Math.sin(p.rz ?? 0);
      for (let i = 0; i < n; i++) {
        const u = rand() * 2 - 1;
        const t = rand() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const k = rand() < 0.22 ? 0.55 + rand() * 0.4 : 1; // a few inner points give depth
        let x = Math.cos(t) * s * p.r[0] * k;
        let y = u * p.r[1] * k;
        const z = Math.sin(t) * s * p.r[2] * k;
        const rx = x * cr - y * sr;
        const ry = x * sr + y * cr;
        x = rx;
        y = ry;
        pos.push(p.c[0] + x, p.c[1] + y + SHIFT_Y, p.c[2] + z);
        seed.push(rand());
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    return g;
  }, [count]);

  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uScan: { value: 0 }, uPx: { value: 4 } }), []);
  useFrame((state) => {
    const t = reduced ? 1.2 : state.clock.elapsedTime;
    const scan = -2.55 + ((t * 0.32) % 1) * 5.1 + SHIFT_Y;
    if (mat.current) {
      mat.current.uniforms.uTime.value = t;
      mat.current.uniforms.uScan.value = scan;
      mat.current.uniforms.uPx.value = 3.4 * state.gl.getPixelRatio();
    }
    if (ring.current) ring.current.position.y = scan;
  });
  return (
    <>
      <points geometry={geo}>
        <shaderMaterial
          ref={mat}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={`
            attribute float aSeed; uniform float uTime; uniform float uScan; uniform float uPx;
            varying float vGlow; varying float vSeed; varying float vY;
            void main(){
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              float d = abs(position.y - uScan);
              vGlow = smoothstep(0.5, 0.0, d);
              vSeed = aSeed;
              vY = clamp((position.y + 2.6) / 5.2, 0.0, 1.0);
              gl_PointSize = uPx * (1.0 + vGlow * 1.5) * (8.0 / -mv.z) * (0.65 + aSeed * 0.7);
              gl_Position = projectionMatrix * mv;
            }`}
          fragmentShader={`
            uniform float uTime; varying float vGlow; varying float vSeed; varying float vY;
            void main(){
              vec2 p = gl_PointCoord - 0.5; float r = length(p);
              if (r > 0.5) discard;
              float a = smoothstep(0.5, 0.0, r);
              vec3 base = mix(vec3(0.17, 0.80, 0.78), vec3(0.44, 0.93, 0.89), vY);
              vec3 col = mix(base, vec3(1.0), vGlow * 0.75);
              float tw = 0.7 + 0.3 * sin(uTime * 2.0 + vSeed * 40.0);
              gl_FragColor = vec4(col, a * (0.42 + vGlow * 0.6) * tw);
            }`}
        />
      </points>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.93, 0.96, 64]} />
        <meshBasicMaterial color={MINT} transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function Network({ reduced, labelRefs }: { reduced: boolean; labelRefs: React.MutableRefObject<Map<string, HTMLDivElement>> }) {
  const g = useRef<THREE.Group>(null);
  const nodes = useRef<Record<string, THREE.Group | null>>({});
  const pulses = useRef<(THREE.Mesh | null)[]>([]);
  const organP = useMemo(() => Object.fromEntries(ORGANS.map((o) => [o.id, new THREE.Vector3(o.p[0], o.p[1] + SHIFT_Y, o.p[2])])), []);
  const curves = useMemo(
    () =>
      EDGES.map(([a, b]) => {
        const A = organP[a];
        const B = organP[b];
        const mid = A.clone().add(B).multiplyScalar(0.5);
        mid.z += 0.5 + A.distanceTo(B) * 0.22;
        return new THREE.QuadraticBezierCurve3(A, mid, B);
      }),
    [organP],
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const t = reduced ? 0.4 : state.clock.elapsedTime;
    // lub-dub heartbeat
    const f = (t * 1.15) % 1;
    const beat = Math.exp(-Math.pow(f - 0.1, 2) * 500) + 0.6 * Math.exp(-Math.pow(f - 0.3, 2) * 500);
    ORGANS.forEach((o) => {
      const n = nodes.current[o.id];
      if (!n) return;
      const base = o.tone === "missing" ? 1 + Math.sin(t * 3) * 0.12 : 1;
      n.scale.setScalar(o.id === "heart" ? 1 + beat * 0.55 : base);
    });
    pulses.current.forEach((m, i) => {
      if (!m) return;
      m.position.copy(curves[i].getPoint(reduced ? 0.5 : (t * 0.3 + i * 0.29) % 1));
    });
    // screen positions for the HTML labels
    const grp = g.current;
    if (!grp) return;
    const w = state.size.width;
    const h = state.size.height;
    ORGANS.forEach((o) => {
      const el = labelRefs.current.get(o.id);
      if (!el) return;
      tmp.copy(organP[o.id]);
      grp.localToWorld(tmp);
      tmp.project(state.camera);
      const x = ((tmp.x + 1) / 2) * w;
      const y = ((1 - tmp.y) / 2) * h;
      el.style.transform = `translate(${x}px, ${y}px) translate(${o.side === "l" ? "-100%" : "0"}, -50%)`;
    });
  });

  return (
    <group ref={g}>
      {curves.map((c, i) => (
        <group key={i}>
          <mesh>
            <tubeGeometry args={[c, 36, 0.006, 5, false]} />
            <meshBasicMaterial color={EDGES[i][1] === "t4" ? GOLD : TEAL} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh ref={(m) => void (pulses.current[i] = m)}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      {ORGANS.map((o) => {
        const col = COLORS[o.tone];
        return (
          <group key={o.id} position={organP[o.id]} ref={(n) => void (nodes.current[o.id] = n)}>
            {o.tone === "missing" ? (
              <mesh>
                <ringGeometry args={[0.075, 0.1, 28]} />
                <meshBasicMaterial color={col} transparent opacity={0.95} side={THREE.DoubleSide} />
              </mesh>
            ) : (
              <>
                <mesh>
                  <sphereGeometry args={[0.2, 20, 20]} />
                  <meshBasicMaterial color={col} transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
                </mesh>
                <mesh>
                  <sphereGeometry args={[0.075, 20, 20]} />
                  <meshBasicMaterial color={col} />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}

function Rig({ children, reduced }: { children: React.ReactNode; reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    if (!g.current) return;
    const sway = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.35) * 0.2;
    const px = reduced ? 0 : state.pointer.x * 0.3;
    const py = reduced ? 0 : state.pointer.y * 0.06;
    g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, sway + px, 3, dt);
    g.current.rotation.x = THREE.MathUtils.damp(g.current.rotation.x, -py, 3, dt);
  });
  return <group ref={g}>{children}</group>;
}

function Floor() {
  return (
    <group position={[0, -2.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {[0.8, 1.2, 1.6].map((r, i) => (
        <mesh key={r}>
          <ringGeometry args={[r - 0.008, r, 72]} />
          <meshBasicMaterial color={TEAL} transparent opacity={0.28 - i * 0.07} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}

export default function HeroBody({ active = true, reduced = false, lowPower = false }: { active?: boolean; reduced?: boolean; lowPower?: boolean }) {
  const labelRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  return (
    <div className="relative h-full w-full">
      <Canvas dpr={[1, lowPower ? 1 : 1.6]} camera={{ position: [0, 0, 7.7], fov: 38 }} gl={{ antialias: !lowPower, alpha: true }} frameloop={active ? (reduced ? "demand" : "always") : "never"} aria-hidden>
        <Rig reduced={reduced}>
          <BodyPoints count={lowPower ? 1300 : 2400} reduced={reduced} />
          <Network reduced={reduced} labelRefs={labelRefs} />
          <Floor />
        </Rig>
      </Canvas>
      {ORGANS.map((o) => {
        const col = COLORS[o.tone];
        return (
          <div
            key={o.id}
            ref={(el) => {
              if (el) labelRefs.current.set(o.id, el);
            }}
            className="pointer-events-none absolute left-0 top-0 hidden sm:block"
            aria-hidden
          >
            <div className={`flex items-center ${o.side === "l" ? "flex-row-reverse" : ""}`}>
              <span className="block h-px w-8 lg:w-12" style={{ background: `linear-gradient(${o.side === "l" ? "270deg" : "90deg"}, ${col}, transparent)` }} />
              <span
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] leading-tight backdrop-blur-md"
                style={{ background: "rgba(5,11,26,.72)", border: `1px ${o.tone === "missing" ? "dashed" : "solid"} ${col}66`, color: "#e6eefb" }}
              >
                <b className="font-semibold" style={{ color: col }}>{o.label}</b>
                <span className="ml-1.5 text-navy-200">{o.note}</span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
