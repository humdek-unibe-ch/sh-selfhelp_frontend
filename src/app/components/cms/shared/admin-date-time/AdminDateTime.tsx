/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Text, Tooltip, type TextProps } from '@mantine/core';
import { useIsClient } from '../../../../../hooks/useIsClient';
import {
    formatAdminDateTime,
    formatAdminDateTimeFull,
    formatAdminDateTimeUtc,
    parseBackendDateTime,
    type TZonelessTime,
} from '../../../../../utils/date-time.utils';

interface IAdminDateTimeProps extends TextProps {
    /** A backend time: ISO 8601, or "Y-m-d H:i:s" read as `zoneless` says. */
    value: string | null | undefined;
    /** What a time without a zone means; `local` unless the endpoint sends UTC. */
    zoneless?: TZonelessTime;
    /** Shown when there is no time. */
    fallback?: ReactNode;
}

/**
 * A time in the admin's one format ("Today, 14:05"), in the viewer's time zone, with seconds and zone on hover.
 * The server and the hydration render show UTC ("4 Dec 2026, 13:05 UTC") because the viewer's zone is unknown
 * there; the local text follows right after hydration, so both renders match.
 */
export function AdminDateTime({ value, zoneless = 'local', fallback = '—', size = 'sm', ...textProps }: IAdminDateTimeProps) {
    const isClient = useIsClient();
    const date = parseBackendDateTime(value, zoneless);
    if (!date) {
        return <Text size={size} {...textProps}>{fallback}</Text>;
    }
    return (
        <Tooltip label={formatAdminDateTimeFull(date)} withArrow disabled={!isClient}>
            <Text component="time" dateTime={date.toISOString()} size={size} className="whitespace-nowrap" {...textProps}>
                {isClient ? formatAdminDateTime(date) : formatAdminDateTimeUtc(date)}
            </Text>
        </Tooltip>
    );
}
