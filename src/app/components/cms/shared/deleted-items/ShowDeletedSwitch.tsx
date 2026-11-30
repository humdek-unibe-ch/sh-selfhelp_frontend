/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Switch } from '@mantine/core';

interface IShowDeletedSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    /** Names what the switch brings back into the list: "pages", "groups". Used in the accessible description. */
    itemsLabel?: string;
    disabled?: boolean;
}

/**
 * The "Show deleted" switch of an admin list (contract C3): marked-deleted items join the list with
 * a "Deleted" badge and a Restore button. Draw it only for holders of the delete right of the kind;
 * the server answers `403` to a `deleted` filter from anyone else.
 */
export function ShowDeletedSwitch({ checked, onChange, itemsLabel, disabled = false }: IShowDeletedSwitchProps) {
    return (
        <Switch
            label="Show deleted"
            description={itemsLabel ? `Include deleted ${itemsLabel}, so they can be restored.` : undefined}
            checked={checked}
            disabled={disabled}
            onChange={(event) => onChange(event.currentTarget.checked)}
            data-testid="show-deleted-switch"
        />
    );
}
