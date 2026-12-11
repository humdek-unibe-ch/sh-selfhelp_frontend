/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    formatAdminDateTime,
    formatAdminDateTimeFull,
    formatAdminDateTimeUtc,
    parseBackendDateTime,
} from '../date-time.utils';

// The cases below use UTC backend times (like the registration codes) so they do not depend on the test machine's zone.
const ZURICH = { timeZone: 'Europe/Zurich', zoneless: 'utc' as const };
const NOW = new Date('2026-12-11T10:00:00Z');

describe('parseBackendDateTime', () => {
    it('reads a time without a zone as local time by default, as the job endpoints mean it', () => {
        expect(parseBackendDateTime('2026-07-13 15:59:39')?.getTime()).toBe(new Date(2026, 6, 13, 15, 59, 39).getTime());
    });

    it('reads a time without a zone as UTC when the endpoint sends UTC', () => {
        expect(parseBackendDateTime('2026-07-13 15:59:39', 'utc')?.toISOString()).toBe('2026-07-13T15:59:39.000Z');
        expect(parseBackendDateTime('2026-07-13T15:59', 'utc')?.toISOString()).toBe('2026-07-13T15:59:00.000Z');
    });

    it('keeps the offset of an ISO 8601 time', () => {
        expect(parseBackendDateTime('2026-12-04T14:05:33+01:00')?.toISOString()).toBe('2026-12-04T13:05:33.000Z');
    });

    it('returns null for an empty or invalid value', () => {
        expect(parseBackendDateTime(null)).toBeNull();
        expect(parseBackendDateTime('')).toBeNull();
        expect(parseBackendDateTime('not a date')).toBeNull();
    });
});

describe('formatAdminDateTime', () => {
    it('names today, yesterday and tomorrow with the exact local time', () => {
        expect(formatAdminDateTime('2026-12-11 13:05:00', { ...ZURICH, now: NOW })).toBe('Today, 14:05');
        expect(formatAdminDateTime('2026-12-10 08:12:00', { ...ZURICH, now: NOW })).toBe('Yesterday, 09:12');
        expect(formatAdminDateTime('2026-12-12 07:00:00', { ...ZURICH, now: NOW })).toBe('Tomorrow, 08:00');
    });

    it('shows the year only when it is not this year', () => {
        expect(formatAdminDateTime('2026-12-04 13:05:00', { ...ZURICH, now: NOW })).toBe('4 Dec, 14:05');
        expect(formatAdminDateTime('2025-12-04 13:05:00', { ...ZURICH, now: NOW })).toBe('4 Dec 2025, 14:05');
    });

    it('uses the local day: just after midnight in Zurich is already today', () => {
        // 23:30 UTC on 10 Dec is 00:30 on 11 Dec in Zurich.
        expect(formatAdminDateTime('2026-12-10 23:30:00', { ...ZURICH, now: NOW })).toBe('Today, 00:30');
    });

    it('applies summer time', () => {
        expect(formatAdminDateTime('2026-07-13 15:59:39', { ...ZURICH, now: NOW })).toBe('13 Jul, 17:59');
    });

    it('counts calendar days across a 25-hour day', () => {
        // Summer time ends on 25 Oct 2026; at 23:30 local, 00:30 local the same day is still today.
        const lateOnLongDay = new Date('2026-10-25T22:30:00Z');
        expect(formatAdminDateTime('2026-10-24T22:30:00Z', { ...ZURICH, now: lateOnLongDay })).toBe('Today, 00:30');
        expect(formatAdminDateTime('2026-10-24T21:30:00Z', { ...ZURICH, now: lateOnLongDay })).toBe('Yesterday, 23:30');
    });

    it('returns null when there is no time', () => {
        expect(formatAdminDateTime(null, ZURICH)).toBeNull();
    });
});

describe('formatAdminDateTimeUtc and formatAdminDateTimeFull', () => {
    it('gives the server render a UTC text with the year', () => {
        expect(formatAdminDateTimeUtc('2026-12-04 13:05:00', 'utc')).toBe('4 Dec 2026, 13:05 UTC');
    });

    it('gives the tooltip seconds and the zone', () => {
        const full = formatAdminDateTimeFull('2026-12-04 13:05:33', ZURICH);
        expect(full).toContain('4 December 2026');
        expect(full).toContain('14:05:33');
        expect(full).toMatch(/CET|GMT\+1/);
    });
});
