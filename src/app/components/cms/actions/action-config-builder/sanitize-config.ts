/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionConfig } from '../../../../../types/requests/admin/actions.types';

const REMOVED_OVERWRITE_VAR = 'impersonate_user_code';

/** Drop removed overwrite variables so old configs still open (C6). */
export function sanitizeActionConfigOnLoad(config: IActionConfig | null | undefined): IActionConfig {
    if (!config) return { blocks: [] };
    if (!config.selected_overwrite_variables?.includes(REMOVED_OVERWRITE_VAR)) {
        return config;
    }
    const selected = config.selected_overwrite_variables.filter((v) => v !== REMOVED_OVERWRITE_VAR);
    return { ...config, selected_overwrite_variables: selected };
}

export const OVERWRITE_VARIABLE_OPTIONS = [
    { value: 'send_after', label: 'send_after' },
    { value: 'send_after_type', label: 'send_after_type' },
    { value: 'send_on_day_at', label: 'send_on_day_at' },
    { value: 'custom_time', label: 'custom_time' },
] as const;