/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Select, Stack, Text } from '@mantine/core';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import type { TTranslationKind } from '../../../../shared';
import type { ITranslationExportQuery } from '../../../../api/admin/translations.api';

const KIND_OPTIONS = [
    { value: '', label: 'All kinds' },
    { value: 'page', label: 'Pages' },
    { value: 'action', label: 'Actions' },
    { value: 'navigation_item', label: 'Menus' },
    { value: 'record', label: 'Records' },
];

const STATUS_OPTIONS = [
    { value: 'missing', label: 'Missing' },
    { value: 'all', label: 'All' },
];

const FORMAT_OPTIONS = [
    { value: 'xliff', label: 'XLIFF 1.2 (.xlf)' },
    { value: 'csv', label: 'CSV' },
];

interface ITranslationExportDialogProps {
    opened: boolean;
    languageOptions: { value: string; label: string }[];
    defaultLanguageId: number | null;
    defaultKind?: TTranslationKind | '';
    defaultStatus?: 'missing' | 'all';
    isLoading?: boolean;
    onClose: () => void;
    onExport: (query: ITranslationExportQuery) => void;
}

/**
 * Export dialog (C11): language, kind, status, format → download through the proxy.
 */
export function TranslationExportDialog({
    opened,
    languageOptions,
    defaultLanguageId,
    defaultKind = '',
    defaultStatus = 'missing',
    isLoading = false,
    onClose,
    onExport,
}: ITranslationExportDialogProps) {
    const [languageId, setLanguageId] = useState<number | null>(defaultLanguageId);
    const [kind, setKind] = useState<TTranslationKind | ''>(defaultKind);
    const [status, setStatus] = useState<'missing' | 'all'>(defaultStatus);
    const [format, setFormat] = useState<'xliff' | 'csv'>('xliff');
    const [wasOpened, setWasOpened] = useState(opened);

    if (opened !== wasOpened) {
        setWasOpened(opened);
        if (opened) {
            setLanguageId(defaultLanguageId);
            setKind(defaultKind);
            setStatus(defaultStatus);
            setFormat('xliff');
        }
    }

    const canExport = languageId != null;

    return (
        <ModalWrapper
            opened={opened}
            onClose={onClose}
            title="Export translations"
            size="md"
            disableScroll
            onSave={() => {
                if (languageId == null) {
                    return;
                }
                onExport({
                    language_id: languageId,
                    format,
                    status,
                    kind: kind || undefined,
                });
            }}
            saveLabel="Download"
            isLoading={isLoading}
            disabled={!canExport}
            onCancel={onClose}
            cancelLabel="Cancel"
        >
            <Stack gap="md" data-testid="translation-export-dialog">
                <Text size="sm" c="dimmed">
                    Formatting tags and {'{{variables}}'} are locked in the file so translation tools cannot drop them.
                </Text>
                <Select
                    label="Language"
                    data={languageOptions}
                    value={languageId != null ? String(languageId) : null}
                    onChange={(value) => setLanguageId(value ? Number(value) : null)}
                    allowDeselect={false}
                    data-testid="export-language"
                />
                <Select
                    label="Kind"
                    data={KIND_OPTIONS}
                    value={kind}
                    onChange={(value) => setKind((value as TTranslationKind | '') ?? '')}
                    allowDeselect={false}
                    data-testid="export-kind"
                />
                <Select
                    label="Status"
                    data={STATUS_OPTIONS}
                    value={status}
                    onChange={(value) => setStatus((value as 'missing' | 'all') ?? 'missing')}
                    allowDeselect={false}
                    data-testid="export-status"
                />
                <Select
                    label="Format"
                    data={FORMAT_OPTIONS}
                    value={format}
                    onChange={(value) => setFormat((value as 'xliff' | 'csv') ?? 'xliff')}
                    allowDeselect={false}
                    data-testid="export-format"
                />
            </Stack>
        </ModalWrapper>
    );
}
