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
    IconAlertTriangle,
    IconCircleCheck,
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
    record_restored: { label: 'Record restored', color: 'blue', icon: IconDatabaseImport },
    record_excluded: { label: 'Record excluded', color: 'gray', icon: IconDatabaseOff },
    record_included: { label: 'Record included', color: 'blue', icon: IconDatabaseExport },
    job_planned: { label: 'Job planned', color: 'blue', icon: IconCalendarEvent },
    job_sent: { label: 'Job sent', color: 'green', icon: IconCircleCheck },
    job_failed: { label: 'Job failed', color: 'red', icon: IconAlertTriangle },
    job_skipped: { label: 'Job skipped', color: 'yellow', icon: IconBan },
    job_cancelled: { label: 'Job cancelled', color: 'gray', icon: IconBan },
    job_converted: { label: 'Job converted', color: 'blue', icon: IconRefresh },
    trigger_skipped: { label: 'Trigger skipped', color: 'yellow', icon: IconBellOff },
    group_joined: { label: 'Joined group', color: 'blue', icon: IconUsersPlus },
    group_left: { label: 'Left group', color: 'gray', icon: IconUsersMinus },
    role_added: { label: 'Role added', color: 'blue', icon: IconShield },
    role_removed: { label: 'Role removed', color: 'gray', icon: IconShieldOff },
};

export function getTimelineKindMeta(kind: TTimelineEventKind): ITimelineKindMeta {
    return KIND_META[kind];
}

/** Hidden / blinded lines reuse a neutral icon. */
export const HIDDEN_LINE_ICON = IconEyeOff;

const RECORD_KINDS: TTimelineEventKind[] = [
    'record_saved',
    'record_deleted',
    'record_restored',
    'record_excluded',
    'record_included',
];

const MEMBERSHIP_KINDS: TTimelineEventKind[] = [
    'group_joined',
    'group_left',
    'role_added',
    'role_removed',
];

export type TTimelineView = 'all' | 'forms' | 'jobs' | 'groups';

/** The views of the timeline: each asks the server for a set of kinds; "all" sends none. */
export const TIMELINE_VIEWS: { value: TTimelineView; label: string; kinds: TTimelineEventKind[] | undefined }[] = [
    { value: 'all', label: 'Everything', kinds: undefined },
    { value: 'forms', label: 'Forms and data', kinds: RECORD_KINDS },
    { value: 'jobs', label: 'Messages and tasks', kinds: ['job_planned', 'job_sent', 'job_failed', 'job_skipped', 'job_cancelled', 'job_converted', 'trigger_skipped'] },
    { value: 'groups', label: 'Groups and roles', kinds: MEMBERSHIP_KINDS },
];