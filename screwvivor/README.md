# Screwvivor

Outwit, Outplay, Out Screw. A Survivor-style game for the Bad Parent Gaming community, played on phones, run from a host dock, and shown in OBS.

## Pages

| Page | Who uses it | What it does |
|---|---|---|
| `screwvivor/host.html` | Ferb | Host dock: runs the game, shows every secret (chats, bags, votes, idol spots), picks challenges, controls what the stream shows |
| `screwvivor/play.html?k=CODE` | Players | Join, pick an avatar, walk the island, talk, work, search, play challenges, vote |
| `screwvivor/stream.html` | OBS browser source, 1920×1080 | The island zone you pick, challenge progress, tribal council, the final reveal. Never shows anything secret |

Add `?demo` to any page to test everything between browser tabs with no Firebase (for example `host.html?demo` and a few `play.html?k=CODE&demo` tabs).

## Setup

1. Upload this whole `screwvivor` folder to the root of the `least-games` repo.
2. Firebase console → Realtime Database → Rules: replace the rules with `database.rules.json` from this download. It keeps the Least Games rules exactly as they were and adds a new `sv` section. Screwvivor never touches Least Games data.
3. Open `host.html` and sign in with the Least Games host account. A join code is made for you; copy the join link into the Discord.

## How a day runs

Each day follows the "Each day runs" setting (default `camp,challenge,camp,tribal`). The big button in the host dock always does the next thing.

- **Camp**: players walk the island. Working a job (Water Well, Coconuts, Firewood, Tend Fire, Fishing) earns a credit every "Seconds of work per credit" (default 45; set it to 0 for the old rule of one credit for working more than half the camp), up to the cap. Nobody can talk to someone who is working.
- **Screws**: instead of an advantage, players can spend credits to screw someone. Before a challenge: a 3-second late start or a fogged screen for 10 seconds (you tick which are for sale). At camp, from the Bag: freeze someone's job time or mute their chats for a minute. Victims learn they were screwed but not by whom; you see who in the host dock and the log, and the stream reveals all screws at the end. One screw per player per challenge and per camp.
- **Talking**: walk up to someone and press Talk. Players can message, ask who someone is voting for, or tell someone a name. Answers can be lies. When half the tribe has said the same name, everyone gets an alert. Paying a credit keeps your name out of the count.
- **Searching**: press Look anywhere. One Hidden Immunity Idol, one Steal a Vote and one Extra Vote are hidden at a time. When one is played, or its holder goes home, it's hidden somewhere new.
- **Challenge**: players can buy that challenge's advantage with credits, then everyone plays on their phone. The winner gets immunity. Snack Attack, Plinko, Face Off and Grab the Cookies put everyone on one shared board; the host page settles who caught, grabbed or matched first, so keep the host page open during them.
- **Tribal council**: open voting, play idols, read the votes one at a time. Ties follow Survivor: a revote where the tied players don't vote, then a deadlock where you either accept the tribe's agreement or draw rocks among everyone not tied and not immune.
- **Jury and final**: the jury is always an odd number, so the final vote can't tie. At two players left, the jury votes for the Sole Screwvivor. The stream then shows every vote and every advantage found.

## Host tools

- **Stream shows**: pick any zone, the whole island, or the **Title screen** (logo, day and castaways left; use it between phases).
- **Give…** in a player's bag cell hands them an advantage. Only they see it.
- **Talk timer** at tribal: 1, 2 or 3 minutes, shown on the stream.
- **Challenge**: pick the game and its settings, and tick which advantages are for sale: the game's own advantage and/or a 3-second head start (races and score games only).
- **Offline** shows next to a player whose phone has dropped. Phones show "Reconnecting…" and pick up where they left off.
- **Download the full game log** at any time. Every finished game is also saved in Firebase under `sv/hostonly/archive`.
- If the host page is refreshed, the game carries on from where it was, including a challenge in progress.
- On a new day the stream shows a "Previously on Screwvivor" card for 15 seconds, and once there's a jury it sits in its own box at tribal.

## The jury keeps playing

- Jurors play every solo challenge on their phones (not the four shared-board games). They can't win immunity: they race each other. The best juror earns favors (2 by default), and the second-best earns 1 when there are 3 or more jurors.
- During camp, a juror can spend favors on a player still in the game: **give a credit** (1 favor) or **whisper a hint** naming which of the 9 areas a hidden advantage is in (2 favors). The juror chooses whether the player learns who sent it. A hint goes only to the player's phone; the juror never sees where the item is. You always see who sent what. You see every gift, and the stream reveals them at the end.
- **Buyback**: once per game, a juror with enough favors (6 by default) can buy back into the game with 0 credits and an empty bag. The stream and every phone announce it. Buybacks close once 3 players are left (a setting). Set the cost to 0 to turn buybacks off.
- With a buyback the jury can end up an even number. If the final jury vote ties, the deadlock is settled by a random draw (rocks).

## Tribal council: voice or text

Set "Tribal council mode" in the settings.
- **Voice**: everyone talks in Discord; you run it out loud.
- **Text**: Peff asks questions on screen. In the tribal panel, pick a question from the list (or type your own) and who answers. Their typed answer shows on the stream and on every phone. Use **Hide** on any answer you don't want on stream. In self-moderated mode Peff asks a few on his own. At the final tribal in text mode, each juror can type up to 2 questions for the finalists.

## Test bots

In the lobby, type how many bots you want (up to 14) and press **Add bots** in the Players box. Bots play everything through the same rules as phones:
- At camp they walk around, work jobs, search, chat with you, answer when you ask who they're voting for, and tell each other names (one target each day, so the 50% alert gets tested).
- Before a challenge some buy advantages or screw someone.
- They play every challenge, including the shared-board ones, and jurors play for favors and send gifts.
- At tribal they answer Peff's questions and vote (often for the day's target), play idols they hold, and vote at the final.

Bots run on the host page, so keep it open. Press **Remove all bots** before a real game. Turn on self-moderated mode to watch a whole game play out on its own.

## Self-moderated mode

The "Switch to self-moderated" button runs every phase on timers, picks challenges at random (or from the ids you list), reads the votes itself and hides every secret on the host page. You can then play on your phone. Switch back at any time.
