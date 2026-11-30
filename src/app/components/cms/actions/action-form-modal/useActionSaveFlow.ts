/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import type { IUpdateActionRequest } from '../../../../../types/requests/admin/actions.types';
import type { TActionQueuedJobsDecision } from '../../../../../shared';
import { describeApiError } from '../../../../../utils/api-error-texts';
import type { UseMutationResult } from '@tanstack/react-query';
import {
    interpretSaveRefusal,
    mergeSavePayload,
    type ISaveFlowAnswers,
    type ISaveFlowDialogState,
    type TSaveDialogPhase,
} from './action-save-flow';

type TUpdateMutation = UseMutationResult<unknown, unknown, IUpdateActionRequest, unknown>;

const INITIAL_DIALOG: ISaveFlowDialogState = { phase: 'none', isLoading: false };

export function useActionSaveFlow(updateMutation: TUpdateMutation) {
    const [dialog, setDialog] = useState<ISaveFlowDialogState>(INITIAL_DIALOG);
    const [pendingBase, setPendingBase] = useState<IUpdateActionRequest | null>(null);
    const [answers, setAnswers] = useState<ISaveFlowAnswers>({});

    const closeDialog = useCallback(() => {
        setDialog(INITIAL_DIALOG);
        setPendingBase(null);
        setAnswers({});
    }, []);

    const openForDecision = useCallback(
        (
            phase: TSaveDialogPhase,
            base: IUpdateActionRequest,
            data: { assignedCount?: number; queuedCount?: number; applyTextPossible?: boolean },
        ) => {
            setPendingBase(base);
            setDialog({
                phase,
                isLoading: false,
                assignedCount: data.assignedCount,
                queuedCount: data.queuedCount,
                applyTextPossible: data.applyTextPossible,
            });
        },
        [],
    );

    const attemptSave = useCallback(
        async (base: IUpdateActionRequest, flowAnswers: ISaveFlowAnswers = {}): Promise<'success' | 'dialog' | 'failed'> => {
            const payload = mergeSavePayload(base, flowAnswers);
            try {
                await updateMutation.mutateAsync(payload);
                closeDialog();
                return 'success';
            } catch (error: unknown) {
                const { decision, isApplyTextRace } = interpretSaveRefusal(error);
                if (isApplyTextRace) {
                    notifications.show({
                        title: 'Could not apply new texts',
                        message: describeApiError(error, 'The queued jobs cannot take the new texts.'),
                        color: 'red',
                    });
                    closeDialog();
                    return 'failed';
                }
                if (decision?.kind === 'randomization_locked' && !flowAnswers.randomization_change) {
                    openForDecision('arm_lock', base, { assignedCount: decision.assignedCount });
                    return 'dialog';
                }
                if (decision?.kind === 'queued_jobs' && !flowAnswers.queued_jobs) {
                    openForDecision('queued_jobs', base, {
                        queuedCount: decision.queuedCount,
                        applyTextPossible: decision.applyTextPossible,
                    });
                    return 'dialog';
                }
                return 'failed';
            }
        },
        [closeDialog, openForDecision, updateMutation],
    );

    const saveEdit = useCallback(
        async (base: IUpdateActionRequest) => {
            setAnswers({});
            const outcome = await attemptSave(base, {});
            if (outcome === 'success') {
                return true;
            }
            if (outcome === 'dialog') {
                return false;
            }
            return false;
        },
        [attemptSave],
    );

    const confirmArmLock = useCallback(async (): Promise<boolean> => {
        if (!pendingBase) return false;
        const nextAnswers: ISaveFlowAnswers = { ...answers, randomization_change: 'confirm' };
        setAnswers(nextAnswers);
        setDialog((d) => ({ ...d, isLoading: true }));
        const outcome = await attemptSave(pendingBase, nextAnswers);
        setDialog((d) => ({ ...d, isLoading: false }));
        return outcome === 'success';
    }, [answers, attemptSave, pendingBase]);

    const chooseQueuedJobs = useCallback(
        async (choice: TActionQueuedJobsDecision): Promise<boolean> => {
            if (!pendingBase) return false;
            const nextAnswers: ISaveFlowAnswers = {
                ...answers,
                queued_jobs: choice,
            };
            setAnswers(nextAnswers);
            setDialog((d) => ({ ...d, isLoading: true }));
            const outcome = await attemptSave(pendingBase, nextAnswers);
            setDialog((d) => ({ ...d, isLoading: false }));
            return outcome === 'success';
        },
        [answers, attemptSave, pendingBase],
    );

    return {
        dialog,
        saveEdit,
        confirmArmLock,
        chooseQueuedJobs,
        cancelSaveFlow: closeDialog,
    };
}