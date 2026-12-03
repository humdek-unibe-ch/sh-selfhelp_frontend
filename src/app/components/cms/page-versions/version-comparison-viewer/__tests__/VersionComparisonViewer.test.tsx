/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '../../../../../../test-utils/renderWithProviders';
import { theme } from '../../../../../../../theme';
import { VersionComparisonViewer } from '../VersionComparisonViewer';
import type { IPageVersion } from '../../../../../../types/responses/admin/page-version.types';

/**
 * M7: the Compare Versions dialog ignored Escape and stripped the side-by-side
 * HTML diff to raw text. It now shows the readable comparison when the backend
 * sends both page structures, and the side-by-side diff of an older backend.
 */
const compareVersions = vi.fn();
const compareDraftWithVersion = vi.fn();

vi.mock('../../../../../../api/admin/page-version.api', () => ({
    PageVersionApi: {
        compareVersions: (...args: unknown[]) => compareVersions(...args),
        compareDraftWithVersion: (...args: unknown[]) => compareDraftWithVersion(...args),
    },
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [{ id: 2, language: 'German', locale: 'de-CH' }] }),
}));

const versions = [
    { id: 4, version_number: 1, version_name: 'First' },
    { id: 5, version_number: 2, version_name: 'Second' },
    { id: -1, version_number: 0, version_name: 'Current Draft' },
] as unknown as IPageVersion[];

// The app theme turns Escape off for every Modal, so render with it.
function renderViewer(onClose = vi.fn(), initialVersion1Id = 5, initialVersion2Id = 4) {
    render(
        <MantineProvider theme={theme}>
            <QueryClientProvider client={createTestQueryClient()}>
                <VersionComparisonViewer opened onClose={onClose} pageId={479} versions={versions} initialVersion1Id={initialVersion1Id} initialVersion2Id={initialVersion2Id} />
            </QueryClientProvider>
        </MantineProvider>,
    );
    return onClose;
}

describe('VersionComparisonViewer', () => {
    // jsdom lacks scrollIntoView, which the Select dropdown calls.
    beforeAll(() => {
        Element.prototype.scrollIntoView = vi.fn();
    });

    it('closes on Escape', async () => {
        compareVersions.mockResolvedValue({ format: 'side_by_side', diff: '' });
        const onClose = renderViewer();

        await screen.findByRole('dialog');
        await userEvent.keyboard('{Escape}');

        expect(onClose).toHaveBeenCalled();
    });

    it('renders the side-by-side diff as a table, not as raw markup', async () => {
        compareVersions.mockResolvedValue({
            format: 'side_by_side',
            diff: '<table class="diff-wrapper"><tbody><tr><td class="old">old text</td><td class="new">new text</td></tr></tbody></table><script>alert(1)</script>',
        });
        renderViewer();

        expect(await screen.findByRole('table')).toBeInTheDocument();
        expect(screen.getByText('new text')).toBeInTheDocument();
        expect(document.querySelector('[role="dialog"] script')).toBeNull();
    });

    it('asks for the page structures, older version first, and shows the readable comparison', async () => {
        compareVersions.mockClear();
        const text = (content: string) => ({ id: 2, style_name: 'text', section_name: 'intro', children: [], translations: { 2: { text: { meta: null, content } } } });
        compareVersions.mockResolvedValue({
            format: 'side_by_side',
            diff: '<table></table>',
            version1: { id: 4, page_json: { page: { sections: [text('Hallo')] } } },
            version2: { id: 5, page_json: { page: { sections: [text('Hallo zusammen')] } } },
            field_info: { text: { text: { title: 'Text', type: 'markdown', translatable: true } } },
        });
        renderViewer();

        expect(await screen.findByText('Version 2 changed the text of Text “intro” (German).')).toBeInTheDocument();
        expect(compareVersions).toHaveBeenCalledWith(479, 4, 5, { format: 'side_by_side', include_page_json: true });
        expect(screen.getByText('Older: First → Newer: Second')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('says the versions are the same for the same version on both sides without calling the API', async () => {
        compareVersions.mockClear();
        renderViewer(vi.fn(), 4, 4);

        expect(await screen.findByText('These two versions are the same.')).toBeInTheDocument();
        expect(compareVersions).not.toHaveBeenCalled();
    });

    it('says the versions are the same for draft vs draft instead of an error', async () => {
        compareDraftWithVersion.mockClear();
        renderViewer(vi.fn(), -1, -1);

        expect(await screen.findByText('These two versions are the same.')).toBeInTheDocument();
        expect(screen.queryByText('Failed to load comparison')).not.toBeInTheDocument();
        expect(compareDraftWithVersion).not.toHaveBeenCalled();
    });

    it('says the versions are the same when an older backend sends an empty diff', async () => {
        compareVersions.mockResolvedValue({ format: 'side_by_side', diff: '' });
        renderViewer();

        expect(await screen.findByText('These two versions are the same.')).toBeInTheDocument();
    });

    // The draft is always the newer side, so it sits in Version 2.
    it('keeps the draft on the Version 2 (new) side', async () => {
        compareDraftWithVersion.mockResolvedValue({ format: 'side_by_side', diff: '' });
        renderViewer(vi.fn(), -1, 5);

        await waitFor(() => expect(compareDraftWithVersion).toHaveBeenCalledWith(479, 5, 'side_by_side', true));
        expect((await screen.findAllByLabelText('Version 1'))[0]).toHaveValue('Second');
        expect(screen.getAllByLabelText('Version 2')[0]).toHaveValue('Current Draft');
    });
});
