/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { ISystemTextAdminEntry, ISystemTextsAdminResponse } from '../../../../../../shared';
import { ConfigSystemTextsPanel } from '../ConfigSystemTextsPanel';

const { api, rights } = vi.hoisted(() => ({
    api: { getSystemTexts: vi.fn(), saveSystemTexts: vi.fn() },
    rights: { canUpdate: true },
}));

vi.mock('../../../../../../api/admin/texts.api', () => ({
    AdminTextsApi: {
        getSystemTexts: (...args: unknown[]) => api.getSystemTexts(...args),
        saveSystemTexts: (...args: unknown[]) => api.saveSystemTexts(...args),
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
// The mention and rich editors need a browser; a plain input named by the field title stands in.
vi.mock('../../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange, disabled }: { field: { title: string }; value: string; onChange: (value: string) => void; disabled?: boolean }) => (
        <input aria-label={field.title} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    ),
}));

const MOBILE_MEMBERS: Array<[string, string]> = [
    ['update_required', 'title'],
    ['update_required', 'text'],
    ['update_required', 'checking'],
    ['update_required', 'store_button'],
    ['update_required', 'try_again_button'],
    ['update_available', 'title'],
    ['update_available', 'text'],
    ['update_available', 'store_button'],
    ['update_available', 'dismiss_button'],
];

function entry(key: string, overrides: Partial<ISystemTextAdminEntry> = {}): ISystemTextAdminEntry {
    return {
        key,
        group: 'update',
        plugin_id: null,
        format: 'text',
        placeholders: [],
        required_placeholders: [],
        values: [
            { language_id: 1, locale: 'de-CH', value: `${key} de`, source: 'shipped', override: null, override_hash: '' },
            { language_id: 2, locale: 'en-GB', value: `${key} en`, source: 'shipped', override: null, override_hash: '' },
        ],
        ...overrides,
    };
}

const answer = (): ISystemTextsAdminResponse => ({
    entries: [
        ...MOBILE_MEMBERS.map(([screenName, member]) => entry(`mobile.${screenName}.${member}`)),
        entry('mobile.form_list.add'),
        entry('mail.welcome.body', {
            format: 'html',
            required_placeholders: ['link'],
            values: [{ language_id: 1, locale: 'de-CH', value: '<p>Hallo {{link}}</p>', source: 'override', override: '<p>Hallo {{link}}</p>', override_hash: 'f'.repeat(64) }],
        }),
    ],
});

const card = (prefix: string) => screen.getByTestId(`config-text-group-${prefix}`);

describe('ConfigSystemTextsPanel', () => {
    beforeEach(() => {
        rights.canUpdate = true;
        api.getSystemTexts.mockReset().mockResolvedValue(answer());
        api.saveSystemTexts.mockReset().mockResolvedValue(answer());
    });

    it('shows the nine app texts of sh-mobile-config in two cards and no other text', async () => {
        renderWithProviders(<ConfigSystemTextsPanel keyword="sh-mobile-config" />);

        expect(await screen.findByText('Update required screen')).toBeInTheDocument();
        expect(within(card('mobile.update_required.')).getAllByRole('textbox')).toHaveLength(5);
        expect(within(card('mobile.update_available.')).getAllByRole('textbox')).toHaveLength(4);
        expect(screen.getAllByRole('textbox')).toHaveLength(9);
        expect(screen.queryByTestId('system-text-mobile.form_list.add')).not.toBeInTheDocument();
        expect(screen.queryByTestId('system-text-mail.welcome.body')).not.toBeInTheDocument();
        // Empty while there is no override; the built-in text is the placeholder, the source says so
        const title = within(card('mobile.update_required.')).getByLabelText('Title');
        expect(title).toHaveValue('');
        expect(within(screen.getByTestId('system-text-mobile.update_required.title')).getByTestId('system-text-source')).toHaveTextContent('Built-in');
    });

    it('saves exactly the changed text with its language', async () => {
        renderWithProviders(<ConfigSystemTextsPanel keyword="sh-mobile-config" />);
        await screen.findByText('Update required screen');
        const save = screen.getByRole('button', { name: 'Save texts' });
        expect(save).toBeDisabled();

        fireEvent.click(screen.getByText('en-GB'));
        fireEvent.change(within(card('mobile.update_required.')).getByLabelText('Title'), { target: { value: 'Please update' } });
        expect(within(screen.getByTestId('system-text-mobile.update_required.title')).getByTestId('system-text-source')).toHaveTextContent('Not saved');
        fireEvent.click(save);

        await waitFor(() => expect(api.saveSystemTexts).toHaveBeenCalledTimes(1));
        expect(api.saveSystemTexts.mock.calls[0][0]).toEqual({
            entries: [{ key: 'mobile.update_required.title', language_id: 2, content: 'Please update', seen_hash: '' }],
        });
    });

    it('resets an override to built-in with content null', async () => {
        renderWithProviders(<ConfigSystemTextsPanel keyword="sh-mail-config" />);
        expect(await screen.findByText('Welcome e-mail')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Reset Body of mail.welcome.body to built-in' }));
        fireEvent.click(screen.getByRole('button', { name: 'Save texts' }));

        await waitFor(() => expect(api.saveSystemTexts).toHaveBeenCalledTimes(1));
        expect(api.saveSystemTexts.mock.calls[0][0]).toEqual({
            entries: [{ key: 'mail.welcome.body', language_id: 1, content: null, seen_hash: 'f'.repeat(64) }],
        });
    });

    it('shows the server message under the body that lost its required placeholder', async () => {
        api.saveSystemTexts.mockRejectedValue({
            response: {
                status: 400,
                data: {
                    error: 'placeholder_missing',
                    message: 'Der Text muss den Platzhalter {{link}} behalten.',
                    data: { key: 'mail.welcome.body', language_id: 1, placeholder: 'link' },
                },
            },
        });
        renderWithProviders(<ConfigSystemTextsPanel keyword="sh-mail-config" />);
        await screen.findByText('Welcome e-mail');

        fireEvent.change(screen.getByLabelText('Body'), { target: { value: '<p>Hallo</p>' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save texts' }));

        const body = screen.getByTestId('system-text-mail.welcome.body');
        expect(await within(body).findByTestId('text-entry-error')).toHaveTextContent('Der Text muss den Platzhalter {{link}} behalten.');
        expect(within(body).getByText('Must keep: {{link}}')).toBeInTheDocument();
    });

    it('is read only without admin.text.update: no save, no reset, disabled inputs', async () => {
        rights.canUpdate = false;
        renderWithProviders(<ConfigSystemTextsPanel keyword="sh-mail-config" />);
        await screen.findByText('Welcome e-mail');

        expect(screen.queryByRole('button', { name: 'Save texts' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /to built-in/ })).not.toBeInTheDocument();
        expect(screen.getByLabelText('Body')).toBeDisabled();
        expect(screen.getByLabelText('Body')).toHaveValue('<p>Hallo {{link}}</p>');
    });
});
