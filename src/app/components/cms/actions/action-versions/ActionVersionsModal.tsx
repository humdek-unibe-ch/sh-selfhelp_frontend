/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState } from 'react';
import { Button } from '@mantine/core';
import { RevisionHistoryModal } from '../../../shared/history';
import { useRevisionHistory } from '../../../../../hooks/useRevisionHistory';
import { ActionCompareFooter } from './ActionCompareFooter';
import type { IRevisionHistoryItem } from '../../../../../shared';

interface IActionVersionsModalProps {
    opened: boolean;
    onClose: () => void;
    actionId: number;
    actionName: string;
}

export function ActionVersionsModal({ opened, onClose, actionId, actionName }: IActionVersionsModalProps) {
    const [compareFrom, setCompareFrom] = useState<number | null>(null);
    const [compareTo, setCompareTo] = useState<number | null>(null);

    const historyMeta = useRevisionHistory('action', actionId, { enabled: opened, page: 1, pageSize: 20 });
    const currentVersion = historyMeta.data?.current_version ?? 0;

    const renderActions = useCallback(
        (item: IRevisionHistoryItem) => {
            if (currentVersion <= 0 || item.version === currentVersion) {
                return null;
            }
            return (
                <Button
                    size="compact-xs"
                    variant="light"
                    onClick={() => {
                        setCompareFrom(item.version);
                        setCompareTo(currentVersion);
                    }}
                >
                    Compare with current
                </Button>
            );
        },
        [currentVersion],
    );

    const handleClose = () => {
        setCompareFrom(null);
        setCompareTo(null);
        onClose();
    };

    return (
        <RevisionHistoryModal
            opened={opened}
            onClose={handleClose}
            kind="action"
            itemId={actionId}
            title={`Versions · ${actionName}`}
            size="xl"
            renderActions={renderActions}
            footer={<ActionCompareFooter actionId={actionId} fromVersion={compareFrom} toVersion={compareTo} />}
        />
    );
}