/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
enum JobStatus {
  QUEUED = 'Queued',
  RUNNING = 'Running',
  DONE = 'Done',
  FAILED = 'Failed',
  CANCELLED = 'Cancelled',
  DELETED = 'Deleted',
  SKIPPED = 'Skipped',
  DELIVERY_UNKNOWN = 'Delivery unknown',
}

type JobStatusMeta = {
  label: string;
  color: string;
  legendColor: string;
};

const JOB_STATUS_META: Record<string, JobStatusMeta> = {
  queued: {
    label: JobStatus.QUEUED,
    color: 'blue',
    legendColor: 'var(--mantine-color-blue-6)',
  },
  running: {
    label: JobStatus.RUNNING,
    color: 'yellow',
    legendColor: 'var(--mantine-color-yellow-6)',
  },
  done: {
    label: JobStatus.DONE,
    color: 'green',
    legendColor: 'var(--mantine-color-green-6)',
  },
  failed: {
    label: JobStatus.FAILED,
    color: 'red',
    legendColor: 'var(--mantine-color-red-6)',
  },
  cancelled: {
    label: JobStatus.CANCELLED,
    color: 'orange',
    legendColor: 'var(--mantine-color-orange-6)',
  },
  deleted: {
    label: JobStatus.DELETED,
    color: 'gray',
    legendColor: 'var(--mantine-color-gray-6)',
  },
  skipped: {
    label: JobStatus.SKIPPED,
    color: 'grape',
    legendColor: 'var(--mantine-color-grape-6)',
  },
  delivery_unknown: {
    label: JobStatus.DELIVERY_UNKNOWN,
    color: 'violet',
    legendColor: 'var(--mantine-color-violet-6)',
  },
};

export const STATUS_LEGEND: ReadonlyArray<{ label: string; color: string }> = [
  JOB_STATUS_META.queued,
  JOB_STATUS_META.running,
  JOB_STATUS_META.done,
  JOB_STATUS_META.skipped,
  JOB_STATUS_META.delivery_unknown,
  JOB_STATUS_META.failed,
  JOB_STATUS_META.deleted,
].map(({ label, legendColor }) => ({
  label,
  color: legendColor,
}));

function normalizeStatusKey(status: string): string {
  return status.trim().toLowerCase().replace(/\s+/g, '_');
}

/**
 * Returns the Mantine color associated with a specific Job Status
 */
export const getJobStatusColor = (status: string | JobStatus): string => {
  const normalizedStatus = normalizeStatusKey(status);
  return JOB_STATUS_META[normalizedStatus]?.color ?? 'gray';
};

/** Human-readable status label; unknown codes are shown as the server sent them. */
export function getJobStatusLabel(status: string): string {
  const key = normalizeStatusKey(status);
  return JOB_STATUS_META[key]?.label ?? status;
}

/**
 * Determines whether a job allows user actions (execute/delete/etc). Add to the array as needed
 * Only jobs in 'queued' or 'failed' state are considered actionable.
 *
 * @param status - Normalized job status string
 * @returns True if actions are allowed, false otherwise
 */
export function isJobActionAllowed(status: string): boolean {
  return ['queued', 'failed'].includes(normalizeStatusKey(status));
}

/** Whether this job waits for a delivery decision (C18). */
export function isDeliveryUnknownJob(status: string, statusCode?: string | null): boolean {
  const code = statusCode ?? normalizeStatusKey(status);
  return normalizeStatusKey(code) === 'delivery_unknown';
}