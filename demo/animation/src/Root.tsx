import React from "react";
import { Composition, continueRender, delayRender } from "remotion";
import { DemoComposition } from "./DemoComposition";
import timelineData from "./timeline-data.json" with { type: "json" };
import type { Timeline } from "./timeline-types";
import { waitForFonts } from "./tokens";

const timeline = timelineData as Timeline;

export const Root: React.FC = () => {
  const [handle] = React.useState(() => delayRender("Loading fonts"));
  React.useEffect(() => {
    waitForFonts.then(() => continueRender(handle));
  }, [handle]);

  return (
    <Composition
      id="DemoComposition"
      component={DemoComposition}
      durationInFrames={timeline.totalFrames}
      fps={timeline.fps}
      width={timeline.width}
      height={timeline.height}
      defaultProps={{ timeline }}
    />
  );
};
