export const SOURCE_FADE=Object.freeze({
  openingFrameStep:50,
  openingTicksPerSecond:3000,
  openingFadeInAlphaStep:2,
  openingFadeOutAlphaStep:3,
  logoAlphaStep:1,
  loginAlphaStep:1,
  cinemaAlphaStep:5,
  characterCameraFastStep:1000/256,
  characterCameraSlowStep:100/256
});
export const alphaFrames=(from,to,step)=>Math.ceil(Math.abs(to-from)/step);
export const sourceFramesToMs=frames=>frames*(1000/60);
export function sourceFadeDurations(){return{openingInMs:sourceFramesToMs(alphaFrames(254,0,2)),openingOutMs:sourceFramesToMs(alphaFrames(1,255,3)),logoMs:sourceFramesToMs(255),loginMs:sourceFramesToMs(255),cinemaHalfMs:sourceFramesToMs(alphaFrames(0,255,5))};}
