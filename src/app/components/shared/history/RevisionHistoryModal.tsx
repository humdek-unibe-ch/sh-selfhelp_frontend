/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, type ReactNode } from 'react';
import { Alert, Group, Loader, Pagination, Stack, Text } from '@mantine/core';
import { ModalWrapper } from '../common/CustomModal/CustomModal';
import { RevisionHistoryList } from './RevisionHistoryList';
import { useRevisionHistory } from '../../../../hooks/useRevisionHistory';
import { isHistoryItemId } from '../../../../utils/revision-history.utils';
import type { TRevisionHistoryKind } from '../../../../types/common/revision-history.types';
import { ARMS_HIDDEN_EXPLANATION, describeApiError, isApiErrorCode } from '../../../../utils/api-error-texts';
import type { IRevisionHistoryItem } from '../../../../shared';

const PAGE_SIZE = 20;

interface IRevisionHistoryModalProps {
    opened: boolean;
    onClose: () => void;
    kind: TRevisionHistoryKind;
    /**
     * The item whose history is shown (a group id, a role id, an asset id, a page id, a user id, an action id, a menu
     * item id, a menu key); null for the menu settings and the global values, which are one record each.
     */
    itemId: number | string | null;
    /** "History · group Study team". */
    title: string;
    size?: string;
    /** What a row offers on its right (a compare pick for an action). */
    renderActions?: (item: IRevisionHistoryItem) => ReactNode;
    /** Drawn below the list (a comparison of two versions). */
    footer?: ReactNode;
}

/**
 * The history of one item of the journal (contract C2) in a dialog: the same list for a group, a
 * role, an asset, the access of a page, the memberships of a user and an action. The server decides
 * what the caller may see: the history of a randomized action is refused (`403 arms_hidden`) for a
 * caller who may not see arms, and the dialog says so instead of showing an empty list.
 */
export function RevisionHistoryModal({
    opened,
    onClose,
    kind,
    itemId,
    title,
    size = 'lg',
    renderActions,
    footer,
}: IRevisionHistoryModalProps) {
    const [page, setPage] = useState(1);
    const history = useRevisionHistory(kind, itemId, {
        page,
        pageSize: PAGE_SIZE,
        enabled: opened && isHistoryItemId(kind, itemId),
    });

    const close = () => {
        setPage(1);
        onClose();
    };

    const data = history.data;
    const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

    return (
        <ModalWrapper opened={opened} onClose={close} title={title} size={size} onCancel={close} cancelLabel="Close">
            <Stack gap="sm" data-testid="revision-history-modal">
                {history.isLoading && <Loader size="sm" aria-label="Loading history" />}
                {history.isError && (
                    <Alert color={isApiErrorCode(history.error, 'arms_hidden', 403) ? 'gray' : 'red'} data-testid="revision-history-error">
                        {isApiErrorCode(history.error, 'arms_hidden', 403)
                            ? ARMS_HIDDEN_EXPLANATION
                            : describeApiError(history.error, 'Could not load the history.')}
                    </Alert>
                )}
                {data && (
                    <>
                        <Text size="sm" c="dimmed">
                            Current version {data.current_version} · {data.total} revision{data.total === 1 ? '' : 's'}
                        </Text>
                        <RevisionHistoryList
                            items={data.items}
                            currentVersion={data.current_version}
                            renderActions={renderActions}
                        />
                        {totalPages > 1 && (
                            <Group justify="center">
                                <Pagination total={totalPages} value={page} onChange={setPage} size="sm" />
                            </Group>
                        )}
                    </>
                )}
                {footer}
            </Stack>
        </ModalWrapper>
    );
}
