/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import {
    Alert,
    Checkbox,
    FileInput,
    Group,
    Radio,
    ScrollArea,
    Stack,
    Table,
    Text,
} from '@mantine/core';
import { IconAlertTriangle, IconFileImport, IconInfoCircle } from '@tabler/icons-react';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import { translationImportLineSentence, translationRefusalSentence } from './translation-refusal';
import { plainSourceLine } from '../../../../utils/translation-markup';
import type {
    ITranslationActionWithQueuedJobs,
    ITranslationImportLine,
    ITranslationImportPreview,
    ITranslationSaveResponse,
    ITranslationSaveResult,
    TQueuedJobsChoice,
} from '../../../../shared';

/** Preview cells show readable text (tags stripped), not raw HTML. */
function renderedPreviewText(value: string | null): string {
    if (value == null || value === '') {
        return '—';
    }
    const plain = plainSourceLine(value, 'html');
    return plain || value;
}

type TImportStep = 'upload' | 'preview' | 'result';

interface ITranslationImportModalProps {
    opened: boolean;
    /** Caller holds at least one of the import-apply route rights. */
    canApply: boolean;
    isPreviewLoading?: boolean;
    isApplyLoading?: boolean;
    onClose: () => void;
    onPreview: (file: File) => Promise<ITranslationImportPreview>;
    onApply: (
        file: File,
        accept: string[],
        queuedJobs?: TQueuedJobsChoice,
    ) => Promise<ITranslationSaveResponse>;
}

function previewCountsLine(counts: ITranslationImportPreview['counts']): string {
    return [
        `${counts.new} new`,
        `${counts.changed} changed`,
        `${counts.unchanged} unchanged`,
        `${counts.source_changed} source changed`,
        `${counts.target_changed} target changed`,
        `${counts.refused} refused`,
    ].join(' · ');
}

/**
 * Import flow (C12): upload → preview table (accept conflicts) → apply → per-line results.
 * The modal body does not scroll; only the lines table scrolls (rule 12.1).
 */
export function TranslationImportModal({
    opened,
    canApply,
    isPreviewLoading = false,
    isApplyLoading = false,
    onClose,
    onPreview,
    onApply,
}: ITranslationImportModalProps) {
    const [step, setStep] = useState<TImportStep>('upload');
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<ITranslationImportPreview | null>(null);
    const [accepted, setAccepted] = useState<Set<string>>(new Set());
    const [queuedChoice, setQueuedChoice] = useState<TQueuedJobsChoice>('apply_text');
    const [applyResult, setApplyResult] = useState<ITranslationSaveResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [wasOpened, setWasOpened] = useState(opened);

    if (opened !== wasOpened) {
        setWasOpened(opened);
        if (opened) {
            setStep('upload');
            setFile(null);
            setPreview(null);
            setAccepted(new Set());
            setQueuedChoice('apply_text');
            setApplyResult(null);
            setError(null);
        }
    }

    const conflictIds = useMemo(() => {
        if (!preview) {
            return [];
        }
        return preview.lines
            .filter((line) => line.status === 'source_changed' || line.status === 'target_changed')
            .map((line) => line.unit_id);
    }, [preview]);

    const applyableCount = useMemo(() => {
        if (!preview) {
            return 0;
        }
        let n = 0;
        for (const line of preview.lines) {
            if (line.status === 'new' || line.status === 'changed') {
                n += 1;
            } else if (
                (line.status === 'source_changed' || line.status === 'target_changed') &&
                accepted.has(line.unit_id)
            ) {
                n += 1;
            }
        }
        // Counts may include lines beyond the truncated list; use server counts for new/changed.
        const listedNewChanged = preview.lines.filter(
            (l) => l.status === 'new' || l.status === 'changed',
        ).length;
        const unlisted =
            preview.counts.new + preview.counts.changed - listedNewChanged;
        return n + Math.max(0, unlisted);
    }, [preview, accepted]);

    const handlePreview = async () => {
        if (!file) {
            return;
        }
        setError(null);
        try {
            const data = await onPreview(file);
            setPreview(data);
            setAccepted(new Set());
            setQueuedChoice('apply_text');
            setStep('preview');
        } catch (err) {
            setError(getApiErrorText(err) || 'Preview failed.');
        }
    };

    const handleApply = async () => {
        if (!file || !preview || !canApply) {
            return;
        }
        setError(null);
        try {
            const accept = [...accepted];
            const queuedJobs =
                preview.actions_with_queued_jobs.length > 0 ? queuedChoice : undefined;
            const data = await onApply(file, accept, queuedJobs);
            setApplyResult(data);
            if (data.actions_with_queued_jobs.length > 0) {
                // Choice still required: stay on preview with the listed actions.
                setPreview({
                    ...preview,
                    actions_with_queued_jobs: data.actions_with_queued_jobs,
                });
                return;
            }
            setStep('result');
        } catch (err) {
            setError(getApiErrorText(err) || 'Apply failed.');
        }
    };

    const toggleAccept = (unitId: string, checked: boolean) => {
        setAccepted((prev) => {
            const next = new Set(prev);
            if (checked) {
                next.add(unitId);
            } else {
                next.delete(unitId);
            }
            return next;
        });
    };

    const title =
        step === 'upload'
            ? 'Import translations'
            : step === 'preview'
              ? 'Import preview'
              : 'Import result';

    const primaryLabel =
        step === 'upload' ? 'Preview' : step === 'preview' ? 'Apply' : 'Close';

    const primaryDisabled =
        step === 'upload'
            ? !file
            : step === 'preview'
              ? !canApply || applyableCount === 0
              : false;

    const onPrimary =
        step === 'upload'
            ? () => {
                  void handlePreview();
              }
            : step === 'preview'
              ? () => {
                    void handleApply();
                }
              : onClose;

    return (
        <ModalWrapper
            opened={opened}
            onClose={onClose}
            title={title}
            size="xl"
            disableScroll
            onSave={onPrimary}
            saveLabel={primaryLabel}
            isLoading={isPreviewLoading || isApplyLoading}
            disabled={primaryDisabled}
            onCancel={step === 'result' ? undefined : onClose}
            cancelLabel="Cancel"
        >
            <Stack gap="md" data-testid="translation-import-modal">
                {error && (
                    <Alert color="red" icon={<IconAlertTriangle size={16} />}>
                        {error}
                    </Alert>
                )}

                {step === 'upload' && (
                    <>
                        <Alert color="blue" icon={<IconInfoCircle size={16} />}>
                            <Text size="sm">
                                Upload an XLIFF 1.2 (<CodeExt>.xlf</CodeExt> / <CodeExt>.xliff</CodeExt>) or
                                CSV file exported from this screen. The target language in the file must be a
                                real language that is not the default. Nothing is written until you apply.
                            </Text>
                        </Alert>
                        <FileInput
                            label="Translation file"
                            placeholder="Pick a .xlf, .xliff or .csv file"
                            accept=".xlf,.xliff,.csv,text/csv,application/xliff+xml,application/xml,text/xml"
                            leftSection={<IconFileImport size={16} />}
                            value={file}
                            onChange={setFile}
                            clearable
                            data-testid="import-file"
                            data-autofocus
                        />
                        {!canApply && (
                            <Text size="sm" c="dimmed">
                                You can preview the file. Applying needs an update right on at least one kind
                                of item (pages, actions, menus or records).
                            </Text>
                        )}
                    </>
                )}

                {step === 'preview' && preview && (
                    <PreviewBody
                        preview={preview}
                        accepted={accepted}
                        conflictIds={conflictIds}
                        queuedChoice={queuedChoice}
                        canApply={canApply}
                        onToggleAccept={toggleAccept}
                        onQueuedChoice={setQueuedChoice}
                    />
                )}

                {step === 'result' && applyResult && (
                    <ResultBody result={applyResult} />
                )}
            </Stack>
        </ModalWrapper>
    );
}

function CodeExt({ children }: { children: string }) {
    return (
        <Text span ff="monospace" size="sm">
            {children}
        </Text>
    );
}

function PreviewBody({
    preview,
    accepted,
    conflictIds,
    queuedChoice,
    canApply,
    onToggleAccept,
    onQueuedChoice,
}: {
    preview: ITranslationImportPreview;
    accepted: Set<string>;
    conflictIds: string[];
    queuedChoice: TQueuedJobsChoice;
    canApply: boolean;
    onToggleAccept: (unitId: string, checked: boolean) => void;
    onQueuedChoice: (choice: TQueuedJobsChoice) => void;
}) {
    return (
        <>
            <Text size="sm" fw={500} data-testid="import-preview-counts">
                {previewCountsLine(preview.counts)}
            </Text>
            {preview.lines_truncated && (
                <Text size="sm" c="dimmed" data-testid="import-lines-truncated">
                    Showing the first {preview.lines.length} lines (refused and conflicts first). Counts above
                    are complete.
                </Text>
            )}
            {!canApply && (
                <Alert color="yellow" icon={<IconAlertTriangle size={16} />}>
                    You do not hold an update right for import apply. Preview only.
                </Alert>
            )}
            <QueuedJobsBlock actions={preview.actions_with_queued_jobs} choice={queuedChoice} onChange={onQueuedChoice} />
            <ScrollArea.Autosize mah={320} type="auto" offsetScrollbars data-testid="import-lines-scroll">
                <Table striped highlightOnHover withTableBorder stickyHeader>
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th w={40}>Accept</Table.Th>
                            <Table.Th>Status</Table.Th>
                            <Table.Th>Item</Table.Th>
                            <Table.Th>Current</Table.Th>
                            <Table.Th>New</Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {preview.lines.map((line) => (
                            <ImportLineRow
                                key={line.unit_id}
                                line={line}
                                accepted={accepted.has(line.unit_id)}
                                showAccept={conflictIds.includes(line.unit_id)}
                                onToggleAccept={onToggleAccept}
                            />
                        ))}
                    </Table.Tbody>
                </Table>
            </ScrollArea.Autosize>
        </>
    );
}

function ImportLineRow({
    line,
    accepted,
    showAccept,
    onToggleAccept,
}: {
    line: ITranslationImportLine;
    accepted: boolean;
    showAccept: boolean;
    onToggleAccept: (unitId: string, checked: boolean) => void;
}) {
    return (
        <Table.Tr data-testid={`import-line-${line.unit_id}`}>
            <Table.Td>
                {showAccept ? (
                    <Checkbox
                        aria-label={`Accept conflict ${line.unit_id}`}
                        checked={accepted}
                        onChange={(e) => onToggleAccept(line.unit_id, e.currentTarget.checked)}
                        data-testid={`import-accept-${line.unit_id}`}
                    />
                ) : null}
            </Table.Td>
            <Table.Td>
                <Text size="sm">{line.status}</Text>
                {line.status === 'refused' && (
                    <Text size="xs" c="red">
                        {translationImportLineSentence(line.reason)}
                    </Text>
                )}
            </Table.Td>
            <Table.Td>
                <Text size="sm" fw={500}>
                    {line.item_label}
                </Text>
                <Text size="xs" c="dimmed" lineClamp={2}>
                    {line.context}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size="sm" lineClamp={3}>
                    {renderedPreviewText(line.current_target)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size="sm" lineClamp={3}>
                    {renderedPreviewText(line.new_target)}
                </Text>
            </Table.Td>
        </Table.Tr>
    );
}

function QueuedJobsBlock({
    actions,
    choice,
    onChange,
}: {
    actions: ITranslationActionWithQueuedJobs[];
    choice: TQueuedJobsChoice;
    onChange: (choice: TQueuedJobsChoice) => void;
}) {
    if (actions.length === 0) {
        return null;
    }
    const total = actions.reduce((sum, a) => sum + a.queued, 0);
    return (
        <Stack gap="sm" data-testid="import-queued-jobs">
            <Text size="sm">
                {total} queued job{total === 1 ? '' : 's'} for:{' '}
                {actions.map((a) => `${a.name} (${a.queued})`).join(', ')}. What should happen?
            </Text>
            <Radio.Group
                value={choice}
                onChange={(value) => onChange(value as TQueuedJobsChoice)}
                aria-label="What should happen to the queued jobs"
            >
                <Group gap="md">
                    <Radio value="apply_text" label="Apply the text changes" data-testid="import-queued-apply_text" />
                    <Radio value="keep" label="Keep them" data-testid="import-queued-keep" />
                    <Radio value="cancel" label="Cancel them" data-testid="import-queued-cancel" />
                </Group>
            </Radio.Group>
        </Stack>
    );
}

function ResultBody({ result }: { result: ITranslationSaveResponse }) {
    const byUnit = useMemo(() => {
        const map = new Map<string, ITranslationSaveResult>();
        for (const r of result.results) {
            map.set(r.unit_id, r);
        }
        return map;
    }, [result.results]);

    return (
        <Stack gap="sm" data-testid="import-result">
            <Text size="sm" fw={500}>
                {result.saved} saved · {result.unchanged} unchanged · {result.refused} refused
            </Text>
            <ScrollArea.Autosize mah={320} type="auto" offsetScrollbars>
                <Table striped withTableBorder stickyHeader>
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th>Unit</Table.Th>
                            <Table.Th>Status</Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {[...byUnit.values()].map((row) => (
                            <Table.Tr key={row.unit_id}>
                                <Table.Td>
                                    <Text size="xs" ff="monospace">
                                        {row.unit_id}
                                    </Text>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm">{row.status}</Text>
                                    {row.status === 'refused' && (
                                        <Text size="xs" c="red">
                                            {translationRefusalSentence(row.reason)}
                                        </Text>
                                    )}
                                </Table.Td>
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            </ScrollArea.Autosize>
        </Stack>
    );
}
