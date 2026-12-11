/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSaveSystemTexts } from '../../../../hooks/useAdminSystemTexts';
import { usePublicLanguages } from '../../../../hooks/useLanguages';
import { useAuthUser } from '../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';
import { REACT_QUERY_CONFIG } from '../../../../config/react-query.config';
import type { ISystemTextAdminEntry, ISystemTextsSaveEntry } from '../../../../shared';
import { describeApiError, getApiErrorData, isApiErrorCode } from '../../../../utils/api-error-texts';

/** Edits not saved yet: key -> language id -> the new override (null: reset to built-in). */
export type TSystemTextDrafts = Record<string, Record<number, string | null>>;

/**
 * The changed entries: every draft whose override differs from the saved one, with the `override_hash` of the override
 * shown as `seen_hash` (the server refuses with `409 text_changed` when the stored override changed since).
 */
export function changedSystemTextEntries(entries: readonly ISystemTextAdminEntry[], drafts: TSystemTextDrafts): ISystemTextsSaveEntry[] {
    const changes: ISystemTextsSaveEntry[] = [];
    for (const entry of entries) {
        const byLanguage = drafts[entry.key];
        if (!byLanguage) continue;
        for (const [languageId, draft] of Object.entries(byLanguage)) {
            const shown = entry.values.find((value) => value.language_id === Number(languageId));
            if ((draft ?? null) !== (shown?.override ?? null)) {
                changes.push({ key: entry.key, language_id: Number(languageId), content: draft ?? null, seen_hash: shown?.override_hash ?? '' });
            }
        }
    }
    return changes;
}

const TEXT_CHANGED_MESSAGE = 'Someone else changed these texts since you opened them. Reload, then make your change again.';

function errorKey(key: string, languageId: number): string {
    return `${key}|${languageId}`;
}

/**
 * The editing state of system texts shown on one screen: the editing language (every language, the default first
 * picked), the drafts, the save of only the changed entries and the `placeholder_missing` refusal put under the text
 * and language it names. A `text_changed` refusal keeps the drafts and sets `conflict` until `reloadAfterConflict()`
 * reads the texts again and drops them. `canEdit` is `admin.text.update`.
 */
export function useSystemTextEditing(entries: readonly ISystemTextAdminEntry[]) {
    const { permissionChecker } = useAuthUser();
    const canEdit = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_TEXT_UPDATE) ?? false;
    const { languages, defaultLanguage: publicDefault } = usePublicLanguages();
    const defaultLanguage = publicDefault ?? languages[0];
    const [activeLanguageId, setActiveLanguageId] = useState('');
    const language = languages.find((item) => String(item.id) === activeLanguageId) ?? defaultLanguage;
    const queryClient = useQueryClient();
    const save = useSaveSystemTexts();
    const [drafts, setDrafts] = useState<TSystemTextDrafts>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saveError, setSaveError] = useState<string | null>(null);
    const [conflict, setConflict] = useState(false);
    const changes = useMemo(() => changedSystemTextEntries(entries, drafts), [entries, drafts]);

    const setDraft = (key: string, languageId: number, value: string | null) => {
        setDrafts((current) => ({ ...current, [key]: { ...current[key], [languageId]: value } }));
        setErrors((current) => {
            const next = { ...current };
            delete next[errorKey(key, languageId)];
            return next;
        });
    };

    /** The override shown for the entry in the editing language, and whether it differs from the saved one. */
    const draftOf = (entry: ISystemTextAdminEntry, languageId: number): { current: string | null; unsaved: boolean } => {
        const saved = entry.values.find((value) => value.language_id === languageId)?.override ?? null;
        const byLanguage = drafts[entry.key];
        const hasDraft = byLanguage !== undefined && languageId in byLanguage;
        const current = hasDraft ? byLanguage[languageId] : saved;
        return { current, unsaved: hasDraft && (current ?? null) !== saved };
    };

    const handleSave = () => {
        setSaveError(null);
        setConflict(false);
        save.mutate(changes, {
            onSuccess: () => {
                setDrafts({});
                setErrors({});
            },
            onError: (error) => {
                const data = getApiErrorData<{ key?: string; language_id?: number }>(error);
                if (isApiErrorCode(error, 'placeholder_missing') && data?.key && data.language_id) {
                    setErrors({ [errorKey(data.key, data.language_id)]: describeApiError(error, 'A required placeholder is missing.') });
                    setActiveLanguageId(String(data.language_id));
                    return;
                }
                if (isApiErrorCode(error, 'text_changed')) {
                    setConflict(true);
                    setSaveError(TEXT_CHANGED_MESSAGE);
                    return;
                }
                setSaveError(describeApiError(error, 'The texts could not be saved.'));
            },
        });
    };

    const reloadAfterConflict = () => {
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_SYSTEM_TEXTS });
        setDrafts({});
        setErrors({});
        setSaveError(null);
        setConflict(false);
    };

    return {
        canEdit,
        languages,
        defaultLanguage,
        language,
        setActiveLanguageId,
        changes,
        setDraft,
        draftOf,
        errorOf: (key: string, languageId: number): string | null => errors[errorKey(key, languageId)] ?? null,
        handleSave,
        saveError,
        conflict,
        reloadAfterConflict,
        isSaving: save.isPending,
    };
}

export type TSystemTextEditing = ReturnType<typeof useSystemTextEditing>;
