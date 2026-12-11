/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useMemo, useState } from 'react';
import {
    ActionIcon,
    Button,
    Card,
    Group,
    Select,
    Stack,
    TextInput,
} from '@mantine/core';
import { IconFileExport, IconFileImport, IconSearch, IconX } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { PageHeader } from '../../shared/common/PageHeader';
import { FilterActions } from '../../shared/common/FilterControls';
import {
    useTranslationEntries,
    useTranslationLiveUpdates,
    useTranslationSummary,
    useTranslationUnpublished,
} from '../../../../hooks/useTranslations';
import {
    useExportTranslationsMutation,
    useSaveTranslationEntriesMutation,
    useTranslationImportApplyMutation,
    useTranslationImportPreviewMutation,
} from '../../../../hooks/mutations/useTranslationMutations';
import { usePublishVersionMutation } from '../../../../hooks/mutations/usePageVersionMutations';
import { usePublicLanguages } from '../../../../hooks/useLanguages';
import { useAuthUser } from '../../../../hooks/useUserData';
import { useQueryClient } from '@tanstack/react-query';
import { REACT_QUERY_CONFIG } from '../../../../config/react-query.config';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';
import { TRANSLATIONS_WRITE_PERMISSIONS } from '../../../../config/admin-screens';
import { isApiErrorCode } from '../../../../utils/api-error-texts';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import type {
    ITranslationActionWithQueuedJobs,
    ITranslationEntry,
    ITranslationEntriesQuery,
    ITranslationSaveEntry,
    ITranslationSaveRequest,
    ITranslationSaveResult,
    TQueuedJobsChoice,
    TTranslationKind,
} from '../../../../shared';
import type { ITranslationExportQuery } from '../../../../api/admin/translations.api';
import { TranslationSummaryCards } from './TranslationSummaryCards';
import { TranslationWorkArea, type IDraftTarget } from './TranslationWorkArea';
import { TranslationPagesToPublish } from './TranslationPagesToPublish';
import { TranslationQueuedJobsModal } from './TranslationQueuedJobsModal';
import { TranslationExportDialog } from './TranslationExportDialog';
import { TranslationImportModal } from './TranslationImportModal';
import { TRANSLATION_KIND_OPTIONS } from './translation-kinds';

const STATUS_OPTIONS = [
    { value: 'missing', label: 'Missing' },
    { value: 'all', label: 'All' },
];

interface IFilterState {
    languageId: number | null;
    kind: TTranslationKind | '';
    status: 'missing' | 'all';
    q: string;
    page: number;
    perPage: number;
}

function buildSaveEntry(entry: ITranslationEntry, value: string): ITranslationSaveEntry {
    return {
        unit_id: entry.unit_id,
        value,
        source_hash: entry.source_hash,
        seen_target_hash: entry.target_hash,
        expected_version: entry.expected_version,
        // A section text is written through one of the pages that show it: the first one the caller may update.
        ...(entry.context_page_ids.length > 0 ? { context_page_id: entry.context_page_ids[0] } : {}),
    };
}

/**
 * Translations workbench: summary, filters, entries, export/import, pages to publish.
 */
export function TranslationsPage() {
    useTranslationLiveUpdates();

    const { languages } = usePublicLanguages();
    const { permissionChecker } = useAuthUser();
    const summaryQuery = useTranslationSummary();
    const unpublishedQuery = useTranslationUnpublished();
    const saveMutation = useSaveTranslationEntriesMutation();
    const exportMutation = useExportTranslationsMutation();
    const importPreviewMutation = useTranslationImportPreviewMutation();
    const importApplyMutation = useTranslationImportApplyMutation();
    const publishMutation = usePublishVersionMutation();
    const queryClient = useQueryClient();

    const canImportApply = TRANSLATIONS_WRITE_PERMISSIONS.some(
        (permission) => permissionChecker?.hasPermission(permission) ?? false,
    );

    const canLoadVariables =
        permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_READ) ?? false;

    const [filters, setFilters] = useState<IFilterState>({
        languageId: null,
        kind: '',
        status: 'missing',
        q: '',
        page: 1,
        perPage: 50,
    });
    const [applied, setApplied] = useState<IFilterState | null>(null);
    const [drafts, setDrafts] = useState<Record<string, IDraftTarget>>({});
    const [resultsByUnit, setResultsByUnit] = useState<Record<string, ITranslationSaveResult>>({});
    const [queuedActions, setQueuedActions] = useState<ITranslationActionWithQueuedJobs[] | null>(null);
    const [pendingSave, setPendingSave] = useState<ITranslationSaveRequest | null>(null);
    const [publishErrorByPageId, setPublishErrorByPageId] = useState<Record<number, string>>({});
    const [publishing, setPublishing] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);

    // Default language: first summary language until the person picks one (no effect).
    const defaultLanguageId = summaryQuery.data?.languages[0]?.language_id ?? null;
    const activeFilters: IFilterState | null = useMemo(() => {
        if (applied) {
            return applied;
        }
        if (defaultLanguageId == null) {
            return null;
        }
        return {
            languageId: defaultLanguageId,
            kind: '',
            status: 'missing',
            q: '',
            page: 1,
            perPage: 50,
        };
    }, [applied, defaultLanguageId]);

    const filterLanguageId = filters.languageId ?? defaultLanguageId;

    const entriesQuery: ITranslationEntriesQuery | null =
        activeFilters?.languageId != null
            ? {
                  language_id: activeFilters.languageId,
                  kind: activeFilters.kind || undefined,
                  status: activeFilters.status,
                  q: activeFilters.q.trim().length >= 2 ? activeFilters.q.trim() : undefined,
                  page: activeFilters.page,
                  per_page: activeFilters.perPage,
              }
            : null;

    const entries = useTranslationEntries(entriesQuery);

    const languageNames = useMemo(() => {
        const map = new Map<number, string>();
        for (const lang of languages ?? []) {
            map.set(lang.id, lang.language);
        }
        for (const lang of summaryQuery.data?.languages ?? []) {
            map.set(lang.language_id, lang.language);
        }
        return map;
    }, [languages, summaryQuery.data]);

    const languageSelectData = useMemo(() => {
        const targets = (summaryQuery.data?.languages ?? []).map((lang) => ({
            value: String(lang.language_id),
            label: `${lang.language} (${lang.locale})`,
        }));
        // The summary leaves the default language out; it is a target only for system and global texts
        const defaultLanguage = languages.find((lang) => lang.id === summaryQuery.data?.default_language_id);
        return defaultLanguage
            ? [
                  ...targets,
                  {
                      value: String(defaultLanguage.id),
                      label: `${defaultLanguage.language} (${defaultLanguage.locale}): system and global texts`,
                  },
              ]
            : targets;
    }, [languages, summaryQuery.data]);

    const onDraftChange = useCallback((unitId: string, value: string, entry: ITranslationEntry) => {
        const original = entry.target ?? '';
        setDrafts((prev) => ({
            ...prev,
            [unitId]: { value, dirty: value !== original },
        }));
    }, []);

    const applyResults = useCallback((results: ITranslationSaveResult[]) => {
        setResultsByUnit((prev) => {
            const next = { ...prev };
            for (const result of results) {
                next[result.unit_id] = result;
                if (result.status === 'saved' || result.status === 'unchanged') {
                    setDrafts((d) => {
                        if (!d[result.unit_id]) {
                            return d;
                        }
                        const copy = { ...d };
                        delete copy[result.unit_id];
                        return copy;
                    });
                }
            }
            return next;
        });
    }, []);

    const runSave = useCallback(
        async (body: ITranslationSaveRequest) => {
            const data = await saveMutation.mutateAsync(body);
            applyResults(data.results);
            if (data.actions_with_queued_jobs.length > 0) {
                setQueuedActions(data.actions_with_queued_jobs);
                setPendingSave(body);
            } else {
                setQueuedActions(null);
                setPendingSave(null);
            }
            return data;
        },
        [applyResults, saveMutation],
    );

    const handleSaveAndNext = useCallback(
        async (entry: ITranslationEntry): Promise<boolean> => {
            const draft = drafts[entry.unit_id];
            const languageId = activeFilters?.languageId;
            if (!draft?.dirty || languageId == null) {
                return false;
            }
            const data = await runSave({
                language_id: languageId,
                entries: [buildSaveEntry(entry, draft.value)],
            });
            const result = data.results.find((r) => r.unit_id === entry.unit_id);
            return result?.status === 'saved' || result?.status === 'unchanged';
        },
        [activeFilters, drafts, runSave],
    );

    const handleQueuedChoice = useCallback(
        (choice: TQueuedJobsChoice) => {
            if (!pendingSave) {
                setQueuedActions(null);
                return;
            }
            void runSave({ ...pendingSave, queued_jobs: choice }).then((data) => {
                if (data.actions_with_queued_jobs.length === 0) {
                    setQueuedActions(null);
                    setPendingSave(null);
                }
            });
        },
        [pendingSave, runSave],
    );

    const handleReloadRow = useCallback(
        (unitId: string) => {
            setDrafts((prev) => {
                const next = { ...prev };
                delete next[unitId];
                return next;
            });
            setResultsByUnit((prev) => {
                const next = { ...prev };
                delete next[unitId];
                return next;
            });
            void entries.refetch();
        },
        [entries],
    );

    const handlePublish = useCallback(
        async (pageIds: number[]) => {
            setPublishing(true);
            setPublishErrorByPageId({});
            const errors: Record<number, string> = {};
            for (const pageId of pageIds) {
                try {
                    await publishMutation.mutateAsync({ pageId });
                } catch (error) {
                    if (isApiErrorCode(error, 'page_locked', 409) || isApiErrorCode(error, 'page_locked', 403)) {
                        errors[pageId] = 'Another person holds the edit lock on this page.';
                    } else {
                        errors[pageId] = getApiErrorText(error) || 'Publish failed.';
                    }
                }
            }
            setPublishErrorByPageId(errors);
            setPublishing(false);
            await queryClient.invalidateQueries({
                queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.TRANSLATIONS_UNPUBLISHED,
            });
        },
        [publishMutation, queryClient],
    );

    const handleApplyFilters = () => {
        const next: IFilterState = {
            ...filters,
            languageId: filterLanguageId,
            page: 1,
        };
        setFilters(next);
        setApplied(next);
        setDrafts({});
        setResultsByUnit({});
    };

    const handleResetFilters = () => {
        const next: IFilterState = {
            languageId: defaultLanguageId,
            kind: '',
            status: 'missing',
            q: '',
            page: 1,
            perPage: 50,
        };
        setFilters(next);
        setApplied(next);
        setDrafts({});
        setResultsByUnit({});
    };

    const selectLanguage = (languageId: number) => {
        const next: IFilterState = {
            ...(activeFilters ?? {
                languageId,
                kind: '',
                status: 'missing',
                q: '',
                page: 1,
                perPage: 50,
            }),
            languageId,
            page: 1,
        };
        setFilters(next);
        setApplied(next);
        setDrafts({});
        setResultsByUnit({});
    };

    // Always a number so SSR and the first client paint agree (avoids a PageHeader badge hydration mismatch).
    const missingTotal =
        summaryQuery.data?.languages.reduce(
            (sum, lang) => sum + lang.kinds.reduce((s, k) => s + k.missing, 0),
            0,
        ) ?? 0;

    const sourceLanguageName = useMemo(() => {
        const id = summaryQuery.data?.default_language_id;
        if (id == null) {
            return null;
        }
        return languageNames.get(id) ?? `Language ${id}`;
    }, [languageNames, summaryQuery.data?.default_language_id]);

    const targetLanguageName = useMemo(() => {
        const id = activeFilters?.languageId;
        if (id == null) {
            return null;
        }
        return languageNames.get(id) ?? `Language ${id}`;
    }, [activeFilters?.languageId, languageNames]);

    const languagePairSubtitle =
        sourceLanguageName && targetLanguageName
            ? `${sourceLanguageName} → ${targetLanguageName}`
            : 'Translate content across pages, actions, menus and records';

    const handleExport = useCallback(
        (query: ITranslationExportQuery) => {
            exportMutation.mutate(query, {
                onSuccess: ({ filename }) => {
                    notifications.show({
                        title: 'Export downloaded',
                        message: filename,
                        color: 'green',
                    });
                    setExportOpen(false);
                },
                onError: (error) => {
                    notifications.show({
                        title: 'Export failed',
                        message: getApiErrorText(error) || 'Could not download the file.',
                        color: 'red',
                    });
                },
            });
        },
        [exportMutation],
    );

    return (
        <Stack gap="md" data-testid="translations-page">
            <PageHeader
                title="Translations"
                subtitle={languagePairSubtitle}
                badge={missingTotal}
                badgeAriaLabel="missing translations"
            >
                <Button
                    variant="light"
                    leftSection={<IconFileExport size={16} />}
                    onClick={() => setExportOpen(true)}
                    data-testid="open-export"
                >
                    Export
                </Button>
                {canImportApply ? (
                    <Button
                        variant="light"
                        leftSection={<IconFileImport size={16} />}
                        onClick={() => setImportOpen(true)}
                        data-testid="open-import"
                    >
                        Import
                    </Button>
                ) : null}
            </PageHeader>

            <TranslationSummaryCards
                summary={summaryQuery.data}
                selectedLanguageId={activeFilters?.languageId ?? null}
                onSelectLanguage={selectLanguage}
            />

            <Card withBorder p="md">
                <Group gap="md" align="flex-end" justify="space-between" wrap="wrap">
                    <Group gap="md" style={{ flex: 1 }} align="flex-end" wrap="wrap">
                        <Select
                            label="Language"
                            data={languageSelectData}
                            value={filterLanguageId != null ? String(filterLanguageId) : null}
                            onChange={(value) =>
                                setFilters((f) => ({
                                    ...f,
                                    languageId: value ? Number(value) : null,
                                }))
                            }
                            allowDeselect={false}
                            w={220}
                            data-testid="filter-language"
                        />
                        <Select
                            label="Kind"
                            data={TRANSLATION_KIND_OPTIONS}
                            value={filters.kind}
                            onChange={(value) =>
                                setFilters((f) => ({
                                    ...f,
                                    kind: (value as TTranslationKind | '') ?? '',
                                }))
                            }
                            allowDeselect={false}
                            w={160}
                            data-testid="filter-kind"
                        />
                        <Select
                            label="Status"
                            data={STATUS_OPTIONS}
                            value={filters.status}
                            onChange={(value) =>
                                setFilters((f) => ({
                                    ...f,
                                    status: (value as 'missing' | 'all') ?? 'missing',
                                }))
                            }
                            allowDeselect={false}
                            w={140}
                            data-testid="filter-status"
                        />
                        <TextInput
                            label="Search"
                            placeholder="Source, target or label…"
                            leftSection={<IconSearch size={16} />}
                            rightSection={
                                filters.q ? (
                                    <ActionIcon
                                        aria-label="Clear search"
                                        variant="subtle"
                                        color="gray"
                                        size="sm"
                                        onClick={() => setFilters((f) => ({ ...f, q: '' }))}
                                    >
                                        <IconX size={14} />
                                    </ActionIcon>
                                ) : null
                            }
                            value={filters.q}
                            onChange={(e) => {
                                const value = e.currentTarget?.value ?? e.target?.value ?? '';
                                setFilters((f) => ({ ...f, q: value }));
                            }}
                            style={{ flex: 1, minWidth: 180 }}
                            data-testid="filter-search"
                        />
                        <Select
                            label="Rows per page"
                            value={String(filters.perPage)}
                            onChange={(value) =>
                                setFilters((f) => ({
                                    ...f,
                                    perPage: value ? Number(value) : 25,
                                }))
                            }
                            data={[
                                { value: '10', label: '10' },
                                { value: '25', label: '25' },
                                { value: '50', label: '50' },
                                { value: '100', label: '100' },
                            ]}
                            allowDeselect={false}
                            w={110}
                        />
                    </Group>
                    <FilterActions
                        onApply={handleApplyFilters}
                        onReset={handleResetFilters}
                        onRefresh={() => {
                            void entries.refetch();
                            void summaryQuery.refetch();
                            void unpublishedQuery.refetch();
                        }}
                        isFetching={entries.isFetching || summaryQuery.isFetching}
                        isApplyDisabled={
                            JSON.stringify({ ...filters, languageId: filterLanguageId }) ===
                            JSON.stringify(activeFilters)
                        }
                    />
                </Group>
            </Card>

            <TranslationWorkArea
                entries={entries.data?.entries ?? []}
                total={entries.data?.total ?? 0}
                page={activeFilters?.page ?? 1}
                perPage={activeFilters?.perPage ?? 50}
                isFetching={entries.isFetching}
                drafts={drafts}
                resultsByUnit={resultsByUnit}
                onDraftChange={onDraftChange}
                onSaveAndNext={handleSaveAndNext}
                onReloadRow={handleReloadRow}
                onPageChange={(nextPage) => {
                    const next = {
                        ...(activeFilters ?? {
                            languageId: defaultLanguageId,
                            kind: '' as const,
                            status: 'missing' as const,
                            q: '',
                            page: 1,
                            perPage: 50,
                        }),
                        page: nextPage,
                    };
                    setFilters(next);
                    setApplied(next);
                }}
                isSaving={saveMutation.isPending}
                canLoadVariables={canLoadVariables}
            />

            <TranslationPagesToPublish
                pages={unpublishedQuery.data?.pages ?? []}
                languageNames={languageNames}
                isPublishing={publishing}
                publishErrorByPageId={publishErrorByPageId}
                onPublish={handlePublish}
            />

            <TranslationQueuedJobsModal
                opened={queuedActions !== null}
                actions={queuedActions ?? []}
                isLoading={saveMutation.isPending}
                onConfirm={handleQueuedChoice}
                onCancel={() => {
                    setQueuedActions(null);
                    setPendingSave(null);
                }}
            />

            <TranslationExportDialog
                opened={exportOpen}
                languageOptions={languageSelectData}
                defaultLanguageId={activeFilters?.languageId ?? defaultLanguageId}
                defaultKind={activeFilters?.kind ?? ''}
                defaultStatus={activeFilters?.status ?? 'missing'}
                isLoading={exportMutation.isPending}
                onClose={() => setExportOpen(false)}
                onExport={handleExport}
            />

            <TranslationImportModal
                opened={importOpen}
                canApply={canImportApply}
                isPreviewLoading={importPreviewMutation.isPending}
                isApplyLoading={importApplyMutation.isPending}
                onClose={() => setImportOpen(false)}
                onPreview={(file) => importPreviewMutation.mutateAsync(file)}
                onApply={(file, accept, queuedJobs) =>
                    importApplyMutation.mutateAsync({ file, accept, queuedJobs })
                }
            />
        </Stack>
    );
}
