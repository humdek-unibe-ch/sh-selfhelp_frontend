/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { OverdueDecisionDialog } from '../decisions';
import { useResumeAction } from '../../../../../hooks/useActions';
import { readActionDecision } from '../../../../../utils/action-decisions';

interface IActionOverdueResumeDialogProps {
    opened: boolean;
    actionId: number | null;
    overdueCount: number;
    onClose: () => void;
    onResumed: () => void;
}

/** Completes a resume when the server asked what to do with jobs that fell due while paused. */
export function ActionOverdueResumeDialog({
    opened,
    actionId,
    overdueCount,
    onClose,
    onResumed,
}: IActionOverdueResumeDialogProps) {
    const resumeMutation = useResumeAction();

    const finish = async (overdue?: 'send' | 'skip') => {
        if (actionId === null) return;
        try {
            await resumeMutation.mutateAsync({ actionId, overdue });
            onResumed();
            onClose();
        } catch (error: unknown) {
            const decision = readActionDecision(error);
            if (decision?.kind !== 'overdue') {
                onClose();
            }
        }
    };

    return (
        <OverdueDecisionDialog
            opened={opened}
            overdueCount={overdueCount}
            isLoading={resumeMutation.isPending}
            onChoose={(choice) => void finish(choice)}
            onCancel={onClose}
        />
    );
}