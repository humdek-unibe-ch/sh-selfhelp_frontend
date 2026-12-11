/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IGlobalTextsResponse } from '../../../../../../shared';
import { ConfigGlobalValuesPanel, changedGlobalEntries } from '../ConfigGlobalValuesPanel';

const { api, rights } = vi.hoisted(() => ({
    api: { getGlobalTexts: vi.fn(), saveGlobalTexts: vi.fn() },
    rights: { canUpdate: true },
}));

vi.mock('../../../../../../api/admin/texts.api', () => ({
    AdminTextsApi: {
        getGlobalTexts: (...args: unknown[]) => api.getGlobalTexts(...args),
        saveGlobalTexts: (...args: unknown[]) => api.saveGlobalTexts(...args),
    },
}));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (permission: string) => permission === 'admin.text.update' && rights.canUpdate } }),
}));
vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({
        languages: [
            { id: 1, locale: 'de-CH', language: 'Deutsch' },
            { id: 2, locale: 'en-GB', language: 'English' },
        ],
        defaultLanguage: { id: 1, locale: 'de-CH', language: 'Deutsch' },
        isLoading: false,
    }),
}));
// The mention editor needs a browser; a plain input named by the field title stands in.
vi.mock('../../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange, disabled }: { field: { title: string }; value: string; onChange: (value: string) => void; disabled?: boolean }) => (
        <input aria-label={field.title} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    ),
}));

const answer = (): IGlobalTextsResponse => ({
    entries: [
        {
            key: 'study_name',
            texts: [
                { language_id: 1, locale: 'de-CH', content: 'Schlafstudie' },
                { language_id: 2, locale: 'en-GB', content: 'Sleep study' },
            ],
        },
        { key: 'hotline', texts: [{ language_id: 1, locale: 'de-CH', content: '031 000 00 00' }] },
    ],
});

describe('changedGlobalEntries', () => {
    it('sends a changed text, an emptied text as null and a deleted variable as null in every language it has', () => {
        const { entries } = answer();
        expect(changedGlobalEntries(entries, { study_name: { 2: 'Sleep study' }, hotline: { 1: '' } }, new Set())).toEqual([
            { key: 'hotline', language_id: 1, content: null },
        ]);
        expect(changedGlobalEntries(entries, { study_name: { 1: 'Neu' } }, new Set(['study_name']))).toEqual([
            { key: 'study_name', language_id: 1, content: null },
            { key: 'study_name', language_id: 2, content: null },
        ]);
    });
});

describe('ConfigGlobalValuesPanel', () => {
    beforeEach(() => {
        rights.canUpdate = true;
        api.getGlobalTexts.mockReset().mockResolvedValue(answer());
        api.saveGlobalTexts.mockReset().mockResolvedValue(answer());
    });

    it('lists the variables with the text of the editing language and saves only the changed text', async () => {
        renderWithProviders(<ConfigGlobalValuesPanel />);
        expect(await screen.findByText('{{globals.study_name}}')).toBeInTheDocument();
        expect(screen.getByLabelText('Value of study_name')).toHaveValue('Schlafstudie');
        const save = screen.getByRole('button', { name: 'Save values' });
        expect(save).toBeDisabled();

        fireEvent.click(screen.getByText('en-GB'));
        // hotline has no English text: empty, and the German one is shown as inherited
        expect(screen.getByLabelText('Value of hotline')).toHaveValue('');
        expect(within(screen.getByTestId('global-value-hotline')).getByText(/031 000 00 00/)).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Value of study_name'), { target: { value: 'Sleep lab' } });
        fireEvent.click(save);

        await waitFor(() => expect(api.saveGlobalTexts).toHaveBeenCalledTimes(1));
        expect(api.saveGlobalTexts.mock.calls[0][0]).toEqual({ entries: [{ key: 'study_name', language_id: 2, content: 'Sleep lab' }] });
    });

    it('adds a variable by name and stores it with its first text', async () => {
        renderWithProviders(<ConfigGlobalValuesPanel />);
        await screen.findByText('{{globals.study_name}}');

        fireEvent.change(screen.getByLabelText('New variable'), { target: { value: '1bad' } });
        expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
        fireEvent.change(screen.getByLabelText('New variable'), { target: { value: 'study_name' } });
        expect(screen.getByText('This variable exists already.')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('New variable'), { target: { value: 'contact_mail' } });
        fireEvent.click(screen.getByRole('button', { name: 'Add' }));
        fireEvent.change(screen.getByLabelText('Value of contact_mail'), { target: { value: 'studie@example.org' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save values' }));

        await waitFor(() => expect(api.saveGlobalTexts).toHaveBeenCalledTimes(1));
        expect(api.saveGlobalTexts.mock.calls[0][0]).toEqual({ entries: [{ key: 'contact_mail', language_id: 1, content: 'studie@example.org' }] });
    });

    it('deletes a variable by sending content null in every language', async () => {
        renderWithProviders(<ConfigGlobalValuesPanel />);
        await screen.findByText('{{globals.study_name}}');

        fireEvent.click(screen.getByRole('button', { name: 'Delete study_name' }));
        expect(within(screen.getByTestId('global-value-study_name')).getByText('Deleted when saved')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Save values' }));

        await waitFor(() => expect(api.saveGlobalTexts).toHaveBeenCalledTimes(1));
        expect(api.saveGlobalTexts.mock.calls[0][0]).toEqual({
            entries: [
                { key: 'study_name', language_id: 1, content: null },
                { key: 'study_name', language_id: 2, content: null },
            ],
        });
    });

    it('is read only without admin.text.update', async () => {
        rights.canUpdate = false;
        renderWithProviders(<ConfigGlobalValuesPanel />);
        await screen.findByText('{{globals.study_name}}');

        expect(screen.queryByRole('button', { name: 'Save values' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete study_name' })).not.toBeInTheDocument();
        expect(screen.queryByLabelText('New variable')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Value of study_name')).toBeDisabled();
    });
});
