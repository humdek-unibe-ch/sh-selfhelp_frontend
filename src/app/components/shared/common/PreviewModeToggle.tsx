/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Tooltip } from '@mantine/core';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { usePreviewMode } from '../../contexts/PreviewModeContext';
import { useIsClient } from '../../../../hooks/useIsClient';

interface IPreviewModeToggleProps {
    /** Accessible label for preview mode controls. */
    label?: string;
    /** Rail button for the collapsed admin sidebar. */
    compact?: boolean;
}

function previewAriaLabel(isPreviewMode: boolean): string {
    return isPreviewMode
        ? 'Showing draft content, click to show published'
        : 'Showing published content, click to show draft';
}

function previewTooltip(isPreviewMode: boolean): string {
    return isPreviewMode ? 'Showing draft content' : 'Showing published content';
}

/**
 * Preview-mode toggle for the admin shell.
 *
 * The Switch (and its inner `<input type="checkbox">`) is mounted
 * **after** hydration for the card variant. Browser extensions that decorate
 * form inputs inject `data-*` attributes the moment the input lands in the
 * DOM; mounting the input client-side avoids a hydration mismatch.
 */
export function PreviewModeToggle({
    label = 'Preview Mode',
    compact = false,
}: Readonly<IPreviewModeToggleProps>) {
    const { isPreviewMode, togglePreviewMode } = usePreviewMode();
    const mounted = useIsClient();
    const statusText = mounted && isPreviewMode ? 'Showing draft content' : 'Showing published content';

    if (compact) {
        const active = mounted && isPreviewMode;
        return (
            <Tooltip label={`${label}: ${statusText.toLowerCase()}`} position="right" withArrow>
                <ActionIcon
                    variant={active ? 'light' : 'subtle'}
                    color={active ? 'orange' : 'gray'}
                    size="lg"
                    aria-label={label}
                    aria-pressed={active}
                    onClick={togglePreviewMode}
                >
                    {active ? <IconEye size={19} stroke={1.6} /> : <IconEyeOff size={19} stroke={1.6} />}
                </ActionIcon>
            </Tooltip>
        );
    }

    const active = mounted && isPreviewMode;
    return (
        <Tooltip label={previewTooltip(active)} withArrow position="bottom">
            <ActionIcon
                variant="subtle"
                size="md"
                color={active ? 'orange' : 'gray'}
                aria-label={previewAriaLabel(active)}
                aria-pressed={active}
                onClick={togglePreviewMode}
                data-active={active || undefined}
            >
                {active ? <IconEye size={18} stroke={1.6} /> : <IconEyeOff size={18} stroke={1.6} />}
            </ActionIcon>
        </Tooltip>
    );
}
