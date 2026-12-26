# Least Games: version 1 setup

Version 1 has four pages:

- **index.html**: the player portal, played on a phone or browser
- **host.html**: your host panel, used as an OBS dock
- **overlay.html**: the stream overlay during games, used as an OBS browser source, 1920×1080
- **intermission.html**: the between-games screen with big cams and the story so far

The games are:

- **Opener:** The Buyout
- **Skill games:** Tower Stack, Red Light Green Light, Glass Bridge, Dalgona, Memory Tiles and Clock Out
- **Social games:** Group Sacrifice, Marbles, Allegiance Chain, The Train, Elimination Vote and Circle of Trust
- **Finale:** What's in the Box

It also includes the Jury Jackpot, coin payouts, the round planner and `!join` linking through Streamer.bot.

The overlay never shows secrets: no votes before the reveal, no Circle of Trust giver and no box contents. Secrets only show in the host panel.

---

## Step 1: Put it on GitHub Pages and try demo mode (about 10 minutes)

The game ships in **demo mode**: everything runs between tabs in one browser, with test bots. Use it to learn the flow before any real players join.

1. On github.com, click **+ → New repository**. Name it `least-games`, make it **Public**, tick **Add a README file**, and click **Create repository**.
2. Click **Add file → Upload files**. Drag in **every file from this folder**, then click **Commit changes**.
3. Go to **Settings → Pages**. Set Source to **Deploy from a branch**, Branch to **main**, and folder to **/ (root)**. Click **Save**.
4. After a minute or two the site is live at `https://YOUR-GITHUB-NAME.github.io/least-games/`.
5. Open these in **one** browser, each in its own tab:
   - `.../least-games/host.html`
   - `.../least-games/overlay.html`
   - `.../least-games/` (a player; open 2–3 tabs to be several players)
6. In the host panel, click **+ Add 5 test bots**, then **Auto-plan**, then **Load Tower Stack**, and play.

Demo mode only works inside one browser. Real players on their phones need Step 2.

---

## Step 2: Firebase, the live link between phones (DONE)

This is already set up for the `least-games` project. `config.js` and `database.rules.json` in this zip already contain your settings. The steps below are kept for reference only.

### Reference

If any screen doesn't match these steps, tell me what you see and I'll adjust them.

1. Go to **console.firebase.google.com** and click **Create a project**. Name it `least-games`. You can turn off Google Analytics.
2. **Turn on sign-in.** Go to **Build → Authentication → Get started → Sign-in method**.
   - Enable **Anonymous**. This lets players and the overlay join without an account.
   - Enable **Email/Password**. This is for your host login.
   - On the **Users** tab, click **Add user** and enter your email and a password. Copy the **User UID** it shows.
3. **Create the database.** Go to **Build → Realtime Database → Create database**. Pick a US location, then **Start in locked mode**.
4. **Paste the rules.** On the **Rules** tab, delete everything and paste in all of `database.rules.json`. Replace **both** `PASTE_HOST_UID_HERE` with the User UID you copied in step 2, then click **Publish**.
5. **Get your config.** Click the gear **⚙ → Project settings → General**. Under **Your apps**, click the web icon **</>**, name it `Least Games`, and leave Hosting unticked. Copy the `firebaseConfig` it shows.
6. **Allow your site.** Go to **Authentication → Settings → Authorized domains → Add domain** and add `YOUR-GITHUB-NAME.github.io`.
7. **Edit `config.js` on GitHub** (open the file, then click the pencil icon):
   - Replace `firebase: null,` with your config. Make sure it includes the `databaseURL` line.
   - Set `siteUrl: "https://YOUR-GITHUB-NAME.github.io/least-games/"`.
   - Commit the change.

The host panel now shows **LIVE** and asks you to log in with the email and password from step 2.

---

## Step 3: OBS

Make **two scenes**. Both pages draw cam frames with FERB and CHICKIE name tags, and the inside of each frame is **see-through**. Put your webcam sources **below** the browser source in the Sources list so they show through the holes. The overlay's frames and tags then sit on top of your cams.

To place a cam exactly, right-click it, choose **Transform → Edit Transform**, and enter the numbers below. Set **Bounding Box Type** to *Scale to outer bounds* and tick *Crop to Bounding Box* so the cam fills the frame. If those names don't match your OBS, place the cams by eye inside the frames instead.

**Scene "Least Games"** (during games)
- Browser source: `https://YOUR-GITHUB-NAME.github.io/least-games/overlay.html`, 1920×1080
- Ferb cam: position **28, 848**, bounding box **376 × 208** (bottom-left)
- Chickie cam: position **1516, 848**, bounding box **376 × 208** (bottom-right)
- Cams go **below** the browser source. The ELIMINATED splash briefly covers them, which is intended.

**Scene "Least Games Intermission"** (between games: big cams + the story so far)
- Browser source: `https://YOUR-GITHUB-NAME.github.io/least-games/intermission.html`, 1920×1080
- Ferb cam: position **45, 183**, bounding box **758 × 422**
- Chickie cam: position **45, 637**, bounding box **758 × 422**
- The intermission screen shows Up Next, who's still in, and who went home in each game. It updates by itself.

**Host panel dock:** **Docks → Custom Browser Docks**. Name it `Least Games`, use the URL `https://YOUR-GITHUB-NAME.github.io/least-games/host.html`, and click **Apply**.

**URL options (add to the end of either page's URL):**
- `?bg=0` makes the background see-through.
- `?cams=0` hides the cam frames and closes the holes.
- Use both together like this: `?bg=0&cams=0`.

---

## Step 4: Streamer.bot (`!join` linking)

When players join, their phone shows a code such as `!join K7QX`. They type it once in YouTube chat. Your host panel sees the message through Streamer.bot and links the player to their YouTube account, which brings in their profile picture and their YouTube ID for prizes.

- Streamer.bot's **WebSocket Server** must be running. It already is for bingo: `127.0.0.1`, port `8080`.
- In the host panel, under **Streamer.bot**, click **Connect** and tick **Connect automatically**.
- If you turned on WebSocket authentication, enter the password first.
- No Streamer.bot actions or C# are needed for this part.
- If someone can't get linked, click **Link** next to their name to let them play without it.

---

## Running a game night

1. Post the link in the Discord game-codes channel. The host panel's **Copy Discord message** button writes the message for you.
2. Players join. Each one types their `!join CODE` in YouTube chat.
3. Click **Auto-plan from N players**. It sets each game's cut line so the night ends with 2 players. You can type over any number.
4. For each game:
   1. Click **Load**. The rules show on the overlay and the phones.
   2. Click **Start**.
   3. Watch the live results in the panel.
   4. Click **Confirm** to eliminate players. The overlay plays the ELIMINATED splash.
   5. Click **Next**.
5. **Group Sacrifice:**
   - The groups show on the overlay. Unmute players in Discord for the discussion.
   - Voting locks when the timer runs out.
   - Reveal one group at a time.
6. **Circle of Trust:**
   1. Pick the giver. The suggestion is whoever has given the fewest times.
   2. Start the round. The giver picks on their phone.
   3. Click **Deliver the box**. The receiver can tap a guess on their phone right away and change it until you reveal.
   4. Let them talk, then click **Start guess countdown**, or **Reveal now** if they've already locked in.
   5. Click **Reveal**, then **Eliminate**.
   - If the giver stalls, click **Pick for them**.

Eliminated players stay on their phones as the Jury. They play Tower Stack as ghosts (ghosts never count toward cuts).

**Keep the host panel open** (the OBS dock is ideal). It runs the timers that lock votes and end games.

---

## Version 2 games: host notes

- **Skill games** (Red Light, Glass Bridge, Dalgona, Memory Tiles) work exactly like Tower Stack: **Load → Start → watch the live ranking → Eliminate**. Each has its own default length, which you can change before starting.
- **Allegiance Chain:**
  1. Pick the first saver. The suggestion is the top scorer from the last skill game.
  2. Click **Start the chain**.
  3. Each saver picks on their phone, and the overlay updates live.
  4. If a saver stalls for 30 seconds, the highest scorer left is saved for them. Use **Pick for them now** to skip the wait.
- **The Train:**
  1. Pick the captain and click **Start**.
  2. The captain picks riders on their phone. You see the picks in the secret box.
  3. Reveal the riders one at a time, then click **Eliminate**.
  - If the captain sends the train in time, a 50M coin bonus is recorded for the payout system that comes later.

## Version 3: the full show

**Full-night lineup.** In the Round plan card, click **Full-night lineup**. It loads all 14 games:

Buyout → Tower Stack → Red Light → Group Sacrifice → Glass Bridge → Clock Out → The Train → Dalgona → Marbles → Allegiance Chain → Memory Tiles → Elimination Vote → Circle of Trust → What's in the Box.

That's about 4 hours. Remove games with ✕ for a shorter night, then click **Auto-plan**.

**The Buyout (opener):**
1. Click **Open the Buyout**. Players tap "Take the money and leave."
2. When it closes, click **Send them home + record payouts**. Their shares of the pot are recorded.
3. Click **Auto-plan** again so the cut lines fit the new player count.

**Clock Out:** a skill game with three rounds that alternate between HOLD and COUNT. Highest total survives. Same buttons as the other skill games.

**Marbles:** players are paired off, and anyone left over gets a bye (the top scorer). Pairs play at their own pace on their phones. When time runs out, whoever has more marbles wins. Exactly half the paired players go home.

**Elimination Vote:**
1. Click **Start voting**. Only you can see the live tally.
2. Voting locks by itself when time runs out.
3. Click **Reveal the votes**, then **Eliminate**.

**Jury Jackpot (100,000,000):** eliminated players earn points two ways:
- **Ghost play:** they keep playing skill games. Top ghost +100, then 70, 50, 35…
- **Predictions:** they pick who goes home in each game. A correct pick is +100.

The leaders show on the intermission screen. You award the jackpot at the end of the finale.

**What's in the Box finale:**
1. **Before the show:** fill in the **Mystery box** card (what's inside and its coin value) and click **Seal the box**. Only you can see it. The overlay shows the time it was sealed.
2. When exactly 2 players are left, load the finale and click **Start the showdown**. It's one Clock Out round, and the winner chooses.
3. Optional: offer a sweetener to take the box.
4. Click **Reveal their choice**, then **Open the box**. Payouts are recorded automatically.
5. Click **Award the Jury Jackpot**, then **End the show**.

## Paying coins through Streamer.bot

Every prize lands in the **Coin payouts** card: Buyout shares, the Train captain's bonus, the finale and the Jury Jackpot. To pay them automatically:

1. In Streamer.bot, create an action named exactly **`Least Games - Pay`**. Give it one **Core → C# → Execute C# Code** sub-action, paste in `streamerbot/Least Games - Pay.cs` from this zip, then click **Compile** and **Save**. It needs no trigger.
2. In the host panel, connect Streamer.bot (Streamer.bot card).
3. Click **Pay N via Streamer.bot**. Each winner's coins are added and announced in chat.

Notes:
- Players who weren't linked with `!join`, and test bots, are marked ⚠ and can't be paid automatically. Pay those by hand, then click **Mark all paid**.
- **Before paying out big prizes:** your other coin actions still store coins as `int`, which caps balances at about 2.1 billion. The Pay action uses `long`, but switch your other coin actions to `long` too.

## Known limits

- Players' tower heights come from their own phones. A determined cheater with browser dev tools could fake a score. That's fine for a community show, but worth knowing.
- If a player clears their browser or switches devices, they come back as a new player. Kick the old entry in the host panel.

---

## Mini games

The round plan has a **Mini games** section with 41 community mini games. They load, start, rank and cut exactly like the skill games. The games themselves come from the community games site, so there is one copy to look after. Players who are out play their own separate copy of each one at the same time, against the other ghosts, for jury points. Nothing they do can touch the real game. The head-to-head ones need at least two ghosts.
