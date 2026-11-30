/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

const useManagedUsersMock = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@mantine/notifications', () => ({
    notifications: { show: vi.fn() },
}));
vi.mock('../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => ({ id: 1 }),
}));
vi.mock('../../../../../api/frontend/form-submission.api', () => ({
    FormSubmissionApi: { submitForm: vi.fn(), updateForm: vi.fn() },
}));
vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        user: null,
        permissionChecker: { hasPermission: () => false },
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../hooks/useManagedUsers', () => ({
    useManagedUsers: (query: unknown) => useManagedUsersMock(query),
}));

import FormStyle from '../FormStyle';

beforeEach(() => {
    useManagedUsersMock.mockReset();
});

describe('on-behalf picker visibility', () => {
    it('does not draw the picker or call managed-users without form.on_behalf', () => {
        renderWithProviders(
            <FormStyle
                style={
                    {
                        id: 1,
                        style_name: 'form-log',
                        allow_on_behalf: { content: '1' },
                        children: [],
                    } as never
                }
                styleProps={{}}
                cssClass=""
            />,
        );
        expect(screen.queryByTestId('on-behalf-picker')).not.toBeInTheDocument();
        expect(useManagedUsersMock).not.toHaveBeenCalled();
    });
});