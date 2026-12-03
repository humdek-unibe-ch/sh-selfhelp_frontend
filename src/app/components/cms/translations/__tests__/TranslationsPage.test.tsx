/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

vi.mock('@mantine/hooks', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as object),
        useMediaQuery: () => false,
    };
});

import type {
    ITranslationEntriesResponse,
    ITranslationEntry,
    ITranslationSaveRequest,
    ITranslationSaveResponse,
    ITranslationSummary,
    ITranslationUnpublishedResponse,
} from '../../../../../shared';

function entry(partial: Partial<ITranslationEntry> & Pick<ITranslationEntry, 'unit_id' | 'field_type'>): ITranslationEntry {
    return {
        kind: 'page',
        item_id: 12,
        item_label: 'home',
        context: 'home › hero (section 45) › Text',
        format: 'text',
        field_name: 'text',
        variables: { context: 'section', id: 240 },
        source: '<p>Willkommen</p>',
        source_hash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        target: null,
        target_hash: '',
        missing: true,
        can_update: true,
        locked_by: null,
        expected_version: null,
        ...partial,
    };
}

const TEXTAREA_ENTRY = entry({
    unit_id: 'page:12:section:45:text',
    field_type: 'textarea',
    field_name: 'text',
    format: 'html',
    source: '<p>Hi {{record.section_238}}</p>',
    variables: { context: 'section', id: 240 },
});

const INLINE_ENTRY = entry({
    unit_id: 'page:12:field:label',
    field_type: 'markdown-inline',
    field_name: 'label',
    format: 'html',
    context: 'home › Label',
    source: '<p class="single-line-paragraph">Hello</p>',
    variables: { context: 'page', id: 12 },
});

const TITLE_ENTRY = entry({
    unit_id: 'page:12:field:title',
    field_type: 'text',
    field_name: 'title',
    format: 'text',
    context: 'home › Title',
    source: 'Home',
    variables: null,
});

const MARKDOWN_ENTRY = entry({
    unit_id: 'page:12:section:99:body',
    field_type: 'markdown',
    field_name: 'body',
    context: 'home › body (section 99) › Body',
    source: '# Hi',
    format: 'markdown',
    variables: { context: 'section', id: 99 },
});

const MENU_ENTRY = entry({
    unit_id: 'navigation_item:7:label',
    kind: 'navigation_item',
    item_id: 7,
    item_label: 'main',
    field_type: 'text',
    field_name: null,
    format: 'text',
    context: 'main › Home',
    source: 'Home',
    variables: null,
});

const CODE_ENTRY = entry({
    unit_id: 'page:12:section:50:code',
    field_type: 'code',
    field_name: 'code',
    format: 'text',
    context: 'home › code (section 50) › Code',
    source: 'if (a && b < c) {{x}}',
    variables: { context: 'section', id: 50 },
});

const C3_RESPONSE: ITranslationEntriesResponse = {
    language_id: 3,
    source_language_id: 2,
    total: 6,
    page: 1,
    per_page: 50,
    entries: [TEXTAREA_ENTRY, INLINE_ENTRY, TITLE_ENTRY, MARKDOWN_ENTRY, MENU_ENTRY, CODE_ENTRY],
};

const C4_SUMMARY: ITranslationSummary = {
    default_language_id: 2,
    languages: [
        {
            language_id: 3,
            locale: 'en-GB',
            language: 'English',
            kinds: [{ kind: 'page', missing: 4, total: 4 }],
        },
    ],
};

const C6_UNPUBLISHED: ITranslationUnpublishedResponse = {
    pages: [
        {
            page_id: 12,
            keyword: 'home',
            title: 'Home',
            languages: [3],
            changed_units: 5,
            can_publish: true,
            locked_by: null,
        },
    ],
};

const saveEntries = vi.hoisted(() => vi.fn());
const publishNewVersion = vi.hoisted(() => vi.fn());
const hasPermission = vi.hoisted(() => vi.fn((_permission?: string) => true));
const getVariables = vi.hoisted(() =>
    vi.fn(async () => ({ 'user.name': 'User name', 'record.section_238': 'Section 238' })),
);

vi.mock('../../../../../api/admin/translations.api', () => ({
    AdminTranslationsApi: {
        getSummary: vi.fn(async () => C4_SUMMARY),
        getEntries: vi.fn(async () => C3_RESPONSE),
        getUnpublished: vi.fn(async () => C6_UNPUBLISHED),
        saveEntries,
        exportFile: vi.fn(),
        importPreview: vi.fn(),
        importApply: vi.fn(),
    },
}));

vi.mock('../../../../../api/admin/interpolation.api', () => ({
    AdminInterpolationApi: {
        getVariables,
    },
}));

vi.mock('../../../../../hooks/useUserData', async () => {
    const actual = await vi.importActual('../../../../../hooks/useUserData');
    return {
        ...actual,
        useAuthUser: () => ({
            user: null,
            permissionChecker: {
                hasPermission: (permission: string) => hasPermission(permission),
            },
            isLoading: false,
            error: null,
        }),
    };
});

vi.mock('../../../../../api/admin/page-version.api', () => ({
    PageVersionApi: {
        publishNewVersion,
    },
}));

vi.mock('../../../../../hooks/useLanguages', () => ({
    useAdminLanguages: () => ({
        languages: [
            { id: 2, locale: 'de-CH', language: 'Deutsch' },
            { id: 3, locale: 'en-GB', language: 'English' },
        ],
        isLoading: false,
        error: null,
    }),
}));

vi.mock('../../shared/field-components/RichTextField', () => ({
    RichTextField: ({
        value,
        onChange,
        disabled,
    }: {
        value: string;
        onChange: (value: string) => void;
        disabled?: boolean;
    }) => (
        <textarea
            aria-label="Target"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.currentTarget.value)}
            data-testid="rich-text-target"
        />
    ),
}));

vi.mock('../../shared/field-components/TextInputWithMentions', () => ({
    TextInputWithMentions: ({
        value,
        onChange,
        enableRichTextShortcuts,
    }: {
        value: string;
        onChange: (value: string) => void;
        enableRichTextShortcuts?: boolean;
    }) => (
        <input
            aria-label="Target"
            value={value}
            onChange={(e) => onChange(e.currentTarget.value)}
            data-testid={enableRichTextShortcuts ? 'mention-inline-target' : 'mention-text-target'}
        />
    ),
}));

vi.mock('../../shared/field-components/TextInputField', () => ({
    TextInputField: ({
        value,
        onChange,
    }: {
        value: string;
        onChange: (value: string) => void;
    }) => (
        <input
            aria-label="Target"
            value={value}
            onChange={(e) => onChange(e.currentTarget.value)}
            data-testid="plain-text-target"
        />
    ),
}));

vi.mock('../../shared/field-components/MonacoEditorField', () => ({
    MonacoEditorField: ({
        value,
        onChange,
    }: {
        value: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label="Target"
            value={value}
            onChange={(e) => onChange(e.currentTarget.value)}
            data-testid="monaco-target"
        />
    ),
}));

import { TranslationsPage } from '../TranslationsPage';
import { translationRefusalSentence } from '../translation-refusal';

describe('TranslationsPage', () => {
    beforeEach(() => {
        saveEntries.mockReset();
        publishNewVersion.mockReset();
        getVariables.mockClear();
        hasPermission.mockReset();
        hasPermission.mockReturnValue(true);
        saveEntries.mockResolvedValue({
            saved: 1,
            unchanged: 0,
            refused: 0,
            results: [{ unit_id: TEXTAREA_ENTRY.unit_id, status: 'saved' }],
            actions_with_queued_jobs: [],
        } satisfies ITranslationSaveResponse);
    });

    it('hides Import when the caller holds none of the apply rights', async () => {
        hasPermission.mockReturnValue(false);
        renderWithProviders(<TranslationsPage />);
        expect(await screen.findByTestId('open-export')).toBeInTheDocument();
        expect(screen.queryByTestId('open-import')).not.toBeInTheDocument();
    });

    it('shows Import when the caller holds an apply right', async () => {
        renderWithProviders(<TranslationsPage />);
        expect(await screen.findByTestId('open-import')).toBeInTheDocument();
    });

    it('renders grouped list with plain-text source and editor by format', async () => {
        renderWithProviders(<TranslationsPage />);

        expect(await screen.findByTestId('translation-entry-list')).toBeInTheDocument();
        expect(
            await screen.findByTestId(`entry-source-${TEXTAREA_ENTRY.unit_id}`),
        ).toHaveTextContent('Hi {{record.section_238}}');
        expect(
            screen.getByTestId(`entry-source-${TEXTAREA_ENTRY.unit_id}`),
        ).not.toHaveTextContent('<p>');

        // Default selection is the first entry (format html + textarea → rich text).
        expect(await screen.findByTestId('rich-text-target')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId(`entry-row-${INLINE_ENTRY.unit_id}`));
        expect(await screen.findByTestId('mention-inline-target')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId(`entry-row-${TITLE_ENTRY.unit_id}`));
        expect(await screen.findByTestId('plain-text-target')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId(`entry-row-${MARKDOWN_ENTRY.unit_id}`));
        expect(await screen.findByTestId('monaco-target')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId(`entry-row-${MENU_ENTRY.unit_id}`));
        expect(await screen.findByTestId('plain-text-target')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId(`entry-row-${CODE_ENTRY.unit_id}`));
        expect(await screen.findByTestId('monaco-target')).toBeInTheDocument();
    });

    it('menu format text uses a plain input and Save sends the plain string', async () => {
        renderWithProviders(<TranslationsPage />);
        const menuRow = await screen.findByTestId(`entry-row-${MENU_ENTRY.unit_id}`);
        fireEvent.click(menuRow);
        expect(await screen.findByTestId('plain-text-target')).toBeInTheDocument();

        fireEvent.change(screen.getByTestId('plain-text-target'), {
            target: { value: 'Home EN' },
        });
        fireEvent.click(screen.getByTestId('translation-save-and-next'));

        await waitFor(() => expect(saveEntries).toHaveBeenCalled());
        const body = saveEntries.mock.calls[0][0] as ITranslationSaveRequest;
        expect(body.entries[0]?.unit_id).toBe(MENU_ENTRY.unit_id);
        expect(body.entries[0]?.value).toBe('Home EN');
        expect(body.entries[0]?.value).not.toMatch(/<p/);
    });

    it('Save and next sends the C5 body and moves to the next row', async () => {
        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');

        fireEvent.change(screen.getByTestId('rich-text-target'), {
            target: { value: '<p>Welcome</p>' },
        });
        fireEvent.click(screen.getByTestId('translation-save-and-next'));

        await waitFor(() => expect(saveEntries).toHaveBeenCalled());
        const body = saveEntries.mock.calls[0][0] as ITranslationSaveRequest;
        expect(body).toEqual({
            language_id: 3,
            entries: [
                {
                    unit_id: TEXTAREA_ENTRY.unit_id,
                    value: '<p>Welcome</p>',
                    source_hash: TEXTAREA_ENTRY.source_hash,
                    seen_target_hash: '',
                    expected_version: null,
                },
            ],
        });
        // Moved to the next unit (markdown-inline).
        expect(await screen.findByTestId('mention-inline-target')).toBeInTheDocument();
    });

    it('Ctrl+Enter saves the selected unit with the C5 body', async () => {
        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        fireEvent.change(screen.getByTestId('rich-text-target'), {
            target: { value: '<p>Welcome</p>' },
        });
        fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
        await waitFor(() => expect(saveEntries).toHaveBeenCalled());
        const body = saveEntries.mock.calls[0][0] as ITranslationSaveRequest;
        expect(body.entries[0]?.unit_id).toBe(TEXTAREA_ENTRY.unit_id);
        expect(body.entries[0]?.source_hash).toBe(TEXTAREA_ENTRY.source_hash);
        expect(body.entries[0]?.seen_target_hash).toBe('');
        expect(body.entries[0]?.expected_version).toBeNull();
    });

    it('shows each refusal reason as a plain sentence in the panel', async () => {
        const reasons = [
            'no_right',
            'not_found',
            'page_locked',
            'source_changed',
            'target_changed',
            'stale_version',
            'invalid_value',
            'queued_jobs_choice_required',
            'tags_mismatch',
            'variables_mismatch',
        ] as const;

        for (const reason of reasons) {
            expect(translationRefusalSentence(reason).length).toBeGreaterThan(10);
        }

        saveEntries.mockResolvedValueOnce({
            saved: 0,
            unchanged: 0,
            refused: 1,
            results: [{ unit_id: TEXTAREA_ENTRY.unit_id, status: 'refused', reason: 'no_right' }],
            actions_with_queued_jobs: [],
        } satisfies ITranslationSaveResponse);

        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        fireEvent.change(screen.getByTestId('rich-text-target'), { target: { value: '<p>x</p>' } });
        fireEvent.click(screen.getByTestId('translation-save-and-next'));

        expect(
            await screen.findByText(translationRefusalSentence('no_right')),
        ).toBeInTheDocument();
        // Refused save stays on the same row so the sentence is visible.
        expect(screen.getByTestId('rich-text-target')).toBeInTheDocument();
    });

    it('loads interpolation variables only with admin.page.read', async () => {
        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        await waitFor(() => expect(getVariables).toHaveBeenCalled());
        expect(getVariables).toHaveBeenCalledWith('section', 240);
    });

    it('does not request variables without admin.page.read', async () => {
        hasPermission.mockImplementation((permission?: string) => permission !== 'admin.page.read');
        // Still allow language read for the screen itself via default true for other rights.
        hasPermission.mockImplementation((permission?: string) => {
            if (permission === 'admin.page.read') {
                return false;
            }
            return true;
        });
        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        await new Promise((r) => setTimeout(r, 50));
        expect(getVariables).not.toHaveBeenCalled();
    });

    it('shows a variables warning and still saves', async () => {
        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        fireEvent.change(screen.getByTestId('rich-text-target'), {
            target: { value: '<p>Hi</p>' },
        });
        expect(screen.getByTestId('check-variables').textContent).toMatch(/missing/);
        fireEvent.click(screen.getByTestId('translation-save-and-next'));
        await waitFor(() => expect(saveEntries).toHaveBeenCalled());
        const body = saveEntries.mock.calls[0][0] as ITranslationSaveRequest;
        expect(body.entries[0]?.value).toBe('<p>Hi</p>');
    });

    it('opens the queued-jobs modal and resends with the choice', async () => {
        saveEntries
            .mockResolvedValueOnce({
                saved: 0,
                unchanged: 0,
                refused: 1,
                results: [
                    {
                        unit_id: TEXTAREA_ENTRY.unit_id,
                        status: 'refused',
                        reason: 'queued_jobs_choice_required',
                    },
                ],
                actions_with_queued_jobs: [{ action_id: 7, name: 'Diary reminder', queued: 14 }],
            } satisfies ITranslationSaveResponse)
            .mockResolvedValueOnce({
                saved: 1,
                unchanged: 0,
                refused: 0,
                results: [{ unit_id: TEXTAREA_ENTRY.unit_id, status: 'saved' }],
                actions_with_queued_jobs: [],
            } satisfies ITranslationSaveResponse);

        renderWithProviders(<TranslationsPage />);
        await screen.findByTestId('rich-text-target');
        fireEvent.change(screen.getByTestId('rich-text-target'), {
            target: { value: '<p>Welcome</p>' },
        });
        fireEvent.click(screen.getByTestId('translation-save-and-next'));

        expect(await screen.findByTestId('translation-queued-jobs-modal')).toBeInTheDocument();
        expect(screen.getByTestId('queued-jobs-apply_text')).toBeChecked();
        fireEvent.click(screen.getByRole('button', { name: 'Save again' }));

        await waitFor(() => expect(saveEntries).toHaveBeenCalledTimes(2));
        const second = saveEntries.mock.calls[1][0] as ITranslationSaveRequest;
        expect(second.queued_jobs).toBe('apply_text');
    });

    it('renders C6 and calls the publish route', async () => {
        const { AdminTranslationsApi } = await import('../../../../../api/admin/translations.api');
        vi.mocked(AdminTranslationsApi.getUnpublished).mockResolvedValueOnce({
            pages: [
                {
                    page_id: 12,
                    keyword: 'home',
                    title: 'Home',
                    languages: [3],
                    changed_units: 5,
                    can_publish: true,
                    locked_by: null,
                },
                {
                    page_id: 13,
                    keyword: 'about',
                    title: 'About',
                    languages: [3],
                    changed_units: 1,
                    can_publish: false,
                    locked_by: null,
                },
            ],
        });

        renderWithProviders(<TranslationsPage />);

        expect(await screen.findByTestId('translation-unpublished-panel')).toBeInTheDocument();
        expect(screen.getByTestId('publish-page-12')).toBeEnabled();
        expect(screen.getByTestId('publish-page-13')).toBeDisabled();

        publishNewVersion.mockResolvedValueOnce({ message: 'ok' });
        fireEvent.click(screen.getByTestId('publish-page-12'));

        await waitFor(() => expect(publishNewVersion).toHaveBeenCalledWith(12, undefined));
    });
});
