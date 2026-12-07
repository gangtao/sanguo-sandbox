// Remotion advances the R3F loop once per frame in an effect; on the first frames after a canvas mounts the
// EffectComposer has no passes yet, so the frame comes out empty. Re-advance after a tick for the first few frames.
import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, delayRender, continueRender } from "remotion";
export const Settle = () => {
  const { advance } = useThree();
  const f = useCurrentFrame();
  const n = useRef(0);
  useEffect(() => {
    if (n.current++ > 2) return;
    const h = delayRender("settle composer");
    const id = setTimeout(() => { advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); continueRender(h); }); }, 30);
    return () => { clearTimeout(id); continueRender(h); };
  }, [f, advance]);
  return null;
};
