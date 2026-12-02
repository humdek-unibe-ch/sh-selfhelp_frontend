/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Select } from '@mantine/core';
import type { TActionRandomizationMode } from '../../../../../shared';

interface IRandomizationModeSelectProps {
    value?: TActionRandomizationMode;
    onChange: (mode: TActionRandomizationMode) => void;
}

const MODE_OPTIONS: Array<{ value: TActionRandomizationMode; label: string }> = [
    { value: 'sticky', label: 'Keep the first draw (sticky)' },
    { value: 'per_trigger', label: 'Draw again at every trigger' },
];

export function RandomizationModeSelect({ value, onChange }: IRandomizationModeSelectProps) {
    return (
        <Select
            label="Randomization mode"
            data={MODE_OPTIONS}
            value={value ?? 'sticky'}
            onChange={(v) => onChange((v as TActionRandomizationMode) || 'sticky')}
            size="sm"
        />
    );
}