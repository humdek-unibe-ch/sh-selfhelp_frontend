/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { MantineThemeOverride } from '@mantine/core';
import classes from './AdminDropdowns.module.css';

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
 * defaults). Every dropdown and date picker of the admin opens docked to its input, like the admin search.
 */
export const ADMIN_THEME: MantineThemeOverride = {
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
