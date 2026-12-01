/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ActionOutcomeTree } from '..';
import type { ITriggerOutcome } from '../../../../../../shared';

const FULL_OUTCOME: ITriggerOutcome = {
    planned: true,
    arm: ['b1abcdefghij'],
    inputs: { score: 7 },
    blocks: [
        {
            index: 0,
            picked: true,
            inputs: { group: 'study' },
            jobs: [
                {
                    index: 0,
                    recipient_user_id: 41,
                    job_ids: [17, 18],
                    preview: [{ type: 'email', subject: 'Reminder for Anna' }],
                    reminders: [{ index: 0, reason: 'condition_false', inputs: { answered: false } }],
                },
                { index: 1, recipient_user_id: null, job_ids: [], reason: 'no_recipient' },
            ],
        },
        { index: 1, picked: false, reason: 'condition_false', inputs: { score: 7 } },
    ],
};

describe('ActionOutcomeTree (contract C5)', () => {
    it('shows planned, the arm, the blocks, the jobs, the reminders and what would be sent', () => {
        renderWithProviders(<ActionOutcomeTree outcome={FULL_OUTCOME} />);

        expect(screen.getByTestId('outcome-planned')).toHaveTextContent('Planned');
        expect(screen.getByTestId('outcome-arm')).toHaveTextContent('Arm: b1abcdefghij');
        expect(screen.getByTestId('outcome-block-picked-0')).toHaveTextContent('Picked');
        expect(screen.getByTestId('outcome-block-picked-1')).toHaveTextContent('Not picked');
        expect(screen.getByTestId('outcome-block-reason-1')).toHaveTextContent('The condition was not met.');

        const job = screen.getByTestId('outcome-job-0-0');
        expect(within(job).getByText('To user 41 · job 17, 18')).toBeInTheDocument();
        expect(screen.getByTestId('outcome-preview-0-0-0')).toHaveTextContent('subject: Reminder for Anna');
        expect(screen.getByTestId('outcome-reminder-0-0-0')).toHaveTextContent('Reminder 1');

        expect(screen.getByTestId('outcome-job-reason-0-1')).toHaveTextContent('There is no recipient to send to.');
        expect(screen.queryByTestId('outcome-hidden-note')).not.toBeInTheDocument();
    });

    it('a dry run has no job ids: it says what it would plan, not that it planned nothing', () => {
        renderWithProviders(
            <ActionOutcomeTree
                outcome={{
                    planned: true,
                    blocks: [
                        {
                            index: 0,
                            picked: true,
                            jobs: [
                                { index: 0, recipient_user_id: 41, job_ids: [], preview: [{ type: 'email' }, { type: 'email', is_reminder: true }] },
                                { index: 1, recipient_user_id: 41, job_ids: [], reason: 'condition_false' },
                            ],
                        },
                    ],
                }}
            />,
        );

        expect(screen.getByTestId('outcome-job-badge-0-0')).toHaveTextContent('Would plan (2)');
        expect(screen.getByTestId('outcome-job-badge-0-1')).toHaveTextContent('Planned nothing');
    });

    it('says why nothing was planned, with the values the decision was judged on', () => {
        renderWithProviders(
            <ActionOutcomeTree outcome={{ planned: false, reason: 'condition_false', inputs: { score: 7 }, blocks: [] }} />,
        );

        expect(screen.getByTestId('outcome-planned')).toHaveTextContent('Planned nothing');
        expect(screen.getByTestId('outcome-reason')).toHaveTextContent('The condition was not met.');
        expect(screen.getByText('score')).toBeInTheDocument();
    });

    it('a blinded caller sees "Hidden (randomized)" instead of an empty list of blocks', () => {
        renderWithProviders(<ActionOutcomeTree outcome={{ planned: true, blocks: [] }} blinded />);

        expect(screen.getByTestId('outcome-hidden-note')).toHaveTextContent('Hidden (randomized)');
        expect(screen.getByTestId('outcome-arm-hidden')).toHaveTextContent('Hidden (randomized)');
        expect(screen.queryByTestId('outcome-block-0')).not.toBeInTheDocument();
    });

    it('a blinded caller of an action that planned nothing gets just the reason', () => {
        renderWithProviders(<ActionOutcomeTree outcome={{ planned: false, reason: 'paused', blocks: [] }} blinded />);

        expect(screen.getByTestId('outcome-reason')).toHaveTextContent('The action is paused.');
        expect(screen.queryByTestId('outcome-hidden-note')).not.toBeInTheDocument();
    });

    it('words an unknown reason code instead of showing it raw', () => {
        renderWithProviders(<ActionOutcomeTree outcome={{ planned: false, reason: 'some_new_reason', blocks: [] }} />);

        expect(screen.getByTestId('outcome-reason')).toHaveTextContent('Some new reason');
    });
});
