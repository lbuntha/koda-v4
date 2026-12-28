import { useEffect, useRef } from "react";
import type { Rack } from "./types";

// The labels and moving liquid stay in the accessible buttons. A single
// transparent scene supplies curved glass and window reflections for the rack.
export function GlassScene({ rack, picked, tilt, beat }: { rack: Rack; picked: number | null; tilt?: number; beat?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useRef<() => void>(() => {});
  const capacities = rack.map(b => b.cap).join(",");
  useEffect(() => {
    const el = canvas.current;
    const host = el?.parentElement;
    if (!el || !host || !capacities || !window.WebGL2RenderingContext) return;
    el.hidden = false;
    let closed = false;
    let dispose: (() => void) | undefined;
    void import("three").then(T => {
      if (closed) return;
      const renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 1000);
      camera.position.z = 500;
      const glass = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        vertexShader: `
          varying vec3 n;
          void main(){
            n = normalMatrix * normal;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec3 n;
          void main(){
            vec3 N = normalize(n);
            float edge = pow(1. - abs(N.z), 2.);
            vec3 r = reflect(vec3(0.,0.,-1.), N);
            float windowLight = smoothstep(.22,.24,r.z) * (1.-smoothstep(.75,.8,r.z));
            windowLight *= (1. - smoothstep(.55,.65,abs(r.y))) * (r.x < 0. ? .37 : .12);
            float glint = pow(max(0., dot(N,normalize(vec3(-.52,.38,.76)))), 30.);
            float shine = min(1.,windowLight + glint + .45*smoothstep(.83,.94,N.y));
            vec3 color = mix(vec3(.1,.35,.43),vec3(1.),shine > .1 ? 1. : .15);
            gl_FragColor = vec4(color,clamp(.045+edge*.8+shine,.0,.88));
          }`,
      });
      const models = capacities.split(",").map(cap => {
        const h = Number(cap)*22;
        // Profile in the same 60-unit coordinates as the liquid clip.
        const profile = [[0,6],[16,6],[21,7],[24,10],[25,15],[25,h+6],
          [24,h+11],[20,h+15],[12,h+19],[10,h+22],[10,h+27],
          [12,h+28],[12,h+31],[10,h+32],[8,h+31],[8,h+27]];
        const mesh = new T.Mesh(new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),64),glass);
        const group = new T.Group();
        mesh.position.y = -(h+37)/2;
        group.add(mesh);
        scene.add(group);
        return {group,mesh};
      });
      let frame = 0;
      const container = host;
      function render() {
        const width = container.clientWidth, height = container.clientHeight;
        if (!width || !height) return;
        if (camera.right !== width || camera.top !== height) renderer.setSize(width,height,false);
        camera.right = width;
        camera.top = height;
        camera.updateProjectionMatrix();
        const buttons = container.querySelectorAll<HTMLButtonElement>("[data-bottle]");
        models.forEach(({group},i) => {
          const button = buttons[i];
          group.visible = !!button;
          if (!button) return;
          const transform = getComputedStyle(button).transform;
          const m = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
          group.position.set(button.offsetLeft + button.offsetWidth/2 + m.m41,
            height - button.offsetTop - button.offsetHeight/2 - m.m42,0);
          group.rotation.set(Math.atan2(m.m23,m.m22),0,-Math.atan2(m.m12,m.m11));
          group.scale.setScalar(button.offsetWidth/60 / m.m44);
        });
        renderer.render(scene,camera);
      }
      draw.current = () => {
        cancelAnimationFrame(frame);
        const until = performance.now() + 1100;
        function tick() {
          render();
          if (performance.now() < until) frame = requestAnimationFrame(tick);
        }
        tick();
      };
      const observer = new ResizeObserver(render);
      observer.observe(host);
      dispose = () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        models.forEach(({mesh}) => mesh.geometry.dispose());
        glass.dispose();
        renderer.dispose();
      };
      render();
    }).catch(() => { if (!closed) el.hidden = true; });
    return () => {
      closed = true;
      draw.current = () => {};
      dispose?.();
    };
  }, [capacities]);
  useEffect(() => { draw.current(); }, [picked, tilt, beat]);
  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[7] h-full w-full" />;
}
