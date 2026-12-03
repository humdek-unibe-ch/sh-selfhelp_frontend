/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TTranslationRefusalReason } from '../../../../shared';

const REFUSAL_SENTENCES: Record<TTranslationRefusalReason, string> = {
    no_right: 'You do not have the right to change this text.',
    not_found: 'This unit was not found or its item was deleted.',
    page_locked: 'Another person holds the edit lock on this page.',
    source_changed: 'The source text changed since you loaded this row. Reload to see the current source.',
    target_changed: 'Someone else changed this target since you loaded it. Reload to see the current text.',
    stale_version: 'The record changed since you loaded it. Reload and try again.',
    invalid_value: 'The new value failed this field’s own validation.',
    queued_jobs_choice_required: 'This action has queued jobs. Choose what should happen to them, then save again.',
    tags_mismatch:
        'The formatting tags in this line do not match the source (a tag is missing, unknown, or nested wrongly).',
    variables_mismatch:
        'The variables in this line do not match the source (a {{variable}} is missing or an extra one was added).',
};

/** Plain English for a C5 refusal reason. */
export function translationRefusalSentence(reason: TTranslationRefusalReason | undefined): string {
    if (!reason) {
        return 'This change was refused.';
    }
    return REFUSAL_SENTENCES[reason] ?? 'This change was refused.';
}

/** Plain English for a C12 import preview/apply line reason (includes `invalid_language`). */
export function translationImportLineSentence(
    reason: TTranslationRefusalReason | 'invalid_language' | null | undefined,
): string {
    if (reason === 'invalid_language') {
        return 'The target language in the file is not a real language, or it is the default language.';
    }
    return translationRefusalSentence(reason ?? undefined);
}
