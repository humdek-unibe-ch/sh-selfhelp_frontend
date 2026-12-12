/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** The admin's date words are English, so the numbers follow one English style: "4 Dec", 24-hour clock. */
const LOCALE = 'en-GB';

/** "2026-07-13 15:59:39" or "2026-07-13T15:59": a time without a zone. */
const NO_ZONE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;

/**
 * What a time without a zone means. The backend is not consistent (finding F600): the job endpoints send the CMS
 * time zone, the registration codes send UTC. `local` reads it as the viewer's local time, as the browser does,
 * which is right for a viewer in the CMS time zone.
 */
export type TZonelessTime = 'local' | 'utc';

interface IDateTimeOptions {
    /** Defaults to the viewer's zone. */
    timeZone?: string;
    now?: Date;
    zoneless?: TZonelessTime;
}

/**
 * Reads a time from the backend: ISO 8601 with an offset, or "Y-m-d H:i:s" without one, read as `zoneless` says.
 * Returns null for an empty or invalid value.
 */
export function parseBackendDateTime(value: string | Date | null | undefined, zoneless: TZonelessTime = 'local'): Date | null {
    if (value === null || value === undefined || value === '') return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const noZone = NO_ZONE.exec(value.trim());
    const date = new Date(noZone ? `${noZone[1]}T${noZone[2]}${zoneless === 'utc' ? 'Z' : ''}` : value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(date: Date, timeZone: string | undefined): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Calendar arithmetic on a "YYYY-MM-DD" key, so a 23- or 25-hour day cannot skip or repeat a day. */
function shiftDayKey(key: string, days: number): string {
    const date = new Date(`${key}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function formatClock(date: Date, timeZone: string | undefined): string {
    return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
}

function formatDay(date: Date, timeZone: string | undefined, withYear: boolean): string {
    return new Intl.DateTimeFormat(LOCALE, {
        timeZone,
        day: 'numeric',
        month: 'short',
        year: withYear ? 'numeric' : undefined,
    }).format(date);
}

/**
 * The admin's one date format, in the viewer's time zone: "Today, 14:05", "Yesterday, 09:12",
 * "Tomorrow, 08:00", "4 Dec, 14:05", and the year only when it is not this year ("4 Dec 2025, 14:05").
 */
export function formatAdminDateTime(value: string | Date | null | undefined, options: IDateTimeOptions = {}): string | null {
    const date = parseBackendDateTime(value, options.zoneless);
    if (!date) return null;
    const { timeZone } = options;
    const time = formatClock(date, timeZone);
    const key = dayKey(date, timeZone);
    const today = dayKey(options.now ?? new Date(), timeZone);
    if (key === today) return `Today, ${time}`;
    if (key === shiftDayKey(today, -1)) return `Yesterday, ${time}`;
    if (key === shiftDayKey(today, 1)) return `Tomorrow, ${time}`;
    return `${formatDay(date, timeZone, key.slice(0, 4) !== today.slice(0, 4))}, ${time}`;
}

/** The same time in UTC with the year, for the server render: "4 Dec 2026, 13:05 UTC". */
export function formatAdminDateTimeUtc(value: string | Date | null | undefined, zoneless?: TZonelessTime): string | null {
    const date = parseBackendDateTime(value, zoneless);
    if (!date) return null;
    return `${formatDay(date, 'UTC', true)}, ${formatClock(date, 'UTC')} UTC`;
}

/** The full time with seconds and zone, for a tooltip: "Friday 4 December 2026 at 14:05:33 CET". */
export function formatAdminDateTimeFull(value: string | Date | null | undefined, options: IDateTimeOptions = {}): string | null {
    const date = parseBackendDateTime(value, options.zoneless);
    if (!date) return null;
    return new Intl.DateTimeFormat(LOCALE, {
        timeZone: options.timeZone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZoneName: 'short',
    }).format(date);
}
