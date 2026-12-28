/**
 * Settings > Auto Apply and Experimental Features, as the API keeps them
 * (backend/app/schemas/auto_apply_settings.py). Submit for
 * Me and Create Accounts for Me are on until the student turns them off;
 * Submit Without Review and the swipe deck are off until they turn them on.
 */
export type AutoApplySettings = {
  /** The extension presses Submit on a queued job's form it filled with
   *  nothing left (no CAPTCHA, no account form). */
  submit_for_me: boolean;
  create_account_for_me: boolean;
  submit_without_review: boolean;
  /** Auto Apply's Swipe tab, an experimental feature. */
  swipe_deck: boolean;
};
