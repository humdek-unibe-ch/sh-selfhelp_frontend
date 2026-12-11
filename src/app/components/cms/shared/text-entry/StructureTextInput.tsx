/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import { Stack, Text } from '@mantine/core';
import { useSectionFormStore } from '../../../../store/sectionFormStore';
import type { ITextKeyDeclaration } from '../../../../../types/requests/admin/fields.types';
import { TextEntryInput, type ITextEntryLanguage } from './TextEntryInput';
import { slotKey, structureTextSlots, type IStructureTextSlot } from './structure-texts.utils';

/** What the editors of structured properties need to edit their texts: the inspector's languages and stored values. */
export interface IStructureTextsContextValue {
    /** The editing language: the inspector's one language switch. */
    language: ITextEntryLanguage;
    /** The language visitors fall back to when the editing language has no text. */
    defaultLanguage: ITextEntryLanguage | null;
    /** The value of each structured property as the server stored it: ids found there are read-only. */
    savedValues: Record<string, string | null | undefined>;
    dataVariables?: Record<string, string>;
}

const StructureTextsContext = createContext<IStructureTextsContextValue | null>(null);

export const StructureTextsProvider = StructureTextsContext.Provider;

/** The texts context of the section inspector; null outside it (an editor then shows no text inputs). */
export function useStructureTexts(): IStructureTextsContextValue | null {
    return useContext(StructureTextsContext);
}

const EMPTY_TEXTS: Record<number, string> = {};

interface IStructureTextInputProps {
    /** The structured property the item belongs to (`list_controls`). */
    fieldName: string;
    slot: IStructureTextSlot;
    /** The label of the input ("Label", "Ask first"). */
    title: string;
    help?: string;
    disabled?: boolean;
}

/**
 * One text of an item of a structured property, edited in the inspector's editing language through the shared text
 * input. The text goes to the section form's item texts, never into the property: the server refuses a text inside it.
 */
export function StructureTextInput({ fieldName, slot, title, help, disabled = false }: IStructureTextInputProps) {
    const context = useStructureTexts();
    const key = slotKey(slot);
    const byLanguage = useSectionFormStore((state) => state.itemTexts[fieldName]?.[key] ?? EMPTY_TEXTS);
    const setItemTexts = useSectionFormStore((state) => state.setItemTexts);

    const write = useCallback((languageId: number, value: string) => {
        const all = useSectionFormStore.getState().itemTexts[fieldName] ?? {};
        setItemTexts(fieldName, { ...all, [key]: { ...(all[key] ?? {}), [languageId]: value } });
    }, [fieldName, key, setItemTexts]);

    if (context === null) {
        return null;
    }
    const { language, defaultLanguage, dataVariables } = context;
    const isDefault = defaultLanguage === null || defaultLanguage.id === language.id;

    return (
        <TextEntryInput
            field={{
                id: 0,
                name: `${fieldName}_${slot.itemId}_${slot.childId ?? ''}_${slot.part ?? 'text'}`,
                title,
                type: 'text',
                default_value: null,
                help: help ?? null,
                translations: [],
            }}
            language={language}
            value={byLanguage[language.id] ?? ''}
            onChange={(next) => write(language.id, next)}
            inherited={isDefault || defaultLanguage === null ? null : { language: defaultLanguage, value: byLanguage[defaultLanguage.id] ?? '' }}
            onReset={isDefault ? undefined : () => write(language.id, '')}
            dataVariables={dataVariables}
            disabled={disabled}
        />
    );
}

interface IStructureTextsPanelProps {
    fieldName: string;
    /** The property as it is now (the items whose texts are edited). */
    raw: string;
    declarations: ITextKeyDeclaration[] | undefined;
    disabled?: boolean;
}

function slotTitle(slot: IStructureTextSlot): string {
    const item = slot.childId === null ? slot.itemId : `${slot.itemId} › ${slot.childId}`;
    return slot.part === null ? `Label of ${item}` : `${slot.part} of ${item}`;
}

/**
 * The texts of every item of a structured property that has no editor of its own (slider marks): one text input per
 * item and member, in the editing language. An item gets its inputs once it has an id.
 */
export function StructureTextsPanel({ fieldName, raw, declarations, disabled = false }: IStructureTextsPanelProps) {
    const slots = useMemo(() => structureTextSlots(raw, declarations), [raw, declarations]);
    if (useStructureTexts() === null || slots.length === 0) {
        return null;
    }
    return (
        <Stack gap="xs" data-testid={`structure-texts-${fieldName}`}>
            <Text size="xs" fw={600}>Texts of the items</Text>
            {slots.map((slot) => (
                <StructureTextInput
                    key={slotKey(slot)}
                    fieldName={fieldName}
                    slot={slot}
                    title={slotTitle(slot)}
                    disabled={disabled}
                />
            ))}
        </Stack>
    );
}
