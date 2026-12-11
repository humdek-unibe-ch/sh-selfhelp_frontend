/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Box } from '@mantine/core';

interface IAdminPageContainerProps {
    children: React.ReactNode;
}

/**
 * Shared outer container for admin content pages (users, roles, groups,
 * cache, …): consistent padding and a bottom spacer so tables never touch the
 * viewport edge. It uses the full width of the screen, with no cap and no
 * centring, so wide screens show more columns instead of empty margins.
 * Full-bleed workspaces (page editor, live preview, menu builder)
 * intentionally do not use it.
 */
export function AdminPageContainer({ children }: IAdminPageContainerProps) {
    return (
        <Box p="lg" pb="xl" w="100%">
            {children}
        </Box>
    );
}
