/** One full-screen fragment shader, with its uniforms looked up by name. */
export type Screen = {
  gl: WebGL2RenderingContext;
  uniform: (name: string) => WebGLUniformLocation | null;
  draw: () => void;
  dispose: () => void;
};

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Null when the browser cannot run it, so callers can leave their still picture up. */
export function createScreen(canvas: HTMLCanvasElement, fragment: string): Screen | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n"), gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const vertexArray = gl.createVertexArray();
  gl.bindVertexArray(vertexArray);
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    uniform: (name) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name) ?? null;
    },
    draw: () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: () => {
      shaders.forEach((shader) => gl.deleteShader(shader));
      gl.deleteProgram(program);
      gl.deleteVertexArray(vertexArray);
    },
  };
}

/** Runs `frame` at up to `fps` while the element is on screen and the tab is visible. Returns a stop function. */
export function whileVisible(element: Element, fps: number, frame: (now: number, elapsed: number) => void) {
  let request = 0;
  let last = 0;
  const tick = (now: number) => {
    request = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < 1000 / fps - 3) return;
    last = now;
    // A long gap is a pause, not a leap.
    frame(now, Math.min(elapsed, 100));
  };
  const observer = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(request);
    if (entry.isIntersecting) request = requestAnimationFrame(tick);
  });
  observer.observe(element);
  return () => { observer.disconnect(); cancelAnimationFrame(request); };
}
