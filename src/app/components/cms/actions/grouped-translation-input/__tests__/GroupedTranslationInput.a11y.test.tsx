/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const languages = vi.hoisted(() => [{ id: 2, locale: 'de-CH', language: 'Deutsch' }]);
vi.mock('../../../../../../hooks/useLanguages', () => ({ usePublicLanguages: () => ({ languages }) }));

import { GroupedTranslationInput } from '../GroupedTranslationInput';

describe('GroupedTranslationInput accessible names', () => {
    it('names the subject and the body editor for screen readers', async () => {
        renderWithProviders(
            <GroupedTranslationInput onSubjectChange={() => undefined} onBodyChange={() => undefined} />,
        );
        expect(await screen.findByRole('textbox', { name: /Subject/ })).toBeInTheDocument();
        expect(await screen.findByRole('textbox', { name: /Body/ })).toBeInTheDocument();
    });
});
