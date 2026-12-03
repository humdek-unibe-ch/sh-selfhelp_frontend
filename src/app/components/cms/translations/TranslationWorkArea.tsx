/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Card, LoadingOverlay } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import type { ITranslationEntry, ITranslationSaveResult } from '../../../../shared';
import { AdminTableFooter } from '../shared/admin-table';
import { EmptyState } from '../../shared/common/EmptyState';
import { TranslationEntryList } from './TranslationEntryList';
import { TranslationEditorPanel } from './TranslationEditorPanel';
import classes from './TranslationWorkArea.module.css';

export interface IDraftTarget {
    value: string;
    dirty: boolean;
}

interface ITranslationWorkAreaProps {
    entries: ITranslationEntry[];
    total: number;
    page: number;
    perPage: number;
    isFetching: boolean;
    drafts: Record<string, IDraftTarget>;
    resultsByUnit: Record<string, ITranslationSaveResult>;
    onDraftChange: (unitId: string, value: string, entry: ITranslationEntry) => void;
    /** Returns true when the row may advance (saved/unchanged). */
    onSaveAndNext: (entry: ITranslationEntry) => Promise<boolean> | boolean;
    onReloadRow: (unitId: string) => void;
    onPageChange: (page: number) => void;
    isSaving: boolean;
    canLoadVariables: boolean;
}

function canEdit(entry: ITranslationEntry): boolean {
    return entry.can_update && entry.locked_by === null;
}

/**
 * Two-column work area: compact entry list + one editor panel (approved mockup).
 */
export function TranslationWorkArea({
    entries,
    total,
    page,
    perPage,
    isFetching,
    drafts,
    resultsByUnit,
    onDraftChange,
    onSaveAndNext,
    onReloadRow,
    onPageChange,
    isSaving,
    canLoadVariables,
}: ITranslationWorkAreaProps) {
    // Initial false avoids SSR/client mismatch (getInitialValueInEffect).
    const isNarrow = useMediaQuery('(max-width: 390px)', false, {
        getInitialValueInEffect: true,
    });
    const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
    const [mobileShowPanel, setMobileShowPanel] = useState(false);

    const resolvedUnitId = useMemo(() => {
        if (entries.length === 0) {
            return null;
        }
        if (selectedUnitId && entries.some((e) => e.unit_id === selectedUnitId)) {
            return selectedUnitId;
        }
        return entries[0]!.unit_id;
    }, [entries, selectedUnitId]);

    const selectedIndex = useMemo(
        () => entries.findIndex((e) => e.unit_id === resolvedUnitId),
        [entries, resolvedUnitId],
    );
    const selected = selectedIndex >= 0 ? entries[selectedIndex]! : null;

    const draft = selected ? drafts[selected.unit_id] : undefined;
    const value = draft?.value ?? selected?.target ?? '';
    const dirty = draft?.dirty ?? false;

    const selectUnit = useCallback(
        (unitId: string) => {
            setSelectedUnitId(unitId);
            if (isNarrow) {
                setMobileShowPanel(true);
            }
        },
        [isNarrow],
    );

    const moveSelection = useCallback(
        (delta: number) => {
            if (entries.length === 0) {
                return;
            }
            const current = selectedIndex >= 0 ? selectedIndex : 0;
            const next = Math.max(0, Math.min(entries.length - 1, current + delta));
            selectUnit(entries[next]!.unit_id);
        },
        [entries, selectUnit, selectedIndex],
    );

    const handleSkip = useCallback(() => {
        if (selectedIndex < 0) {
            return;
        }
        if (selectedIndex < entries.length - 1) {
            selectUnit(entries[selectedIndex + 1]!.unit_id);
        }
    }, [entries, selectUnit, selectedIndex]);

    const handleSaveAndNext = useCallback(async () => {
        if (!selected) {
            return;
        }
        const indexAtSave = selectedIndex;
        try {
            const advance = await onSaveAndNext(selected);
            if (advance && indexAtSave >= 0 && indexAtSave < entries.length - 1) {
                selectUnit(entries[indexAtSave + 1]!.unit_id);
            }
        } catch {
            // Stay on the current row when the mutation throws.
        }
    }, [entries, onSaveAndNext, selectUnit, selected, selectedIndex]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const target = event.target;
            const el = target instanceof HTMLElement ? target : null;
            const tag = el?.tagName?.toLowerCase();
            const inField =
                tag === 'input' ||
                tag === 'textarea' ||
                !!el?.isContentEditable ||
                !!el?.closest?.('.monaco-editor');

            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                if (selected && dirty && canEdit(selected)) {
                    event.preventDefault();
                    void handleSaveAndNext();
                }
                return;
            }

            if (inField) {
                return;
            }
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveSelection(1);
            } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                moveSelection(-1);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [dirty, handleSaveAndNext, moveSelection, selected]);

    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const positionLabel =
        selectedIndex >= 0
            ? `${selectedIndex + 1} of ${entries.length}`
            : `0 of ${entries.length}`;

    return (
        <Card withBorder padding={0} className={classes.workCard} data-testid="translation-work-area">
            <LoadingOverlay visible={isFetching && entries.length === 0} />
            {entries.length === 0 && !isFetching ? (
                <EmptyState
                    title="No translation units"
                    description="Try another language, kind or status, or clear the search."
                />
            ) : (
                <Box
                    className={classes.workBody}
                    data-mobile-panel={isNarrow && mobileShowPanel ? 'true' : 'false'}
                >
                    <Box className={classes.listPane}>
                        <TranslationEntryList
                            entries={entries}
                            selectedUnitId={resolvedUnitId}
                            drafts={drafts}
                            resultsByUnit={resultsByUnit}
                            onSelect={selectUnit}
                        />
                        {total > 0 ? (
                            <Box className={classes.footerBar}>
                                <AdminTableFooter
                                    totalCount={total}
                                    itemLabel="units"
                                    pagination={{
                                        page,
                                        pageSize: perPage,
                                        totalPages,
                                        onPageChange,
                                    }}
                                />
                            </Box>
                        ) : null}
                    </Box>
                    <Box className={classes.panelPane}>
                        <TranslationEditorPanel
                            entry={selected}
                            value={value}
                            onChange={(next) => {
                                if (selected) {
                                    onDraftChange(selected.unit_id, next, selected);
                                }
                            }}
                            result={selected ? resultsByUnit[selected.unit_id] : undefined}
                            positionLabel={positionLabel}
                            isSaving={isSaving}
                            dirty={dirty}
                            canLoadVariables={canLoadVariables}
                            onSaveAndNext={() => {
                                void handleSaveAndNext();
                            }}
                            onSkip={handleSkip}
                            onReload={() => {
                                if (selected) {
                                    onReloadRow(selected.unit_id);
                                }
                            }}
                            showBack={!!isNarrow}
                            onBack={() => setMobileShowPanel(false)}
                        />
                    </Box>
                </Box>
            )}
        </Card>
    );
}
