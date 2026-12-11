/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The inspector shows only the style facts the backend sends (`sectionEntity.json` style:
 * id, name, description, canHaveChildren). A style has no type, so no "TYPE ID" badge and
 * no "Type" cell may appear.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const en = { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',', isDefault: true };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../../../../../hooks/useSectionDetails', () => ({
    useSectionDetails: () => ({
        data: {
            section: {
                id: 238,
                name: 'qa-feedback-message',
                style: { id: 3, name: 'text-input', description: 'A text input', canHaveChildren: false },
            },
            fields: [],
        },
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../../hooks/usePreferences', () => ({
    useCmsPreferences: () => ({ data: undefined }),
}));
vi.mock('../../../../../../hooks/useSectionDataVariables', () => ({
    useSectionDataVariables: () => ({ data: {} }),
}));
vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [en], isLoading: false, defaultLanguage: en }),
}));
vi.mock('../../../../../../hooks/mutations', () => ({
    useUpdateSectionMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useDeleteSectionMutation: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('../../../../../../hooks/useSectionUtility', () => ({ useSectionPages: () => ({ data: [], isLoading: false }) }));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: () => true } }),
}));
vi.mock('../../../shared/field-components/form-list/useLiveFormListSource', () => ({
    useLiveFormListSource: () => undefined,
}));
vi.mock('../../../shared/inspector-layout/InspectorLayout', () => ({
    InspectorLayout: ({ header, children }: { header?: React.ReactNode; children: React.ReactNode }) => (
        <div>
            {header}
            {children}
        </div>
    ),
}));
vi.mock('../SectionFieldPanels', () => ({ SectionFieldPanels: () => null }));
vi.mock('../../page-rights/PageRightsContext', () => ({
    usePageEditRights: () => ({
        canUpdate: true,
        canDelete: true,
        canPublish: true,
        allowDelete: true,
        allowPublish: true,
        isKnown: true,
        lock: { phase: 'holding', holder: null, reason: null, watchOnly: false, isWorking: false, takeOver: async () => undefined, retry: async () => undefined },
    }),
}));

import { SectionInspector } from '../SectionInspector';

describe('SectionInspector style information', () => {
    it('shows the style name and no style type the backend never sends', async () => {
        renderWithProviders(<SectionInspector pageId={12} sectionId={238} />);

        expect(await screen.findByText('TEXT-INPUT')).toBeInTheDocument();
        expect(screen.getByText('Section Information')).toBeInTheDocument();
        expect(screen.queryByText(/TYPE ID/)).not.toBeInTheDocument();
        expect(screen.queryByText('Type')).not.toBeInTheDocument();
    });
});
