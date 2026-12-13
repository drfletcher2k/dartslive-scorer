import React from 'react';
import { Composition } from 'remotion';
import { LeagueHistory } from './Video';
import { FPS, DURATION } from './theme';

export const Root: React.FC = () => (
  <Composition id="LeagueHistory" component={LeagueHistory} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
);
