/** Audit boundary for account-backed selection. This records what is inaccessible without a session; it is not a wire payload. */
export type PWebCharacterSelectionBoundary = Readonly<{
  characterList: 'PWEB_AUTH_REQUIRED';
  selectionMutation: 'PWEB_AUTH_REQUIRED';
  publicCharacterSlotLimit: 'PWEB_UNKNOWN';
  authenticatedRequestSubmitted: false;
  devModelPackageFixture: 'LOCAL_MODEL_PACKAGE_ONLY';
  preview: 'LOADED_RUNTIME_MODEL_PACKAGE';
  enterV02: 'CURRENT_PLAYABLE_V02_ROUTE';
}>;

export const PWEB_CHARACTER_SELECTION_BOUNDARY: PWebCharacterSelectionBoundary = Object.freeze({
  characterList: 'PWEB_AUTH_REQUIRED',
  selectionMutation: 'PWEB_AUTH_REQUIRED',
  publicCharacterSlotLimit: 'PWEB_UNKNOWN',
  authenticatedRequestSubmitted: false,
  devModelPackageFixture: 'LOCAL_MODEL_PACKAGE_ONLY',
  preview: 'LOADED_RUNTIME_MODEL_PACKAGE',
  enterV02: 'CURRENT_PLAYABLE_V02_ROUTE',
});
