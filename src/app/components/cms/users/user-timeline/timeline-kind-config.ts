/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import {
    IconBan,
    IconBellOff,
    IconCalendarEvent,
    IconDatabase,
    IconDatabaseExport,
    IconDatabaseImport,
    IconDatabaseOff,
    IconEyeOff,
    IconMail,
    IconMailX,
    IconRefresh,
    IconShield,
    IconShieldOff,
    IconTrash,
    IconUsersMinus,
    IconUsersPlus,
    type TablerIcon,
} from '@tabler/icons-react';
import type { TTimelineEventKind } from '../../../../../shared';

export interface ITimelineKindMeta {
    label: string;
    color: string;
    icon: TablerIcon;
}

const KIND_META: Record<TTimelineEventKind, ITimelineKindMeta> = {
    record_saved: { label: 'Record saved', color: 'blue', icon: IconDatabase },
    record_deleted: { label: 'Record deleted', color: 'red', icon: IconTrash },
    record_restored: { label: 'Record restored', color: 'teal', icon: IconDatabaseImport },
    record_excluded: { label: 'Record excluded', color: 'orange', icon: IconDatabaseOff },
    record_included: { label: 'Record included', color: 'green', icon: IconDatabaseExport },
    job_planned: { label: 'Job planned', color: 'indigo', icon: IconCalendarEvent },
    job_sent: { label: 'Job sent', color: 'green', icon: IconMail },
    job_failed: { label: 'Job failed', color: 'red', icon: IconMailX },
    job_skipped: { label: 'Job skipped', color: 'yellow', icon: IconBan },
    job_cancelled: { label: 'Job cancelled', color: 'gray', icon: IconBan },
    job_converted: { label: 'Job converted', color: 'violet', icon: IconRefresh },
    trigger_skipped: { label: 'Trigger skipped', color: 'orange', icon: IconBellOff },
    group_joined: { label: 'Joined group', color: 'cyan', icon: IconUsersPlus },
    group_left: { label: 'Left group', color: 'gray', icon: IconUsersMinus },
    role_added: { label: 'Role added', color: 'grape', icon: IconShield },
    role_removed: { label: 'Role removed', color: 'gray', icon: IconShieldOff },
};

export function getTimelineKindMeta(kind: TTimelineEventKind): ITimelineKindMeta {
    return KIND_META[kind];
}

/** Hidden / blinded lines reuse a neutral icon. */
export const HIDDEN_LINE_ICON = IconEyeOff;

export const RECORD_KINDS: TTimelineEventKind[] = [
    'record_saved',
    'record_deleted',
    'record_restored',
    'record_excluded',
    'record_included',
];

export const JOB_KINDS: TTimelineEventKind[] = [
    'job_planned',
    'job_sent',
    'job_failed',
    'job_skipped',
    'job_cancelled',
    'job_converted',
    'trigger_skipped',
];

export const MEMBERSHIP_KINDS: TTimelineEventKind[] = [
    'group_joined',
    'group_left',
    'role_added',
    'role_removed',
];

export const ALL_TIMELINE_KINDS: TTimelineEventKind[] = [
    ...RECORD_KINDS,
    ...JOB_KINDS,
    ...MEMBERSHIP_KINDS,
];

export const KIND_FILTER_GROUPS: { title: string; kinds: TTimelineEventKind[] }[] = [
    { title: 'Records', kinds: RECORD_KINDS },
    { title: 'Jobs', kinds: JOB_KINDS },
    { title: 'Memberships', kinds: MEMBERSHIP_KINDS },
];