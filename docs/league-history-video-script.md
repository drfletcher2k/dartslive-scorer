# Every Game Leaves a Mark

60-second league-history visualization. Audience: everyone who has played, including occasional players and players without a win. Tone: familiar, competitive, celebratory. This tells the history of our recorded Cricket games, starting in May 2026, as confirmed by the league owner.

## Timed script

| Time | Picture and on-screen text | Voiceover |
| --- | --- | --- |
| 00:00–00:05 | A dart lands. The title appears, then the first valid saved game: **May 22, 2026 · Jack wins**. Jack and Boo Piece light up around the board. | “Every game leaves a mark. Our recorded story starts in May twenty twenty-six.” |
| 00:05–00:12 | The date cursor advances from **May 22, 2026** through the later results. Player names join on their first recorded appearance; a game counter starts climbing. | “Then the names keep coming. New rivals. Familiar faces. Everyone becomes part of the story.” |
| 00:12–00:27 | Animate cumulative-win lines through the full history, with names attached to the lines. Each win creates a step; briefly highlight the winner and all participants. Pause at the endpoint: **Dan 65 · Tobby 54 · Albie 28 wins**. Smaller lines remain visible. Label: **Recorded wins · cumulative**. | “Watch the wins build, and the lead change hands. At the latest result: Dan, sixty-five. Tobby, fifty-four. Albie, twenty-eight.” |
| 00:27–00:38 | Rewind the cursor to **May 30, 2026**. Stamp **9 ROUNDS · TOBBY**. Advance to **Aug 28 · Tobby matches it**, then **Nov 25 · Dan ties it**. Hold both names beside the same nine-round marker. | “Tobby sets the nine-round benchmark, then does it again. In November, Dan joins him. The record is shared.” |
| 00:38–00:48 | A second timeline begins at **Sep 24, 2026 · Marks per round tracking begins**. Show measured single-game MPR dots over time, highlighting successive outright record highs. Land on **Dan · 3.22 MPR · Nov 25**; beside it, **BB · 3.00 MPR · same game**. Expand MPR as **marks per round**. | “Once marks per round are tracked, another race begins. Dan reaches three point two two. BB hits three in that same game.” |
| 00:48–00:55 | Quick milestone cards: **Dan · 7 straight league-game wins**, then **170 recorded games**. Resolve the animated charts into a final snapshot dated **Dec 12, 2026**. | “Dan strings together seven straight wins. One hundred seventy games recorded. And every player has helped write this.” |
| 00:55–01:00 | A stationary grid of every recorded player name, including players with zero wins. Header: **EVERY GAME LEAVES A MARK**. Footer: **Who writes the next record?** Music lands; hold the grid for the full five seconds. | “Who's writing the next record?” |

Voiceover: 110 words, leaving room for chart pauses and record reveals. Record each line to its scene boundary; the final edit must end at 01:00.

## Visual direction

- Produce a 1920×1080 landscape master. Use a dark board-inspired background, stable player colors, large numbers and direct name labels. Keep dates, game counter and metric labels in consistent positions.
- Let the advancing date and changing results drive the motion. Use short impact sounds for new records, a softer sound for matching a record, and a restrained rising music bed under the voiceover.
- For the wins chart, show every player from their first appearance, including a zero-win baseline marker. Keep the leading three labels prominent; put overlapping lower labels in a fixed side legend. Ties share the same win value. Do not give a tied player a higher value for visual separation.
- Animate results in timestamp order. Exclude the two invalid 2025 entries from every chart, counter, record calculation and first-appearance event. Within recorded periods, advance by games and show the date changing; do not imply evenly spaced calendar time. Wins change only when a recorded game finishes.
- For MPR, plot only saved player measurements, with gaps where measurements are absent. An animated high-water line can connect record events; label it **best recorded MPR**, so it cannot be mistaken for average performance. Announce a new record only after comparing every measurement in that game; simultaneous ties receive shared credit.
- In the final grid use these display names: **Abs McGee, Albie, Arva, BB, big fox, Boo Piece, Carl, Cashe, Dan, Edwards, Graham, Grets, Jack, J-Bone, Stoner, Tim, Tobby, Whitey**. Treat `carl` and `Carl` as one display identity for this draft; preserve both raw spellings in the source. No other aliases are merged.

## Verified facts and editorial boundaries

Source: read-only snapshot of `data/history.json`, inspected December 13, 2026; the video uses only results dated May 1, 2026 onward (America/New_York). The owner confirmed that play began in May 2026. The two 2025 entries are excluded pending a decision about deleting them or correcting their dates in the protected source file. Dates below use America/New_York. The app's `recordCricketResult()` stores this history; it is not a complete archive of every supported game mode.

| Fact | Snapshot evidence |
| --- | --- |
| Coverage | 170 included games; earliest May 22, 2026; latest December 12, 2026. The raw file still contains 172 entries, including the two excluded 2025 results. |
| Opening | First valid entry: Jack defeats Boo Piece on May 22, 2026, in 22 rounds. No 2025 opening or year-long gap appears in the film. |
| Player participation | 19 included raw name strings; 18 display identities under the case-only Carl assumption above. Include everyone in the valid-date results, without the leaderboard's ten-game eligibility filter. Maddox appears only in the excluded entries; omit him until valid participation is established. |
| Most recorded wins | Dan 65; Tobby 54; Albie 28. These are totals, not a claim about relative skill or equal playing opportunity. Dan has 164 appearances, Tobby 122, Albie 119. |
| Lowest recorded game-round count | 9 rounds: Tobby on May 30 and August 28, 2026; Dan on November 25, 2026. Show all three occurrences. The games had two, three and four players respectively. This is the stored rounds metric, not elapsed time or individual darts thrown. |
| MPR coverage | 115 games contain MPR, beginning September 24, 2026; 55 included games lack it. Missing values are unknown, never zero. |
| Highest saved single-game MPR | Dan 3.22 on November 25, 2026; BB has 3.00 in that same game. Neither is a career average. |
| Longest consecutive winning run across league games | Dan, 7; achieved in two separate runs ending November 19 and November 25, 2026. This counts consecutive archive games won, not a personal streak that skips games he did not enter. |

Unmodified raw snapshot SHA-256: `13334973ca4f2e528f52d09463aaf95269affc2efc2d06cd652c413ca3de8fcc`.

The owner-confirmed league start is May 2026; May 22 is the first included saved result. Records mean records within the included results. The saved rounds minimum is nine; do not replace it with an eight-round claim without an additional saved result.

## Other supported stories

If a later edit replaces one of the main scenes, these can be calculated from the same data without extending the runtime:

- **First-win moments:** spotlight players at their first recorded win, with their preceding appearance count.
- **Personal bests:** celebrate each player's best saved MPR, including players who did not win that game; enforce the same measurement start date.
- **Rivalries:** count wins only in games where both named players participated; label multiplayer results accordingly.
- **Form changes:** reproduce the app's rolling 60-day wins/expected-wins rating at each historical date, with its ten-game threshold. Explain 1.0× as the equal-chance baseline adjusted for field size, and leave ineligible intervals blank. This is a separate view from cumulative wins.
- **Participation milestones:** first appearance and 10th, 50th or 100th recorded game; these give occasional players a place in the story too.

Dart-by-dart replays, nine-dart finishes, 180 counts, bull totals, checkout percentages and points-per-dart trends cannot be reconstructed from this history: it stores outcomes, some round counts and later MPR, rather than throw logs. Do not invent those visuals as historical events.
