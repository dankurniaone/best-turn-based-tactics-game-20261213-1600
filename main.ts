// Emberfall Tactics hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR outside the
// grader) and writes dossier.json with the kit library. Before that it
// autopilots seeded AI-vs-AI battles on all three maps through the game's
// own engine and refuses to hand in a build whose battles do not finish.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';
// @ts-ignore: plain JS game module, shared with the browser build.
import { simulateBattle } from './game/src/engine.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Self-test: 36 seeded battles, both sides driven by the enemy AI.
// Deterministic seeds, so both grader runs print and write the same bytes.
let finished = 0;
let playerWins = 0;
let totalRounds = 0;
for (let map = 0; map < 3; map++) {
  for (let i = 0; i < 12; i++) {
    const result = simulateBattle(map, 1000 + map * 977 + i * 131, 'normal');
    if (!result.finished) {
      console.error(`self-test: map ${map + 1} seed ${result.seed} did not finish`);
      process.exit(1);
    }
    finished++;
    totalRounds += result.rounds;
    if (result.winner === 'player') playerWins++;
  }
}
console.log(
  `emberfall self-test: ${finished}/36 autopilot battles finished, ` +
  `squad won ${playerWins}, average ${(totalRounds / finished).toFixed(1)} rounds`,
);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('emberfall: game, screenshots and dossier.json written to ' + out);
