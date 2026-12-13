import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';
import { Header, DateBadge, NameChip, Stamp } from './components';
import { C, FONT, data, color, clamp, ease, fadeIn, rise, sceneOpacity, monthTicks, S } from './theme';

const G = data.games;
const N = G.length;
const len = (k: keyof typeof S) => S[k][1] - S[k][0];
const byFirst = [...data.players].sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
const top3 = data.players.slice(0, 3);
const num: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' };

// appsAt[name][i] = appearances up to and including game i.
const appsAt: Record<string, number[]> = {};
for (const p of data.players) {
  let c = 0;
  appsAt[p.name] = G.map((g) => (g.players.includes(p.name) ? ++c : c));
}

// ---------------------------------------------------------------- 1. Title
export const TitleScene: React.FC = () => {
  const f = useCurrentFrame();
  const g0 = G[0];
  const losers = g0.players.filter((p) => p !== g0.winner);
  const ring = interpolate(f, [8, 34], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('title'), 0), fontFamily: FONT }}>
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        <g transform={`translate(960 300) scale(${interpolate(f, [0, 12], [0.8, 1], { ...clamp, easing: ease })})`} opacity={fadeIn(f, 0, 10)}>
          {[150, 128, 92, 72, 30, 12].map((r, k) => (
            <circle key={r} r={r} fill={k === 5 ? C.red : 'none'} stroke={k % 2 ? C.red : C.green} strokeWidth={k === 5 ? 0 : 5} opacity={0.9} />
          ))}
          <circle cx={18} cy={-22} r={7} fill={C.gold} opacity={f >= 8 ? 1 : 0} />
          <circle cx={18} cy={-22} r={10 + ring * 120} fill="none" stroke={C.gold} strokeWidth={4 * (1 - ring)} opacity={(1 - ring) * (f >= 8 ? 1 : 0)} />
        </g>
      </svg>
      <div style={{ position: 'absolute', top: 495, width: '100%', textAlign: 'center', opacity: fadeIn(f, 14, 16), transform: `translateY(${rise(f, 14, 18)}px)` }}>
        <div style={{ color: C.text, fontSize: 100, fontWeight: 800, letterSpacing: 4 }}>EVERY GAME LEAVES A MARK</div>
        <div style={{ color: C.muted, fontSize: 36, fontWeight: 600, marginTop: 8, opacity: fadeIn(f, 28, 14) }}>
          Our recorded league history · {data.totals.firstDate.replace(/, \d{4}$/, '')} – {data.totals.lastDate}
        </div>
      </div>
      <div style={{ position: 'absolute', top: 735, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: fadeIn(f, 70, 12), transform: `translateY(${rise(f, 70)}px)` }}>
        <div style={{ color: C.gold, fontSize: 24, fontWeight: 700, letterSpacing: 4 }}>FIRST RECORDED GAME</div>
        <div style={{ color: C.text, fontSize: 48, fontWeight: 700, margin: '6px 0 18px' }}>{g0.date} · {g0.winner} wins</div>
        <div style={{ display: 'flex', gap: 22 }}>
          <NameChip name={g0.winner} glow={fadeIn(f, 82, 10)} />
          {losers.map((p) => <NameChip key={p} name={p} glow={fadeIn(f, 90, 10) * 0.45} />)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. Participation
export const PeopleScene: React.FC = () => {
  const f = useCurrentFrame();
  const pos = interpolate(f, [12, 192], [0, N - 1], { ...clamp, easing: ease });
  const g = Math.floor(pos);
  const game = G[g];
  const seen = byFirst.filter((p) => p.first <= g).length;
  const maxApps = Math.max(...data.players.map((p) => p.apps));
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('people')), fontFamily: FONT }}>
      <Header f={f} kicker="Participation" title="The names keep coming" />
      <DateBadge date={game.date} sub={`Game ${g + 1} of ${N} · ${seen} players so far`} />
      <div style={{ position: 'absolute', left: 120, top: 222, width: 1680, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 104, gap: '14px 24px' }}>
        {byFirst.map((p) => {
          const a = Math.max(0, Math.min(1, (pos - p.first + 1) / 4));
          const apps = p.first <= g ? appsAt[p.name][g] : 0;
          const inGame = p.first <= g && game.players.includes(p.name);
          return (
            <div key={p.name} style={{ opacity: a, transform: `scale(${0.92 + 0.08 * a})`, background: inGame ? 'rgba(255,255,255,0.09)' : C.panel, border: `2px solid ${inGame ? color(p.name) : C.panelBorder}`, borderRadius: 14, padding: '14px 22px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 16, height: 16, borderRadius: '50%', background: color(p.name) }} />
                <span style={{ color: C.text, fontSize: 32, fontWeight: 700, flex: 1 }}>{p.name}</span>
                <span style={{ color: C.muted, fontSize: 26, fontWeight: 600, ...num }}>{apps} {apps === 1 ? 'game' : 'games'}</span>
              </div>
              <div style={{ height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.07)', marginTop: 12 }}>
                <div style={{ width: `${(apps / maxApps) * 100}%`, minWidth: apps ? 8 : 0, height: 8, borderRadius: 4, background: color(p.name) }} />
              </div>
              <div style={{ color: C.dim, fontSize: 20, fontWeight: 600, marginTop: 6 }}>First game {G[p.first].short}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. Nine-round record
export const RoundsScene: React.FC = () => {
  const f = useCurrentFrame();
  const rec = data.roundsRecord;
  const hits = [50, 125, 200].slice(0, rec.games.length);
  const keysF = [0, 24, ...hits, 262];
  const keysP = [N - 1, 0, ...rec.games.map((r) => r.i), N - 1];
  const pos = interpolate(f, keysF, keysP, { ...clamp, easing: ease });
  const g = Math.round(pos);
  const L = 150, R = 1160, T = 250, B = 830;
  const withR = G.filter((x) => x.rounds !== null) as (typeof G[number] & { rounds: number })[];
  const maxR = Math.max(...withR.map((x) => x.rounds));
  const lo = rec.rounds - 1;
  const x = (i: number) => L + (i / (N - 1)) * (R - L);
  const y = (r: number) => T + ((r - lo) / (maxR - lo)) * (B - T);
  const ticks = monthTicks(G.map((_, i) => i), (i) => G[i].ts, x);
  const yt = [rec.rounds, 15, 20, 25, 30, 35, 40].filter((v) => v <= maxR);
  const holders = [...new Set(rec.games.map((r) => r.winner))].map((n) => ({ n, c: rec.games.filter((r) => r.winner === n).length }));
  const stampText = (k: number) => {
    const r = rec.games[k];
    const prev = rec.games.slice(0, k).map((p) => p.winner);
    const verb = k === 0 ? 'sets the mark' : prev.includes(r.winner) ? 'matches it' : 'ties it';
    return { title: `${rec.rounds} ROUNDS · ${r.winner.toUpperCase()}`, sub: `${r.date} · ${verb} · ${r.fieldSize}-player game` };
  };
  const shared = fadeIn(f, 232, 14);
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('rounds')), fontFamily: FONT }}>
      <Header f={f} kicker="Record · fewest rounds" title="The nine-round benchmark" />
      <DateBadge date={G[g].date} sub={f < 26 ? 'Rewinding…' : `Game ${g + 1} of ${N}`} />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={v === rec.rounds ? C.gold : C.grid} strokeWidth={v === rec.rounds ? 2 : 1} strokeDasharray={v === rec.rounds ? '10 8' : undefined} />
            <text x={L - 16} y={y(v) + 8} fill={v === rec.rounds ? C.gold : C.muted} fontSize={22} textAnchor="end" fontWeight={v === rec.rounds ? 800 : 400}>{v}</text>
          </g>
        ))}
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={x(t.at)} x2={x(t.at)} y1={B} y2={B + 10} stroke={C.muted} />
            <text x={x(t.at) + 4} y={B + 36} fill={C.muted} fontSize={22}>{t.label}</text>
          </g>
        ))}
        {withR.filter((w) => w.i <= pos).map((w) => (
          <circle key={w.i} cx={x(w.i)} cy={y(w.rounds)} r={w.rounds === rec.rounds ? 9 : 6} fill={color(w.winner)} opacity={w.rounds === rec.rounds ? 1 : 0.55} />
        ))}
        {rec.games.map((r, k) => {
          const o = fadeIn(f, hits[k], 8);
          const ring = interpolate(f, [hits[k], hits[k] + 20], [0, 1], clamp);
          return o > 0 ? (
            <g key={r.i} opacity={o}>
              <circle cx={x(r.i)} cy={y(rec.rounds)} r={14 + 30 * ring} fill="none" stroke={C.gold} strokeWidth={3} opacity={1 - ring} />
              <circle cx={x(r.i)} cy={y(rec.rounds)} r={14} fill="none" stroke={C.gold} strokeWidth={3} />
              <text x={x(r.i)} y={y(rec.rounds) - 50} fill={color(r.winner)} fontSize={24} fontWeight={800} textAnchor="middle">{r.winner}</text>
              <text x={x(r.i)} y={y(rec.rounds) - 24} fill={C.text} fontSize={21} fontWeight={600} textAnchor="middle">{r.short}</text>
            </g>
          ) : null;
        })}
        <line x1={x(pos)} x2={x(pos)} y1={T} y2={B} stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
        <text x={L} y={B + 70} fill={C.dim} fontSize={20}>Rounds per game, fewer at the top. Saved round count (not darts thrown); {N - withR.length} games without one are not shown.</text>
      </svg>
      <div style={{ position: 'absolute', left: 1220, top: 230, width: 600 }}>
        {rec.games.map((_, k) => { const s = stampText(k); return <Stamp key={k} f={f} start={hits[k]} title={s.title} sub={s.sub} soft={k > 0} />; })}
        {shared > 0 ? (
          <div style={{ opacity: shared, transform: `translateY(${rise(f, 232)}px)`, marginTop: 14, padding: '16px 22px', borderRadius: 12, background: 'rgba(245,197,66,0.12)', border: `1px solid ${C.gold}` }}>
            <div style={{ color: C.gold, fontSize: 24, fontWeight: 800, letterSpacing: 3 }}>SHARED RECORD</div>
            <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 4 }}>{holders.map((h) => `${h.n} ×${h.c}`).join(' · ')}</div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5. MPR
export const MprScene: React.FC = () => {
  const f = useCurrentFrame();
  const M = data.mpr.gameCount;
  const pos = interpolate(f, [48, 228], [0, M - 1], { ...clamp, easing: ease });
  const L = 150, R = 1200, T = 240, B = 830;
  const vMax = Math.ceil((data.mpr.top.v + 0.3) * 2) / 2;
  const x = (k: number) => L + (k / (M - 1)) * (R - L);
  const y = (v: number) => B - (v / vMax) * (B - T);
  const kToI = useMemo(() => { const m: number[] = []; data.mpr.points.forEach((p) => (m[p.k] = p.i)); return m; }, []);
  const ticks = monthTicks(kToI, (i) => G[i].ts, x);
  const recs = data.mpr.records;
  const curRec = [...recs].reverse().find((r) => r.k <= pos) ?? null;
  const top = data.mpr.top;
  const second = data.mpr.sameGame[0];
  const intro = Math.min(fadeIn(f, 0, 10), interpolate(f, [44, 58], [1, 0], clamp));
  const fin = fadeIn(f, 236, 12);
  let d = '';
  recs.filter((r) => r.k <= pos).forEach((r, n, arr) => {
    d += n === 0 ? `M ${x(r.k)} ${y(r.v)}` : ` H ${x(r.k)} V ${y(r.v)}`;
    if (n === arr.length - 1) d += ` H ${x(pos)}`;
  });
  const curI = kToI[Math.floor(pos)];
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('mpr')), fontFamily: FONT }}>
      <Header f={f} kicker="MPR = marks per round" title="Another race begins" />
      <DateBadge date={f < 48 ? data.totals.mprStart : G[curI].date} sub={`${data.mpr.gameCount} games with saved MPR`} />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        {Array.from({ length: vMax * 2 + 1 }, (_, k) => k / 2).map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={C.grid} strokeWidth={Number.isInteger(v) ? 1.5 : 0.7} />
            {Number.isInteger(v) ? <text x={L - 16} y={y(v) + 8} fill={C.muted} fontSize={22} textAnchor="end">{v.toFixed(1)}</text> : null}
          </g>
        ))}
        <text x={L} y={T - 22} fill={C.muted} fontSize={22}>Single-game MPR, every saved player measurement</text>
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={x(t.at)} x2={x(t.at)} y1={B} y2={B + 10} stroke={C.muted} />
            <text x={x(t.at) + 4} y={B + 36} fill={C.muted} fontSize={22}>{t.label}</text>
          </g>
        ))}
        {data.mpr.points.filter((p) => p.k <= pos).map((p, n) => (
          <circle key={n} cx={x(p.k)} cy={y(p.v)} r={6} fill={color(p.name)} opacity={0.75 * Math.min(1, (pos - p.k + 1) / 3)} />
        ))}
        <path d={d} fill="none" stroke={C.gold} strokeWidth={4} />
        {recs.filter((r) => r.k <= pos).map((r) => (
          <rect key={r.k} x={x(r.k) - 8} y={y(r.v) - 8} width={16} height={16} fill={C.gold} transform={`rotate(45 ${x(r.k)} ${y(r.v)})`} />
        ))}
        {curRec ? <text x={Math.min(x(pos) + 14, R - 10)} y={y(curRec.v) - 16} fill={C.gold} fontSize={22} fontWeight={700} textAnchor={x(pos) + 14 > R - 200 ? 'end' : 'start'}>best recorded MPR</text> : null}
        {fin > 0 ? (
          <g opacity={fin}>
            <circle cx={x(top.k)} cy={y(top.v)} r={18} fill="none" stroke={color(top.holders[0])} strokeWidth={4} />
            {second ? <circle cx={x(top.k)} cy={y(second.v)} r={16} fill="none" stroke={color(second.name)} strokeWidth={3} /> : null}
          </g>
        ) : null}
        <text x={L} y={B + 70} fill={C.dim} fontSize={20}>No MPR saved for the first {data.totals.mprMissingGames} games: unknown, not zero. Single-game values, not career averages.</text>
      </svg>
      {intro > 0 ? (
        <div style={{ position: 'absolute', left: L, width: R - L, top: 430, textAlign: 'center', opacity: intro }}>
          <div style={{ display: 'inline-block', padding: '24px 40px', borderRadius: 16, background: 'rgba(10,14,19,0.92)', border: `2px solid ${C.gold}` }}>
            <div style={{ color: C.gold, fontSize: 54, fontWeight: 800 }}>{data.totals.mprStart}</div>
            <div style={{ color: C.text, fontSize: 34, fontWeight: 600 }}>Marks per round tracking begins</div>
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 1270, top: 240, width: 530 }}>
        <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>BEST RECORDED MPR</div>
        {curRec && f < 236 ? (
          <div style={{ marginTop: 8 }}>
            <div style={{ color: C.gold, fontSize: 88, fontWeight: 800, ...num }}>{curRec.v.toFixed(2)}</div>
            <div style={{ color: C.text, fontSize: 34, fontWeight: 700 }}>{curRec.holders.join(' & ')} · {curRec.short}</div>
          </div>
        ) : null}
        {fin > 0 ? (
          <div style={{ marginTop: 16 }}>
            <Stamp f={f} start={236} title={`${top.holders.join(' & ')} · ${top.v.toFixed(2)} MPR`} sub={`${top.date} · highest saved single game`} />
            {second ? <Stamp f={f} start={250} soft accent={color(second.name)} title={`${second.name} · ${second.v.toFixed(2)} MPR`} sub="Same game" /> : null}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 6. Milestones + ranking snapshot
const RT = data.rating;
const rank60 = (n: string) => RT.ranking60.find((r) => r.name === n);
export const MilestonesScene: React.FC = () => {
  const f = useCurrentFrame();
  const st = data.streak;
  const grow = interpolate(f, [70, 130], [0, 1], { ...clamp, easing: ease });
  const scaleMax = Math.max(2, Math.ceil(Math.max(...RT.ranking60.map((r) => r.rating)) * 2) / 2);
  const card = (start: number, big: string, label: string, sub: string) => (
    <div style={{ opacity: fadeIn(f, start), transform: `translateY(${rise(f, start)}px)`, background: C.panel, border: `1px solid ${C.panelBorder}`, borderRadius: 18, padding: '26px 34px', marginBottom: 28, display: 'flex', alignItems: 'center', gap: 30 }}>
      <div style={{ color: C.gold, fontSize: 120, fontWeight: 800, lineHeight: 1, ...num }}>{big}</div>
      <div>
        <div style={{ color: C.text, fontSize: 34, fontWeight: 800, letterSpacing: 1 }}>{label}</div>
        <div style={{ color: C.muted, fontSize: 25, fontWeight: 600, marginTop: 6, lineHeight: 1.35 }}>{sub}</div>
      </div>
    </div>
  );
  const runNames = [...new Set(st.runs.map((r) => r.name))];
  const unranked = data.players.filter((p) => !rank60(p.name)).sort((a, b) => b.apps - a.apps || a.name.localeCompare(b.name));
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('milestones'), 8, 8), fontFamily: FONT }}>
      <Header f={f} kicker="Milestones" title="Final snapshot" />
      <DateBadge date={data.totals.lastDate} sub="Latest recorded result" />
      <div style={{ position: 'absolute', left: 120, top: 240, width: 800 }}>
        {card(8, String(st.len), 'STRAIGHT LEAGUE-GAME WINS', `${runNames.join(' & ')}${st.runs.length > 1 ? `, twice: runs ending ${st.runs.map((r) => r.endDate.replace(/, \d{4}$/, '')).join(' and ')}` : `, ending ${st.runs[0].endDate}`}`)}
        {card(48, String(data.totals.games), 'RECORDED GAMES', `${data.totals.firstDate.replace(/, \d{4}$/, '')} – ${data.totals.lastDate} · ${data.totals.displayPlayers} players`)}
      </div>
      <div style={{ position: 'absolute', left: 990, top: 228, width: 810, opacity: fadeIn(f, 62) }}>
        <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3, marginBottom: 10 }}>WEIGHTED RANKING · LAST {RT.windowDays} DAYS</div>
        {RT.ranking60.map((r) => (
          <div key={r.name} style={{ display: 'flex', alignItems: 'center', height: 50 }}>
            <span style={{ width: 44, color: C.muted, fontSize: 26, fontWeight: 800, ...num }}>{r.rank}</span>
            <span style={{ width: 140, color: C.text, fontSize: 28, fontWeight: 700 }}>{r.name}</span>
            <div style={{ position: 'relative', flex: 1, height: 22 }}>
              <div style={{ position: 'absolute', left: 0, top: 0, height: 22, width: `${(r.rating / scaleMax) * 100 * grow}%`, background: color(r.name), borderRadius: 4 }} />
              <div style={{ position: 'absolute', left: `${(1 / scaleMax) * 100}%`, top: -6, width: 3, height: 34, background: C.gold }} />
            </div>
            <span style={{ width: 100, textAlign: 'right', color: C.text, fontSize: 28, fontWeight: 800, ...num }}>{r.rating.toFixed(2)}×</span>
            <span style={{ width: 150, textAlign: 'right', color: C.muted, fontSize: 20, fontWeight: 600, ...num }}>{r.wins} W ÷ {r.expected.toFixed(1)} exp</span>
          </div>
        ))}
        <div style={{ color: C.gold, fontSize: 19, fontWeight: 700, marginLeft: 184 + 0, marginTop: 2 }}>gold mark = 1.0× fair share</div>
        <div style={{ marginTop: 18, color: C.muted, fontSize: 21, fontWeight: 600, lineHeight: 1.45 }}>
          <span style={{ color: C.text, fontWeight: 700 }}>Full season since {data.games[0].short}: </span>
          {RT.season.slice(0, 3).map((r) => `${r.rank}. ${r.name} ${r.rating.toFixed(2)}×`).join(' · ')}
        </div>
        <div style={{ marginTop: 10, color: C.muted, fontSize: 21, fontWeight: 600, lineHeight: 1.45 }}>
          <span style={{ color: C.text, fontWeight: 700 }}>Not ranked (under {RT.minGames} games in {RT.windowDays} days): </span>
          {unranked.map((p) => p.name).join(', ')}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 7. Closing grid (static, readable)
export const GridScene: React.FC<{ fadeFrames: number }> = ({ fadeFrames }) => {
  const f = useCurrentFrame();
  const list = [...data.players].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return (
    <AbsoluteFill style={{ opacity: interpolate(f, [0, fadeFrames], [0, 1], clamp), fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 70, width: '100%', textAlign: 'center' }}>
        <div style={{ color: C.text, fontSize: 76, fontWeight: 800, letterSpacing: 4 }}>EVERY GAME LEAVES A MARK</div>
        <div style={{ color: C.muted, fontSize: 30, fontWeight: 600, marginTop: 4 }}>All {list.length} recorded players · {data.totals.firstDate.replace(/, \d{4}$/, '')} – {data.totals.lastDate}</div>
      </div>
      <div style={{ position: 'absolute', left: 120, top: 250, width: 1680, display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gridAutoRows: 168, gap: 22 }}>
        {list.map((p) => {
          const r = rank60(p.name);
          return (
            <div key={p.name} style={{ background: C.panel, border: `1px solid ${C.panelBorder}`, borderTop: `6px solid ${color(p.name)}`, borderRadius: 14, padding: '16px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ color: C.text, fontSize: 36, fontWeight: 800, whiteSpace: 'nowrap' }}>{p.name}</div>
              <div style={{ color: r ? C.gold : C.muted, fontSize: 26, fontWeight: 700, marginTop: 6, ...num }}>{r ? `#${r.rank} · ${r.rating.toFixed(2)}×` : 'Not ranked yet'}</div>
              <div style={{ color: C.muted, fontSize: 23, fontWeight: 600, ...num }}>{p.wins} {p.wins === 1 ? 'win' : 'wins'} · {p.apps} {p.apps === 1 ? 'game' : 'games'}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', top: 852, width: '100%', textAlign: 'center' }}>
        <div style={{ color: C.gold, fontSize: 46, fontWeight: 800 }}>Who writes the next record?</div>
        <div style={{ color: C.muted, fontSize: 22, fontWeight: 600, marginTop: 4 }}>Rank = weighted rating, last {RT.windowDays} days, {RT.minGames}+ games</div>
      </div>
    </AbsoluteFill>
  );
};
