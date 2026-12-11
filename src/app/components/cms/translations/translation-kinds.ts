/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TTranslationKind } from '../../../../shared';

/** The words of every owner kind the Translations screen lists. */
export const TRANSLATION_KIND_LABELS: Record<TTranslationKind, string> = {
    page: 'Pages',
    section: 'Sections',
    action: 'Actions',
    navigation_item: 'Menus',
    navigation_settings: 'Navigation settings',
    asset: 'Assets',
    record: 'Records',
    resource: 'Plugin items',
    global: 'Global values',
    system: 'System texts',
};

/** The kind filter: every kind, after "All kinds". */
export const TRANSLATION_KIND_OPTIONS: { value: TTranslationKind | ''; label: string }[] = [
    { value: '', label: 'All kinds' },
    ...(Object.entries(TRANSLATION_KIND_LABELS) as [TTranslationKind, string][]).map(([value, label]) => ({
        value,
        label,
    })),
];
