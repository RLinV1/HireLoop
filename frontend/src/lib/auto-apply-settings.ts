/**
 * Settings > Auto Apply and Experimental Features, as the API keeps them
 * (backend/app/schemas/auto_apply_settings.py). Auto Apply is off until the
 * student allows it; Submit for Me is on until they turn it off; the swipe
 * deck is off until they turn it on.
 */
export type AutoApplySettings = {
  /** The student allowed Auto Apply to run. */
  enabled: boolean;
  /** Auto Apply presses Submit too, not only fills. */
  submit_for_me: boolean;
  /** Auto Apply's Swipe tab, an experimental feature. */
  swipe_deck: boolean;
};
