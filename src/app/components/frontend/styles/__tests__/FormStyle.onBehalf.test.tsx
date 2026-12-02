/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';

const { updateFormMock, submitFormMock, useManagedUsersMock } = vi.hoisted(() => ({
    updateFormMock: vi.fn(),
    submitFormMock: vi.fn(),
    useManagedUsersMock: vi.fn(),
}));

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
    FormSubmissionApi: { submitForm: submitFormMock, updateForm: updateFormMock },
}));
vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        user: { id: 9, name: 'Interviewer' },
        permissionChecker: { hasPermission: (p: string) => p === PERMISSIONS.FORM_ON_BEHALF },
        isLoading: false,
        error: null,
    }),
}));
vi.mock('../../../../../hooks/useManagedUsers', () => ({
    useManagedUsers: (query: unknown) => useManagedUsersMock(query),
}));

import FormStyle from '../FormStyle';

type TFormStyle = ComponentProps<typeof FormStyle>['style'];

function logForm(extra: Record<string, unknown> = {}): TFormStyle {
    return {
        id: 10,
        style_name: 'form-log',
        allow_on_behalf: { content: '1' },
        alert_success: { content: 'Done' },
        children: [{ id: 11, style_name: 'text-input', name: { content: 'note' }, label: { content: 'Note' } }],
        ...extra,
    } as unknown as TFormStyle;
}

beforeEach(() => {
    updateFormMock.mockReset().mockResolvedValue({ data: { record_id: 1, version: 2 } });
    submitFormMock.mockReset().mockResolvedValue({ data: { record_id: 99, version: 1 } });
    useManagedUsersMock.mockReset().mockReturnValue({
        data: { items: [{ id: 42, label: 'Pat Participant' }], total: 1, page: 1, page_size: 20 },
        isLoading: false,
        isFetching: false,
        isSuccess: true,
    });
});

describe('FormStyle on behalf (C6)', () => {
    it('draws the picker when allow_on_behalf and FORM_ON_BEHALF', () => {
        renderWithProviders(<FormStyle style={logForm()} styleProps={{}} cssClass="" />);
        expect(screen.getByTestId('on-behalf-picker')).toBeInTheDocument();
        expect(useManagedUsersMock).toHaveBeenCalled();
    });

    it('hides the picker without allow_on_behalf or permission', () => {
        renderWithProviders(
            <FormStyle
                style={logForm({ allow_on_behalf: { content: '0' } })}
                styleProps={{}}
                cssClass=""
            />,
        );
        expect(screen.queryByTestId('on-behalf-picker')).not.toBeInTheDocument();
    });

    it('submit sends on_behalf_of_user_id for JSON and omits it for Myself', async () => {
        const user = userEvent.setup();
        const first = renderWithProviders(<FormStyle style={logForm()} styleProps={{}} cssClass="" />);
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await waitFor(() => expect(screen.getByText('Pat Participant')).toBeInTheDocument());
        await user.click(screen.getByText('Pat Participant'));
        const input = document.querySelector('input[name="note"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: 'hello' } });
        fireEvent.submit(document.querySelector('form') as HTMLFormElement);
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));
        expect(submitFormMock.mock.calls[0]?.[0]).toMatchObject({
            on_behalf_of_user_id: 42,
            form_data: { note: 'hello' },
        });

        // A new form with nobody picked: the first one must be gone, or the queries below find it.
        first.unmount();
        submitFormMock.mockClear();
        renderWithProviders(<FormStyle style={logForm()} styleProps={{}} cssClass="" />);
        const note = document.querySelector('input[name="note"]') as HTMLInputElement;
        fireEvent.change(note, { target: { value: 'solo' } });
        fireEvent.submit(document.querySelector('form') as HTMLFormElement);
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));
        expect(submitFormMock.mock.calls[0]?.[0]).not.toHaveProperty('on_behalf_of_user_id');
    });

    it('multipart submit carries on_behalf_of_user_id as a text part', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <FormStyle
                style={
                    logForm({
                        children: [
                            {
                                id: 11,
                                style_name: 'file-input',
                                name: { content: 'doc' },
                                label: { content: 'Doc' },
                            },
                        ],
                    }) as TFormStyle
                }
                styleProps={{}}
                cssClass=""
            />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await user.click(await screen.findByText('Pat Participant'));
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(fileInput, { target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] } });
        fireEvent.submit(document.querySelector('form') as HTMLFormElement);
        await waitFor(() => expect(submitFormMock).toHaveBeenCalledTimes(1));
        const sent = submitFormMock.mock.calls[0]?.[0] as FormData;
        expect(sent.get('on_behalf_of_user_id')).toBe('42');
    });

    it('shows refusal text and keeps input on 403 not_managed', async () => {
        submitFormMock.mockRejectedValueOnce({
            response: {
                status: 403,
                data: { error: 'user_not_managed', data: { reason: 'not_managed' } },
            },
        });
        const user = userEvent.setup();
        renderWithProviders(<FormStyle style={logForm()} styleProps={{}} cssClass="" />);
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await user.click(await screen.findByText('Pat Participant'));
        const input = document.querySelector('input[name="note"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: 'kept' } });
        fireEvent.submit(document.querySelector('form') as HTMLFormElement);
        await waitFor(() =>
            expect(
                screen.getByText('You do not manage this participant, so nothing was saved for them.'),
            ).toBeInTheDocument(),
        );
        expect((document.querySelector('input[name="note"]') as HTMLInputElement).value).toBe('kept');
    });

    it('names the participant in the success alert', async () => {
        const user = userEvent.setup();
        renderWithProviders(<FormStyle style={logForm()} styleProps={{}} cssClass="" />);
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await user.click(await screen.findByText('Pat Participant'));
        fireEvent.submit(document.querySelector('form') as HTMLFormElement);
        await waitFor(() => expect(screen.getByText('Saved for Pat Participant.')).toBeInTheDocument());
    });
});