/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ArmLockDialog, OverdueDecisionDialog, QueuedJobsDecisionDialog, APPLY_TEXT_NOT_POSSIBLE_TEXT } from '..';

describe('QueuedJobsDecisionDialog (contract C5)', () => {
    it('asks keep / cancel / apply text with the count and sends only what the person chose', async () => {
        const onChoose = vi.fn();
        renderWithProviders(
            <QueuedJobsDecisionDialog opened mode="save" queuedCount={3} applyTextPossible onChoose={onChoose} onCancel={() => undefined} />,
        );

        expect(screen.getByText(/3 queued jobs are planned for this action/)).toBeInTheDocument();
        expect(screen.getByText(/What should happen to them\?/)).toBeInTheDocument();
        // Nothing is preselected: the primary button waits for a decision.
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

        await userEvent.click(screen.getByLabelText(/Apply the new texts/));
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(onChoose).toHaveBeenCalledTimes(1);
        expect(onChoose).toHaveBeenCalledWith('apply_text');
    });

    it('shows "Apply the new texts" disabled with the reason when the server says it is not possible', async () => {
        renderWithProviders(
            <QueuedJobsDecisionDialog
                opened
                mode="save"
                queuedCount={1}
                applyTextPossible={false}
                onChoose={() => undefined}
                onCancel={() => undefined}
            />,
        );

        expect(screen.getByLabelText(/Apply the new texts/)).toBeDisabled();
        expect(screen.getByText(APPLY_TEXT_NOT_POSSIBLE_TEXT)).toBeInTheDocument();
        expect(screen.getByText(/1 queued job is planned for this action/)).toBeInTheDocument();
    });

    it('keeps the space of the hint after a choice, so Save does not move', async () => {
        renderWithProviders(
            <QueuedJobsDecisionDialog opened mode="save" queuedCount={1} applyTextPossible onChoose={() => undefined} onCancel={() => undefined} />,
        );
        expect(screen.getByText(/Nothing has been written yet/)).toBeVisible();

        await userEvent.click(screen.getByLabelText(/Keep them/));

        expect(screen.getByText(/Nothing has been written yet/)).not.toBeVisible();
    });

    it('a delete offers keep and cancel only', async () => {
        const onChoose = vi.fn();
        renderWithProviders(
            <QueuedJobsDecisionDialog opened mode="delete" queuedCount={2} applyTextPossible={false} onChoose={onChoose} onCancel={() => undefined} />,
        );

        expect(screen.queryByLabelText(/Apply the new texts/)).not.toBeInTheDocument();
        await userEvent.click(screen.getByLabelText(/Cancel them/));
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

        expect(onChoose).toHaveBeenCalledWith('cancel');
    });

    it('closing sends nothing', async () => {
        const onChoose = vi.fn();
        const onCancel = vi.fn();
        renderWithProviders(
            <QueuedJobsDecisionDialog opened mode="save" queuedCount={2} applyTextPossible onChoose={onChoose} onCancel={onCancel} />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Back' }));

        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onChoose).not.toHaveBeenCalled();
    });
});

describe('OverdueDecisionDialog (contract C5)', () => {
    it('asks send or skip for the overdue jobs and resumes with the answer', async () => {
        const onChoose = vi.fn();
        renderWithProviders(<OverdueDecisionDialog opened overdueCount={4} onChoose={onChoose} onCancel={() => undefined} />);

        expect(screen.getByText(/4 queued jobs became due while this action was paused/)).toBeInTheDocument();
        await userEvent.click(screen.getByLabelText(/Skip them/));
        await userEvent.click(screen.getByRole('button', { name: 'Resume' }));

        expect(onChoose).toHaveBeenCalledWith('skip');
    });
});

describe('ArmLockDialog (contract C5, C10)', () => {
    it('says what confirm does and confirms only on request', async () => {
        const onConfirm = vi.fn();
        renderWithProviders(<ArmLockDialog opened assignedCount={12} onConfirm={onConfirm} onCancel={() => undefined} />);

        expect(screen.getByText(/12 participants have already been assigned/)).toBeInTheDocument();
        expect(screen.getByText(/Confirming moves nobody/)).toBeInTheDocument();
        expect(screen.getByText(/Allocation change confirmed \(12 assigned\)/)).toBeInTheDocument();
        expect(onConfirm).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole('button', { name: 'Confirm the change' }));

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });
});
