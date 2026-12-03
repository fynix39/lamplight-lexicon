# Lamplight Lexicon

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fynix39/lamplight-lexicon/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fynix39/lamplight-lexicon/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Keep the last lighthouse burning, one word at a time.**

An entry for [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) on [make.fun](https://make.fun).

## The game

You are the keeper of the last lighthouse. A storm throws letter tiles at
your shore, and the lamp only burns on words: spell a word from the rack and
it feeds the light. The lamp drains every second, so a slow keeper loses
flames — lose all three and the light goes out.

- **7 nights, 7 kindled letters** — every night has one letter that must
  appear in every word (L, A, E, S, R, T, O), and a night challenge on top:
  longer words, or words that start with the kindled letter.
- **3 lamp upgrades** — after each night, pick one: a bigger rack (+2 tiles),
  an extra wild tile, or a doubled long-word bonus. Fuel, an extra flame and
  a score bonus are on offer too.
- **1 wild tile a night** — the ★ stands for any letter, once.
- **3 flames of life** — if the lamp empties, a flame is lost and the night
  begins again. Survive all 7 nights and dawn breaks.

## How to play

Click tiles (or type letters) to spell a word, then Enter to submit. Every
word must carry the kindled letter, meet the night's rule, be in the keeper's
lexicon, and be spellable from the rack. A good word scores and feeds the
lamp; a bad one tells you exactly why it failed. **R** calls the storm for a
fresh rack (−10 fuel, free when no word is left). **P** pauses.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network — the game is plain static files
under `game/`, with WebAudio synth sounds and a ~700-word lexicon written
for this game. `main.ts` packages it for the judge (`MAKEFUN_OUTPUT_DIR=out
node main.ts`).

## Screenshots

Four deterministic renders in `screenshots/`: the title and how-to, a night
in play, the upgrade choice, and game over — staged with `?shot=title|play|
upgrade|over&seed=1`.

## License

MIT — see [LICENSE](LICENSE).
