/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ActionStopRulesEditor } from '../ActionStopRulesEditor';
import type { IActionStopRule } from '../stop-rule-types';

function Harness() {
    const [rules, setRules] = useState<IActionStopRule[]>([]);
    return (
        <ActionStopRulesEditor
            value={rules}
            onChange={setRules}
            dataTableOptions={[{ value: '3', label: 'Form' }]}
            groupOptions={[{ value: '9', label: 'Team' }]}
        />
    );
}

describe('ActionStopRulesEditor', () => {
    it('adds a form_finished rule with data table picker', () => {
        renderWithProviders(<Harness />);
        fireEvent.click(screen.getByRole('button', { name: /Add rule/i }));
        expect(screen.getAllByLabelText(/Form table/i).length).toBeGreaterThan(0);
    });

    it('removes a stop rule', () => {
        renderWithProviders(<Harness />);
        fireEvent.click(screen.getByRole('button', { name: /Add rule/i }));
        fireEvent.click(screen.getByLabelText(/Remove stop rule/i));
        expect(screen.queryByLabelText(/Form table/i)).not.toBeInTheDocument();
    });
});