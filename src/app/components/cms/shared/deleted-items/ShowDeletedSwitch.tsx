/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Switch } from '@mantine/core';
import { FilterToggleSelect } from '../../../shared/common/FilterToggleSelect';

interface IShowDeletedSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    /** Names what the filter brings back into the list: "pages", "groups". */
    itemsLabel?: string;
    disabled?: boolean;
    /** A visible label above the select (`field` layout), for filter cards with more than one deleted filter. */
    label?: string;
    /**
     * `field` (default): a select ("Hide deleted" / "Include deleted") that looks like the other filters of the
     * filter card. `inline`: a switch with its label beside it, for places without a filter row (the sidebar).
     */
    layout?: 'field' | 'inline';
}

/**
 * The "Show deleted" filter of an admin list (contract C3): marked-deleted items join the list with
 * a "Deleted" badge and a Restore button. Draw it only for holders of the delete right of the kind;
 * the server answers `403` to a `deleted` filter from anyone else. In a filter card it is part of the
 * draft: the caller applies it with Apply Filters like every other filter.
 */
export function ShowDeletedSwitch({
    checked,
    onChange,
    itemsLabel,
    disabled = false,
    label,
    layout = 'field',
}: IShowDeletedSwitchProps) {
    if (layout === 'inline') {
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

    return (
        <FilterToggleSelect
            ariaLabel={itemsLabel ? `Deleted ${itemsLabel}` : 'Deleted items'}
            label={label}
            offLabel="Hide deleted"
            onLabel="Include deleted"
            checked={checked}
            disabled={disabled}
            onChange={onChange}
            data-testid="show-deleted-filter"
        />
    );
}
