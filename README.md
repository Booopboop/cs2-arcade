# CS2 Arcade

A free, non-commercial collection of small browser games about Counter-Strike 2 pro players, plus a Pick'em simulator for CS2 Majors. Built for fun for the CS2 community.

## Games

| Game | Route | What it is |
|---|---|---|
| CS2 Strikle | `/strikle` | Daily Wordle-style guesser: guess the pro from team, nationality, age, role and Major appearances. |
| Team Strikle | `/team-strikle` | The same idea, guessing a team instead of a player. |
| Frag Chain | `/chain` | Pass-and-play name chain: each pro's name must start with the last letter of the previous one. |
| CS Wordle | `/wordle` | Daily 5-letter Wordle using CS terminology. |
| Stat Duel | `/duel` | Higher or lower on age and Major appearances, endless streak. |
| Immaculate Grid | `/grid` | Fill a 3×3 grid with pros matching each row and column. |
| Connections | `/connections` | Find the four hidden groups of four players. |
| Memory Match | `/memory` | Flip cards to find teammates. |
| Pro Trivia | `/trivia` | Ten auto-generated multiple-choice questions. |
| Who Am I? | `/whoami` | Reveal hints one at a time, then guess the pro. |
| Odd One Out | `/oddoneout` | Three of four pros share something; spot the one who doesn't. |
| Name Sprint | `/sprint` | Name as many pros as you can in 60 seconds. |
| Emoji Clue | `/emoji` | Flag, role emoji and team initials: guess the pro. |
| Roster Recall | `/roster` | Name a whole team's roster from memory. |
| Major Pick'em | `/major` | Simulates a CS2 Major (Swiss stage and playoffs) to suggest Pick'em picks. |

## Data and attribution

Player, team, placement and match data comes from [Liquipedia](https://liquipedia.net/counterstrike/) through the [LiquipediaDB API](https://api.liquipedia.net/), used under Liquipedia's free API plan. Liquipedia content is licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), so the data files derived from it (in `data/`) are shared under the same license.

How the API is used:

- **Players** (`/v3/player`): name, team, nationality, birth date (for age) and role for about 300 active pros, plus a few retired legends.
- **Placements** (`/v3/placement`): each player's Major appearances, counted from tier-1 events with "Major" in the name.
- **Matches** (`/v3/match`): series results and team ratings for the Major Pick'em simulator.

Nothing calls the API when someone visits the site. Small scripts fetch the data in batches, cache it as JSON in `data/`, and the site reads those files. The scripts are written to respect the API's rate limit: they batch many players into one request and stop at the first rate-limit response instead of retrying.

This project is not affiliated with Valve, Liquipedia or Team Liquid.

## Running locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Refreshing the data

You only need this if you want newer data than what's committed. It needs your own Liquipedia API key: copy `.env.example` to `.env.local` and fill in `LIQUIPEDIA_API_KEY`. Never commit `.env.local`.

| Command | What it does |
|---|---|
| `npm run refresh:liquipedia` | Rebuilds the player list (team, nationality, age, role). |
| `npm run refresh:liquipedia:majors` | Fills in each player's Major appearances. |
| `npm run add:liquipedia -- <name> [<name> ...]` | Adds specific players, such as retired legends. |
| `npm run major:fetch` | Downloads match history for the Pick'em simulator. |
| `npm run major:build` | Builds team ratings and the simulation data from the fetched matches. |
| `npm run major:live` | Updates results while a Major is being played. |
| `npm run major:backtest` | Checks the simulator's predictions against past Majors. |

## Tech

Next.js (App Router), React, TypeScript and Tailwind CSS.

## License

- **Code:** [MIT](LICENSE).
- **Data** derived from Liquipedia (the files in `data/`): [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), credited to Liquipedia.
- **Team logos** are the teams' trademarks, so they aren't included in this repo or shown on the site. The Major simulator shows team initials instead.
