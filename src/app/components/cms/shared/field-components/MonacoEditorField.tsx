/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useComputedColorScheme } from '@mantine/core';
import { MonacoFieldEditor, type TMonacoLanguage } from '../monaco-field-editor/MonacoFieldEditor';

interface IMonacoEditorFieldProps {
    fieldId: number;
    value: string;
    onChange: (value: string) => void;
    language: TMonacoLanguage;
    height?: number;
    disabled?: boolean;
    /** Interpolation variables for the `{{` completion (markdown only). */
    dataVariables?: Record<string, string>;
}

export function MonacoEditorField({
    fieldId,
    value,
    onChange,
    language,
    height = 250,
    disabled = false,
    dataVariables
}: IMonacoEditorFieldProps) {
    // Resolve `auto` to the real surface; `useMantineColorScheme().colorScheme`
    // stays `'auto'` and would keep Monaco on the light `vs` theme in dark UI.
    const computedColorScheme = useComputedColorScheme('light');

    return (
        <MonacoFieldEditor
            key={`${fieldId}-${computedColorScheme}`}
            value={value}
            onChange={(newValue) => {
                // Ensure the change is propagated immediately
                onChange(newValue);
            }}
            language={language}
            height={height}
            readOnly={disabled}
            theme={computedColorScheme === 'dark' ? 'vs-dark' : 'vs'}
            dataVariables={dataVariables}
        />
    );
}