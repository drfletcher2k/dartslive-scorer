import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { Background, Captions } from './components';
import { TitleScene, PeopleScene, RoundsScene, MprScene, MilestonesScene, GridScene } from './scenes';
import { ExplainScene, RatingScene } from './rating';
import { FPS, S, narration, data } from './theme';

const seq = (k: keyof typeof S) => ({ from: S[k][0], durationInFrames: S[k][1] - S[k][0] });
const GRID_FADE = 8;
const sfx: { at: number; file: string; volume: number }[] = [
  { at: 8, file: 'sfx/soft.wav', volume: 0.5 },
  // Nine-round record: impact for the first, softer for matches (frames mirror RoundsScene hits).
  ...[50, 125, 200].slice(0, data.roundsRecord.games.length).map((h, k) => ({ at: S.rounds[0] + h, file: k ? 'sfx/soft.wav' : 'sfx/impact.wav', volume: k ? 0.55 : 0.6 })),
  { at: S.mpr[0] + 236, file: 'sfx/impact.wav', volume: 0.6 },
  { at: S.milestones[0] + 8, file: 'sfx/soft.wav', volume: 0.45 },
];

export const LeagueHistory: React.FC = () => (
  <AbsoluteFill>
    <Background />
    <Sequence {...seq('title')}><TitleScene /></Sequence>
    <Sequence {...seq('people')}><PeopleScene /></Sequence>
    <Sequence {...seq('explain')}><ExplainScene /></Sequence>
    <Sequence {...seq('rating')}><RatingScene /></Sequence>
    <Sequence {...seq('rounds')}><RoundsScene /></Sequence>
    <Sequence {...seq('mpr')}><MprScene /></Sequence>
    <Sequence {...seq('milestones')}><MilestonesScene /></Sequence>
    <Sequence from={S.grid[0] - GRID_FADE} durationInFrames={S.grid[1] - S.grid[0] + GRID_FADE}><GridScene fadeFrames={GRID_FADE} /></Sequence>
    {narration.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * FPS)} durationInFrames={Math.ceil((l.end - l.start) * FPS) + 6}>
        <Audio src={staticFile(l.file)} />
      </Sequence>
    ))}
    {sfx.map((s, k) => (
      <Sequence key={`sfx${k}`} from={s.at} durationInFrames={24}>
        <Audio src={staticFile(s.file)} volume={s.volume} />
      </Sequence>
    ))}
    <Captions />
  </AbsoluteFill>
);
