import "server-only";

import { cache } from "react";

import { getAutoApplySettings } from "./auto-apply-settings-actions";

export const getAutoApplySettingsOnce = cache(getAutoApplySettings);
