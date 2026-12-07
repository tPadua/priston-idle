const radians = degrees => degrees * Math.PI / 180;
const normalize = vector => {
  const length = Math.hypot(...vector) || 1;
  return vector.map(value => value / length);
};

/** Fit a stage-space bounding sphere inside both vertical and horizontal FOV. */
export function fitStageCamera(bounds, aspect = 1, fovDegrees = 45, margin = 1.12, cameraDirection = [1, 0.55, 1]) {
  const min = bounds.min.slice(0, 3), max = bounds.max.slice(0, 3);
  const center = min.map((value, axis) => (value + max[axis]) / 2);
  const size = max.map((value, axis) => value - min[axis]);
  const radius = Math.hypot(...size) / 2;
  const verticalHalfFov = radians(fovDegrees) / 2;
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(0.01, aspect));
  const limitingHalfFov = Math.min(verticalHalfFov, horizontalHalfFov);
  const distance = radius / Math.sin(limitingHalfFov) * margin;
  const direction = normalize(cameraDirection.slice(0, 3));
  const position = direction.map((value, axis) => center[axis] + value * distance);
  const paddedRadius = radius * margin;
  // Follow deliberately moves inside the FIT distance. Keep a small near plane
  // so the same camera remains valid for both the wide stage fit and the close
  // Fighter offset; far still encloses the complete fitted stage sphere.
  return {center, size, radius, distance, position, target: center, near: 0.1, far: distance + paddedRadius};
}

/** Shift camera and target together without changing the fitted bounds or viewing direction. */
export function offsetStageCameraFit(fit, targetOffset = [0, 0, 0]) {
  const offset = targetOffset.slice(0, 3);
  return {
    ...fit,
    position: fit.position.map((value, axis) => value + (offset[axis] ?? 0)),
    target: fit.target.map((value, axis) => value + (offset[axis] ?? 0)),
  };
}

export function pointInsideStageSphere(point, fit) {
  return Math.hypot(...point.map((value, axis) => value - fit.center[axis])) <= fit.radius * 1.0000001;
}
