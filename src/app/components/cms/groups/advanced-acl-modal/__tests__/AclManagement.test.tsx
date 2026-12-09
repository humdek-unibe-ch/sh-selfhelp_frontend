/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { AclManagement, type IAclPage } from '../AdvancedAclModal';
import { convertAclsToApiFormat } from '../../../../../../utils/acl-conversion.utils';

const pages = [
    // Content page with a high type id — must land in Content, not Configuration.
    { id_pages: 10, keyword: 'home', url: '/home', id_page_types: 50, is_system: false, is_settings: false },
    { id_pages: 20, keyword: 'contact', url: '/contact', id_page_types: 50, is_system: false, is_settings: false },
    // Settings page with a low type id — Configuration only.
    { id_pages: 30, keyword: 'sh-mail-config', url: '/sh-mail-config', id_page_types: 1, is_system: false, is_settings: true },
    // System page.
    { id_pages: 40, keyword: 'login', url: '/login', id_page_types: 2, is_system: true, is_settings: false },
];

vi.mock('../../../../../../hooks/useAdminPages', () => ({
    useAdminPages: () => ({ pages, isLoading: false }),
}));

describe('AclManagement (one-right page access)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('shows one Can see checkbox per page and no insert/update/delete columns', () => {
        renderWithProviders(
            <AclManagement selectedPages={[]} onChange={vi.fn()} initiallyExpanded showHeader={false} />,
        );

        expect(screen.getByLabelText('Can see home')).toBeInTheDocument();
        expect(screen.getByText('/home')).toBeInTheDocument();
        expect(screen.getByLabelText('Can see contact')).toBeInTheDocument();
        expect(screen.getByText('Members of this group can see these pages and use their forms.')).toBeInTheDocument();
        expect(screen.queryByLabelText(/^Insert$/i)).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/^Update$/i)).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/^Delete$/i)).not.toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(/acl_(insert|update|delete)/i);
    });

    it('groups by is_system / is_settings only, each page in one group', () => {
        renderWithProviders(
            <AclManagement selectedPages={[]} onChange={vi.fn()} initiallyExpanded showHeader={false} />,
        );

        const system = within(screen.getByTestId('acl-page-group-system'));
        const configuration = within(screen.getByTestId('acl-page-group-configuration'));
        const content = within(screen.getByTestId('acl-page-group-content'));

        expect(system.getByLabelText('Can see login')).toBeInTheDocument();
        expect(system.queryByLabelText('Can see sh-mail-config')).not.toBeInTheDocument();
        expect(system.queryByLabelText('Can see home')).not.toBeInTheDocument();

        expect(configuration.getByLabelText('Can see sh-mail-config')).toBeInTheDocument();
        expect(configuration.queryByLabelText('Can see login')).not.toBeInTheDocument();
        expect(configuration.queryByLabelText('Can see home')).not.toBeInTheDocument();

        expect(content.getByLabelText('Can see home')).toBeInTheDocument();
        expect(content.getByLabelText('Can see contact')).toBeInTheDocument();
        expect(content.queryByLabelText('Can see login')).not.toBeInTheDocument();
        expect(content.queryByLabelText('Can see sh-mail-config')).not.toBeInTheDocument();

        expect(screen.getAllByLabelText('Can see login')).toHaveLength(1);
        expect(screen.getAllByLabelText('Can see sh-mail-config')).toHaveLength(1);
        expect(screen.getAllByLabelText('Can see home')).toHaveLength(1);
        expect(screen.getAllByLabelText('Can see contact')).toHaveLength(1);
    });

    it('saving selection produces C1 payload only', () => {
        let selected: IAclPage[] = [];
        const onChange = vi.fn((pagesNext: IAclPage[]) => {
            selected = pagesNext;
        });

        renderWithProviders(
            <AclManagement selectedPages={[]} onChange={onChange} initiallyExpanded showHeader={false} />,
        );

        fireEvent.click(screen.getByLabelText('Can see home'));
        expect(onChange).toHaveBeenCalled();
        const payload = convertAclsToApiFormat(selected);
        expect(payload).toEqual([{ page_id: 10, acl_select: true }]);
        expect(JSON.stringify(payload)).not.toMatch(/acl_(insert|update|delete)/);
    });
});
