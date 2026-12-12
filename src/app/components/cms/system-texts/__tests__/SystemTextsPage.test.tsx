/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { permissionAwareApiClient } from '../../../../../api/base.api';
import type { IRevisionHistoryData, ISystemTextAdminEntry, ISystemTextsAdminResponse } from '../../../../../shared';
import { SystemTextsPage, groupSystemTextsByArea } from '../SystemTextsPage';
import { changedSystemTextEntries } from '../useSystemTextEditing';

const NOT_FOUND_HASH = 'b'.repeat(64);

const { api, rights } = vi.hoisted(() => ({
    api: { getSystemTexts: vi.fn(), saveSystemTexts: vi.fn() },
    rights: { canUpdate: true },
}));

vi.mock('../../../../../api/admin/texts.api', () => ({
    AdminTextsApi: {
        getSystemTexts: (...args: unknown[]) => api.getSystemTexts(...args),
        saveSystemTexts: (...args: unknown[]) => api.saveSystemTexts(...args),
    },
}));
vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (permission: string) => permission === 'admin.text.update' && rights.canUpdate } }),
}));
vi.mock('../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({
        languages: [
            { id: 1, locale: 'de-CH', language: 'Deutsch' },
            { id: 2, locale: 'en-GB', language: 'English' },
        ],
        defaultLanguage: { id: 1, locale: 'de-CH', language: 'Deutsch' },
        isLoading: false,
    }),
}));
// The rich editor needs a browser; a plain input named by the field title stands in.
vi.mock('../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange, disabled }: { field: { title: string }; value: string; onChange: (value: string) => void; disabled?: boolean }) => (
        <input aria-label={field.title} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    ),
}));

function entry(key: string, overrides: Partial<ISystemTextAdminEntry> = {}): ISystemTextAdminEntry {
    return {
        key,
        group: key.split('.')[1] ?? 'misc',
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
        entry('mail.welcome.subject'),
        entry('mobile.update_required.title'),
        entry('server.errors.not_found', {
            values: [
                { language_id: 1, locale: 'de-CH', value: 'Nicht gefunden', source: 'override', override: 'Nicht gefunden', override_hash: NOT_FOUND_HASH },
                { language_id: 2, locale: 'en-GB', value: 'Nicht gefunden', source: 'inherited_override', override: null, override_hash: '' },
            ],
        }),
        entry('web.form_list.add'),
        entry('surveyjs.toolbar.save', { plugin_id: 'surveyjs' }),
    ],
});

const area = (id: string) => screen.getByTestId(`system-texts-area-${id}`);
const openArea = (title: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }));

describe('groupSystemTextsByArea', () => {
    it('groups by area in the order server, web, mobile, mail, and a plugin text under its plugin', () => {
        expect(groupSystemTextsByArea(answer().entries).map((item) => [item.id, item.title, item.entries.length])).toEqual([
            ['server', 'Server messages', 1],
            ['web', 'Website', 1],
            ['mobile', 'Mobile app', 1],
            ['mail', 'E-mails', 1],
            ['plugin:surveyjs', 'Plugin surveyjs', 1],
        ]);
    });
});

describe('changedSystemTextEntries', () => {
    it('changedSystemTextEntries sends the override hash it showed', () => {
        const entries = [entry('mail.welcome.subject', {
            values: [
                { language_id: 1, locale: 'de-CH', value: 'Hi', source: 'override', override: 'Hi', override_hash: 'a'.repeat(64) },
                { language_id: 2, locale: 'en-GB', value: 'Welcome', source: 'shipped', override: null, override_hash: '' },
            ],
        })];

        expect(changedSystemTextEntries(entries, { 'mail.welcome.subject': { 1: 'Hello', 2: 'Hallo' } })).toEqual([
            { key: 'mail.welcome.subject', language_id: 1, content: 'Hello', seen_hash: 'a'.repeat(64) },
            { key: 'mail.welcome.subject', language_id: 2, content: 'Hallo', seen_hash: '' },
        ]);
    });
});

describe('SystemTextsPage', () => {
    beforeEach(() => {
        rights.canUpdate = true;
        api.getSystemTexts.mockReset().mockResolvedValue(answer());
        api.saveSystemTexts.mockReset().mockResolvedValue(answer());
    });

    it('shows each text with its source in the editing language, the inherited state included', async () => {
        renderWithProviders(<SystemTextsPage />);
        await screen.findByText('Server messages');
        openArea('Server messages');

        const text = within(area('server')).getByTestId('system-text-server.errors.not_found');
        expect(within(text).getByTestId('system-text-source')).toHaveTextContent('Changed');
        expect(within(text).getByLabelText('server.errors.not_found')).toHaveValue('Nicht gefunden');

        fireEvent.click(screen.getByText('en-GB'));
        expect(within(text).getByTestId('system-text-source')).toHaveTextContent('Inherited from Deutsch (changed)');
        expect(within(text).getByLabelText('server.errors.not_found')).toHaveValue('');
    });

    it('finds a text by key or text and opens its area', async () => {
        renderWithProviders(<SystemTextsPage />);
        await screen.findByText('Server messages');

        fireEvent.change(screen.getByLabelText('Search system texts'), { target: { value: 'toolbar' } });

        expect(screen.getByText('1 of 5 texts')).toBeInTheDocument();
        expect(within(area('plugin:surveyjs')).getByTestId('system-text-surveyjs.toolbar.save')).toBeInTheDocument();
        expect(screen.queryByTestId('system-texts-area-mail')).not.toBeInTheDocument();
    });

    it('saves only the changed entries and resets an override with content null', async () => {
        renderWithProviders(<SystemTextsPage />);
        await screen.findByText('Server messages');
        openArea('Mobile app');
        openArea('Server messages');
        fireEvent.change(screen.getByLabelText('mobile.update_required.title'), { target: { value: 'Bitte aktualisieren' } });
        // The panel's collapse transition never ends in jsdom, so its content is not in the accessible tree: by label
        // B24: the key is named once when the title is the key
        fireEvent.click(screen.getByLabelText('Reset server.errors.not_found to built-in'));
        fireEvent.click(screen.getByRole('button', { name: 'Save 2 changes' }));

        await waitFor(() => expect(api.saveSystemTexts).toHaveBeenCalledTimes(1));
        expect(api.saveSystemTexts.mock.calls[0][0]).toEqual({
            entries: [
                { key: 'mobile.update_required.title', language_id: 1, content: 'Bitte aktualisieren', seen_hash: '' },
                { key: 'server.errors.not_found', language_id: 1, content: null, seen_hash: NOT_FOUND_HASH },
            ],
        });
    });

    it('a stale save shows the conflict and reload refetches', async () => {
        api.saveSystemTexts.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    error: 'text_changed',
                    message: 'Someone else changed these texts since you opened them. Reload, then make your change again.',
                    data: { entries: [{ key: 'mobile.update_required.title', language_id: 1 }] },
                },
            },
        });
        renderWithProviders(<SystemTextsPage />);
        await screen.findByText('Server messages');
        openArea('Mobile app');
        fireEvent.change(screen.getByLabelText('mobile.update_required.title'), { target: { value: 'Bitte aktualisieren' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save 1 change' }));

        expect(await screen.findByText('Someone else changed these texts since you opened them. Reload, then make your change again.')).toBeInTheDocument();
        expect(screen.getByLabelText('mobile.update_required.title')).toHaveValue('Bitte aktualisieren');
        expect(api.getSystemTexts).toHaveBeenCalledTimes(1);

        const reloaded = answer();
        reloaded.entries[1].values[0] = {
            language_id: 1, locale: 'de-CH', value: 'Neu laden bitte', source: 'override', override: 'Neu laden bitte', override_hash: 'c'.repeat(64),
        };
        api.getSystemTexts.mockResolvedValue(reloaded);
        fireEvent.click(screen.getByRole('button', { name: 'Reload texts' }));

        await waitFor(() => expect(api.getSystemTexts).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.getByLabelText('mobile.update_required.title')).toHaveValue('Neu laden bitte'));
        expect(screen.queryByText(/Someone else changed these texts/)).not.toBeInTheDocument();
    });

    it('the history icon opens the system texts history', async () => {
        const history: IRevisionHistoryData = { current_version: 1, total: 0, page: 1, page_size: 20, items: [] };
        const get = vi.spyOn(permissionAwareApiClient, 'get').mockResolvedValue({ data: { data: history } } as never);
        try {
            renderWithProviders(<SystemTextsPage />);
            await screen.findByText('Server messages');
            fireEvent.click(screen.getByRole('button', { name: 'History of system texts' }));

            expect(await screen.findByTestId('revision-history-modal')).toBeInTheDocument();
            expect(screen.getByText('History · system texts')).toBeInTheDocument();
            await waitFor(() => expect(get).toHaveBeenCalled());
            const endpoint = get.mock.calls[0][0] as { route: string };
            expect(endpoint.route.endsWith('/admin/texts/system/history')).toBe(true);
        } finally {
            get.mockRestore();
        }
    });

    it('is read only without admin.text.update', async () => {
        rights.canUpdate = false;
        renderWithProviders(<SystemTextsPage />);
        await screen.findByText('Server messages');
        openArea('Server messages');

        expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/to built-in/)).not.toBeInTheDocument();
        expect(screen.getByLabelText('server.errors.not_found')).toBeDisabled();
        expect(screen.getByText(/You may read the system texts/)).toBeInTheDocument();
    });
});
