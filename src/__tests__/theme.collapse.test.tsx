/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Collapse, MantineProvider } from '@mantine/core';
import { theme } from '../../theme';

/**
 * Collapsing a section must not run its children's effect cleanups. A Monaco
 * editor disposes itself in its cleanup; with Mantine 9's default `activity`
 * mode the disposed editor was reused on expand and the configuration page
 * crashed ("InstantiationService has been disposed").
 */
describe('theme Collapse default', () => {
    function Probe({ onMount, onCleanup }: { onMount: () => void; onCleanup: () => void }) {
        useEffect(() => {
            onMount();
            return onCleanup;
        }, [onMount, onCleanup]);
        return <div>collapsible content</div>;
    }

    it('keeps collapsed content mounted, effects alive, and only hides it', () => {
        const onMount = vi.fn();
        const onCleanup = vi.fn();
        const ui = (expanded: boolean) => (
            <MantineProvider theme={theme}>
                {/* No transition: jsdom never fires `transitionend`, so an animated
                    Collapse would never reach its hidden state in a test. */}
                <Collapse expanded={expanded} transitionDuration={0}>
                    <Probe onMount={onMount} onCleanup={onCleanup} />
                </Collapse>
            </MantineProvider>
        );

        const { rerender } = render(ui(true));
        rerender(ui(false));
        rerender(ui(true));
        rerender(ui(false));

        expect(onMount).toHaveBeenCalledTimes(1);
        expect(onCleanup).not.toHaveBeenCalled();
        expect(screen.getByText('collapsible content')).toBeInTheDocument();
    });
});
