/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState } from 'react';
import { useResumeAction } from '../../../../../hooks/useActions';
import { readActionDecision } from '../../../../../utils/action-decisions';

interface IOverduePrompt {
    actionId: number;
    overdueCount: number;
}

/** Resume from the list; opens the overdue dialog when the server asks. */
export function useResumeActionFromList() {
    const resumeMutation = useResumeAction();
    const [overduePrompt, setOverduePrompt] = useState<IOverduePrompt | null>(null);

    const resume = useCallback(
        async (actionId: number) => {
            try {
                await resumeMutation.mutateAsync({ actionId });
            } catch (error: unknown) {
                const decision = readActionDecision(error);
                if (decision?.kind === 'overdue') {
                    setOverduePrompt({ actionId, overdueCount: decision.overdueCount });
                }
            }
        },
        [resumeMutation],
    );

    const clearOverduePrompt = useCallback(() => setOverduePrompt(null), []);

    return {
        resume,
        resumePending: resumeMutation.isPending,
        overduePrompt,
        clearOverduePrompt,
    };
}