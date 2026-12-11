/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The section inspector hands its panels the CMS default language the server marks
 * `isDefault` on `/languages` (D261), not the one from the CMS preference route, which a
 * restricted page editor may not read.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const { cmsPreferencesSpy } = vi.hoisted(() => ({ cmsPreferencesSpy: vi.fn(() => ({ data: undefined })) }));

const de = { id: 1, locale: 'de-CH', language: 'Deutsch (Schweiz)', csvSeparator: ';', isDefault: false };
const en = { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',', isDefault: true };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../../../../../hooks/useSectionDetails', () => ({
    useSectionDetails: () => ({
        data: {
            section: { id: 5, name: 'a-section', style: { name: 'text', canHaveChildren: false } },
            fields: [],
        },
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../../hooks/usePreferences', () => ({
    useCmsPreferences: cmsPreferencesSpy,
}));
vi.mock('../../../../../../hooks/useSectionDataVariables', () => ({
    useSectionDataVariables: () => ({ data: {} }),
}));
vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [de, en], isLoading: false, defaultLanguage: en }),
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
    InspectorLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../SectionInspectorHeader', () => ({ SectionInspectorHeader: () => null }));
vi.mock('../SectionFieldPanels', () => ({
    SectionFieldPanels: (props: { defaultLanguage: { id: number } | null }) => (
        <div data-testid="default-language">{String(props.defaultLanguage?.id ?? 'none')}</div>
    ),
}));
vi.mock('../section-field-groups', () => ({ SectionInfoPanel: () => null }));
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

describe('SectionInspector default language (D261)', () => {
    it('takes the default language the server marks, without the CMS preference route', async () => {
        renderWithProviders(<SectionInspector pageId={12} sectionId={5} />);

        expect(await screen.findByTestId('default-language')).toHaveTextContent('2');
        expect(cmsPreferencesSpy).not.toHaveBeenCalled();
    });
});
