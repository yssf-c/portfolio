"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { createScreen, whileVisible } from "@/lib/webgl";

/*
 * Gallery Glow's ambient scenes: `GradientMeshRenderer.metal`, ported to GLSL.
 * Four colours sit on a 4 x 4 mesh whose points drift, and each pixel finds
 * the place on the mesh that landed on it.
 */
const MESH = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform mat4 colors, offsetsX, offsetsY;
uniform float ditherFrame;
out vec4 result;

vec4 gridWeights(vec4 w, int cell) {
  if (cell == 0) return vec4(w.y + 2.0 * w.x, w.z - w.x, w.w, 0.0);
  if (cell == 1) return w;
  return vec4(0.0, w.x, w.y - w.w, w.z + 2.0 * w.w);
}
void meshBasis(float t, float softness, out vec4 weight, out vec4 slope) {
  float s = clamp(t, 0.0, 1.0) * 3.0;
  int cell = min(int(s), 2);
  float f = s - float(cell), g = 1.0 - f;
  float ease = f * f * (3.0 - 2.0 * f), easeSlope = 6.0 * f * g;
  vec4 passing = vec4(0.0, 1.0 - ease, ease, 0.0), passingSlope = vec4(0.0, -easeSlope, easeSlope, 0.0);
  vec4 spline = vec4(g * g * g, 4.0 + f * f * (3.0 * f - 6.0), 1.0 + f * (3.0 + f * (3.0 - 3.0 * f)), f * f * f) / 6.0;
  vec4 splineSlope = vec4(-g * g, f * (3.0 * f - 4.0), 1.0 + f * (2.0 - 3.0 * f), f * f) / 2.0;
  weight = gridWeights(mix(passing, spline, softness), cell);
  slope = gridWeights(mix(passingSlope, splineSlope, softness), cell) * 3.0;
}
vec2 meshCoordinate(vec2 position) {
  vec2 uv = position;
  for (int i = 0; i < 4; i++) {
    vec4 u, us, v, vs;
    meshBasis(uv.x, .7, u, us);
    meshBasis(uv.y, .7, v, vs);
    vec4 rowX = offsetsX * v, rowY = offsetsY * v;
    vec2 error = position - uv - vec2(dot(rowX, u), dot(rowY, u));
    float xu = 1.0 + dot(rowX, us), xv = dot(offsetsX * vs, u);
    float yu = dot(rowY, us), yv = 1.0 + dot(offsetsY * vs, u);
    float determinant = max(xu * yv - xv * yu, 0.1);
    uv = clamp(uv + vec2(error.x * yv - error.y * xv, error.y * xu - error.x * yu) / determinant, 0.0, 1.0);
  }
  return uv;
}
float triangularNoise(vec2 pixel) {
  float noise = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  float centered = noise * 2.0 - 1.0;
  return sign(centered) * (1.0 - sqrt(1.0 - abs(centered)));
}
void main() {
  vec2 uv = meshCoordinate(vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution);
  vec4 u, v, slope;
  meshBasis(uv.x, .4, u, slope);
  meshBasis(uv.y, .4, v, slope);
  vec4 share = v.x * u.xyzw + v.y * u.wxyz + v.z * u.zwxy + v.w * u.yzwx;
  vec2 pixel = gl_FragCoord.xy + 5.588238 * ditherFrame;
  vec3 noise = vec3(triangularNoise(pixel), triangularNoise(pixel + vec2(47, 17)), triangularNoise(pixel + vec2(113, 71)));
  result = vec4(clamp((colors * share).rgb + noise / 255.0, 0.0, 1.0), 1.0);
}`;

const SCENES = [
  { id: "aurora", name: "Aurora", colors: [[0, 1, 0.6], [0.3, 0.8, 1], [0.6, 0.2, 1], [0, 0.9, 0.5]] },
  { id: "pink", name: "Pink Orange", colors: [[1, 0.2, 0.5], [1, 0.4, 0.1], [1, 0.6, 0.2], [1, 0.1, 0.3]] },
  { id: "ocean", name: "Ocean Blue", colors: [[0, 0.8, 1], [0, 0.4, 0.9], [0.2, 0.6, 1], [0, 0.9, 0.8]] },
  { id: "gold", name: "Sunrise Gold", colors: [[1, 0.85, 0], [1, 0.6, 0], [1, 0.9, 0.3], [1, 0.5, 0.1]] },
  { id: "magenta", name: "Magenta Purple", colors: [[1, 0, 0.8], [0.7, 0, 1], [0.5, 0, 0.9], [0.9, 0.2, 1]] },
];
const css = ([r, g, b]: number[]) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;

/** Where the mesh points have drifted to, as in the app's `setOffsets`. Columns are rows of the mesh. */
function offsets(time: number) {
  const { sin, cos } = Math;
  const slide = (frequency: number, phase: number) => 0.1 * sin(time * frequency + phase);
  const drift = (fx: number, fy: number, phase: number) => [
    0.1 * sin(time * fx + phase) + 0.05 * sin(time * fy * 1.7 + phase * 2),
    0.1 * cos(time * fy + phase) + 0.05 * cos(time * fx * 1.3 + phase * 3),
  ];
  const [topLeft, topRight, bottomLeft, bottomRight] = [drift(0.42, 0.35, 0), drift(0.35, 0.46, 1), drift(0.38, 0.41, 2), drift(0.45, 0.32, 3)];
  return {
    x: [0, slide(0.31, 0.5), slide(0.27, 2.1), 0, 0, topLeft[0], topRight[0], 0, 0, bottomLeft[0], bottomRight[0], 0, 0, slide(0.28, 3.6), slide(0.34, 1.7), 0],
    y: [0, 0, 0, 0, slide(0.24, 1.2), topLeft[1], topRight[1], slide(0.29, 4), slide(0.33, 2.8), bottomLeft[1], bottomRight[1], slide(0.26, 5.3), 0, 0, 0, 0],
  };
}

export function AmbientScene() {
  const reduced = Boolean(useReducedMotion());
  const [selected, setSelected] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectedRef = useRef(selected);
  useEffect(() => { selectedRef.current = selected; }, [selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const screen = canvas && createScreen(canvas, MESH);
    if (!canvas || !screen) return;
    const { gl, uniform } = screen;
    // The app draws it at this size too, and lets the television enlarge it.
    canvas.width = 640;
    canvas.height = 360;
    canvas.style.opacity = "1";
    const colors = SCENES[selectedRef.current].colors.map((color) => [...color]);
    let time = 14;
    let count = 0;
    const stop = whileVisible(canvas, 30, (_, elapsed) => {
      if (!reduced) time += elapsed / 1000;
      const blend = 1 - Math.exp(-elapsed / 420);
      SCENES[selectedRef.current].colors.forEach((color, i) => color.forEach((value, c) => { colors[i][c] += (value - colors[i][c]) * blend; }));
      const { x, y } = offsets(time);
      gl.uniform2f(uniform("resolution"), 640, 360);
      gl.uniformMatrix4fv(uniform("colors"), false, colors.flatMap((color) => [...color, 1]));
      gl.uniformMatrix4fv(uniform("offsetsX"), false, x);
      gl.uniformMatrix4fv(uniform("offsetsY"), false, y);
      gl.uniform1f(uniform("ditherFrame"), reduced ? 0 : count++ % 64);
      screen.draw();
    });
    return () => { stop(); screen.dispose(); };
  }, [reduced]);

  const [a, b, c] = SCENES[selected].colors;
  return (
    <div className="glow-ambient" role="group" aria-label={`The ${SCENES[selected].name} ambient scene`} style={{ background: `linear-gradient(120deg, ${css(a)}, ${css(b)} 50%, ${css(c)})` }}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div role="group" aria-label="Ambient scenes" data-guide-skip>
        {SCENES.map((scene, index) => <button key={scene.id} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{scene.name}</button>)}
      </div>
    </div>
  );
}
