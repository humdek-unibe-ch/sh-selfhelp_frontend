/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { defaultVariantColorsResolver, parseThemeColor, type MantineThemeOverride, type VariantColorsResolver } from '@mantine/core';
import classes from './AdminDropdowns.module.css';

/** Neutral colours keep Mantine's dark-mode text; they carry no state. */
const NEUTRAL_COLORS = new Set(['gray', 'dark']);

/**
 * Light and subtle variants keep their hue in dark mode. Mantine 9 writes their text in shade 0 (near white) in
 * dark, so a subtle red delete icon or a green status text loses the colour that says what it means (DESIGN.md:
 * colour means state). In dark the text uses shade 4 instead; light mode is unchanged.
 */
export const adminVariantColorResolver: VariantColorsResolver = (input) => {
    const resolved = defaultVariantColorsResolver(input);
    if (input.variant !== 'light' && input.variant !== 'subtle') return resolved;
    const parsed = parseThemeColor({ color: input.color || input.theme.primaryColor, theme: input.theme });
    if (!parsed.isThemeColor || parsed.shade !== undefined || NEUTRAL_COLORS.has(parsed.color)) return resolved;
    return {
        ...resolved,
        color: `light-dark(var(--mantine-color-${parsed.color}-light-color), var(--mantine-color-${parsed.color}-4))`,
    };
};

/** Select-like inputs: the option list opens flush under the input, at its width. */
const docked = {
    classNames: { input: classes.input },
    defaultProps: { comboboxProps: { offset: 0, classNames: { dropdown: classes.dropdown } } },
};

/** Date pickers: the calendar opens flush under the input, at least as wide as it. */
const dockedPicker = {
    classNames: { input: `${classes.input} ${classes.datesInput}` },
    defaultProps: {
        popoverProps: { offset: 0, width: 'target' as const, classNames: { dropdown: `${classes.dropdown} ${classes.datesDropdown}` } },
    },
};

/**
 * The admin's own additions to the app theme, applied by the admin shell only (participant pages keep the
 * defaults). Every dropdown and date picker of the admin opens docked to its input, like the admin search, and
 * coloured light/subtle controls keep their hue in dark mode.
 */
export const ADMIN_THEME: MantineThemeOverride = {
    variantColorResolver: adminVariantColorResolver,
    components: {
        Select: docked,
        MultiSelect: docked,
        Autocomplete: docked,
        TagsInput: docked,
        DateInput: dockedPicker,
        DatePickerInput: dockedPicker,
        DateTimePicker: dockedPicker,
        MonthPickerInput: dockedPicker,
        YearPickerInput: dockedPicker,
    },
};
