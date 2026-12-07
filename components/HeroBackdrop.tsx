"use client";

/*
 * The moving background behind the home page's title — in the spirit of the
 * WebGL backgrounds on reactbits.dev, written from scratch with no
 * dependencies: soft light rays falling from above (they lean towards the
 * cursor) over slow, drifting silk, with a touch of film grain.
 *
 * Monochrome with a faint warm cast so it sits with the black-and-white
 * site. Pauses when scrolled off-screen or the tab is hidden; draws one
 * still frame for people who prefer reduced motion; falls back to a CSS
 * gradient where WebGL isn't available.
 */

import { useEffect, useRef, useState } from "react";

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 r;
uniform float t;
uniform vec2 m;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * r) / r.y;

  // Silk: domain-warped noise, drifting slowly.
  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t * 0.05)), fbm(p * 1.3 + vec2(5.2, -t * 0.04)));
  float s = fbm(p * 1.8 + q * 2.2 + t * 0.025);
  float silk = smoothstep(0.42, 0.98, s);
  float sheen = pow(smoothstep(0.55, 0.9, fbm(p * 3.0 + q * 3.0 - t * 0.03)), 2.0);

  // Light rays from above, leaning towards the cursor.
  vec2 o = vec2(m.x * 0.35, 0.62 + m.y * 0.06);
  vec2 d = p - o;
  float ang = atan(d.x, -d.y);
  float rays = pow(0.5 + 0.5 * sin(ang * 7.0 + t * 0.35), 5.0)
             + 0.7 * pow(0.5 + 0.5 * sin(ang * 13.0 - t * 0.27 + 1.3), 9.0)
             + 0.4 * pow(0.5 + 0.5 * sin(ang * 23.0 + t * 0.19 + 2.1), 12.0);
  float fall = exp(-length(d) * 1.35) * smoothstep(0.35, -0.6, d.y + 0.25 * abs(d.x));
  rays *= fall;
  float glow = exp(-length(d) * 2.4);

  vec3 warm = vec3(1.0, 0.93, 0.84);
  vec3 col = vec3(0.018);
  col += silk * 0.16 * warm + sheen * 0.12;
  col += rays * 0.42 * warm + glow * 0.22 * warm;

  // Vignette and grain.
  vec2 uv = gl_FragCoord.xy / r;
  col *= 0.55 + 0.45 * pow(16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y), 0.25);
  col += (hash(gl_FragCoord.xy + fract(t) * 91.7) - 0.5) * 0.035;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function HeroBackdrop({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) {
      setFallback(true);
      return;
    }

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r");
    const uT = gl.getUniformLocation(prog, "t");
    const uM = gl.getUniformLocation(prog, "m");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) draw(8);
    });
    ro.observe(canvas);

    // Cursor, eased.
    const target = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      target.x = ((e.clientX - b.left) / b.width) * 2 - 1;
      target.y = -(((e.clientY - b.top) / b.height) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const draw = (time: number) => {
      mouse.x += (target.x - mouse.x) * 0.04;
      mouse.y += (target.y - mouse.y) * 0.04;
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, time);
      gl.uniform2f(uM, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let raf = 0;
    let visible = true;
    const start = performance.now();
    const loop = () => {
      raf = 0;
      if (!visible || document.hidden) return;
      draw((performance.now() - start) / 1000 + 8);
      raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf && visible && !document.hidden && !reduced) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", kick);

    if (reduced) draw(8);
    else kick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", kick);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  if (fallback) {
    return (
      <div
        aria-hidden
        className={className}
        style={{
          background:
            "radial-gradient(120% 80% at 50% -10%, rgba(255,240,220,0.22), transparent 60%), #050505",
        }}
      />
    );
  }
  return <canvas ref={ref} aria-hidden className={className} />;
}
