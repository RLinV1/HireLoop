/**
 * Settings > Auto Apply and Experimental Features, as the API keeps them
 * (backend/app/schemas/auto_apply_settings.py). The Auto Apply
 * switch is on until the student turns it off; the swipe deck is off
 * until they turn it on.
 */
export type AutoApplySettings = {
  /** The extension presses Submit on a queued job's form it filled with
   *  nothing left (no CAPTCHA, no account form). */
  submit_for_me: boolean;
  /** Auto Apply's Swipe tab, an experimental feature. */
  swipe_deck: boolean;
};
