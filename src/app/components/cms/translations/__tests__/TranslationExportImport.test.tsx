/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type {
    ITranslationImportPreview,
    ITranslationSaveResponse,
    TQueuedJobsChoice,
} from '../../../../../shared';
import { TranslationExportDialog } from '../TranslationExportDialog';
import { TranslationImportModal } from '../TranslationImportModal';

const LANGUAGE_OPTIONS = [
    { value: '3', label: 'English (en-GB)' },
    { value: '4', label: 'Français (fr-CH)' },
];

beforeAll(() => {
    // Mantine Combobox calls scrollIntoView when an option is highlighted.
    Element.prototype.scrollIntoView = vi.fn();
});

describe('TranslationExportDialog', () => {
    it('sends the export request parameters from the dialog', async () => {
        const user = userEvent.setup();
        const onExport = vi.fn();
        renderWithProviders(
            <TranslationExportDialog
                opened
                languageOptions={LANGUAGE_OPTIONS}
                defaultLanguageId={3}
                defaultKind="page"
                defaultStatus="all"
                onClose={vi.fn()}
                onExport={onExport}
            />,
        );

        const dialog = await screen.findByTestId('translation-export-dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('English (en-GB)');
        expect(screen.getByRole('combobox', { name: 'Kind' })).toHaveValue('Pages');
        expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('All');
        expect(screen.getByRole('combobox', { name: 'Format' })).toHaveValue('XLIFF 1.2 (.xlf)');

        await user.click(screen.getByRole('button', { name: 'Download' }));

        expect(onExport).toHaveBeenCalledWith({
            language_id: 3,
            format: 'xliff',
            status: 'all',
            kind: 'page',
        });
    });

    it('offers the section kind', async () => {
        const user = userEvent.setup();
        const onExport = vi.fn();
        renderWithProviders(
            <TranslationExportDialog
                opened
                languageOptions={LANGUAGE_OPTIONS}
                defaultLanguageId={3}
                defaultKind="section"
                defaultStatus="missing"
                onClose={vi.fn()}
                onExport={onExport}
            />,
        );

        expect(await screen.findByRole('combobox', { name: 'Kind' })).toHaveValue('Sections');

        await user.click(screen.getByRole('button', { name: 'Download' }));

        expect(onExport).toHaveBeenCalledWith({
            language_id: 3,
            format: 'xliff',
            status: 'missing',
            kind: 'section',
        });
    });
});
const PREVIEW: ITranslationImportPreview = {
    language_id: 3,
    format: 'xliff',
    counts: {
        new: 0,
        changed: 1,
        unchanged: 0,
        source_changed: 1,
        target_changed: 0,
        refused: 3,
    },
    lines: [
        {
            unit_id: 'page:12:section:45:text',
            status: 'changed',
            reason: null,
            item_label: 'home',
            context: 'home › hero › Text',
            current_target: '<p>Old</p>',
            new_target: '<p>Welcome</p>',
        },
        {
            unit_id: 'page:12:field:title',
            status: 'source_changed',
            reason: null,
            item_label: 'home',
            context: 'home › Title',
            current_target: 'Home',
            new_target: 'Maison',
        },
        {
            unit_id: 'action:7:subject',
            status: 'refused',
            reason: 'no_right',
            item_label: 'Diary',
            context: 'Diary › subject',
            current_target: null,
            new_target: 'Hi',
        },
        {
            unit_id: 'page:12:section:45:body',
            status: 'refused',
            reason: 'tags_mismatch',
            item_label: 'home',
            context: 'home › Body',
            current_target: '<p>Old</p>',
            new_target: '<p>New</p>',
        },
        {
            unit_id: 'page:12:section:45:note',
            status: 'refused',
            reason: 'variables_mismatch',
            item_label: 'home',
            context: 'home › Note',
            current_target: '<p>{{user.name}}</p>',
            new_target: '<p>plain</p>',
        },
    ],
    lines_truncated: false,
    actions_with_queued_jobs: [{ action_id: 7, name: 'Diary reminder', queued: 2 }],
};

describe('TranslationImportModal', () => {
    const onPreview = vi.fn();
    const onApply = vi.fn();

    beforeEach(() => {
        onPreview.mockReset();
        onApply.mockReset();
        onPreview.mockResolvedValue(PREVIEW);
        onApply.mockResolvedValue({
            saved: 1,
            unchanged: 0,
            refused: 1,
            results: [
                { unit_id: 'page:12:section:45:text', status: 'saved' },
                { unit_id: 'action:7:subject', status: 'refused', reason: 'no_right' },
            ],
            actions_with_queued_jobs: [],
        } satisfies ITranslationSaveResponse);
    });

    async function chooseFile(file: File): Promise<void> {
        const input = document.querySelector<HTMLInputElement>('input[type="file"]');
        if (!input) {
            throw new Error('No file input');
        }
        fireEvent.change(input, { target: { files: [file] } });
        await waitFor(() => expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled());
    }

    it('renders the preview, accepts a conflict, and applies with accept and queued_jobs', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <TranslationImportModal
                opened
                canApply
                onClose={vi.fn()}
                onPreview={onPreview}
                onApply={onApply}
            />,
        );

        const file = new File(['<xliff/>'], 'translations.xlf', { type: 'application/xml' });
        await chooseFile(file);
        await user.click(screen.getByRole('button', { name: 'Preview' }));

        await waitFor(() => expect(onPreview).toHaveBeenCalledWith(file));
        expect(await screen.findByTestId('import-preview-counts')).toHaveTextContent('1 changed');
        expect(screen.getByTestId('import-line-page:12:section:45:text')).toBeInTheDocument();
        expect(screen.getByText(/do not have the right/i)).toBeInTheDocument();
        expect(screen.getByText(/formatting tags/i)).toBeInTheDocument();
        expect(screen.getByText(/variables in this line/i)).toBeInTheDocument();
        // Preview shows rendered text, not raw HTML tags.
        expect(screen.getByTestId('import-line-page:12:section:45:text')).toHaveTextContent('Welcome');
        expect(screen.getByTestId('import-line-page:12:section:45:text')).not.toHaveTextContent('<p>');
        expect(screen.getByTestId('import-queued-apply_text')).toBeChecked();

        await user.click(screen.getByTestId('import-accept-page:12:field:title'));
        await user.click(screen.getByRole('button', { name: 'Apply' }));

        await waitFor(() => expect(onApply).toHaveBeenCalled());
        const [, acceptList, queued] = onApply.mock.calls[0] as [
            File,
            string[],
            TQueuedJobsChoice | undefined,
        ];
        expect(acceptList).toEqual(['page:12:field:title']);
        expect(queued).toBe('apply_text');

        expect(await screen.findByTestId('import-result')).toBeInTheDocument();
        expect(screen.getByText(/1 saved/)).toBeInTheDocument();
        const result = screen.getByTestId('import-result');
        expect(within(result).getByText('page:12:section:45:text')).toBeInTheDocument();
        expect(within(result).getByText(/do not have the right/i)).toBeInTheDocument();
    });

    it('disables Apply when the caller cannot apply', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <TranslationImportModal
                opened
                canApply={false}
                onClose={vi.fn()}
                onPreview={onPreview}
                onApply={onApply}
            />,
        );

        const file = new File(['a,b'], 't.csv', { type: 'text/csv' });
        await chooseFile(file);
        await user.click(screen.getByRole('button', { name: 'Preview' }));

        expect(await screen.findByTestId('import-preview-counts')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
        expect(onApply).not.toHaveBeenCalled();
    });
});
