import React from 'react';
import {Composition} from 'remotion';
import {FPS, Story, Town, storyDuration} from './engine';
import sample from '../stories/one-word/story.json';

export const Root: React.FC = () => (
  <Composition
    id="Town"
    component={Town as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={Math.ceil(storyDuration(sample as unknown as Story) * FPS)}
    defaultProps={{story: sample as unknown as Story}}
    calculateMetadata={({props}) => ({durationInFrames: Math.ceil(storyDuration((props as {story: Story}).story) * FPS)})}
  />
);
