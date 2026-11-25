# Oinkcast: MINIGAMES 🐷🏁

How minigames work, how to add a new one, and how the pig race and the pig splash are built.

Code: `backend/apps/minigames/` and `frontend/src/features/minigames/`.

---

## 1. What a Minigame Is 🟢 V1

A minigame is a **prediction whose result comes from a game** instead of from a mod.

- A room's **owner or a mod** starts a round from **Minigames** in the room.
- The game makes the **entrants** (for the pig race and the pig splash: the pigs). Each entrant becomes one **answer** of a new prediction.
- Players **pick an entrant and put coins on it**, exactly like any prediction: same coin limits, same live totals, same lock time.
- When picks close, the **server plays the round**. The entrant that comes first is the **correct answer**.
- **Rewards use the normal coin pool formula** (BACKEND.md section 3). The game never makes coins: correct pickers share the coins of the other answers, and everyone gets their coins back when nobody (or everybody) picked the correct entrant.
- Mods can lock now or cancel and refund, but **can't give the result by hand**.

Minigames live **inside rooms** for now. A site-wide minigame (one round for everyone) is an idea for later: it would need its own rules for who starts rounds and how coins are limited, so it's not part of this.

Words: same as everywhere (PROJECT-PROTECTION.md section 3). A player **picks** a pig, the pigs share a **coin pool**, the correct pickers get a **reward**. Never "bet", "odds", "payout" or "winner takes".

---

## 2. How Minigames Fit In 🟢 V1

### Rounds are predictions

- `Prediction.kind` is `question` (a mod gives the result) or `minigame` (playing gives it). See DATABASE.md section 6.
- A `MinigameRound` row sits next to the prediction (one to one): which game, the entrants as JSON, and after the round is played, the seed and the outcome. See DATABASE.md section 6.
- Picks, coin pool, locks, rewards, refunds, cancel, admin remove and forgotten-prediction refunds all go through `predictions/services.py`. Minigames add no coin code of their own.
- Starting a round shares the room's rate limit for new predictions (`create_prediction`, BACKEND.md section 12), and uses the same timer limits.

### Playing a round

V1 has no background jobs, so a round is played **the first time someone looks after picks close** (BACKEND.md section 5, "Minigames"):

- when anyone loads the room's predictions,
- when someone with a pick in it loads `/me` or `/piggybank`,
- with `python manage.py play_due_minigames` (manual, or an outside cron).

The app helps: a card whose picks just closed loads the active list again after 1.5 seconds, then every 5 seconds, until the result arrives. Rounds are played **before** forgotten predictions are refunded, so a round is never refunded just because nobody looked.

Playing locks the prediction row, then the room (the normal lock order), checks the round isn't played yet, plays it, saves the outcome and gives out rewards in the same transaction. A round is played **once**.

### Fair play

- The **seed** (the round's dice) is made with `secrets.token_hex` **only when the round is played**, after picks closed. Nobody, not even the server, knows the result while picks are open.
- The seed and the outcome are saved, so the same seed always gives the same result: a round can be checked later.
- Before the round, players only see what the game allows (for the pigs: how each one looks, not its temper). After the round, everything shows.
- Entrant names come from fixed word lists, so they don't need the AI checker.

### Watching

- When a round is played, `prediction_resolved` goes to the room with `kind: "minigame"`. Everyone in the room sees the replay in a dialog, and **after** closing it, the usual "You called it!" or "Not this time." moment.
- Later, a played round's card has a **Watch** button ("Watch the race", "Watch the splash").
- `GET /predictions/{id}/replay` returns the outcome and the finished prediction for the viewer. Anyone who can see the room can watch.
- With **reduced motion**, the replay starts at the end and only shows the result.

### Pigs

Both games are played by pigs, so they share `backend/apps/minigames/pigs/`:

- **Genes** (`genes.py`): a pig is a **gene code**, one letter (A, T, C or G) per gene. Each letter picks one of the gene's four options, rolled with the gene's weights (common options more often). Each game has its own `PigBreed`, the list of its pigs' genes. A gene can be hidden until the round is played.
- **Names** (`names.py`): two words from fixed lists ("Sir Truffles", "Lady Pudding"), different in each round.
- **Lineup balance** (`lineups.py`): a new lineup plays its game 50 times in secret with throwaway seeds before it's used. If one pig comes first in more than the allowed share (2 pigs 70%, 3 pigs 60%, 4 pigs 50%, 5 pigs 45%, 6 pigs 40%), the lineup is rolled again, up to 10 times, and the closest one is kept. These trials say nothing about the real round: its seed is only made after picks close.

In the app, `frontend/src/features/minigames/pigs/` has what every pig is drawn with: the pixel canvas, the coat and pattern colors, and reading a trait the app may not know.

### Adding a minigame

Backend:

1. Make a folder `backend/apps/minigames/<game>/` with a subclass of `Minigame` (`minigame.py`):
   - `key` (saved with every round, never change it), `name`, `description`, `question`, `rules`
   - `min_entrants`, `max_entrants` (2 to 10, the answer limits), `default_entrants`
   - `make_lineup(entrant_count)`: the entrants and their names. Use `random.SystemRandom()`. A game with pigs gets its genes, names and fair lineups from `pigs/`.
   - `play(entrants, seed)`: the first entrant's index and the outcome to save. **Only use `random.Random(seed)`**, so a seed always gives the same result.
   - `describe_entrant(entrant, is_played)`: what players may see, as `dict[str, str]`. Hide anything that gives the result away until `is_played`.
2. Add one line to `ALL_MINIGAMES` in `registry.py`.
3. Tests: same seed gives the same result, every entrant can come first, hidden traits stay hidden before the round.

Frontend:

1. Make a folder `frontend/src/features/minigames/<game>/` with a `MinigameView` (`minigameViews.ts`): the words (`entrantCountLegend`, `startLabel`, `watchLabel`, `replayTitle`, `playingMessage`), a `thumbnail` for the start form (24 by 24 pixels, as `PixelArt` rows and color tokens), a `Lineup` component for the card and a `Replay` component for the dialog. The replay reads the game's own `outcome` and checks its shape first, runs on `useReplayClock`, and ends with `MinigameReplayControls` (the result, skip and watch again). `UnreadableReplay` is for an outcome it can't play.
2. Add one line to `MINIGAME_VIEWS`.

A game the server has but the app doesn't know is left out of the start form, and its rounds show as plain predictions.

Before adding a game, check PROJECT-PROTECTION.md section 16. No casino looks (no reels, cards, dice tables, roulette wheels), no fixed multipliers, and every reward still comes from the coin pool.

---

## 3. Pig Race 🟢 V1

Pigs with their own genes race to a finish line. Inspired by the gene-based horses of *Horsey Game* (Steam): looks come from genes, and the body changes how a pig runs. The art, names and rules are Oinkcast's own.

- 2 to 6 pigs (4 by default).
- Question: "Which pig crosses the finish line first?"
- Rules text on the card: "The race decides the result. When picks close, the pigs race, and the first pig over the finish line is the correct answer."

Code: `backend/apps/minigames/pig_race/` (`genes.py`, `race.py`, `game.py`) and `frontend/src/features/minigames/pigRace/`.

### Genes

A race pig has 15 genes (section 2, "Pigs"), with these options and weights:

| Gene | Options (weights) | Shown before the race |
|---|---|---|
| body_length | short 25, normal 45, long 20, sausage 10 | yes |
| belly | slim 25, round 40, chubby 25, very_chubby 10 | yes |
| leg_length | stubby 10, short 25, normal 45, tall 20 | yes |
| leg_thickness | thin 20, normal 45, thick 25, chunky 10 | yes |
| leg_slope | back 15, straight 45, forward 30, far_forward 10 | yes |
| head_size | small 20, normal 45, big 25, giant 10 | yes |
| snout | button 20, normal 45, big 25, huge 10 | yes |
| ears | tiny 15, pointy 40, floppy 35, giant_floppy 10 | yes |
| eyes | dots 40, big 25, sleepy 20, sparkly 15 | yes |
| tail | straight 15, curl 50, double_curl 20, tiny 15 | yes |
| coat | bubblegum 40, peach 25, latte 20, lavender 15 | yes |
| pattern | none 45, spots 25, patch 20, stripes 10 | yes |
| pattern_color | grape, sky, mint, lemon (25 each) | yes |
| energy | steady 40, quick_start 20, strong_finish 20, fades 20 | **after** |
| focus | focused 30, steady 40, curious 20, very_curious 10 | **after** |

### The race

Not real physics: a small step-by-step simulation, 10 steps per second, on a track 1,000 long (longest race 60 seconds).

- **Top speed** comes from the legs: stride by leg length (stubby 7.1 to tall 8.3 per step), plus a bonus for leaning forward (back -0.25 to far forward +0.6), times the push of thick legs (thin 0.98 to chunky 1.03), minus 1% per **weight point** (longer body, bigger belly, bigger head).
- **Speeding up:** each step a pig gains 12% of the gap to its top speed.
- **Trips:** long legs, a far forward lean, thin legs, a big head and a short body cost **balance points**. A pig trips 0.05 times per second at zero balance, 0.01 less per balance point (between 0.005 and 0.2).
- **Sniffs:** focus decides how often a pig stops to sniff something (focused never, very curious 0.05 times per second).
- **Naps:** a pig with sleepy eyes dozes off 0.012 times per second, any other pig 0.002 times. So the eyes are the one look that changes the race outside the body.
- A trip or a sniff stops the pig for 0.8 to 1.5 seconds, a nap for 2.5 to 4 seconds.
- **Energy** changes the pace along the track: quick start (faster early, slower late), strong finish (the other way), fades, or steady.
- **Luck:** each pig has a form for the day (0.93 to 1.07 times its speed) and a small wobble every step (0.9 to 1.1).
- The first pig over the line is first, using the part of the step where it crossed. Pigs that never finish are placed by distance.

So looks matter (tall legs are fast but trip more), but the hidden temper and luck keep every race open.

### Replay

The saved outcome is every pig's distance at each step (`frames`), the finish order, and every pause (`pauses`, each with a kind: `trip`, `sniff` or `sleep`). The app plays it back in lanes on a grass track, with places at the end, "Skip to the end" and "Watch again".

Pauses have no words: the pig acts them out (`pigAction.ts`), timed by the replay clock so skipping and watching again show the same.

- **Trip:** the pig tips forward 30 degrees over its front feet onto its snout, stays down, then gets back up. A pig with a big, low head is lifted so its snout lands on the grass instead of going into it.
- **Sniff:** only the head goes down to the grass.
- **Nap:** the pig lies down with its legs tucked in, then shuts its eyes, then a pixel "zZZ" builds up above it one letter at a time and starts over. It opens its eyes just before it gets up.

### Drawing

The app draws each pig from its looks as pixel art (`drawPig.ts`, side view, 32 by 20 pixels). The same looks always give the same picture. Coats and patterns use the pastel tokens, outlines the coin ink, so pigs look the same in both themes. The track and lineup boxes are Mint (grass) in both themes, so the outlines always show. Next to each picture, the card says in words what changes how the pig runs ("Tall, chunky legs, leaning forward, big head", and "sleepy eyes" for a pig that naps more). Besides standing and two running steps, `drawPig` draws the pause poses: sniffing (head down), lying (down on the grass, eyes open) and sleeping (the same with its eyes shut).

---

## 4. Pig Splash 🟢 V1

Every pig wears a floatie and waits above its own big glass of water, next to a dripping faucet. They all drop at the same time, the faucets fill the glasses, and the first pig to overflow its glass is the correct answer.

- 2 to 6 pigs (4 by default), one glass each.
- Question: "Which pig overflows its glass first?"
- Rules text on the card: "The splash decides the result. When picks close, every pig drops into its own glass of water at the same time, and a faucet drips into every glass. The first pig to overflow its glass is the correct answer."

Code: `backend/apps/minigames/pig_splash/` (`genes.py`, `splash.py`, `game.py`) and `frontend/src/features/minigames/pigSplash/`.

### Genes

A splash pig is its own kind of pig, with 15 genes (section 2, "Pigs"), with these options and weights. Every pig has a floatie.

| Gene | Options (weights) | Shown before the splash |
|---|---|---|
| belly | slim 25, round 40, chubby 25, very_chubby 10 | yes |
| head_size | small 20, normal 45, big 25, giant 10 | yes |
| leg_length | stubby 15, short 30, normal 40, tall 15 | yes |
| floatie_size | tiny 20, small 30, normal 35, big 15 | yes |
| floatie_style | stripes 35, dots 25, donut 25, duck 15 | yes |
| floatie_color | lemon, rose, mint, grape (25 each) | yes |
| snout | button 20, normal 45, big 25, huge 10 | yes |
| ears | tiny 15, pointy 40, floppy 35, giant_floppy 10 | yes |
| eyes | dots 40, big 25, sleepy 20, sparkly 15 | yes |
| coat | bubblegum 40, peach 25, latte 20, lavender 15 | yes |
| pattern | none 45, spots 25, patch 20, stripes 10 | yes |
| pattern_color | grape, sky, mint, lemon (25 each) | yes |
| leak | tiny 25, slow 40, fast 25, hissing 10 | **after** |
| kicks | calm 25, steady 40, wriggly 25, very_wriggly 10 | **after** |
| thirst | not_thirsty 30, steady 40, thirsty 20, very_thirsty 10 | **after** |

### The splash

Not real physics: a small step-by-step simulation, 10 steps per second. The water is at 540 at the start and 1,000 is the brim.

- **Faucet:** every glass has its own faucet, and its drips are what fill the glass (about 80% of the rise after the drop). Each drip adds 8 water for good. The first lands after the pigs settle (1.2 seconds), then one every 0.3 to 0.7 seconds. The faucets never stop, so every glass overflows in the end (a safety stop after 60 seconds is never reached).
- **Body:** a whole pig under water raises it by 470, plus 6 per **volume point** (bigger belly, bigger head, longer legs).
- **Floatie:** a floatie full of air holds part of the pig above the water (tiny 292 to big 316). The rest of its body is under, and pushes the water up.
- **Leak:** every floatie loses a little air (tiny leak 0.8% per second to hissing 1.9%), so the pig sinks deeper and the water rises faster than from the faucet alone.
- **Kicks:** a kick (calm 0.02 per second to very wriggly 0.17) sloshes the water up by 18 to 50 and back down over 0.8 to 1.4 seconds, and squeezes 1.2% of the air out. A slosh over the brim overflows the glass too.
- **Sips:** a thirsty pig drinks through a straw (never to 0.12 times per second), 14 of the water for good each time, at most 3 times.
- **The drop:** a pig moves to where it floats with a little bob. It goes slightly too deep, but no glass overflows from the drop itself. Nobody kicks or sips in the first 1.2 seconds.
- **Luck:** each faucet waits 0.75 to 1.25 times as long between drips all splash, and every wait is random within its range.
- The first glass to reach the brim ends the splash, using the part of the step where it got there. Only that glass is saved as full to the brim.

So looks matter (a big pig in a tiny floatie sinks deep), but the hidden temper and the faucets' luck keep every splash open. A splash usually takes 10 to 20 seconds.

### Replay

The saved outcome is every glass at each step (`frames`, each glass as [water level, pig depth in percent, air left in percent]), the first pig (`overflow_pig_index`), every kick and sip (`actions`), and the steps when each faucet's drips land (`drips`). The app plays it back with one glass per pig, as big as fits (2, 3 or 4 screen pixels per art pixel):

1. **Waiting** (1.2 seconds): each pig hovers above its glass, and a drip forms at its faucet.
2. **Falling** (0.5 seconds): all pigs drop at the same moment, arms up.
3. **Floating:** the saved splash. Each drip forms at the spout, falls past the pig and makes a ring on the water exactly when the server added its water. The floatie gets smaller as it loses air, kicking legs swing and make waves, and a sipping pig uses a straw. Landings and kicks throw drops.
4. **Spilling** (2.5 seconds): water runs down the first glass to overflow and spreads on the table, and its pig cheers.

"Overflowed" shows under the first glass, with "Skip to the end" and "Watch again". Pigs act everything out without words, timed by the replay clock (`pigSplashReplay.ts`, `glassPicture.ts`), so skipping and watching again show the same.

### Drawing

The app draws each pig from its looks as pixel art (`drawFloatiePig.ts`, front view, 34 by 28 pixels), and its glass around it (`GlassScene.tsx`, 44 by 78 pixels). The same looks always give the same picture. The wall is Blush, the table Peach and the water Sky in both themes, with coin ink outlines: Blush isn't a coat or floatie color, so every pig stands out. The faucet (`Faucet.tsx`) comes out of the wall at the top right, so its drips fall next to the pig's head and into the glass. The scene's frame is Ink with its corners cut out.

On the card, each pig waits above its glass next to its faucet, with its name and what changes how deep it floats in words ("Chubby, giant head, tiny floatie"). After the splash, its temper too ("Leaks fast, kicks a lot, never sips.").
