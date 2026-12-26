/**
 * Settings > Auto Apply and Experimental Features, as the API keeps them
 * (backend/app/schemas/auto_apply_settings.py). The two Auto Apply
 * switches are on until the student turns them off; the swipe deck is off
 * until they turn it on.
 */
export type AutoApplySettings = {
  /** The extension presses Submit on a queued job's form it filled with
   *  nothing left (no CAPTCHA, no account form). */
  submit_for_me: boolean;
  create_account_for_me: boolean;
  /** Auto Apply's Swipe tab, an experimental feature. */
  swipe_deck: boolean;
};
