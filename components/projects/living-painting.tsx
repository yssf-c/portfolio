"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { createScreen, whileVisible, type Screen } from "@/lib/webgl";
import { LIVING_GALLERY, PAINTINGS, WEATHER } from "@/components/projects/living-gallery-shader";

const MODES = [
  { id: "original", label: "Original" },
  { id: "live", label: "Live" },
  { id: "map", label: "Motion map" },
] as const;
type Mode = (typeof MODES)[number]["id"];

const SCREEN_ASPECT = 16 / 9;
const WEATHER_SECONDS = 1.25;
const DAY_SECONDS = 36;
const clock = (hour: number) => {
  const minutes = Math.floor(hour * 60) % 1440;
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const approach = (from: number, to: number, step: number) => (Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step);

function uploadTexture(screen: Screen, unit: number, image: TexImageSource, previous: WebGLTexture | null) {
  const { gl } = screen;
  if (previous) gl.deleteTexture(previous);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  return texture;
}

/**
 * A painting on the television, running the app's Live shader. The painting
 * itself is a plain image under the canvas, so it is there before the shader
 * is, and stays when WebGL is not available.
 */
export function LivingPainting() {
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState(0);
  const [chosenMode, setMode] = useState<Mode | null>(null);
  const [weather, setWeather] = useState(0);
  const [hour, setHour] = useState(17.35);
  const [playing, setPlaying] = useState(false);
  const [supported, setSupported] = useState(true);
  const [ready, setReady] = useState(-1);
  // Movement is the point here, but not for someone who asked for less of it.
  const mode: Mode = !supported ? "original" : chosenMode ?? (reduced ? "original" : "live");
  const painting = PAINTINGS[selected];
  const winter = painting.id === "skaters";

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const screenRef = useRef<Screen | null>(null);
  const texturesRef = useRef<[WebGLTexture | null, WebGLTexture | null]>([null, null]);
  const wantedRef = useRef({ mode, weather, hour, playing, selected: -1 });
  const hourRef = useRef(hour);
  useEffect(() => { wantedRef.current = { ...wantedRef.current, mode, weather, hour, playing }; });

  // The shader, set up once and drawn only while it is in view.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const screen = createScreen(canvas, LIVING_GALLERY);
    screenRef.current = screen;
    if (!screen) { setSupported(false); return; }
    const { gl, uniform } = screen;
    gl.uniform1i(uniform("painting"), 0);
    gl.uniform1i(uniform("flow"), 1);
    let seconds = 0;
    let fade = 0;
    let map = 0;
    let shown = -1;
    let told = 0;
    const air: { cloud: number; rain: number; wind: number } = { ...WEATHER[0] };
    const stop = whileVisible(canvas, 30, (now, elapsed) => {
      const wanted = wantedRef.current;
      if (wanted.selected < 0) return;
      if (shown !== wanted.selected) { shown = wanted.selected; fade = 0; }
      const work = PAINTINGS[shown];
      const step = elapsed / 1000;
      const width = Math.min(1600, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
      const height = Math.round(width / SCREEN_ASPECT);
      if (!width) return;
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const target = WEATHER[wanted.weather];
      const rate = step / WEATHER_SECONDS;
      air.cloud = approach(air.cloud, target.cloud, rate);
      air.rain = approach(air.rain, target.rain, rate);
      air.wind = approach(air.wind, target.wind, rate);
      fade = approach(fade, wanted.mode === "original" ? 0 : 1, step * 2);
      map = approach(map, wanted.mode === "map" ? 1 : 0, step * 2.5);
      seconds = (seconds + step) % (200 * Math.PI);
      if (wanted.playing) {
        hourRef.current = (hourRef.current + (step * 24) / DAY_SECONDS) % 24;
        // The label only needs to keep up with the eye.
        if (now - told > 120) { told = now; setHour(hourRef.current); }
      }
      const aspect = work.width / work.height;
      gl.uniform2f(uniform("resolution"), width, height);
      gl.uniform2f(uniform("crop"), Math.min(1, SCREEN_ASPECT / aspect), Math.min(1, aspect / SCREEN_ASPECT));
      gl.uniform2f(uniform("size"), 1920, 1920 / aspect);
      gl.uniform4f(uniform("profile"), work.art, work.recipe[0] / 170, work.recipe[1] / 300, work.recipe[2] / 300);
      gl.uniform4f(uniform("state"), seconds, (hourRef.current - 6) / 12, air.cloud, air.rain);
      gl.uniform3f(uniform("animation"), air.wind, fade, map);
      screen.draw();
    });
    const lost = (event: Event) => { event.preventDefault(); setSupported(false); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      stop();
      canvas.removeEventListener("webglcontextlost", lost);
      texturesRef.current.forEach((texture) => texture && gl.deleteTexture(texture));
      texturesRef.current = [null, null];
      screen.dispose();
      screenRef.current = null;
    };
  }, []);

  // The painting and its map. The picture is the one already on the page.
  useEffect(() => {
    let stale = false;
    const load = async () => {
      const image = imageRef.current;
      if (!image || !screenRef.current) return;
      const flow = new Image();
      flow.src = `/gallery-glow/live/${PAINTINGS[selected].id}-flow.webp`;
      await Promise.all([image.decode(), flow.decode()]);
      const screen = screenRef.current;
      if (stale || !screen) return;
      texturesRef.current = [uploadTexture(screen, 0, image, texturesRef.current[0]), uploadTexture(screen, 1, flow, texturesRef.current[1])];
      wantedRef.current.selected = selected;
      setReady(selected);
    };
    load().catch(() => { /* the still painting stays up */ });
    return () => { stale = true; };
  }, [selected]);

  // The arrows of the Siri Remote, as in the app.
  const remote = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") setMode("live");
    else if (event.key === "ArrowLeft") setMode("original");
    else if (event.key === "ArrowDown") { setWeather((value) => (value + 1) % WEATHER.length); if (mode === "original") setMode("live"); }
    else return;
    event.preventDefault();
  };
  const setTime = (value: number) => { hourRef.current = value; setHour(value); setPlaying(false); if (mode === "original") setMode("live"); };
  const weatherLabel = (index: number) => (winter && WEATHER[index].id === "rain" ? "Snow" : WEATHER[index].label);

  return (
    <div ref={rootRef} className="glow-player">
      <div className="glow-frame">
        <div className="glow-screen" tabIndex={0} role="group" aria-label={`${painting.title} by ${painting.artist}, ${mode === "original" ? "as painted" : mode === "live" ? "as a Live painting" : "with its motion map"}. Use the arrow keys as the TV remote.`} onKeyDown={remote}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the shader reads this same file, so an optimized copy would load it twice */}
          <img ref={imageRef} key={painting.id} src={`/gallery-glow/live/${painting.id}.webp`} alt={`${painting.title}, ${painting.artist}, ${painting.year}`} width={painting.width} height={painting.height} fetchPriority="high" />
          <canvas ref={canvasRef} aria-hidden="true" data-ready={supported && ready === selected ? "" : undefined} />
          {mode === "map" && <ul className="glow-legend">
            <li data-part="sky">Sky</li><li data-part="water">Water</li><li data-part="wind">Wind and falls</li>
          </ul>}
        </div>
      </div>

      <div className="glow-label">
        <p><strong>{painting.title}</strong><span>{painting.artist}, {painting.year}</span></p>
        <div className="glow-switch" role="group" aria-label="View" data-guide-skip>
          {MODES.map((item) => <button key={item.id} type="button" aria-pressed={mode === item.id} disabled={!supported && item.id !== "original"} onClick={() => setMode(item.id)}>{item.label}</button>)}
        </div>
      </div>

      <div className="glow-controls" data-guide-skip>
        <div className="glow-wall" role="group" aria-label="Paintings">
          {PAINTINGS.map((work, index) => (
            <button key={work.id} type="button" aria-pressed={selected === index} aria-label={`${work.title}, ${work.artist}`} title={work.title} onClick={() => setSelected(index)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a 5 KB thumbnail */}
              <img src={`/gallery-glow/live/${work.id}-thumb.webp`} alt="" width={240} height={135} />
            </button>
          ))}
        </div>
        <div className="glow-weather">
          <div className="glow-switch" role="group" aria-label="Weather">
            {WEATHER.map((item, index) => <button key={item.id} type="button" aria-pressed={weather === index} disabled={!supported} onClick={() => { setWeather(index); if (mode === "original") setMode("live"); }}>{weatherLabel(index)}</button>)}
          </div>
          <div className="glow-time">
            <button type="button" aria-label={playing ? "Pause the day" : "Play the day"} disabled={!supported} onClick={() => { setPlaying((value) => !value); if (mode === "original") setMode("live"); }}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
            <input type="range" min={0} max={23.95} step={0.05} value={hour} disabled={!supported} aria-label="Time of day" aria-valuetext={clock(hour)} onChange={(event) => setTime(Number(event.target.value))} />
            <output>{clock(hour)}</output>
          </div>
        </div>
      </div>
      <p className="pp-note" role="status">{supported ? `In this one, what moves is ${painting.moves}.` : "Live paintings need WebGL 2, which this browser does not offer. Here they are as painted."}</p>
    </div>
  );
}
