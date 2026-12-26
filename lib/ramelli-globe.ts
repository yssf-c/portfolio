/** One dot: where it is, how large, and how strong. */
export type Mark = { x: number; y: number; r: number; a: number };

/**
 * The waiting mark: a globe of dots that takes the shape of what is going on. It turns for a
 * sync, ripples to think, grows a ring to search and flattens into a page to read. The same
 * dots travel from one shape to the next. Taken as it is from Ramelli's website; the
 * iPhone app draws the same shapes.
 *
 * Every movement is in whole turns of one loop, so that it repeats without a seam.
 */
export type GlobeState =
    | "syncing"
    | "preparing"
    | "thinking"
    | "searching"
    | "reading"
    | "analyzing"
    | "writing"
    | "summarizing"
    | "listening";

/** The shapes are drawn in a box of this many pixels. */
export const GLOBE_SIZE = 24;
export const GLOBE_LOOP_MS = 6000;
export const GLOBE_DOTS = 66;

/** The part of the loop that says the most by itself: what reduced motion shows. */
const STILL: Partial<Record<GlobeState, number>> = {
    syncing: 0.33,
    preparing: 0.25,
    thinking: 0.1,
    reading: 0.23,
};
export const stillMoment = (state: GlobeState) => (STILL[state] ?? 0) * GLOBE_LOOP_MS;

const TAU = Math.PI * 2;
const MIDDLE = GLOBE_SIZE / 2;
const { sin, cos, exp, floor, PI } = Math;

const unit = (value: number) => Math.min(1, Math.max(0, value));
const part = (value: number) => value - floor(value);
const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);

/** Evenly spread over a ball. */
const SPHERE = Array.from({ length: GLOBE_DOTS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / GLOBE_DOTS;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.399963;
    return { x: ring * cos(angle), y, z: ring * sin(angle) };
});

type Light = (x: number, z: number) => number;

/** A dot in space, seen from the front: near ones are larger and stronger. */
const place = (x: number, y: number, z: number, size: number, light: Light): Mark => {
    const near = unit((z + 1) / 2);
    const lit = light(x, z) * unit(near * 1.3);
    return {
        x: MIDDLE + x * size,
        y: MIDDLE + y * size,
        r: (0.32 + 0.62 * near + 0.34 * lit) * (size < 6 ? 0.8 : 1),
        a: Math.min(1, 0.28 + 0.55 * near + 0.4 * lit),
    };
};

/** A dot of the ball, turned by `yaw`. */
const ball = (i: number, yaw: number, size: number, light: Light, stretch = 1): Mark => {
    const tilt = 0.42;
    const x = SPHERE[i]!.x * stretch;
    const y = SPHERE[i]!.y * stretch;
    const z = SPHERE[i]!.z * stretch;
    const back = z * cos(yaw) - x * sin(yaw);
    return place(
        x * cos(yaw) + z * sin(yaw),
        y * cos(tilt) - back * sin(tilt),
        y * sin(tilt) + back * cos(tilt),
        size,
        light
    );
};

/** Dot `i` when the loop has turned by `turn`, from 0 to a full circle. */
const SHAPES: Record<GlobeState, (i: number, turn: number) => Mark> = {
    // A light travels around the turning globe.
    syncing: (i, turn) =>
        ball(i, turn, 9.4, (x, z) => {
            const away = Math.atan2(x, z) - 3 * turn;
            const distance = Math.atan2(sin(away), cos(away));
            return exp((-distance * distance) / 0.25);
        }),
    // It draws breath.
    preparing: (i, turn) => ball(i, turn, 5.2 + 3.4 * ease((1 - cos(3 * turn)) / 2), () => 0.5),
    // Ripples pass over it.
    thinking: (i, turn) => {
        const { x, y } = SPHERE[i]!;
        const wave = 1 + 0.2 * sin(y * 3.4 + 2 * turn) * cos(x * 2 - turn);
        return ball(i, turn, 8.6, () => unit((wave - 1) * 6), wave);
    },
    // A smaller globe with a ring that goes around.
    searching: (i, turn) => {
        if (i % 3) return ball(i, -turn, 5.4, () => 0.15);
        const around = (i / GLOBE_DOTS) * TAU + 2 * turn;
        const y = -sin(around) * sin(0.42);
        const lean = -0.5;
        return place(
            cos(around) * cos(lean) - y * sin(lean),
            cos(around) * sin(lean) + y * cos(lean),
            sin(around) * cos(0.42),
            10.4,
            () => exp(-(((i / GLOBE_DOTS) * 2.2) ** 2))
        );
    },
    // Lines of text, read one after the other.
    reading: (i, turn) => {
        const row = i % 6;
        const column = floor(i / 6);
        const read = part((2 * turn) / TAU) * 7.2 - row - column / 11;
        const lit = read > 0 ? exp(-read * 2.6) : 0;
        return {
            x: 2.6 + column * 1.88,
            y: 4.2 + row * 3.12,
            r: 0.62 + 0.42 * lit,
            // The last line is a short one.
            a: row === 5 && column > 6 ? 0 : 0.5 + 0.5 * lit,
        };
    },
    // Two strands wound around each other.
    analyzing: (i, turn) => {
        const up = floor(i / 2) / (GLOBE_DOTS / 2);
        const around = (i % 2) * PI + up * 2.3 * PI + 2 * turn;
        return place(cos(around) * 0.62, (up - 0.5) * 2, sin(around) * 0.62, 9.6, () => 0.3);
    },
    // A ribbon that flows to the right.
    writing: (i, turn) => {
        const strand = i % 3;
        const along = floor(i / 3) / 21;
        const height = (3.4 + strand * 1.3) * (0.35 + 0.65 * sin(PI * along));
        return {
            x: 2 + along * 20,
            y: MIDDLE + sin(along * 7 - 3 * turn + strand * 0.55) * height,
            r: 0.5 + 0.5 * along,
            a: (0.35 + 0.65 * along) * (1 - strand * 0.22),
        };
    },
    // Everything is drawn together in the middle.
    summarizing: (i, turn) => {
        const inward = part((2 * turn) / TAU + i / GLOBE_DOTS);
        const around = i * 2.4 + inward * 5;
        const far = 10 * (1 - inward) ** 0.9;
        return {
            x: MIDDLE + cos(around) * far,
            y: MIDDLE + sin(around) * far * 0.92,
            r: 0.5 + 0.65 * inward,
            a: unit(sin(PI * inward) * 1.5),
        };
    },
    // Louder and softer, side by side.
    listening: (i, turn) => {
        const column = i % 11;
        const loud =
            0.22 +
            0.78 * Math.abs(sin(2 * turn + column * 0.75)) * (0.6 + 0.4 * sin(turn - column * 0.5));
        return {
            x: 2.6 + column * 1.88,
            y: MIDDLE + (floor(i / 11) - 2.5) * 3.1 * loud,
            r: 0.72,
            a: 0.9,
        };
    },
};

/**
 * The globe as it is, was or will be at a moment on the page"s clock, which every globe
 * shares. A dot keeps its place in the list in every state.
 */
export const readGlobe = (state: GlobeState, at: number): Mark[] => {
    const turn = part(at / GLOBE_LOOP_MS) * TAU;
    return Array.from({ length: GLOBE_DOTS }, (_, i) => SHAPES[state](i, turn));
};

export const GLOBE_CHANGE_MS = 760;

/** Its dots on their way to another shape: one leaves after the other, on a slight curve. */
export const mixGlobe = (from: Mark[], to: Mark[], progress: number): Mark[] =>
    to.map((end, i) => {
        const start = from[i]!;
        const p = ease(unit((progress - (0.35 * i) / GLOBE_DOTS) / 0.65));
        const bow = sin(PI * p) * 0.16;
        const mix = (a: number, b: number) => a + (b - a) * p;
        return {
            x: mix(start.x, end.x) - (end.y - start.y) * bow,
            y: mix(start.y, end.y) + (end.x - start.x) * bow,
            r: mix(start.r, end.r),
            a: mix(start.a, end.a),
        };
    });
