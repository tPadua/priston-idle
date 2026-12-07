/**
 * Resolves the lightweight SeaA visual sample coordinates after validating the
 * PWeb field/zone identity. The coordinates are QA targets, never spawn parity.
 */
export function resolveSeaaMonsterVisualFixture({stage, fixture} = {}) {
  if (stage?.field?.stage !== 'seaa' || stage?.field?.id !== 91 || stage?.field?.name !== 'Abismo do Mar') {
    throw new TypeError('SeaA visual fixture requires the public PWeb field 91 snapshot');
  }
  if (!Array.isArray(stage.population?.monsters) || stage.population.monsters.length !== 7) {
    throw new TypeError('SeaA visual fixture requires the seven-species PWeb roster');
  }
  if (!Array.isArray(stage.population?.zones) || stage.population.zones.length !== 1) {
    throw new TypeError('SeaA visual fixture requires the single published PWeb zone');
  }
  const zone = stage.population.zones[0];
  if (zone.n !== 6 || ![zone.x, zone.z, zone.r].every(Number.isFinite) || zone.r <= 0) {
    throw new TypeError('SeaA public zone metadata is invalid');
  }
  if (fixture?.schema !== 'SEAA_VISUAL_SAMPLE_POINTS_V1' || fixture?.classification !== 'VISUAL_TEST_ONLY_NO_COMBAT_NOT_SOURCE_SPAWNS') {
    throw new TypeError('SeaA visual fixture provenance is invalid');
  }
  if (fixture.field?.slug !== 'seaa' || fixture.field?.id !== stage.field.id || fixture.field?.name !== stage.field.name) {
    throw new TypeError('SeaA visual fixture field identity does not match PWeb');
  }
  if (fixture.zone?.index !== 0 || fixture.zone?.x !== zone.x || fixture.zone?.z !== zone.z || fixture.zone?.radius !== zone.r || fixture.zone?.publishedCount !== zone.n) {
    throw new TypeError('SeaA visual fixture zone does not match the public PWeb zone');
  }
  if (!Array.isArray(fixture.points) || fixture.points.length !== zone.n) {
    throw new TypeError(`SeaA visual fixture requires ${zone.n} floor-validated samples`);
  }

  return fixture.points.map((point, index) => {
    if (point.sampleIndex !== index + 1 || ![point.x, point.z].every(Number.isFinite) || !Number.isInteger(point.floorYFixed)) {
      throw new TypeError(`SeaA visual sample ${index + 1} is invalid`);
    }
    if (Math.hypot(point.x - zone.x, point.z - zone.z) > zone.r) {
      throw new RangeError(`SeaA visual sample ${index + 1} is outside the published zone`);
    }
    return Object.freeze({sampleIndex: point.sampleIndex, x: point.x, z: point.z, floorYFixed: point.floorYFixed});
  });
}
