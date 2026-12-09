/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Stack, Select, Text, Loader, Alert, ScrollArea, SimpleGrid, Group } from '@mantine/core';
import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import DOMPurify from 'isomorphic-dompurify';
import { PageVersionApi } from '../../../../../api/admin/page-version.api';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { type IPageVersion, type TPageFieldInfo } from '../../../../../types/responses/admin/page-version.types';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { PageVersionComparison } from './PageVersionComparison';
import { compareVersionStructures, summarizePageChanges } from './pageVersionChanges';
import classes from './VersionComparisonViewer.module.css';

interface IVersionComparisonViewerProps {
    opened: boolean;
    onClose: () => void;
    pageId: number;
    versions: IPageVersion[];
    initialVersion1Id?: number;
    initialVersion2Id?: number;
}

/** The id the version lists give the current draft. */
const DRAFT_ID = -1;
// The dialog does not scroll (rule 12.1): only the comparison list does, below the version pickers.
const LIST_HEIGHT = 'calc(100dvh - 20rem)';

export function VersionComparisonViewer({
    opened,
    onClose,
    pageId,
    versions,
    initialVersion1Id,
    initialVersion2Id
}: IVersionComparisonViewerProps) {
    // The draft is always the newer side, so keep it in Version 2.
    const draftLast = (v1: number | null, v2: number | null): [number | null, number | null] =>
        v1 === DRAFT_ID && v2 !== DRAFT_ID ? [v2, v1] : [v1, v2];
    const [version1Id, setVersion1Id] = useState<number | null>(() => draftLast(initialVersion1Id || null, initialVersion2Id || null)[0]);
    const [version2Id, setVersion2Id] = useState<number | null>(() => draftLast(initialVersion1Id || null, initialVersion2Id || null)[1]);
    const setVersions = (v1: number | null, v2: number | null) => {
        const [first, second] = draftLast(v1, v2);
        setVersion1Id(first);
        setVersion2Id(second);
    };

    // Update state when modal opens with new initial values. Render-phase
    // update tracking the previous inputs (matching the previous effect's
    // [opened, initialVersion1Id, initialVersion2Id] dependency).
    const [prevOpened, setPrevOpened] = useState(opened);
    const [prevInitial1, setPrevInitial1] = useState(initialVersion1Id);
    const [prevInitial2, setPrevInitial2] = useState(initialVersion2Id);
    if (prevOpened !== opened || prevInitial1 !== initialVersion1Id || prevInitial2 !== initialVersion2Id) {
        setPrevOpened(opened);
        setPrevInitial1(initialVersion1Id);
        setPrevInitial2(initialVersion2Id);
        if (opened) {
            setVersions(initialVersion1Id || null, initialVersion2Id || null);
        }
    }

    // Before is always the older side: the draft, or else the higher version number, is the newer one.
    const versionOf = (id: number | null) => versions.find((v) => v.id === id);
    const numberOf = (id: number | null) => (id === DRAFT_ID ? Number.MAX_SAFE_INTEGER : versionOf(id)?.version_number ?? 0);
    const [olderId, newerId] = numberOf(version1Id) <= numberOf(version2Id) ? [version1Id, version2Id] : [version2Id, version1Id];
    const isDraftComparison = newerId === DRAFT_ID;
    const isSameVersion = version1Id !== null && version1Id === version2Id;
    const labelOf = (id: number | null) => {
        const version = versionOf(id);
        return version?.version_name || (version ? `Version ${version.version_number}` : '');
    };

    const { data: comparison, isLoading, error } = useQuery({
        queryKey: isDraftComparison
            ? ['draft-comparison', pageId, olderId, 'readable']
            : REACT_QUERY_CONFIG.QUERY_KEYS.VERSION_COMPARISON(pageId, olderId, newerId, 'readable'),
        queryFn: () => isDraftComparison
            ? PageVersionApi.compareDraftWithVersion(pageId, olderId!, 'side_by_side', true)
            : PageVersionApi.compareVersions(pageId, olderId!, newerId!, { format: 'side_by_side', include_page_json: true }),
        enabled: !!pageId && !isSameVersion && !!olderId && !!newerId && olderId !== DRAFT_ID,
        staleTime: 5 * 60 * 1000, // 5 minutes
        gcTime: 10 * 60 * 1000, // 10 minutes
    });

    const olderJson = isDraftComparison ? comparison?.published_version?.page_json : comparison?.version1?.page_json;
    const newerJson = isDraftComparison ? comparison?.draft?.page_json : comparison?.version2?.page_json;
    // Without page_json (include_page_json was not requested), the dialog shows the text diff.
    const isReadable = olderJson !== undefined && newerJson !== undefined;
    const subject = isDraftComparison ? 'The draft' : `Version ${versionOf(newerId)?.version_number ?? ''}`.trim();

    const versionOptions = versions.map(v => ({
        value: v.id.toString(),
        label: v.version_name || `Version ${v.version_number}`
    }));

    // side_by_side is an HTML table when page_json is absent from the comparison.
    const diff = comparison?.diff;
    const diffText = typeof diff === 'string' ? diff : JSON.stringify(diff ?? null, null, 2);
    const hasNoDifferences = isSameVersion || (!!comparison && !isReadable && (diffText.trim() === '' || diffText === '[]'));
    const diffHtml = useMemo(() => {
        return DOMPurify.sanitize(typeof diff === 'string' ? diff : '', {
            ALLOWED_TAGS: ['table', 'thead', 'tbody', 'tr', 'th', 'td', 'del', 'ins', 'span'],
            ALLOWED_ATTR: ['class', 'colspan'],
        });
    }, [diff]);

    return (
      <ModalWrapper
        opened={opened}
        onClose={onClose}
        title="Compare versions"
        size="70rem"
        closeOnEscape
        disableScroll
        onCancel={onClose}
        cancelLabel="Close"
      >
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select
              label="Version 1"
              placeholder="Select first version"
              data={versionOptions}
              value={version1Id?.toString() || null}
              onChange={(value) =>
                setVersions(value ? parseInt(value) : null, version2Id)
              }
            />
            <Select
              label="Version 2"
              placeholder="Select second version"
              data={versionOptions}
              value={version2Id?.toString() || null}
              onChange={(value) =>
                setVersions(version1Id, value ? parseInt(value) : null)
              }
            />
          </SimpleGrid>

          {(!version1Id || !version2Id) && (
            <Text c="dimmed" size="sm">Select two versions to compare</Text>
          )}

          {!!version1Id && !!version2Id && !isSameVersion && (
            <Text size="sm" c="dimmed">{`Older: ${labelOf(olderId)} → Newer: ${labelOf(newerId)}`}</Text>
          )}

          {isLoading && (
            <Group gap="xs">
              <Loader size="sm" />
              <Text size="sm">Loading comparison…</Text>
            </Group>
          )}

          {error && (
            <Alert color="red" title="Error">
              Failed to load comparison
            </Alert>
          )}

          {hasNoDifferences && (
            <Alert color="gray" title="These two versions are the same." />
          )}

          {!isLoading && !error && !isSameVersion && isReadable && (
            <ReadableComparison olderJson={olderJson} newerJson={newerJson} fieldInfo={comparison?.field_info} subject={subject} />
          )}

          {!isLoading && !error && comparison && !isReadable && !hasNoDifferences && (
            <ScrollArea.Autosize mah={LIST_HEIGHT}>
              <div className={classes.sideBySide} dangerouslySetInnerHTML={{ __html: diffHtml }} />
            </ScrollArea.Autosize>
          )}
        </Stack>
      </ModalWrapper>
    );
}

interface IReadableComparisonProps {
    olderJson: unknown;
    newerJson: unknown;
    fieldInfo: TPageFieldInfo | undefined;
    /** Starts every summary sentence, e.g. "Version 5" or "The draft". */
    subject: string;
}

/** The comparison in words; only mounted once both page structures are there, so the language names load only then. */
function ReadableComparison({ olderJson, newerJson, fieldInfo, subject }: IReadableComparisonProps) {
    const { languages } = usePublicLanguages();
    const { changes, summary } = useMemo(() => {
        const languageNames = Object.fromEntries(languages.map((language) => [String(language.id), language.language]));
        const result = compareVersionStructures(olderJson, newerJson, { fieldInfo, languageNames });
        return { changes: result, summary: summarizePageChanges(result, subject) };
    }, [olderJson, newerJson, fieldInfo, languages, subject]);
    return <PageVersionComparison changes={changes} summary={summary} olderJson={olderJson} newerJson={newerJson} maxHeight={LIST_HEIGHT} />;
}
