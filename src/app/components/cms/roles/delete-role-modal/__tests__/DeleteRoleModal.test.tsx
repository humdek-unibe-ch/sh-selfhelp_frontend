/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { CAN_BE_RESTORED_TEXT } from '../../../shared/deleted-items';
import { DeleteRoleModal } from '../DeleteRoleModal';

describe('DeleteRoleModal wording (C3)', () => {
    it('says the role can be restored and not that deletion is permanent', () => {
        renderWithProviders(
            <DeleteRoleModal opened onClose={() => undefined} onConfirm={() => undefined} roleName="Coordinator" />,
        );
        expect(screen.getByText(CAN_BE_RESTORED_TEXT)).toBeInTheDocument();
        expect(screen.queryByText(/cannot be undone/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/permanently deleted/i)).not.toBeInTheDocument();
    });
});