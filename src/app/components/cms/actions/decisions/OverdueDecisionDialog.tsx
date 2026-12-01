/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { DecisionDialog } from './DecisionDialog';
import type { TActionOverdueDecision } from '../../../../../shared';

interface IOverdueDecisionDialogProps {
    opened: boolean;
    /** `data.overdue_count` of `409 overdue_decision_required`. */
    overdueCount: number;
    isLoading?: boolean;
    onChoose: (choice: TActionOverdueDecision) => void;
    onCancel: () => void;
}

/**
 * The question of `409 overdue_decision_required` on resume (contract C5): jobs fell due while the
 * action was paused. Send them now, or let them end as skipped. The answer is sent again as `overdue`.
 */
export function OverdueDecisionDialog({ opened, overdueCount, isLoading = false, onChoose, onCancel }: IOverdueDecisionDialogProps) {
    const jobs = overdueCount === 1 ? '1 queued job' : `${overdueCount} queued jobs`;
    return (
        <DecisionDialog<TActionOverdueDecision>
            opened={opened}
            title="Jobs fell due while the action was paused"
            intro={`${jobs} became due while this action was paused. What should happen to them when it runs again?`}
            options={[
                {
                    value: 'send',
                    label: 'Send them now',
                    description: 'They run as soon as the action is resumed, although their time has passed.',
                },
                {
                    value: 'skip',
                    label: 'Skip them',
                    description: 'They end as skipped with the reason "paused_skipped" and never run.',
                },
            ]}
            confirmLabel="Resume"
            isLoading={isLoading}
            onConfirm={onChoose}
            onCancel={onCancel}
        />
    );
}
