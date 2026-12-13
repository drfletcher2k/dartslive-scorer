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

// ---------------------------------------------------------------- 3. Cumulative wins
const WIN_ANIM: [number, number] = [15, 255];
// Time warp: slow down around lead changes after the opening games.
const keyLead = data.leadChanges.filter((l) => l.i > 20).map((l) => l.i);
const weights = G.slice(1).map((_, i) => (keyLead.some((k) => Math.abs(k - (i + 1)) <= 3) ? 25 : 1));
const cumW = weights.reduce<number[]>((acc, w) => (acc.push(acc[acc.length - 1] + w), acc), [0]);
const winPos = (f: number) => {
  const t = interpolate(f, WIN_ANIM, [0, cumW[cumW.length - 1]], { ...clamp, easing: Easing2 });
  let i = 0;
  while (i < cumW.length - 2 && cumW[i + 1] < t) i++;
  return i + (t - cumW[i]) / (cumW[i + 1] - cumW[i] || 1);
};
function Easing2(x: number) { return x * x * (3 - 2 * x); }
const cumAt = (name: string, i: number) => data.cum[i][name] ?? 0;
const niceStep = (max: number) => (max <= 6 ? 1 : max <= 15 ? 2 : max <= 35 ? 5 : 10);

export const WinsScene: React.FC = () => {
  const f = useCurrentFrame();
  const pos = Math.min(N - 1, winPos(f));
  const g = Math.floor(pos);
  const game = G[g];
  const L = 150, R = 1250, T = 230, B = 860;
  const x = (i: number) => L + (i / (N - 1)) * (R - L);
  const leadNow = Math.max(...Object.values(data.cum[g]));
  const leadNext = Math.max(...Object.values(data.cum[Math.min(N - 1, g + 1)]));
  const yMax = Math.max(5, (leadNow + (leadNext - leadNow) * (pos - g)) * 1.12);
  const y = (v: number) => B - (v / yMax) * (B - T);
  const step = niceStep(yMax);
  const ticks = monthTicks(G.map((_, i) => i), (i) => G[i].ts, x);
  const flash = 1 - (pos - g);
  const leadFrames = useMemo(() => data.leadChanges.filter((l) => l.i > 20).map((l) => {
    let fr = 0;
    while (fr < 450 && winPos(fr) < l.i) fr++;
    return { ...l, fr };
  }), []);
  const hold = fadeIn(f, WIN_ANIM[1] + 4, 14);

  const path = (name: string, first: number) => {
    let d = `M ${x(first)} ${y(cumAt(name, first))}`;
    for (let i = first + 1; i <= g; i++) {
      d += ` H ${x(i)}`;
      if (cumAt(name, i) !== cumAt(name, i - 1)) d += ` V ${y(cumAt(name, i))}`;
    }
    return d + ` H ${x(Math.max(first, pos))}`;
  };

  // End labels for top 3, pushed apart vertically.
  const labels = top3.filter((p) => p.first <= g).map((p) => ({ name: p.name, v: cumAt(p.name, g), y: y(cumAt(p.name, g)) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < labels.length; k++) if (labels[k].y - labels[k - 1].y < 36) labels[k].y = labels[k - 1].y + 36;

  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('wins')), fontFamily: FONT }}>
      <Header f={f} kicker="Recorded wins · cumulative" title="Watch the wins build" />
      <DateBadge date={game.date} sub={`Game ${g + 1} of ${N}`} />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        {Array.from({ length: Math.floor(yMax / step) + 1 }, (_, k) => k * step).map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={C.grid} strokeWidth={v === 0 ? 2 : 1} />
            <text x={L - 16} y={y(v) + 8} fill={C.muted} fontSize={22} textAnchor="end" style={num}>{v}</text>
          </g>
        ))}
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={x(t.at)} x2={x(t.at)} y1={B} y2={B + 10} stroke={C.muted} />
            <text x={x(t.at) + 4} y={B + 36} fill={C.muted} fontSize={22}>{t.label}</text>
          </g>
        ))}
        <text x={L} y={B + 70} fill={C.dim} fontSize={20}>Games in recorded order (spacing is per game, not calendar time)</text>
        {[...data.players].reverse().filter((p) => p.first <= g).map((p) => {
          const big = top3.some((t) => t.name === p.name);
          return <path key={p.name} d={path(p.name, p.first)} fill="none" stroke={color(p.name)} strokeWidth={big ? 5 : 2.5} strokeOpacity={big ? 1 : 0.7} strokeLinejoin="round" />;
        })}
        {data.players.filter((p) => p.first <= g).map((p) => {
          const big = top3.some((t) => t.name === p.name);
          const won = game.winner === p.name;
          return (
            <g key={p.name}>
              {p.wins === 0 ? <circle cx={x(p.first)} cy={y(0)} r={5} fill="none" stroke={color(p.name)} strokeWidth={2} /> : null}
              <circle cx={x(pos)} cy={y(cumAt(p.name, g))} r={big ? 8 : 5} fill={color(p.name)} />
              {won ? <circle cx={x(pos)} cy={y(cumAt(p.name, g))} r={10 + 14 * (1 - flash)} fill="none" stroke={color(p.name)} strokeWidth={3} opacity={flash} /> : null}
            </g>
          );
        })}
        {labels.map((l) => (
          <text key={l.name} x={x(pos) + 18} y={l.y + 10} fill={color(l.name)} fontSize={30} fontWeight={800} style={num}>{l.name} {l.v}</text>
        ))}
      </svg>
      {leadFrames.map((l) => {
        const last = leadFrames[leadFrames.length - 1].fr;
        const o = Math.min(fadeIn(f, l.fr, 8), interpolate(f, [last + 60, last + 70], [1, 0], clamp));
        return o > 0 ? (
          <div key={l.i} style={{ position: 'absolute', left: x(l.i) + 140, top: 600 + leadFrames.indexOf(l) * 58, width: 460, textAlign: 'left', opacity: o, fontFamily: FONT }}>
            <span style={{ background: 'rgba(10,14,19,0.92)', border: `2px solid ${color(l.leader)}`, borderRadius: 10, padding: '8px 18px', color: C.text, fontSize: 28, fontWeight: 700 }}>
              {G[l.i].short} · {l.leader} {l === leadFrames[0] ? 'takes' : 'retakes'} the lead
            </span>
          </div>
        ) : null;
      })}
      {hold > 0 ? (
        <div style={{ position: 'absolute', left: L + 20, top: 262, opacity: hold, color: C.muted, fontSize: 24, fontWeight: 600, lineHeight: 1.45, background: 'rgba(10,14,19,0.85)', padding: '12px 18px', borderRadius: 10, border: `1px solid ${C.panelBorder}` }}>
          <div style={{ color: C.text, fontSize: 28, fontWeight: 700 }}>Wins are totals, not a skill rating</div>
          <div>Games played: {top3.map((p) => `${p.name} ${p.apps}`).join(' · ')}</div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 1490, top: 222, width: 310 }}>
        <div style={{ color: C.muted, fontSize: 20, fontWeight: 700, letterSpacing: 3, marginBottom: 6 }}>WINS · ALL PLAYERS</div>
        {data.players.map((p) => {
          const on = p.first <= g;
          const inGame = on && game.players.includes(p.name);
          const won = game.winner === p.name;
          return (
            <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 34, padding: '0 10px', borderRadius: 6, opacity: on ? 1 : 0.28, background: inGame ? `rgba(255,255,255,${won ? 0.14 : 0.06})` : 'transparent', borderLeft: `4px solid ${won ? color(p.name) : 'transparent'}` }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: color(p.name) }} />
              <span style={{ color: C.text, fontSize: 23, fontWeight: 600, flex: 1 }}>{p.name}</span>
              <span style={{ color: C.text, fontSize: 23, fontWeight: 700, ...num }}>{on ? cumAt(p.name, g) : '–'}</span>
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

// ---------------------------------------------------------------- 6. Milestones + snapshot
export const MilestonesScene: React.FC = () => {
  const f = useCurrentFrame();
  const st = data.streak;
  const maxApps = Math.max(...data.players.map((p) => p.apps));
  const grow = interpolate(f, [70, 130], [0, 1], { ...clamp, easing: ease });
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
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len('milestones'), 8, 8), fontFamily: FONT }}>
      <Header f={f} kicker="Milestones" title="Final snapshot" />
      <DateBadge date={data.totals.lastDate} sub="Latest recorded result" />
      <div style={{ position: 'absolute', left: 120, top: 240, width: 820 }}>
        {card(8, String(st.len), 'STRAIGHT LEAGUE-GAME WINS', `${runNames.join(' & ')}${st.runs.length > 1 ? `, twice: runs ending ${st.runs.map((r) => r.endDate.replace(/, \d{4}$/, '')).join(' and ')}` : `, ending ${st.runs[0].endDate}`}`)}
        {card(48, String(data.totals.games), 'RECORDED GAMES', `${data.totals.firstDate.replace(/, \d{4}$/, '')} – ${data.totals.lastDate} · ${data.totals.displayPlayers} players`)}
      </div>
      <div style={{ position: 'absolute', left: 1010, top: 228, width: 790, opacity: fadeIn(f, 62) }}>
        <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 8 }}>
          <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3, flex: 1 }}>WINS VS GAMES PLAYED</div>
          <div style={{ color: C.muted, fontSize: 20, fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: 18, height: 12, background: C.text, borderRadius: 2, marginRight: 6 }} />wins
            <span style={{ display: 'inline-block', width: 18, height: 12, border: `1.5px solid ${C.muted}`, borderRadius: 2, margin: '0 6px 0 16px' }} />games
          </div>
        </div>
        {data.players.map((p) => (
          <div key={p.name} style={{ display: 'flex', alignItems: 'center', height: 33 }}>
            <span style={{ width: 150, color: C.text, fontSize: 22, fontWeight: 600 }}>{p.name}</span>
            <div style={{ position: 'relative', flex: 1, height: 18 }}>
              <div style={{ position: 'absolute', left: 0, top: 0, height: 18, width: `${(p.apps / maxApps) * 100 * grow}%`, border: `1.5px solid ${color(p.name)}66`, borderRadius: 3, boxSizing: 'border-box' }} />
              <div style={{ position: 'absolute', left: 0, top: 0, height: 18, width: `${(p.wins / maxApps) * 100 * grow}%`, background: color(p.name), borderRadius: 3 }} />
            </div>
            <span style={{ width: 150, textAlign: 'right', color: C.muted, fontSize: 21, fontWeight: 600, ...num }}>
              <b style={{ color: C.text }}>{p.wins}</b> W / {p.apps} G
            </span>
          </div>
        ))}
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
        {list.map((p) => (
          <div key={p.name} style={{ background: C.panel, border: `1px solid ${C.panelBorder}`, borderTop: `6px solid ${color(p.name)}`, borderRadius: 14, padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ color: C.text, fontSize: 36, fontWeight: 800, whiteSpace: 'nowrap' }}>{p.name}</div>
            <div style={{ color: C.text, fontSize: 27, fontWeight: 600, marginTop: 8, ...num }}>{p.wins} {p.wins === 1 ? 'win' : 'wins'}</div>
            <div style={{ color: C.muted, fontSize: 24, fontWeight: 600, ...num }}>{p.apps} {p.apps === 1 ? 'game' : 'games'}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', top: 852, width: '100%', textAlign: 'center', color: C.gold, fontSize: 46, fontWeight: 800 }}>Who writes the next record?</div>
    </AbsoluteFill>
  );
};
