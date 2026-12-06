import React from "react";
import { Composition } from "remotion";
import { GuanduShort, GUANDU_FRAMES } from "./videos/guandu/Guandu";
export const Root: React.FC = () => (<>
  <Composition id="GuanduShort" component={GuanduShort} durationInFrames={GUANDU_FRAMES} fps={30} width={1080} height={1920} />
</>);
