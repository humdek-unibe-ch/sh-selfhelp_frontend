/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { DecisionDialog, type IDecisionOption } from './DecisionDialog';
import type { TActionQueuedJobsDecision } from '../../../../../shared';

/** Why "Apply the new texts" cannot be chosen: the server answers only that it is not possible, not why. */
export const APPLY_TEXT_NOT_POSSIBLE_TEXT =
    'Not possible for this change: it is more than text, or a queued job no longer exists in the new version.';

interface IQueuedJobsDecisionDialogProps {
    opened: boolean;
    /** `save`: a new version of the action would be written; `delete`: the action is being deleted. */
    mode: 'save' | 'delete';
    /** `data.queued_count` of `409 queued_jobs_decision_required`. */
    queuedCount: number;
    /** `data.apply_text_possible` of the same answer; a delete never offers it. */
    applyTextPossible: boolean;
    isLoading?: boolean;
    onChoose: (choice: TActionQueuedJobsDecision) => void;
    onCancel: () => void;
}

function plannedText(count: number): string {
    return count === 1 ? '1 queued job is planned' : `${count} queued jobs are planned`;
}

/**
 * The question of `409 queued_jobs_decision_required` (contract C5): what happens to the jobs
 * already planned for the action. A save asks keep / cancel / apply text; a delete asks keep /
 * cancel. The answer is sent again as `queued_jobs`.
 */
export function QueuedJobsDecisionDialog({
    opened,
    mode,
    queuedCount,
    applyTextPossible,
    isLoading = false,
    onChoose,
    onCancel,
}: IQueuedJobsDecisionDialogProps) {
    const deleting = mode === 'delete';
    const options: IDecisionOption<TActionQueuedJobsDecision>[] = [
        {
            value: 'keep',
            label: 'Keep them',
            description: deleting
                ? 'They still run as planned, although the action is deleted.'
                : 'They run as planned, on the version of the action they were planned with.',
        },
        {
            value: 'cancel',
            label: 'Cancel them',
            description: 'They are marked deleted and never run.',
        },
    ];
    if (!deleting) {
        options.push({
            value: 'apply_text',
            label: 'Apply the new texts',
            description: 'The new texts replace the old ones in the queued jobs. Dates, recipients, conditions and arm stay.',
            disabledReason: applyTextPossible ? undefined : APPLY_TEXT_NOT_POSSIBLE_TEXT,
        });
    }

    return (
        <DecisionDialog
            opened={opened}
            title={deleting ? 'Delete an action with queued jobs' : 'This action has queued jobs'}
            intro={
                deleting
                    ? `${plannedText(queuedCount)} for this action. What should happen to ${queuedCount === 1 ? 'it' : 'them'} when the action is deleted?`
                    : `${plannedText(queuedCount)} for this action. Saving writes a new version. What should happen to ${queuedCount === 1 ? 'it' : 'them'}?`
            }
            options={options}
            confirmLabel={deleting ? 'Delete' : 'Save'}
            isLoading={isLoading}
            onConfirm={onChoose}
            onCancel={onCancel}
        />
    );
}
