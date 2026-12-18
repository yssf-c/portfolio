// ═══════════════════════════════════════════════
// STORY KIT — small helpers every chapter module uses.
//
//   play(ctx, fn)  run a scene: fn(ui, ctx) is async; afterwards the story
//                  re-checks steps and the map re-reads its actors. If a
//                  step completion ends the chapter, the next chapter's
//                  onStart scene is awaited too (so the engine stays paused
//                  through the hand-off). Hooks return play(...) — a
//                  Promise, which tells main.js "handled, wait for me".
//   at(x, y, map?) a step / actor target
//   near(ref, x, y) is this world entity standing at (x, y)
//
// ctx.ui (the RUNTIME) — main.js in the browser, a mock in the Node tests:
//   say(lines)                 'SPEAKER: text' strings (no speaker = narrator)
//   ask(line, choices) → i     one question, returns the choice index
//   banner(chapterId)          the two-line chapter card
//   toast(icon, text)
//   fight(foeId, { id?, soft?, town? }) → 'won' | 'lost'
//        soft: a loss doesn't send Youssef to his rest stop (the scene goes on)
//        town: rest stop to wake at if it goes badly (set before the fight)
//   minigame(id, opts) → { won, skipped }
//   magnet(momentId)           earn a magnet through story.moment + teach its move
//   stamp(keeperId)            passport stamp (+ its ability)
//   grant(abilityId) · learn(moveId) · heal() · hurt(n) · xp(n)
//   items(list)                [[itemId, n], …] refill the bag up to n each
//   goto(map, x, y, dir)       fade + teleport
//   flight(toTown, { map, x, y, dir }?)   the plane, then land there
//   walk(actorId, steps, { hide }) · face(id, dir) · emote(kind) · wait(ms)
//   atmosphere(preset | null, scope?)     weather / time override (scope: rect)
//   screen(lines)              Lt. Final Call on the big departures screen
//   fridge() · photo(spotId) · respawn(townOrRest) · refresh()
//
// Transitions (js/ui/transitions.js — never a hard cut; all awaitable):
//   camera(x, y, { slow?, ms? }) → Promise   the camera to tile (x, y); null = back
//                              to Youssef (resolves when it arrives; old callers ignore it)
//   pan(x, y, { ms = 900, ease = 'inOut' }) → Promise   glide to tile (x, y)
//                              (ease 'inOut' | 'out' | 'in' | 'linear')
//   panBack({ ms = 700 }) → Promise          glide back to Youssef
//   guide(x, y, { dir, ms }) → Promise<bool> walk Youssef himself to (x, y) on this map (false: no path)
//   shake(strength = 2, ms = 280)            a short stepped shake of the frame
//   fade(ms = 420) / unfade(ms = 520) → Promise   flat black and back (no gradients)
//   place(x, y, dir) → Promise   on the current map, through a short dip to black
//   goto(map, x, y, dir)       the iris closes on Youssef, opens on him there
//   flight / drive             the travel theater; a first landing in a town gets
//                              an establishing shot (landmark → zone banner → glide down)
//   banner(chapterId)          letterbox in → the title card → letterbox out (skippable)
//   cinema(on) → Promise       Youssef and the HUD leave / return under a short dip
//   letterbox(on)              the bars (toasts wait until they are gone)
//   wait(ms)                   as ever
// While a chapter's complete / title card plays, say · ask · wait · walk · goto ·
// flight · drive · fight · photo … wait for it (main.js GATED), so a new chapter's
// first line never lands on the card.
// ═══════════════════════════════════════════════

export function play(ctx, fn) {
  return (async () => {
    try {
      await fn(ctx.ui, ctx);
    } finally {
      const r = ctx.story.poll();
      ctx.ui?.refresh?.();
      if (r?.started) await r.started;
    }
  })();
}

export const at = (x, y, map = 'world') => ({ map, x, y });

/** Count flags with a prefix list: count(ctx, ['a','b']) → how many are set. */
export const count = (ctx, flags) => flags.filter((f) => ctx.flag(f)).length;
