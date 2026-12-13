import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';
import { Header, DateBadge } from './components';
import { C, FONT, data, color, clamp, ease, fadeIn, rise, sceneOpacity, monthTicks, S } from './theme';

const G = data.games;
const N = G.length;
const R = data.rating;
const num: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const x2 = (v: number) => `${v.toFixed(2)}×`;
const FRAC: Record<number, string> = { 1: '1', 2: '½', 3: '⅓', 4: '¼', 5: '⅕', 6: '⅙' };

// ---------------------------------------------------------------- 3a. How the ranking works
const ShareCard: React.FC<{ n: number; f: number; start: number }> = ({ n, f, start }) => {
  const o = fadeIn(f, start);
  const r = 46;
  return (
    <div style={{ opacity: o, transform: `translateY(${rise(f, start)}px)`, width: 300, padding: '22px 0 18px', borderRadius: 18, background: C.panel, border: `1px solid ${C.panelBorder}`, textAlign: 'center' }}>
      <svg width={140} height={110}>
        <circle cx={70} cy={55} r={r} fill="none" stroke={C.dim} strokeWidth={3} />
        {Array.from({ length: n }, (_, k) => {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / n;
          const a2 = a + (2 * Math.PI) / n;
          const large = n === 1 ? 1 : 0;
          const d = n === 1
            ? `M 70 ${55 - r} A ${r} ${r} 0 1 1 69.9 ${55 - r} Z`
            : `M 70 55 L ${70 + r * Math.cos(a)} ${55 + r * Math.sin(a)} A ${r} ${r} 0 ${large} 1 ${70 + r * Math.cos(a2)} ${55 + r * Math.sin(a2)} Z`;
          return <path key={k} d={d} fill={k === 0 ? C.gold : 'rgba(255,255,255,0.12)'} stroke={C.bg} strokeWidth={3} opacity={fadeIn(f, start + 6 + k * 3, 8)} />;
        })}
      </svg>
      <div style={{ color: C.text, fontSize: 30, fontWeight: 700 }}>{n}-player game</div>
      <div style={{ color: C.gold, fontSize: 40, fontWeight: 800, marginTop: 2 }}>{FRAC[n] ?? `1/${n}`} each</div>
    </div>
  );
};

export const ExplainScene: React.FC = () => {
  const f = useCurrentFrame();
  const len = S.explain[1] - S.explain[0];
  const ex = R.ranking60[0];
  const strike = interpolate(f, [26, 40], [0, 1], { ...clamp, easing: ease });
  const scaleX = (v: number) => 360 + (v / 2) * 1200;
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len), fontFamily: FONT }}>
      <Header f={f} kicker="How the ranking works" title="Weighted rating, not total wins" />
      {/* not total wins */}
      <div style={{ position: 'absolute', left: 120, top: 220, display: 'flex', alignItems: 'center', gap: 40, opacity: fadeIn(f, 10) }}>
        <div style={{ position: 'relative', color: C.muted, fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
          TOTAL WINS
          <div style={{ position: 'absolute', left: -6, top: '52%', height: 5, width: `${strike * 104}%`, background: C.red, borderRadius: 3 }} />
        </div>
        <div style={{ color: C.text, fontSize: 40, fontWeight: 800, letterSpacing: 2, opacity: fadeIn(f, 42) }}>→ WINS COMPARED WITH A FAIR SHARE</div>
      </div>
      {/* fair shares */}
      <div style={{ position: 'absolute', left: 120, top: 310, display: 'flex', gap: 36 }}>
        {[2, 3, 4].map((n, k) => <ShareCard key={n} n={n} f={f} start={100 + k * 38} />)}
      </div>
      <div style={{ position: 'absolute', left: 1170, top: 330, width: 630, opacity: fadeIn(f, 200), color: C.muted, fontSize: 28, fontWeight: 600, lineHeight: 1.4 }}>
        Each game hands every player a share of one expected win: 1 ÷ number of players.
      </div>
      {/* formula */}
      <div style={{ position: 'absolute', left: 120, top: 640, width: 1680, display: 'flex', gap: 30, alignItems: 'stretch' }}>
        <div style={{ opacity: fadeIn(f, 236), transform: `translateY(${rise(f, 236)}px)`, flex: 1, padding: '18px 26px', borderRadius: 16, background: C.panel, border: `1px solid ${C.panelBorder}` }}>
          <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>EXPECTED WINS</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6 }}>sum of your fair shares</div>
        </div>
        <div style={{ opacity: fadeIn(f, 290), transform: `translateY(${rise(f, 290)}px)`, flex: 1, padding: '18px 26px', borderRadius: 16, background: 'rgba(245,197,66,0.10)', border: `2px solid ${C.gold}` }}>
          <div style={{ color: C.gold, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>RATING</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6 }}>wins ÷ expected wins</div>
        </div>
        <div style={{ opacity: fadeIn(f, 326), transform: `translateY(${rise(f, 326)}px)`, flex: 1.25, padding: '18px 26px', borderRadius: 16, background: C.panel, border: `2px solid ${color(ex.name)}` }}>
          <div style={{ color: C.muted, fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>{ex.name.toUpperCase()} · LAST {R.windowDays} DAYS</div>
          <div style={{ color: C.text, fontSize: 36, fontWeight: 800, marginTop: 6, ...num }}>
            {ex.wins} ÷ {ex.expected.toFixed(1)} = <span style={{ color: color(ex.name) }}>{x2(ex.rating)}</span>
          </div>
        </div>
      </div>
      {/* scale: 1.0 = even */}
      <svg width={1920} height={1080} style={{ position: 'absolute', opacity: fadeIn(f, 372) }}>
        <line x1={scaleX(0)} x2={scaleX(2)} y1={858} y2={858} stroke={C.dim} strokeWidth={4} />
        {[0, 0.5, 1, 1.5, 2].map((v) => (
          <g key={v}>
            <line x1={scaleX(v)} x2={scaleX(v)} y1={848} y2={868} stroke={v === 1 ? C.gold : C.dim} strokeWidth={v === 1 ? 4 : 2} />
            <text x={scaleX(v)} y={900} fill={v === 1 ? C.gold : C.muted} fontSize={24} fontWeight={v === 1 ? 800 : 600} textAnchor="middle">{v.toFixed(1)}×{v === 1 ? ' even' : ''}</text>
          </g>
        ))}
        <text x={scaleX(0) - 20} y={866} fill={C.muted} fontSize={22} textAnchor="end">fewer than your share</text>
        <text x={scaleX(2) + 20} y={866} fill={C.muted} fontSize={22}>more than your share</text>
      </svg>
      <div style={{ position: 'absolute', left: 1170, top: 450, width: 630, color: C.text, fontSize: 26, fontWeight: 700, lineHeight: 1.4, opacity: fadeIn(f, 236) }}>
        To be ranked: {R.minGames}+ games in the last {R.windowDays} days. Ties go to more wins.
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
const order = [...R.ranking60.map((r) => r.name), ...everRanked.filter((n) => !R.ranking60.some((r) => r.name === n))];
const top3 = R.ranking60.slice(0, 3).map((r) => r.name);

export const RatingScene: React.FC = () => {
  const f = useCurrentFrame();
  const len = S.rating[1] - S.rating[0];
  const pos = ratingPos(f);
  const g = Math.floor(pos);
  const L = 150, Rx = 1250, T = 240, B = 860;
  const yMax = Math.ceil(R.max * 2) / 2;
  const x = (i: number) => L + (i / (N - 1)) * (Rx - L);
  const y = (v: number) => B - (v / yMax) * (B - T);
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

  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(f, len), fontFamily: FONT }}>
      <Header f={f} kicker={`Weighted rating · rolling ${R.windowDays} days`} title="The ranking, game by game" />
      <DateBadge date={G[g].date} sub={`Game ${g + 1} of ${N}`} />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        {Array.from({ length: yMax * 2 + 1 }, (_, k) => k / 2).map((v) => (
          <g key={v}>
            <line x1={L} x2={Rx} y1={y(v)} y2={y(v)} stroke={v === 1 ? C.gold : C.grid} strokeWidth={v === 1 ? 2 : 1} strokeDasharray={v === 1 ? '10 8' : undefined} />
            <text x={L - 16} y={y(v) + 8} fill={v === 1 ? C.gold : C.muted} fontSize={22} textAnchor="end" fontWeight={v === 1 ? 800 : 400}>{v.toFixed(1)}×</text>
          </g>
        ))}
        <text x={L + 10} y={y(1) + 28} fill={C.gold} fontSize={20} fontWeight={700}>1.0× = fair share of wins</text>
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={x(t.at)} x2={x(t.at)} y1={B} y2={B + 10} stroke={C.muted} />
            <text x={x(t.at) + 4} y={B + 36} fill={C.muted} fontSize={22}>{t.label}</text>
          </g>
        ))}
        <text x={L} y={B + 70} fill={C.dim} fontSize={20}>Rating after each game over the previous {R.windowDays} days; a line starts once a player has {R.minGames}+ games in that window and breaks when they drop below.</text>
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
        <div style={{ color: C.muted, fontSize: 20, fontWeight: 700, letterSpacing: 3, marginBottom: 6 }}>{R.windowDays}-DAY RATING</div>
        {order.map((n) => {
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
          {rankedNow} ranked now · – = under {R.minGames} games in the window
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
