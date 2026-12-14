import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';
import { Header, DateBadge } from './components';
import { C, FONT, data, color, clamp, ease, fadeIn, rise, sceneOpacity, monthTicks, S } from './theme';

const G = data.games;
const N = G.length;
const R = data.rating;
const num: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const x2 = (v: number) => v.toFixed(1);

// ---------------------------------------------------------------- 3a. How the ranking works
const RuleCard: React.FC<{ f: number; start: number; big: string; label: string; sub: string; c: string }> = ({ f, start, big, label, sub, c }) => (
  <div style={{ opacity: fadeIn(f, start), transform: `translateY(${rise(f, start)}px)`, width: 300, padding: '22px 18px 18px', borderRadius: 18, background: C.panel, border: `1px solid ${C.panelBorder}`, textAlign: 'center' }}>
    <div style={{ color: c, fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>{big}</div>
    <div style={{ color: C.text, fontSize: 28, fontWeight: 700, marginTop: 8 }}>{label}</div>
    <div style={{ color: C.muted, fontSize: 24, fontWeight: 600, marginTop: 4 }}>{sub}</div>
  </div>
);

export const ExplainScene: React.FC = () => {
  const f = useCurrentFrame();
  const len = S.explain[1] - S.explain[0];
  const ex = R.season[0];
  const strike = interpolate(f, [26, 40], [0, 1], { ...clamp, easing: ease });
  const top = Math.ceil(Math.max(...R.season.map((r) => r.rating)) / 5) * 5;
  const scaleX = (v: number) => 360 + (v / top) * 1200;
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len), fontFamily: FONT }}>
      <Header f={f} kicker="How the ranking works" title="OpenSkill rating, not total wins" />
      {/* not total wins */}
      <div style={{ position: 'absolute', left: 120, top: 220, display: 'flex', alignItems: 'center', gap: 40, opacity: fadeIn(f, 10) }}>
        <div style={{ position: 'relative', color: C.muted, fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
          TOTAL WINS
          <div style={{ position: 'absolute', left: -6, top: '52%', height: 5, width: `${strike * 104}%`, background: C.red, borderRadius: 3 }} />
        </div>
        <div style={{ color: C.text, fontSize: 40, fontWeight: 800, letterSpacing: 2, opacity: fadeIn(f, 42) }}>→ WHO YOU FINISH AHEAD OF</div>
      </div>
      {/* rules */}
      <div style={{ position: 'absolute', left: 120, top: 310, display: 'flex', gap: 36 }}>
        <RuleCard f={f} start={100} big="▲▲" label="Beat stronger players" sub="big gain" c={C.gold} />
        <RuleCard f={f} start={138} big="▲" label="Beat weaker players" sub="small gain" c={C.text} />
        <RuleCard f={f} start={176} big="▼▼" label="Lose to weaker players" sub="big drop" c={C.red} />
      </div>
      <div style={{ position: 'absolute', left: 1170, top: 330, width: 630, opacity: fadeIn(f, 200), color: C.muted, fontSize: 28, fontWeight: 600, lineHeight: 1.4 }}>
        Each game compares finishing order with what the ratings expected. Old games: winner 1st, everyone else tied 2nd.
      </div>
      {/* formula */}
      <div style={{ position: 'absolute', left: 120, top: 640, width: 1680, display: 'flex', gap: 30, alignItems: 'stretch' }}>
        <div style={{ opacity: fadeIn(f, 236), transform: `translateY(${rise(f, 236)}px)`, flex: 1, padding: '18px 26px', borderRadius: 16, background: C.panel, border: `1px solid ${C.panelBorder}` }}>
          <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>SKILL μ · UNCERTAINTY σ</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6 }}>start 25 · 8.3, σ shrinks</div>
        </div>
        <div style={{ opacity: fadeIn(f, 290), transform: `translateY(${rise(f, 290)}px)`, flex: 1, padding: '18px 26px', borderRadius: 16, background: 'rgba(245,197,66,0.10)', border: `2px solid ${C.gold}` }}>
          <div style={{ color: C.gold, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>RATING</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6 }}>μ − 3 × σ</div>
        </div>
        <div style={{ opacity: fadeIn(f, 326), transform: `translateY(${rise(f, 326)}px)`, flex: 1.25, padding: '18px 26px', borderRadius: 16, background: C.panel, border: `2px solid ${color(ex.name)}` }}>
          <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>{ex.name.toUpperCase()} · FULL SEASON</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6, ...num }}>
            {ex.mu.toFixed(1)} − 3 × {ex.sigma.toFixed(1)} = <span style={{ color: color(ex.name) }}>{x2(ex.rating)}</span>
          </div>
        </div>
      </div>
      {/* scale: 0 = new player */}
      <svg width={1920} height={1080} style={{ position: 'absolute', opacity: fadeIn(f, 372) }}>
        <line x1={scaleX(0)} x2={scaleX(top)} y1={858} y2={858} stroke={C.dim} strokeWidth={4} />
        {Array.from({ length: top / 5 + 1 }, (_, k) => k * 5).map((v) => (
          <g key={v}>
            <line x1={scaleX(v)} x2={scaleX(v)} y1={848} y2={868} stroke={v === 0 ? C.gold : C.dim} strokeWidth={v === 0 ? 4 : 2} />
            <text x={scaleX(v)} y={900} fill={v === 0 ? C.gold : C.muted} fontSize={24} fontWeight={v === 0 ? 800 : 600} textAnchor="middle">{v}{v === 0 ? ' new player' : ''}</text>
          </g>
        ))}
        <text x={scaleX(0) - 20} y={866} fill={C.muted} fontSize={22} textAnchor="end">unproven</text>
        <text x={scaleX(top) + 20} y={866} fill={C.muted} fontSize={22}>proven skill</text>
      </svg>
      <div style={{ position: 'absolute', left: 1170, top: 450, width: 630, color: C.text, fontSize: 26, fontWeight: 700, lineHeight: 1.4, opacity: fadeIn(f, 236) }}>
        Ranked from your first game. One lucky win can't top the table. Ties go to more wins.
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3b. Rolling rating race
const ANIM: [number, number] = [15, 360];
const swapFrom = R.leaders.length > 2 ? R.leaders[2].i : N;
const weights = G.slice(1).map((_, i) => (i + 1 >= swapFrom - 2 ? 3 : 1));
const cumW = weights.reduce<number[]>((acc, w) => (acc.push(acc[acc.length - 1] + w), acc), [0]);
const smooth = (t: number) => t * t * (3 - 2 * t);
export const ratingPos = (f: number) => {
  const t = smooth(interpolate(f, ANIM, [0, 1], clamp)) * cumW[cumW.length - 1];
  let i = 0;
  while (i < cumW.length - 2 && cumW[i + 1] < t) i++;
  return Math.min(N - 1, i + (t - cumW[i]) / (cumW[i + 1] - cumW[i] || 1));
};
const everRanked = [...new Set(R.series.flatMap((r) => Object.keys(r)))];
const order = [...R.season.map((r) => r.name), ...everRanked.filter((n) => !R.season.some((r) => r.name === n))];
const top3 = R.season.slice(0, 3).map((r) => r.name);
const SIDEBAR = 8;

export const RatingScene: React.FC = () => {
  const f = useCurrentFrame();
  const len = S.rating[1] - S.rating[0];
  const pos = ratingPos(f);
  const g = Math.floor(pos);
  const L = 150, Rx = 1250, T = 240, B = 860;
  const yMax = Math.ceil(R.max / 5) * 5;
  const yMin = Math.min(0, Math.floor(R.min / 5) * 5);
  const x = (i: number) => L + (i / (N - 1)) * (Rx - L);
  const y = (v: number) => B - ((v - yMin) / (yMax - yMin)) * (B - T);
  const ticks = monthTicks(G.map((_, i) => i), (i) => G[i].ts, x);
  const val = (name: string, i: number) => R.series[i][name] ?? null;
  const callFrames = useMemo(() => R.leaders.map((l) => { let fr = 0; while (fr < len && ratingPos(fr) < l.i) fr++; return fr; }), [len]);
  const swaps = R.leaders.length - 2;
  const callouts = [
    R.leaders[0] && { fr: callFrames[0], until: callFrames[1] ? callFrames[1] + 50 : len, c: color(R.leaders[0].leader), text: `${R.leaders[0].short} · ${R.leaders[0].leader} leads the first ranking` },
    R.leaders[1] && { fr: callFrames[1], until: (callFrames[2] ?? len) + 40, c: color(R.leaders[1].leader), text: `${R.leaders[1].short} · ${R.leaders[1].leader} takes the lead` },
    R.leaders[2] && { fr: callFrames[2], until: len, c: C.gold, text: `Since ${R.leaders[2].short}: the lead has changed ${swaps} times` },
  ].filter(Boolean) as { fr: number; until: number; c: string; text: string }[];
  const hold = fadeIn(f, ANIM[1] + 6, 14);

  const path = (name: string) => {
    let d = '';
    let pen = false;
    for (let i = 0; i <= g; i++) {
      const v = val(name, i);
      if (v === null) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    }
    const v = val(name, g);
    if (v !== null) d += `L ${x(pos).toFixed(1)} ${y(v).toFixed(1)}`;
    return d;
  };
  const labels = top3.filter((n) => val(n, g) !== null).map((n) => ({ name: n, v: val(n, g) as number, y: y(val(n, g) as number) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < labels.length; k++) if (labels[k].y - labels[k - 1].y < 36) labels[k].y = labels[k - 1].y + 36;
  const rankedNow = Object.keys(R.series[g]).length;
  const board = order.filter((n) => val(n, g) !== null).sort((a, b) => (val(b, g) as number) - (val(a, g) as number)).slice(0, SIDEBAR);

  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len), fontFamily: FONT }}>
      <Header f={f} kicker="OpenSkill rating · all games so far" title="The ranking, game by game" />
      <DateBadge date={G[g].date} sub={`Game ${g + 1} of ${N}`} />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        {Array.from({ length: (yMax - yMin) / 5 + 1 }, (_, k) => yMin + k * 5).map((v) => (
          <g key={v}>
            <line x1={L} x2={Rx} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.gold : C.grid} strokeWidth={v === 0 ? 2 : 1} strokeDasharray={v === 0 ? '10 8' : undefined} />
            <text x={L - 16} y={y(v) + 8} fill={v === 0 ? C.gold : C.muted} fontSize={22} textAnchor="end" fontWeight={v === 0 ? 800 : 400}>{v}</text>
          </g>
        ))}
        <text x={L + 10} y={y(0) - 12} fill={C.gold} fontSize={20} fontWeight={700}>0 = new player</text>
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={x(t.at)} x2={x(t.at)} y1={B} y2={B + 10} stroke={C.muted} />
            <text x={x(t.at) + 4} y={B + 36} fill={C.muted} fontSize={22}>{t.label}</text>
          </g>
        ))}
        <text x={L} y={B + 70} fill={C.dim} fontSize={20}>Rating after each game, from every league game so far; a line starts at a player's first game.</text>
        {[...order].reverse().map((n) => (
          <path key={n} d={path(n)} fill="none" stroke={color(n)} strokeWidth={top3.includes(n) ? 5 : 3} strokeOpacity={top3.includes(n) ? 1 : 0.75} strokeLinejoin="round" />
        ))}
        {order.map((n) => {
          const v = val(n, g);
          if (v === null) return null;
          const won = G[g].winner === n;
          const fl = 1 - (pos - g);
          return (
            <g key={n}>
              <circle cx={x(pos)} cy={y(v)} r={top3.includes(n) ? 8 : 6} fill={color(n)} />
              {won ? <circle cx={x(pos)} cy={y(v)} r={10 + 14 * (1 - fl)} fill="none" stroke={color(n)} strokeWidth={3} opacity={fl} /> : null}
            </g>
          );
        })}
        {labels.map((l) => (
          <text key={l.name} x={x(pos) + 18} y={l.y + 10} fill={color(l.name)} fontSize={30} fontWeight={800} style={num}>{l.name} {x2(l.v)}</text>
        ))}
      </svg>
      <div style={{ position: 'absolute', left: 1490, top: 232, width: 320 }}>
        <div style={{ color: C.muted, fontSize: 20, fontWeight: 700, letterSpacing: 3, marginBottom: 6 }}>RATING · TOP {SIDEBAR}</div>
        {board.map((n) => {
          const v = val(n, g);
          const won = G[g].winner === n;
          return (
            <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 42, padding: '0 10px', borderRadius: 6, opacity: v === null ? 0.35 : 1, background: won ? 'rgba(255,255,255,0.12)' : 'transparent', borderLeft: `4px solid ${won ? color(n) : 'transparent'}` }}>
              <span style={{ width: 14, height: 14, borderRadius: '50%', background: color(n) }} />
              <span style={{ color: C.text, fontSize: 26, fontWeight: 600, flex: 1 }}>{n}</span>
              <span style={{ color: C.text, fontSize: 26, fontWeight: 700, ...num }}>{v === null ? '–' : x2(v)}</span>
            </div>
          );
        })}
        <div style={{ color: C.muted, fontSize: 20, fontWeight: 600, marginTop: 10, lineHeight: 1.35 }}>
          {rankedNow} players rated so far
        </div>
        <div style={{ marginTop: 18 }}>
          {callouts.map((c, k) => {
            const o = Math.min(fadeIn(f, c.fr, 8), interpolate(f, [c.until - 10, c.until], [1, 0], clamp));
            return o > 0 ? (
              <div key={k} style={{ opacity: o, marginBottom: 10, background: 'rgba(10,14,19,0.92)', border: `2px solid ${c.c}`, borderRadius: 10, padding: '8px 14px', color: C.text, fontSize: 23, fontWeight: 700, lineHeight: 1.3 }}>{c.text}</div>
            ) : null;
          })}
        </div>
        <div style={{ opacity: hold, marginTop: 8, padding: '14px 16px', borderRadius: 12, background: C.panel, border: `1px solid ${C.panelBorder}` }}>
          <div style={{ color: C.muted, fontSize: 18, fontWeight: 700, letterSpacing: 2 }}>FULL SEASON RATING</div>
          <div style={{ color: C.dim, fontSize: 18, fontWeight: 600 }}>all games since {G[0].short}</div>
          {R.season.slice(0, 3).map((r) => (
            <div key={r.name} style={{ display: 'flex', color: C.text, fontSize: 24, fontWeight: 700, marginTop: 4, ...num }}>
              <span style={{ flex: 1 }}>{r.rank}. {r.name}</span><span>{x2(r.rating)}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
