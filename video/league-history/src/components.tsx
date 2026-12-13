import React from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';
import { C, FONT, FPS, narration, clamp, color } from './theme';

export const Background: React.FC = () => {
  const f = useCurrentFrame();
  const rings = [460, 400, 300, 250, 120, 40];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1400px 900px at 30% 20%, #142030 0%, ${C.bg} 60%)` }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', opacity: 0.07 }}>
        <g transform={`translate(1700 900) rotate(${f * 0.03})`}>
          {rings.map((r, k) => (
            <circle key={r} r={r} fill="none" stroke={k % 2 ? C.red : C.green} strokeWidth={k === 5 ? 18 : 3} />
          ))}
          {Array.from({ length: 20 }, (_, k) => (
            <line key={k} x1={0} y1={0} x2={460 * Math.cos((k * Math.PI) / 10)} y2={460 * Math.sin((k * Math.PI) / 10)} stroke="#fff" strokeWidth={1.5} />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const Header: React.FC<{ kicker: string; title: string; f: number }> = ({ kicker, title, f }) => {
  const o = interpolate(f, [0, 12], [0, 1], clamp);
  const y = interpolate(f, [0, 14], [16, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 120, top: 62, opacity: o, transform: `translateY(${y}px)`, fontFamily: FONT }}>
      <div style={{ color: C.gold, fontSize: 24, fontWeight: 700, letterSpacing: 4, textTransform: 'uppercase' }}>{kicker}</div>
      <div style={{ color: C.text, fontSize: 50, fontWeight: 700, marginTop: 4, letterSpacing: -0.5 }}>{title}</div>
    </div>
  );
};

export const DateBadge: React.FC<{ date: string; sub?: string; opacity?: number }> = ({ date, sub, opacity = 1 }) => (
  <div style={{ position: 'absolute', right: 120, top: 62, textAlign: 'right', fontFamily: FONT, opacity, fontVariantNumeric: 'tabular-nums' }}>
    <div style={{ color: C.text, fontSize: 52, fontWeight: 700, letterSpacing: -0.5 }}>{date}</div>
    {sub ? <div style={{ color: C.muted, fontSize: 26, fontWeight: 600, marginTop: 2 }}>{sub}</div> : null}
  </div>
);

export const Captions: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const line = narration.find((l) => t >= l.start - 0.1 && t <= Math.min(60, l.end + 0.5));
  if (!line) return null;
  const o = Math.min(interpolate(t, [line.start - 0.1, line.start + 0.1], [0, 1], clamp), interpolate(t, [line.end + 0.3, line.end + 0.5], [1, 0], clamp));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 44, display: 'flex', justifyContent: 'center', opacity: o }}>
      <div style={{ maxWidth: 1780, padding: '12px 30px', borderRadius: 14, background: 'rgba(5,8,12,0.78)', border: `1px solid ${C.panelBorder}`, color: C.text, fontFamily: FONT, fontSize: 34, fontWeight: 600, lineHeight: 1.3, textAlign: 'center' }}>
        {line.caption}
      </div>
    </div>
  );
};

export const NameChip: React.FC<{ name: string; glow?: number; size?: number; extra?: React.ReactNode; style?: React.CSSProperties }> = ({ name, glow = 0, size = 30, extra, style }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderRadius: 999, background: `rgba(255,255,255,${0.06 + glow * 0.08})`, border: `2px solid ${glow ? color(name) : C.panelBorder}`, boxShadow: glow ? `0 0 ${28 * glow}px ${color(name)}66` : 'none', fontFamily: FONT, ...style }}>
    <span style={{ width: size * 0.5, height: size * 0.5, borderRadius: '50%', background: color(name) }} />
    <span style={{ color: C.text, fontSize: size, fontWeight: 700 }}>{name}</span>
    {extra}
  </div>
);

// A record "stamp" card.
export const Stamp: React.FC<{ title: string; sub: string; f: number; start: number; accent?: string; soft?: boolean }> = ({ title, sub, f, start, accent = C.gold, soft }) => {
  const p = interpolate(f, [start, start + 10], [0, 1], clamp);
  const s = interpolate(f, [start, start + 6, start + 12], [soft ? 1.15 : 1.35, 0.97, 1], clamp);
  if (p <= 0) return null;
  return (
    <div style={{ opacity: p, transform: `scale(${s})`, transformOrigin: 'left center', border: `3px solid ${accent}`, borderRadius: 12, padding: '12px 22px', background: 'rgba(10,14,19,0.9)', fontFamily: FONT, marginBottom: 18 }}>
      <div style={{ color: accent, fontSize: 34, fontWeight: 800, letterSpacing: 2 }}>{title}</div>
      <div style={{ color: C.text, fontSize: 24, fontWeight: 600, marginTop: 2 }}>{sub}</div>
    </div>
  );
};
