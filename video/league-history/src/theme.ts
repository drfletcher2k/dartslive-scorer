import { interpolate, Easing } from 'remotion';
import raw from './data.json';
import narrationRaw from './narration.json';

export const FPS = 30;
export const DURATION = 79 * FPS;

export type Game = { i: number; ts: number; date: string; short: string; players: string[]; winner: string; rounds: number | null };
export type Player = { name: string; first: number; apps: number; wins: number; firstWin: number | null };
export type Data = {
  totals: { games: number; firstDate: string; lastDate: string; displayPlayers: number; mprGames: number; mprMissingGames: number; mprStart: string };
  games: Game[];
  players: Player[];
  cum: Record<string, number>[];
  leadChanges: { i: number; date: string; leader: string; wins: number }[];
  roundsRecord: { rounds: number; games: { i: number; date: string; short: string; winner: string; fieldSize: number }[] };
  mpr: {
    points: { k: number; i: number; name: string; v: number }[];
    records: { k: number; i: number; date: string; short: string; v: number; holders: string[] }[];
    top: { k: number; i: number; date: string; short: string; v: number; holders: string[] };
    sameGame: { name: string; v: number }[];
    gameCount: number;
  };
  streak: { len: number; runs: { name: string; len: number; start: number; end: number; startDate: string; endDate: string }[] };
  rating: {
    windowDays: number;
    minGames: number;
    fieldSizes: number[];
    series: Record<string, number>[];
    leaders: { i: number; date: string; short: string; leader: string; rating: number }[];
    ranking60: RankRow[];
    season: RankRow[];
    max: number;
    min: number;
  };
};
export type RankRow = { rank: number; name: string; games: number; wins: number; rating: number; mu: number; sigma: number };
export const data = raw as unknown as Data;
export type NarrationLine = { id: number; file: string; start: number; end: number; caption: string };
export const narration = narrationRaw as NarrationLine[];

// Scene boundaries in frames.
export const S = {
  title: [0, 150],
  people: [150, 360],
  explain: [360, 810],
  rating: [810, 1350],
  rounds: [1350, 1680],
  mpr: [1680, 1980],
  milestones: [1980, 2220],
  grid: [2220, 2370],
} as const;

export const C = {
  bg: '#0a0e13',
  panel: 'rgba(255,255,255,0.045)',
  panelBorder: 'rgba(255,255,255,0.09)',
  grid: 'rgba(255,255,255,0.08)',
  text: '#f3f5f8',
  muted: '#93a0b4',
  dim: '#5d6878',
  gold: '#f5c542',
  red: '#d9474b',
  green: '#2f9e6b',
};
export const FONT = '"Segoe UI", "Segoe UI Variable", Arial, sans-serif';

// Stable player colours (fixed per name for every scene).
const FIXED: Record<string, string> = {
  Dan: '#ffb020', Tobby: '#3fb6ff', Albie: '#ff5c8a', Edwards: '#7ee081', Stoner: '#b48cff',
  Jack: '#ff8a3d', Cashe: '#3ee0d0', Arva: '#e2df5f', Graham: '#7b93ff', 'Boo Piece': '#ff9ec7',
  Carl: '#9ad1ff', 'big fox': '#d9965f', Grets: '#c3e88d', Whitey: '#d8dde6', BB: '#ff6b6b',
  Tim: '#8fd3a8', 'J-Bone': '#c792ea', 'Abs McGee': '#f2b880',
};
const SPARE = ['#a3e4ff', '#ffd59e', '#d4b5ff', '#b9f6ca', '#ffab91', '#80cbc4'];
export const color = (name: string) => {
  if (FIXED[name]) return FIXED[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPARE[h % SPARE.length];
};

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const ease = Easing.bezier(0.33, 0, 0.2, 1);
export const fadeIn = (f: number, start: number, len = 12) => interpolate(f, [start, start + len], [0, 1], { ...clamp, easing: ease });
export const rise = (f: number, start: number, len = 14, dist = 24) => interpolate(f, [start, start + len], [dist, 0], { ...clamp, easing: ease });
export const sceneOpacity = (f: number, len: number, fin = 8, fout = 8) =>
  Math.min(fin ? interpolate(f, [0, fin], [0, 1], clamp) : 1, fout ? interpolate(f, [len - fout, len], [1, 0], clamp) : 1);

// Month ticks on a game-index axis: first game of each new month.
// Ticks closer than minGap pixels to the previous kept tick are dropped.
export const monthTicks = (indices: number[], tsOf: (i: number) => number, xOf: (pos: number) => number, minGap = 70) => {
  const out: { at: number; label: string }[] = [];
  let last = '';
  let lastX = -Infinity;
  indices.forEach((i, pos) => {
    const m = new Date(tsOf(i)).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short' });
    if (m !== last) {
      last = m;
      if (xOf(pos) - lastX >= minGap) { out.push({ at: pos, label: m }); lastX = xOf(pos); }
    }
  });
  return out;
};
