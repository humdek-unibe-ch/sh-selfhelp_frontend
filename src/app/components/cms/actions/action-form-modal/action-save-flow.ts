/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IUpdateActionRequest } from '../../../../../types/requests/admin/actions.types';
import type { TActionQueuedJobsDecision } from '../../../../../shared';
import { readActionDecision, type TActionDecisionRequest } from '../../../../../utils/action-decisions';
import { isApiErrorCode } from '../../../../../utils/api-error-texts';

export type TSaveDialogPhase = 'none' | 'arm_lock' | 'queued_jobs';

export interface ISaveFlowAnswers {
    randomization_change?: 'confirm';
    queued_jobs?: TActionQueuedJobsDecision;
}

export interface ISaveFlowDialogState {
    phase: TSaveDialogPhase;
    assignedCount?: number;
    queuedCount?: number;
    applyTextPossible?: boolean;
    isLoading: boolean;
}

export function mergeSavePayload(base: IUpdateActionRequest, answers: ISaveFlowAnswers): IUpdateActionRequest {
    return {
        ...base,
        ...(answers.randomization_change ? { randomization_change: answers.randomization_change } : {}),
        ...(answers.queued_jobs ? { queued_jobs: answers.queued_jobs } : {}),
    };
}

/** What to do when mutateAsync rejects (question vs toast vs race). */
export function interpretSaveRefusal(error: unknown): {
    decision: TActionDecisionRequest | null;
    isApplyTextRace: boolean;
} {
    return {
        decision: readActionDecision(error),
        isApplyTextRace: isApiErrorCode(error, 'apply_text_not_possible', 400),
    };
}