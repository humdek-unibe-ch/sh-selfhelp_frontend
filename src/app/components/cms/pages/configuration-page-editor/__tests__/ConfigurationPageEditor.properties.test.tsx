/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IAdminPage } from '../../../../../../types/responses/admin/admin.types';
import { PageRightsProvider } from '../../page-rights/PageRightsContext';
import { ConfigurationPageEditor } from '../ConfigurationPageEditor';

// The editor loads its form when the page data or the languages change, so the mocks hand out the same objects.
const mocked = vi.hoisted(() => ({
    mutate: vi.fn(),
    pageFields: {
        data: {
            page: { headless: false, openAccess: false, pageAccessType: { lookupCode: 'web' } },
            fields: [
                {
                    id: 501,
                    name: 'session_minutes',
                    title: '',
                    type: 'number',
                    default_value: null,
                    help: '',
                    config: null,
                    translatable: false,
                    translations: [],
                    value: '30',
                },
            ],
            rights: { can_update: true, can_delete: false, can_publish: true },
        },
        isLoading: false,
        error: null,
        refetch: () => undefined,
    },
    languages: {
        languages: [
            { id: 1, locale: 'de-CH', language: 'Deutsch (Schweiz)' },
            { id: 2, locale: 'en-GB', language: 'English (GB)' },
        ],
        isLoading: false,
    },
}));
const mutate = mocked.mutate;

vi.mock('../../../../../../hooks/usePageDetails', () => ({
    usePageFields: () => mocked.pageFields,
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => mocked.languages,
}));

vi.mock('../../../../../../hooks/mutations/useUpdatePageMutation', () => ({
    useUpdatePageMutation: () => ({ mutate, isPending: false }),
}));

vi.mock('../../../../../../hooks/mutations/useDeletePageMutation', () => ({
    useDeletePageMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: undefined }),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('../../../../../../hooks/usePageEditLock', () => ({
    usePageEditLock: () => ({
        phase: 'holding',
        holder: null,
        reason: null,
        watchOnly: false,
        isWorking: false,
        takeOver: vi.fn(),
        retry: vi.fn(),
    }),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: () => true } }),
}));

const configPage: IAdminPage = {
    id_pages: 88,
    keyword: 'qa-config',
    url: null as unknown as string,
    id_parent_page: null,
    is_headless: false,
    is_open_access: false,
    id_page_access_types: 1,
    id_page_types: 12,
    is_system: false,
    is_settings: true,
    crud: 15,
    menu_eligible: false,
};

describe('ConfigurationPageEditor properties', () => {
    it('saves a changed property (one value, no language)', () => {
        renderWithProviders(
            <PageRightsProvider pageId={configPage.id_pages}>
                <ConfigurationPageEditor page={configPage} />
            </PageRightsProvider>,
        );

        const input = screen.getByDisplayValue('30');
        fireEvent.change(input, { target: { value: '45' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(mutate).toHaveBeenCalledTimes(1);
        const [{ updateData }] = mutate.mock.calls[0] as [{ updateData: { fields: Array<{ fieldId: number; content: string; languageId?: number }> } }];
        expect(updateData.fields).toEqual([{ fieldId: 501, content: '45' }]);
    });
});
