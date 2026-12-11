/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import type { ComboboxProps } from '@mantine/core';

/** A child declaration of {@link ITextKeyDeclaration}: items inside an item (the choices of a list control). */
export interface ITextKeyChildDeclaration {
    items: string;
    id: string;
    texts: string[];
    segment: string;
    named?: boolean;
}

/**
 * Where the texts of a structured property are (`config.text_keys`): `items` is the path to the items (`[*]` every
 * member of the list), `id` the member that names an item (`.`: the item is a plain value that names itself), `texts`
 * the members that are texts. The texts live in the text store, never inside the property.
 */
export interface ITextKeyDeclaration {
    items: string;
    id: string;
    texts: string[];
    named?: boolean;
    children?: ITextKeyChildDeclaration[];
}

export interface IFieldConfig {
    /** Only on a structured property: where the texts of its items are. */
    text_keys?: ITextKeyDeclaration[];

    // Core select functionality
    multiSelect?: boolean;
    creatable?: boolean;
    separator?: string;
    clearable?: boolean;
    searchable?: boolean;
    allowDeselect?: boolean;

    // Display and behavior
    placeholder?: string;
    nothingFoundMessage?: string;
    description?: string;
    error?: string;
    required?: boolean;
    withAsterisk?: boolean;
    disabled?: boolean;

    // Dropdown configuration
    limit?: number;
    maxDropdownHeight?: number;
    hidePickedOptions?: boolean;
    maxValues?: number;

    // Styling and layout
    checkIconPosition?: 'left' | 'right';
    leftSection?: ReactNode;
    rightSection?: ReactNode;

    // Data and options
    options?: Array<{
        value: string;
        text: string;
        disabled?: boolean;
        [key: string]: unknown;
    }>;
    apiUrl?: string;

    // Advanced configuration
    comboboxProps?: ComboboxProps;
    dropdownOpened?: boolean;
    onDropdownOpen?: () => void;
    onDropdownClose?: () => void;
}

export interface ISelectOption {
    value: string;
    text: string;
}

export interface ISelectOptionsResponse {
    status: number;
    message: string;
    error: string | null;
    logged_in: boolean;
    meta: {
        version: string;
        timestamp: string;
    };
    data: {
        options: ISelectOption[];
    };
}

export interface ICssClassOption {
    value: string;
    text: string;
}

export interface ICssClassesResponse {
    status: number;
    message: string;
    error: string | null;
    logged_in: boolean;
    meta: {
        version: string;
        timestamp: string;
    };
    data: {
        classes: ICssClassOption[];
    };
} 