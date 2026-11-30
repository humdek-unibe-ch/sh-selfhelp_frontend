/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { onBehalfUserIdForWrite } from '../../../../../../utils/form-write.utils';

export interface IOnBehalfParticipant {
    userId: number;
    label: string;
}

interface IOnBehalfWriteContextValue {
    participant: IOnBehalfParticipant | null;
    setParticipant: (next: IOnBehalfParticipant | null) => void;
    clearParticipant: () => void;
    /** Id sent on write, or `undefined` for Myself. */
    writeUserId: () => number | undefined;
    chooseAgainRequested: boolean;
    requestChooseAgain: () => void;
    acknowledgeChooseAgain: () => void;
}

const OnBehalfWriteContext = createContext<IOnBehalfWriteContextValue | null>(null);

export function OnBehalfWriteProvider({ children }: { children: ReactNode }) {
    const [participant, setParticipantState] = useState<IOnBehalfParticipant | null>(null);
    const [chooseAgainRequested, setChooseAgainRequested] = useState(false);

    const setParticipant = useCallback((next: IOnBehalfParticipant | null) => {
        setParticipantState(next);
        setChooseAgainRequested(false);
    }, []);

    const clearParticipant = useCallback(() => {
        setParticipantState(null);
        setChooseAgainRequested(false);
    }, []);

    const writeUserId = useCallback(
        () => onBehalfUserIdForWrite(participant?.userId ?? null),
        [participant],
    );

    const requestChooseAgain = useCallback(() => {
        setChooseAgainRequested(true);
        setParticipantState(null);
    }, []);

    const acknowledgeChooseAgain = useCallback(() => {
        setChooseAgainRequested(false);
    }, []);

    const value = useMemo(
        (): IOnBehalfWriteContextValue => ({
            participant,
            setParticipant,
            clearParticipant,
            writeUserId,
            chooseAgainRequested,
            requestChooseAgain,
            acknowledgeChooseAgain,
        }),
        [participant, setParticipant, clearParticipant, writeUserId, chooseAgainRequested, requestChooseAgain, acknowledgeChooseAgain],
    );

    return <OnBehalfWriteContext.Provider value={value}>{children}</OnBehalfWriteContext.Provider>;
}

/** Shared selection between the inline form and list delete (null outside a provider). */
export function useOnBehalfWrite(): IOnBehalfWriteContextValue | null {
    return useContext(OnBehalfWriteContext);
}