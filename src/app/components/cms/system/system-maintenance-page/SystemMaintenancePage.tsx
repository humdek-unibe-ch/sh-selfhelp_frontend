/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * System Maintenance / Update page (instance-scoped).
 *
 * Shows the current instance version facts + installed-plugin compatibility,
 * lets an admin run a compatibility preflight for a target version, and request
 * an update for THIS instance. Hard rules enforced in the UI:
 *   - the browser never sends an `instance_id` (the backend derives it);
 *   - a "blocked" preflight disables the request;
 *   - a destructive DB migration requires the typed confirmation + the accepted
 *     migration-risk checkbox before the request button enables;
 *   - the request button is hidden unless the admin holds `admin.system.update`.
 * The SelfHelp Manager (not the CMS) performs the actual Docker work.
 */
'use client';

import { useState } from 'react';
import {
    Paper, Stack, Grid, Group, Title, Text, Badge, Table, TextInput, Button,
    Checkbox, Alert, Progress, Code, LoadingOverlay, Divider, List, Autocomplete,
    Timeline, Loader,
} from '@mantine/core';
import {
    IconInfoCircle, IconAlertTriangle, IconRefresh, IconShieldCheck, IconCircleCheck,
    IconClock, IconX,
} from '@tabler/icons-react';
import { PageHeader } from '../../../shared/common/PageHeader';
import { adminTableClasses as tableStyles } from '../../shared/admin-table';
import { PlatformInventoryCards } from './PlatformInventoryCards';
import { useAuth } from '../../../../../hooks/useAuth';
import {
    useSystemVersion, useSystemHealth, useSystemAdvisories, useUpdatePreflight, useUpdateStatus,
    useRequestUpdateMutation, useSystemMaintenance, useSetMaintenanceMutation, useUpdateReleases,
    useFrontendUpdateReleases, useFrontendUpdatePreflight, useRequestFrontendUpdateMutation,
    useMobilePreviewUpdateReleases, useMobilePreviewUpdatePreflight, useRequestMobilePreviewUpdateMutation,
} from '../../../../../hooks/useSystem';
import { useAuthSseConnected } from '../../../../../hooks/auth-sse-status';
import { summarizeUpdateAvailability, isComparableVersion } from '../../../../../utils/version.utils';
import type {
    TUpdatePreflightStatus, TUpdateCheckSeverity, TUpdateOperationStatus, TUpdateKind,
    TSystemHealthOverall, TSystemComponentStatus, TSystemAdvisorySeverity, IUpdateStep,
} from '../../../../../shared';

const PREFLIGHT_COLOR: Record<TUpdatePreflightStatus, string> = {
    ok: 'green',
    warning: 'yellow',
    blocked: 'red',
};

const SEVERITY_COLOR: Record<TUpdateCheckSeverity, string> = {
    info: 'blue',
    warning: 'yellow',
    error: 'red',
};

const OPERATION_COLOR: Record<TUpdateOperationStatus, string> = {
    idle: 'gray',
    requested: 'blue',
    approved: 'cyan',
    accepted: 'cyan',
    running: 'indigo',
    preflight_running: 'indigo',
    preflight_failed: 'red',
    backup_running: 'indigo',
    update_running: 'indigo',
    migration_running: 'indigo',
    health_check_running: 'indigo',
    succeeded: 'green',
    failed: 'red',
    rollback_running: 'orange',
    rolled_back: 'orange',
    rollback_failed: 'red',
    rejected: 'gray',
};

const HEALTH_OVERALL_COLOR: Record<TSystemHealthOverall, string> = {
    healthy: 'green',
    degraded: 'yellow',
    down: 'red',
};

const COMPONENT_COLOR: Record<TSystemComponentStatus, string> = {
    ok: 'green',
    configured: 'teal',
    degraded: 'yellow',
    down: 'red',
    not_configured: 'gray',
    unknown: 'gray',
};

const ADVISORY_SEVERITY_COLOR: Record<TSystemAdvisorySeverity, string> = {
    low: 'gray',
    medium: 'yellow',
    high: 'orange',
    critical: 'red',
};

/**
 * The frontend's own package version, inlined at build time (next.config.mjs).
 * Used as a self-reported fallback when the backend reports `unknown` (i.e.
 * SELFHELP_FRONTEND_VERSION is not set on the backend — typical for dev).
 */
const SELF_REPORTED_FRONTEND_VERSION = process.env.NEXT_PUBLIC_FRONTEND_VERSION ?? 'unknown';

// Statuses for which the operation is still in flight. While active the UI
// tracks it via the `system-update` SSE event; the short fallback poll only
// runs while the SSE stream is disconnected (see the page body).
const ACTIVE_STATUSES: TUpdateOperationStatus[] = [
    'requested',
    'approved',
    'accepted',
    'running',
    'preflight_running',
    'backup_running',
    'update_running',
    'migration_running',
    'health_check_running',
    'rollback_running',
];

/** Backoff for the fallback update-status poll (only while SSE is down + active). */
const UPDATE_FALLBACK_POLL_MS = 4000;

type TStepState = 'done' | 'active' | 'error' | 'pending';

/**
 * Classify a manager-written `IUpdateStep.status` (free-form string) into one
 * of four render states so the Timeline stays robust to the exact vocabulary.
 */
function stepState(status: string): TStepState {
    const s = status.toLowerCase();
    if (/(succeed|success|done|complete|ok|pass)/.test(s)) return 'done';
    if (/(fail|error|rollback|rolled_back)/.test(s)) return 'error';
    if (/(running|progress|active|start|pending_restart)/.test(s)) return 'active';
    return 'pending';
}

function stepColor(state: TStepState): string {
    switch (state) {
        case 'done':
            return 'teal';
        case 'active':
            return 'blue';
        case 'error':
            return 'red';
        case 'pending':
        default:
            return 'gray';
    }
}

function StepBullet({ state }: { state: TStepState }) {
    if (state === 'active') return <Loader size={12} color="blue" />;
    if (state === 'error') return <IconX size={12} />;
    if (state === 'done') return <IconCircleCheck size={12} />;
    return <IconClock size={12} />;
}

/**
 * Step-tracked progress for the active update operation — the CMS analogue of
 * the manager install checklist. Driven by the SSE-refreshed `steps` array; the
 * `active` bullet is the last non-pending step.
 */
function UpdateStepsTimeline({ steps }: { steps: IUpdateStep[] }) {
    const states = steps.map((s) => stepState(s.status));
    let activeIndex = -1;
    states.forEach((st, i) => {
        if (st !== 'pending') activeIndex = i;
    });

    return (
        <Timeline active={activeIndex} bulletSize={18} lineWidth={2}>
            {steps.map((step, i) => {
                const state = states[i] ?? 'pending';
                return (
                    <Timeline.Item
                        key={step.name}
                        color={stepColor(state)}
                        bullet={<StepBullet state={state} />}
                        title={<Text size="sm">{step.name}</Text>}
                    >
                        <Text size="xs" c="dimmed">
                            {step.status}
                            {step.detail ? `: ${step.detail}` : ''}
                        </Text>
                    </Timeline.Item>
                );
            })}
        </Timeline>
    );
}

/**
 * What a core / frontend update is going to do, mirrored from the SelfHelp
 * Manager's own operation checklist so the operator sees the SAME plan on both
 * sides. Shown in advance and ticked live (below) while the manager works.
 */
const CORE_UPDATE_PLAN: { id: string; label: string }[] = [
    { id: 'plan', label: 'Resolve & plan update' },
    { id: 'backup', label: 'Pre-update backup' },
    { id: 'pull', label: 'Pull verified images' },
    { id: 'recreate', label: 'Recreate containers' },
    { id: 'migrate', label: 'Run database migrations' },
    { id: 'health', label: 'Health check' },
];

const FRONTEND_UPDATE_PLAN: { id: string; label: string }[] = [
    { id: 'plan', label: 'Resolve & plan frontend update' },
    { id: 'pull', label: 'Pull verified frontend image' },
    { id: 'recreate', label: 'Recreate frontend container' },
    { id: 'health', label: 'Health check' },
];

const MOBILE_PREVIEW_UPDATE_PLAN: { id: string; label: string }[] = [
    { id: 'plan', label: 'Resolve & plan mobile-preview update' },
    { id: 'pull', label: 'Pull verified mobile-preview image' },
    { id: 'recreate', label: 'Recreate mobile-preview container' },
    { id: 'health', label: 'Health check' },
];

const PLAN_ERROR_STATUSES = new Set<TUpdateOperationStatus>([
    'failed', 'preflight_failed', 'rejected', 'rolled_back', 'rollback_failed',
]);

/** Maps the coarse lifecycle status onto the plan-step id it corresponds to. */
function statusPlanStepId(status: TUpdateOperationStatus): string {
    switch (status) {
        // Requested but not yet claimed: show the whole plan as "waiting" so the
        // operator knows what's coming without implying the manager has started.
        case 'requested':
        case 'approved':
            return '__pending__';
        case 'accepted':
        case 'preflight_running':
        case 'preflight_failed':
            return 'plan';
        case 'backup_running':
            return 'backup';
        case 'running':
        case 'update_running':
            return 'pull';
        case 'migration_running':
            return 'migrate';
        case 'health_check_running':
        case 'rollback_running':
        case 'rolled_back':
        case 'rollback_failed':
            return 'health';
        case 'succeeded':
            return '__done__';
        default:
            return 'plan';
    }
}

function planStepState(index: number, activeIndex: number, status: TUpdateOperationStatus): TStepState {
    if (status === 'succeeded') return 'done';
    if (PLAN_ERROR_STATUSES.has(status)) {
        if (index < activeIndex) return 'done';
        return index === activeIndex ? 'error' : 'pending';
    }
    if (index < activeIndex) return 'done';
    return index === activeIndex ? 'active' : 'pending';
}

/**
 * Planned-steps checklist for an in-flight update, shown BEFORE the SelfHelp
 * Manager writes back its detailed per-step report. It lets the operator know
 * what is about to happen and watch it advance live (driven by the SSE-refreshed
 * lifecycle status) — instead of only seeing the steps appear once it's over.
 */
function PlannedUpdateTimeline({ kind, status }: { kind: TUpdateKind; status: TUpdateOperationStatus }) {
    const plan =
        kind === 'frontend'
            ? FRONTEND_UPDATE_PLAN
            : kind === 'mobile-preview'
              ? MOBILE_PREVIEW_UPDATE_PLAN
              : CORE_UPDATE_PLAN;
    const phaseId = statusPlanStepId(status);
    const activeIndex =
        phaseId === '__done__'
            ? plan.length
            : phaseId === '__pending__'
              ? -1
              : Math.max(0, plan.findIndex((s) => s.id === phaseId));

    return (
        <Timeline active={activeIndex} bulletSize={18} lineWidth={2}>
            {plan.map((step, i) => {
                const state = planStepState(i, activeIndex, status);
                return (
                    <Timeline.Item
                        key={step.id}
                        color={stepColor(state)}
                        bullet={<StepBullet state={state} />}
                        title={<Text size="sm">{step.label}</Text>}
                    >
                        <Text size="xs" c="dimmed">
                            {state === 'done'
                                ? 'done'
                                : state === 'active'
                                  ? 'in progress…'
                                  : state === 'error'
                                    ? 'failed'
                                    : 'waiting'}
                        </Text>
                    </Timeline.Item>
                );
            })}
        </Timeline>
    );
}

export function SystemMaintenancePage() {
    const { permissionChecker } = useAuth();
    const canUpdate = permissionChecker?.canUpdateSystem() ?? false;
    const canManageMaintenance = permissionChecker?.canManageMaintenance() ?? false;

    const [targetInput, setTargetInput] = useState('');
    const [checkedTarget, setCheckedTarget] = useState<string | null>(null);
    const [acceptedRisk, setAcceptedRisk] = useState(false);
    const [typedConfirmation, setTypedConfirmation] = useState('');
    const [maintMessage, setMaintMessage] = useState('');
    const [frontendTargetInput, setFrontendTargetInput] = useState('');
    const [frontendCheckedTarget, setFrontendCheckedTarget] = useState<string | null>(null);
    const [mobilePreviewTargetInput, setMobilePreviewTargetInput] = useState('');
    const [mobilePreviewCheckedTarget, setMobilePreviewCheckedTarget] = useState<string | null>(null);

    // SSE drives freshness: the `system-update` event invalidates health too
    // (terminal states flip component status), so no background health poll.
    const sseConnected = useAuthSseConnected();
    const version = useSystemVersion();
    const health = useSystemHealth(true);
    const advisories = useSystemAdvisories();
    const maintenance = useSystemMaintenance();
    const setMaintenance = useSetMaintenanceMutation();
    const preflight = useUpdatePreflight(checkedTarget);
    const requestUpdate = useRequestUpdateMutation();
    const releases = useUpdateReleases();
    const frontendReleases = useFrontendUpdateReleases();
    const frontendPreflight = useFrontendUpdatePreflight(frontendCheckedTarget);
    const requestFrontendUpdate = useRequestFrontendUpdateMutation();
    const mobilePreviewReleases = useMobilePreviewUpdateReleases();
    const mobilePreviewPreflight = useMobilePreviewUpdatePreflight(mobilePreviewCheckedTarget);
    const requestMobilePreviewUpdate = useRequestMobilePreviewUpdateMutation();

    const versionData = version.data;
    const healthData = health.data;
    const advisoriesData = advisories.data;
    const maintenanceData = maintenance.data;
    const preflightData = preflight.data;
    const releasesData = releases.data;
    const frontendReleasesData = frontendReleases.data;
    const frontendPreflightData = frontendPreflight.data;
    const mobilePreviewReleasesData = mobilePreviewReleases.data;
    const mobilePreviewPreflightData = mobilePreviewPreflight.data;

    // Registry-published core versions for the picker (newest first), excluding
    // the version this instance already runs. Blocked releases stay listed —
    // the preflight is what surfaces and enforces the block.
    const releaseOptions = (releasesData?.releases ?? [])
        .filter((r) => r.version !== releasesData?.current_version)
        .map((r) => r.version);

    // Registry-published frontend versions for the frontend-only picker (newest
    // first), excluding the frontend version this instance already runs.
    const frontendReleaseOptions = (frontendReleasesData?.releases ?? [])
        .filter((r) => r.version !== frontendReleasesData?.current_version)
        .map((r) => r.version);

    // Registry-published mobile-preview versions for the mobile-preview picker
    // (newest first), excluding the preview version this instance already runs.
    const mobilePreviewReleaseOptions = (mobilePreviewReleasesData?.releases ?? [])
        .filter((r) => r.version !== mobilePreviewReleasesData?.current_version)
        .map((r) => r.version);

    // "Is an update available, and what is the newest version we could move to?"
    // Derived from the SAME registry release lists that feed the pickers, so the
    // banner and the picker can never disagree. The backend's reported
    // current_version is authoritative for the comparison; the frontend falls
    // back to its build-time self-report when the backend has none.
    const coreCurrentVersion = releasesData?.current_version ?? versionData?.selfhelp_version ?? '';
    const coreUpdate = summarizeUpdateAvailability(coreCurrentVersion, releasesData?.releases ?? []);
    const frontendCurrentVersion = isComparableVersion(frontendReleasesData?.current_version)
        ? (frontendReleasesData?.current_version ?? '')
        : SELF_REPORTED_FRONTEND_VERSION;
    const frontendUpdate = summarizeUpdateAvailability(frontendCurrentVersion, frontendReleasesData?.releases ?? []);
    // The optional mobile preview may not be provisioned yet (`unknown` /
    // `not_installed`): then it is an INSTALL (the newest published preview),
    // not an update. `summarizeUpdateAvailability` returns the newest published
    // `latestVersion` regardless, and `updateAvailable` only when a real current
    // version is strictly older — so we derive the install case separately.
    const mobilePreviewRawCurrent = mobilePreviewReleasesData?.current_version ?? versionData?.mobile_preview_version ?? '';
    const mobilePreviewInstalled = isComparableVersion(mobilePreviewRawCurrent);
    const mobilePreviewCurrentVersion = mobilePreviewInstalled ? mobilePreviewRawCurrent : '';
    const mobilePreviewUpdate = summarizeUpdateAvailability(mobilePreviewCurrentVersion, mobilePreviewReleasesData?.releases ?? []);
    // "Can install/enable" = not provisioned yet but a compatible release exists.
    const mobilePreviewInstallAvailable = !mobilePreviewInstalled && mobilePreviewUpdate.latestVersion !== null;
    const anyUpdateAvailable =
        coreUpdate.updateAvailable || frontendUpdate.updateAvailable || mobilePreviewUpdate.updateAvailable || mobilePreviewInstallAvailable;
    const registryChecked =
        (releasesData?.available ?? false) || (frontendReleasesData?.available ?? false) || (mobilePreviewReleasesData?.available ?? false);
    // SSE-driven status: the `system-update` event (emitted on every CMS
    // request + manager write-back) invalidates this query, so there is no
    // time-based poll. A short fallback poll runs ONLY while the SSE stream is
    // disconnected AND an operation is in flight, and stops on reconnect.
    const status = useUpdateStatus(true, false);
    const statusData = status.data;
    const isActive = !!statusData && statusData.operation_id !== '' && ACTIVE_STATUSES.includes(statusData.status);
    const liveStatus = useUpdateStatus(isActive, isActive && !sseConnected ? UPDATE_FALLBACK_POLL_MS : false);
    const currentStatus = liveStatus.data ?? statusData;

    // While an update operation (core OR frontend) is in flight, lock BOTH
    // request paths. Otherwise an operator could fire a second, conflicting
    // update — e.g. a frontend swap mid core update — and corrupt the instance.
    // The buttons re-enable once the operation reaches a terminal state.
    const canRequestFrontend =
        canUpdate &&
        !!frontendPreflightData &&
        frontendPreflightData.status !== 'blocked' &&
        !requestFrontendUpdate.isPending &&
        !isActive;

    const canRequestMobilePreview =
        canUpdate &&
        !!mobilePreviewPreflightData &&
        mobilePreviewPreflightData.status !== 'blocked' &&
        !requestMobilePreviewUpdate.isPending &&
        !isActive;

    const destructive = preflightData?.database.destructive ?? false;
    const confirmationOk = !destructive || (acceptedRisk && typedConfirmation.trim() === checkedTarget);
    const canRequest =
        canUpdate &&
        !!preflightData &&
        preflightData.status !== 'blocked' &&
        confirmationOk &&
        !requestUpdate.isPending &&
        !isActive;

    function handleCheck() {
        const next = targetInput.trim();
        if (next === '') return;
        setAcceptedRisk(false);
        setTypedConfirmation('');
        setCheckedTarget(next);
    }

    // Prefill the picker with the newest installable version and run its
    // compatibility preflight, so "Update available → X" is one click away from
    // the actual (still preflight-gated) request below.
    function handleUseLatestCore() {
        if (!coreUpdate.latestVersion) return;
        setTargetInput(coreUpdate.latestVersion);
        setAcceptedRisk(false);
        setTypedConfirmation('');
        setCheckedTarget(coreUpdate.latestVersion);
    }

    function handleUseLatestFrontend() {
        if (!frontendUpdate.latestVersion) return;
        setFrontendTargetInput(frontendUpdate.latestVersion);
        setFrontendCheckedTarget(frontendUpdate.latestVersion);
    }

    function handleUseLatestMobilePreview() {
        if (!mobilePreviewUpdate.latestVersion) return;
        setMobilePreviewTargetInput(mobilePreviewUpdate.latestVersion);
        setMobilePreviewCheckedTarget(mobilePreviewUpdate.latestVersion);
    }

    function handleToggleMaintenance() {
        if (!maintenanceData) return;
        const next = !maintenanceData.enabled;
        setMaintenance.mutate({
            enabled: next,
            message: next && maintMessage.trim() !== '' ? maintMessage.trim() : undefined,
        });
    }

    function handleRequest() {
        if (!preflightData || !checkedTarget) return;
        requestUpdate.mutate({
            target_version: checkedTarget,
            preflight_id: preflightData.preflight_id,
            accepted_migration_risk: acceptedRisk,
            typed_confirmation: typedConfirmation.trim() === '' ? undefined : typedConfirmation.trim(),
        });
    }

    function handleCheckFrontend() {
        const next = frontendTargetInput.trim();
        if (next === '') return;
        setFrontendCheckedTarget(next);
    }

    function handleRequestFrontend() {
        if (!frontendPreflightData || !frontendCheckedTarget) return;
        requestFrontendUpdate.mutate({
            target_version: frontendCheckedTarget,
            preflight_id: frontendPreflightData.preflight_id,
        });
    }

    function handleCheckMobilePreview() {
        const next = mobilePreviewTargetInput.trim();
        if (next === '') return;
        setMobilePreviewCheckedTarget(next);
    }

    function handleRequestMobilePreview() {
        if (!mobilePreviewPreflightData || !mobilePreviewCheckedTarget) return;
        requestMobilePreviewUpdate.mutate({
            target_version: mobilePreviewCheckedTarget,
            preflight_id: mobilePreviewPreflightData.preflight_id,
        });
    }

    return (
        <Paper p="md" radius="md" pos="relative">
            <LoadingOverlay visible={version.isLoading} />
            <Stack gap="md">
                <PageHeader
                    title="System Maintenance"
                    subtitle="View this instance's version and request connected, signed updates. The SelfHelp Manager performs the Docker work; the CMS only records the request for THIS instance."
                />

                {version.isError && (
                    <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light" title="Failed to load version">
                        Could not load the instance version summary. Try refreshing the page.
                    </Alert>
                )}

                <Grid>
                    {/* Version summary */}
                    <Grid.Col span={{ base: 12, md: 6 }}>
                        <Paper p="md" radius="md" withBorder>
                            <Group justify="space-between" mb="sm">
                                <Title order={4}>Current instance</Title>
                                <Group gap="xs">
                                    {versionData?.maintenance_mode && <Badge color="orange" variant="light">Maintenance</Badge>}
                                    {versionData?.safe_mode && <Badge color="red" variant="light">Safe mode</Badge>}
                                </Group>
                            </Group>
                            {versionData && (
                                <Table withRowBorders={false} verticalSpacing="xs">
                                    <Table.Tbody>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">SelfHelp version</Text></Table.Td>
                                            <Table.Td><Code>{versionData.selfhelp_version}</Code></Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Backend</Text></Table.Td>
                                            <Table.Td><Code>{versionData.backend_version}</Code></Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Frontend</Text></Table.Td>
                                            <Table.Td>
                                                {versionData.frontend_version === 'unknown' ? (
                                                    <Group gap="xs">
                                                        <Code>{SELF_REPORTED_FRONTEND_VERSION}</Code>
                                                        <Text size="xs" c="dimmed">
                                                            self-reported — the backend has no SELFHELP_FRONTEND_VERSION set
                                                        </Text>
                                                    </Group>
                                                ) : (
                                                    <Code>{versionData.frontend_version}</Code>
                                                )}
                                            </Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Mobile preview</Text></Table.Td>
                                            <Table.Td>
                                                {isComparableVersion(versionData.mobile_preview_version) ? (
                                                    <Code>{versionData.mobile_preview_version}</Code>
                                                ) : (
                                                    <Group gap="xs">
                                                        <Badge color="gray" variant="light">Not installed</Badge>
                                                        <Text size="xs" c="dimmed">
                                                            optional — enable it in &quot;Update / enable mobile preview&quot; below
                                                        </Text>
                                                    </Group>
                                                )}
                                            </Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Plugin API</Text></Table.Td>
                                            <Table.Td><Code>{versionData.plugin_api_version}</Code></Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">DB migration</Text></Table.Td>
                                            <Table.Td><Code>{versionData.database_migration_version}</Code></Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Instance</Text></Table.Td>
                                            <Table.Td><Code>{versionData.instance_id}</Code></Table.Td>
                                        </Table.Tr>
                                        <Table.Tr>
                                            <Table.Td><Text size="sm" c="dimmed">Deployment</Text></Table.Td>
                                            <Table.Td>
                                                {versionData.deployment === 'docker' ? (
                                                    <Badge color="blue" variant="light">Docker image</Badge>
                                                ) : (
                                                    <Group gap="xs">
                                                        <Badge color="grape" variant="light">Source checkout</Badge>
                                                        <Text size="xs" c="dimmed">dev / composer setup — not a managed install</Text>
                                                    </Group>
                                                )}
                                            </Table.Td>
                                        </Table.Tr>
                                    </Table.Tbody>
                                </Table>
                            )}
                        </Paper>
                    </Grid.Col>

                    {/* Installed plugin compatibility */}
                    <Grid.Col span={{ base: 12, md: 6 }}>
                        <Paper p="md" radius="md" withBorder>
                            <Title order={4} mb="sm">Installed plugins</Title>
                            {versionData && versionData.installed_plugins.length === 0 && (
                                <Text size="sm" c="dimmed">No plugins installed.</Text>
                            )}
                            {versionData && versionData.installed_plugins.length > 0 && (
                                <Table verticalSpacing="xs">
                                    <Table.Thead>
                                        <Table.Tr>
                                            <Table.Th className={tableStyles.tableHeader}>Plugin</Table.Th>
                                            <Table.Th className={tableStyles.tableHeader}>Version</Table.Th>
                                            <Table.Th className={tableStyles.tableHeader}>Compatible</Table.Th>
                                        </Table.Tr>
                                    </Table.Thead>
                                    <Table.Tbody>
                                        {versionData.installed_plugins.map((p) => (
                                            <Table.Tr key={p.id}>
                                                <Table.Td className={tableStyles.tableCell}><Text size="sm">{p.id}</Text></Table.Td>
                                                <Table.Td className={tableStyles.tableCell}><Code>{p.version}</Code></Table.Td>
                                                <Table.Td className={tableStyles.tableCell}>
                                                    <Badge color={p.compatible ? 'green' : 'red'} variant="light">
                                                        {p.compatible ? 'Yes' : 'No'}
                                                    </Badge>
                                                </Table.Td>
                                            </Table.Tr>
                                        ))}
                                    </Table.Tbody>
                                </Table>
                            )}
                        </Paper>
                    </Grid.Col>
                </Grid>

                {/* Everything the platform runs on, with exact versions: the
                    backend's frameworks and libraries plus the website's own
                    generated library list. */}
                <PlatformInventoryCards frameworks={versionData?.frameworks} libraries={versionData?.libraries} />

                {/* Update availability — at a glance: is a newer signed release
                    published, and what is the newest version this instance could
                    move to. Read-only summary derived from the same registry lists
                    that feed the pickers below; the actual request still runs
                    through the preflight-gated forms. */}
                <Paper p="md" radius="md" withBorder pos="relative" data-testid="update-availability">
                    <LoadingOverlay visible={releases.isLoading || frontendReleases.isLoading || mobilePreviewReleases.isLoading} />
                    <Group justify="space-between" mb="sm">
                        <Title order={4}>Updates</Title>
                        {anyUpdateAvailable ? (
                            <Badge color="blue" variant="filled">Update available</Badge>
                        ) : registryChecked ? (
                            <Badge color="green" variant="light">Up to date</Badge>
                        ) : (
                            <Badge color="gray" variant="light">Could not check</Badge>
                        )}
                    </Group>

                    {!registryChecked && (
                        <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light" mb="sm">
                            The official registry could not be reached, so the newest available version could not be
                            determined. You can still request a specific version manually below.
                        </Alert>
                    )}

                    <Stack gap="xs">
                        {/* Core */}
                        <Group justify="space-between" wrap="wrap" gap="xs">
                            <div>
                                <Text size="sm" fw={600}>SelfHelp core</Text>
                                <Text size="xs" c="dimmed">
                                    current <Code>{isComparableVersion(coreCurrentVersion) ? coreCurrentVersion : '—'}</Code>
                                    {' · '}latest{' '}
                                    {coreUpdate.latestVersion ? <Code>{coreUpdate.latestVersion}</Code> : 'unknown'}
                                </Text>
                            </div>
                            {coreUpdate.updateAvailable ? (
                                <Group gap="xs">
                                    <Badge color="blue" variant="light">New: {coreUpdate.latestVersion}</Badge>
                                    {canUpdate && (
                                        <Button
                                            size="xs"
                                            variant="light"
                                            leftSection={<IconRefresh size={14} />}
                                            onClick={handleUseLatestCore}
                                            disabled={isActive}
                                        >
                                            Use latest
                                        </Button>
                                    )}
                                </Group>
                            ) : releasesData?.available ? (
                                <Badge color="green" variant="light" leftSection={<IconCircleCheck size={12} />}>
                                    Up to date
                                </Badge>
                            ) : (
                                <Badge color="gray" variant="light">Unknown</Badge>
                            )}
                        </Group>

                        <Divider />

                        {/* Frontend (ships independently of the core) */}
                        <Group justify="space-between" wrap="wrap" gap="xs">
                            <div>
                                <Text size="sm" fw={600}>Frontend</Text>
                                <Text size="xs" c="dimmed">
                                    current <Code>{isComparableVersion(frontendCurrentVersion) ? frontendCurrentVersion : '—'}</Code>
                                    {' · '}latest{' '}
                                    {frontendUpdate.latestVersion ? <Code>{frontendUpdate.latestVersion}</Code> : 'unknown'}
                                </Text>
                            </div>
                            {frontendUpdate.updateAvailable ? (
                                <Group gap="xs">
                                    <Badge color="blue" variant="light">New: {frontendUpdate.latestVersion}</Badge>
                                    {canUpdate && (
                                        <Button
                                            size="xs"
                                            variant="light"
                                            leftSection={<IconRefresh size={14} />}
                                            onClick={handleUseLatestFrontend}
                                            disabled={isActive}
                                        >
                                            Use latest
                                        </Button>
                                    )}
                                </Group>
                            ) : frontendReleasesData?.available ? (
                                <Badge color="green" variant="light" leftSection={<IconCircleCheck size={12} />}>
                                    Up to date
                                </Badge>
                            ) : (
                                <Badge color="gray" variant="light">Unknown</Badge>
                            )}
                        </Group>

                        <Divider />

                        {/* Mobile preview (optional web image; may not be provisioned) */}
                        <Group justify="space-between" wrap="wrap" gap="xs">
                            <div>
                                <Text size="sm" fw={600}>Mobile preview</Text>
                                <Text size="xs" c="dimmed">
                                    current{' '}
                                    {mobilePreviewInstalled ? <Code>{mobilePreviewCurrentVersion}</Code> : 'not installed'}
                                    {' · '}latest{' '}
                                    {mobilePreviewUpdate.latestVersion ? <Code>{mobilePreviewUpdate.latestVersion}</Code> : 'unknown'}
                                </Text>
                            </div>
                            {mobilePreviewInstallAvailable ? (
                                <Group gap="xs">
                                    <Badge color="grape" variant="light">Install: {mobilePreviewUpdate.latestVersion}</Badge>
                                    {canUpdate && (
                                        <Button
                                            size="xs"
                                            variant="light"
                                            leftSection={<IconRefresh size={14} />}
                                            onClick={handleUseLatestMobilePreview}
                                            disabled={isActive}
                                        >
                                            Install
                                        </Button>
                                    )}
                                </Group>
                            ) : mobilePreviewUpdate.updateAvailable ? (
                                <Group gap="xs">
                                    <Badge color="blue" variant="light">New: {mobilePreviewUpdate.latestVersion}</Badge>
                                    {canUpdate && (
                                        <Button
                                            size="xs"
                                            variant="light"
                                            leftSection={<IconRefresh size={14} />}
                                            onClick={handleUseLatestMobilePreview}
                                            disabled={isActive}
                                        >
                                            Use latest
                                        </Button>
                                    )}
                                </Group>
                            ) : mobilePreviewReleasesData?.available ? (
                                <Badge color="green" variant="light" leftSection={<IconCircleCheck size={12} />}>
                                    {mobilePreviewInstalled ? 'Up to date' : 'None published'}
                                </Badge>
                            ) : (
                                <Badge color="gray" variant="light">Unknown</Badge>
                            )}
                        </Group>
                    </Stack>
                </Paper>

                {/* Aggregated health / status */}
                <Paper p="md" radius="md" withBorder pos="relative">
                    <LoadingOverlay visible={health.isLoading} />
                    <Group justify="space-between" mb="sm">
                        <Title order={4}>System health</Title>
                        {healthData && (
                            <Badge color={HEALTH_OVERALL_COLOR[healthData.overall]} variant="filled">
                                {healthData.overall.toUpperCase()}
                            </Badge>
                        )}
                    </Group>
                    {health.isError && (
                        <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                            Could not load system health. Try refreshing the page.
                        </Alert>
                    )}
                    {healthData && (
                        // Scrolls inside its card on a narrow screen instead of widening the page.
                        <Table.ScrollContainer minWidth={440}>
                            <Table verticalSpacing="xs">
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th className={tableStyles.tableHeader}>Component</Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>Status</Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>Detail</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {healthData.components.map((c) => (
                                    <Table.Tr key={c.name}>
                                        <Table.Td className={tableStyles.tableCell}><Text size="sm" tt="capitalize">{c.name.replace(/_/g, ' ')}</Text></Table.Td>
                                        <Table.Td className={tableStyles.tableCell}>
                                            <Badge color={COMPONENT_COLOR[c.status]} variant="light">{c.status}</Badge>
                                        </Table.Td>
                                        <Table.Td className={tableStyles.tableCell}><Text size="sm" c="dimmed">{c.detail}</Text></Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                            </Table>
                        </Table.ScrollContainer>
                    )}
                    {healthData && (
                        <Text size="xs" c="dimmed" mt="xs">
                            Checked at {new Date(healthData.checked_at).toLocaleString()}.
                        </Text>
                    )}
                </Paper>

                {/* Security advisories (registry feed, filtered to installed components) */}
                <Paper p="md" radius="md" withBorder pos="relative">
                    <LoadingOverlay visible={advisories.isLoading} />
                    <Group justify="space-between" mb="sm">
                        <Title order={4}>Security advisories</Title>
                        {advisoriesData && (
                            advisoriesData.advisories.length > 0 ? (
                                <Badge color="red" variant="filled">
                                    {advisoriesData.advisories.length} affecting this instance
                                </Badge>
                            ) : advisoriesData.available ? (
                                <Badge color="green" variant="light">None</Badge>
                            ) : (
                                <Badge color="gray" variant="light">Could not check</Badge>
                            )
                        )}
                    </Group>
                    {advisories.isError && (
                        <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                            Could not load security advisories. Try refreshing the page.
                        </Alert>
                    )}
                    {advisoriesData && !advisoriesData.available && (
                        <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light">
                            The official registry could not be reached, so advisories could not be checked. This does
                            not block the instance; try again when connectivity is restored.
                        </Alert>
                    )}
                    {advisoriesData && advisoriesData.available && advisoriesData.advisories.length === 0 && (
                        <Alert icon={<IconShieldCheck size={16} />} color="green" variant="light">
                            No known security advisories affect the components installed on this instance.
                        </Alert>
                    )}
                    {advisoriesData && advisoriesData.advisories.length > 0 && (
                        <Stack gap="sm">
                            {advisoriesData.advisories.map((advisory) => (
                                <Alert
                                    key={advisory.id}
                                    icon={<IconAlertTriangle size={16} />}
                                    color={ADVISORY_SEVERITY_COLOR[advisory.severity]}
                                    variant="light"
                                    title={
                                        <Group gap="xs">
                                            <Badge color={ADVISORY_SEVERITY_COLOR[advisory.severity]} variant="filled" size="sm">
                                                {advisory.severity}
                                            </Badge>
                                            <Text fw={600} size="sm">{advisory.id}</Text>
                                            {advisory.blocked && <Badge color="red" variant="light" size="sm">Blocks updates</Badge>}
                                        </Group>
                                    }
                                >
                                    <Stack gap={4}>
                                        <Text size="sm">{advisory.recommended_action}</Text>
                                        <Text size="xs" c="dimmed">
                                            Affects: {advisory.affected.map((a) => `${a.kind} ${a.id} @ ${a.installed_version}`).join(', ')}
                                        </Text>
                                        {advisory.fixed_versions.length > 0 && (
                                            <Text size="xs" c="dimmed">
                                                Fixed in: <Code>{advisory.fixed_versions.join(', ')}</Code>
                                            </Text>
                                        )}
                                        {advisory.details_url && (
                                            <Text size="xs">
                                                <a href={advisory.details_url} target="_blank" rel="noopener noreferrer">Advisory details</a>
                                            </Text>
                                        )}
                                    </Stack>
                                </Alert>
                            ))}
                        </Stack>
                    )}
                </Paper>

                {/* Maintenance + safe mode */}
                <Paper p="md" radius="md" withBorder pos="relative">
                    <LoadingOverlay visible={maintenance.isLoading} />
                    <Group justify="space-between" mb="sm">
                        <Title order={4}>Maintenance mode</Title>
                        {maintenanceData && (
                            <Badge color={maintenanceData.enabled ? 'orange' : 'green'} variant="light">
                                {maintenanceData.enabled ? 'ON' : 'OFF'}
                            </Badge>
                        )}
                    </Group>
                    {maintenance.isError && (
                        <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                            Could not load the maintenance state. Try refreshing the page.
                        </Alert>
                    )}
                    {maintenanceData && (
                        <Stack gap="sm">
                            <Text size="sm" c="dimmed">
                                When enabled, the instance is flagged as under maintenance and the state is surfaced
                                in health/status. The SelfHelp Manager and admin work can still proceed.
                            </Text>

                            {maintenanceData.forced_by_env && (
                                <Alert icon={<IconAlertTriangle size={16} />} color="yellow" variant="light" title="Enforced by server configuration">
                                    Maintenance is enforced by <Code>SELFHELP_MAINTENANCE_MODE</Code> and cannot be
                                    changed from the CMS. Clear it in the instance environment.
                                </Alert>
                            )}

                            {maintenanceData.enabled && maintenanceData.message && (
                                <Text size="sm">Note: {maintenanceData.message}</Text>
                            )}
                            {maintenanceData.enabled && maintenanceData.since && (
                                <Text size="xs" c="dimmed">
                                    Since {new Date(maintenanceData.since).toLocaleString()}
                                    {maintenanceData.updated_by ? ` (${maintenanceData.updated_by})` : ''}.
                                </Text>
                            )}

                            {maintenanceData.safe_mode && (
                                <Alert icon={<IconShieldCheck size={16} />} color="red" variant="light" title="Safe mode is active">
                                    Plugins are disabled (safe mode). This is toggled by the operator via the instance
                                    environment (<Code>SELFHELP_DISABLE_PLUGINS</Code>) or the canonical
                                    {' '}<Code>selfhelp:safe-mode</Code> CLI — not from the CMS.
                                </Alert>
                            )}

                            {canManageMaintenance ? (
                                <>
                                    {!maintenanceData.enabled && !maintenanceData.forced_by_env && (
                                        <TextInput
                                            label="Operator note (optional)"
                                            placeholder="e.g. Upgrading to 8.1.0; back at 14:00 UTC"
                                            value={maintMessage}
                                            onChange={(e) => setMaintMessage(e.currentTarget.value)}
                                        />
                                    )}
                                    <Group justify="flex-end">
                                        <Button
                                            color={maintenanceData.enabled ? 'green' : 'orange'}
                                            variant={maintenanceData.enabled ? 'light' : 'filled'}
                                            loading={setMaintenance.isPending}
                                            disabled={maintenanceData.forced_by_env}
                                            onClick={handleToggleMaintenance}
                                        >
                                            {maintenanceData.enabled ? 'Disable maintenance' : 'Enable maintenance'}
                                        </Button>
                                    </Group>
                                </>
                            ) : (
                                <Alert icon={<IconShieldCheck size={16} />} color="gray" variant="light">
                                    You need the <Code>admin.system.maintenance</Code> permission to change maintenance mode.
                                </Alert>
                            )}
                        </Stack>
                    )}
                </Paper>

                {/* Operations & support guidance (Manager-performed; the CMS never
                    runs Docker/backups itself, so this surfaces the exact steps). */}
                <Paper p="md" radius="md" withBorder>
                    <Title order={4} mb="sm">Backups &amp; support</Title>
                    <Stack gap="sm">
                        <Text size="sm" c="dimmed">
                            Backups and support bundles are produced by the SelfHelp Manager on the server,
                            not from the CMS. Run these from the server host (the operator console):
                        </Text>
                        <List size="sm" spacing="xs">
                            <List.Item>
                                <Text size="sm">
                                    Create a backup before risky changes:{' '}
                                    <Code>sh-manager instance backup {versionData?.instance_id ?? '<instance-id>'}</Code>.
                                    Backups are stored under the instance&apos;s <Code>backups/</Code> directory and
                                    preserve DB, uploads, plugin artifacts, and secrets.
                                </Text>
                            </List.Item>
                            <List.Item>
                                <Text size="sm">
                                    Collect a redacted support bundle (no secrets):{' '}
                                    <Code>sh-manager instance support-bundle {versionData?.instance_id ?? '<instance-id>'}</Code>.
                                </Text>
                            </List.Item>
                            <List.Item>
                                <Text size="sm">
                                    Security advisories from the official registry are evaluated automatically during a
                                    <strong> Check compatibility</strong> preflight below and appear as
                                    {' '}<Badge component="span" size="xs" color="red" variant="light">error</Badge> checks when a blocking
                                    advisory affects the target version.
                                </Text>
                            </List.Item>
                        </List>
                        <Text size="xs" c="dimmed">
                            Using the wrapper? Replace <Code>sh-manager</Code> with <Code>./shm.ps1</Code> (Windows) or{' '}
                            <Code>./shm.sh</Code> (Linux/macOS) in the commands above.
                        </Text>
                    </Stack>
                </Paper>

                {/* Active operation status */}
                {currentStatus && currentStatus.operation_id !== '' && (
                    <Paper p="md" radius="md" withBorder>
                        <Group justify="space-between" mb="xs">
                            <Title order={4}>Update operation</Title>
                            <Badge color={OPERATION_COLOR[currentStatus.status]} variant="light">
                                {currentStatus.status}
                            </Badge>
                        </Group>
                        <Text size="sm" c="dimmed" mb="xs">
                            Operation <Code>{currentStatus.operation_id}</Code> → <Code>{currentStatus.target_version}</Code>
                        </Text>
                        <Progress value={currentStatus.progress_percent} mb="sm" />
                        {currentStatus.status === 'requested' && currentStatus.manager?.requested_stale && (
                            <Alert
                                icon={<IconAlertTriangle size={16} />}
                                color="orange"
                                variant="light"
                                mb="sm"
                                title="The SelfHelp Manager has not picked this up"
                            >
                                <Stack gap={4}>
                                    <Text size="sm">
                                        This request has been waiting longer than expected — verify the SelfHelp Manager
                                        is running on the server host
                                        {currentStatus.manager.configured
                                            ? currentStatus.manager.last_seen_at
                                                ? ` (manager last seen ${new Date(currentStatus.manager.last_seen_at).toLocaleString()})`
                                                : ' (no manager has ever polled this instance)'
                                            : ''}.
                                    </Text>
                                    {!currentStatus.manager.configured && (
                                        <Text size="sm">
                                            This instance has no manager token (<Code>SELFHELP_MANAGER_TOKEN</Code> is empty), so
                                            the manager loop is disabled. Re-run{' '}
                                            <Code>sh-manager instance update {currentStatus.instance_id}</Code> on the server to
                                            backfill it.
                                        </Text>
                                    )}
                                    <Text size="sm">
                                        The persistent manager web console drains operations automatically. For headless
                                        setups run{' '}
                                        <Code>sh-manager instance process-operations {currentStatus.instance_id}</Code> on the
                                        server (or schedule it with <Code>--watch</Code>).
                                    </Text>
                                    <Text size="xs" c="dimmed">
                                        Using the wrapper? Replace <Code>sh-manager</Code> with <Code>./shm.ps1</Code> (Windows)
                                        or <Code>./shm.sh</Code> (Linux/macOS).
                                    </Text>
                                </Stack>
                            </Alert>
                        )}
                        {currentStatus.message && <Text size="sm" mb="xs">{currentStatus.message}</Text>}
                        {currentStatus.steps.length > 0 ? (
                            <UpdateStepsTimeline steps={currentStatus.steps} />
                        ) : (
                            <Stack gap={6}>
                                <Text size="xs" c="dimmed">
                                    Planned steps — the SelfHelp Manager performs these on the server and this list
                                    advances live as each one runs.
                                </Text>
                                <PlannedUpdateTimeline kind={currentStatus.kind} status={currentStatus.status} />
                            </Stack>
                        )}
                    </Paper>
                )}

                <Divider label="Request an update" labelPosition="center" />

                {/* Update request */}
                <Paper p="md" radius="md" withBorder pos="relative">
                    <LoadingOverlay visible={preflight.isFetching || requestUpdate.isPending} />
                    <Stack gap="sm">
                        <Group align="flex-end" gap="sm">
                            <Autocomplete
                                label="Target version"
                                data-testid="target-version-input"
                                placeholder={releaseOptions.length > 0 ? `e.g. ${releaseOptions[0]}` : 'e.g. 0.1.1'}
                                description={
                                    releasesData?.available
                                        ? 'Versions published in the official registry (newest first). You can also type a version manually.'
                                        : 'The registry could not be reached — type the target version manually.'
                                }
                                data={releaseOptions}
                                value={targetInput}
                                onChange={setTargetInput}
                                style={{ flex: 1 }}
                            />
                            <Button
                                leftSection={<IconRefresh size={16} />}
                                onClick={handleCheck}
                                disabled={targetInput.trim() === ''}
                                variant="default"
                            >
                                Check compatibility
                            </Button>
                        </Group>

                        {preflight.isError && (
                            <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                                Preflight failed. Check the target version and try again.
                            </Alert>
                        )}

                        {preflightData && (
                            <Stack gap="sm">
                                <Group gap="xs">
                                    <Text fw={600}>Preflight</Text>
                                    <Badge color={PREFLIGHT_COLOR[preflightData.status]} variant="filled">
                                        {preflightData.status.toUpperCase()}
                                    </Badge>
                                    <Text size="sm" c="dimmed">
                                        <Code>{preflightData.current_version}</Code> → <Code>{preflightData.target_version}</Code>
                                    </Text>
                                </Group>

                                {preflightData.checks.length > 0 && (
                                    <Stack gap={6}>
                                        {preflightData.checks.map((check, idx) => {
                                            const hasCompat = Boolean(
                                                check.component_id ||
                                                    check.required_range ||
                                                    check.current_version ||
                                                    check.target_version,
                                            );
                                            return (
                                                <div key={`${check.code}-${check.component_id ?? idx}`}>
                                                    <Group gap="xs" align="flex-start" wrap="nowrap">
                                                        <Badge size="xs" color={SEVERITY_COLOR[check.severity]} variant="light">
                                                            {check.severity}
                                                        </Badge>
                                                        <Text size="sm">{check.message}</Text>
                                                    </Group>
                                                    {hasCompat && (
                                                        <Group gap="xs" mt={4} ml={28} wrap="wrap">
                                                            {check.component_id && (
                                                                <Badge size="xs" variant="outline" color="gray">
                                                                    {check.component ? `${check.component}: ` : ''}
                                                                    {check.component_id}
                                                                </Badge>
                                                            )}
                                                            {check.required_range && (
                                                                <Text size="xs" c="dimmed">
                                                                    requires <Code>{check.required_range}</Code>
                                                                </Text>
                                                            )}
                                                            {(check.current_version || check.target_version) && (
                                                                <Text size="xs" c="dimmed">
                                                                    <Code>{check.current_version ?? '—'}</Code> →{' '}
                                                                    <Code>{check.target_version ?? '—'}</Code>
                                                                </Text>
                                                            )}
                                                            {check.pinned && (
                                                                <Badge size="xs" color="orange" variant="light">
                                                                    pinned — unpin to update
                                                                </Badge>
                                                            )}
                                                        </Group>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </Stack>
                                )}

                                {destructive && (
                                    <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light" title="Destructive database migration">
                                        This update contains a destructive migration. A verified backup is required.
                                        Automatic rollback is only available <strong>before</strong> migrations run &mdash; once a
                                        destructive migration has applied, recovery requires restoring the backup.
                                        To proceed, accept the risk and type the target version
                                        (<Code>{preflightData.target_version}</Code>) to confirm.
                                        <Checkbox
                                            mt="sm"
                                            label="I understand this may irreversibly change data and a backup is recommended."
                                            checked={acceptedRisk}
                                            onChange={(e) => setAcceptedRisk(e.currentTarget.checked)}
                                        />
                                        <TextInput
                                            mt="sm"
                                            label="Type the target version to confirm"
                                            placeholder={preflightData.target_version}
                                            value={typedConfirmation}
                                            onChange={(e) => setTypedConfirmation(e.currentTarget.value)}
                                        />
                                    </Alert>
                                )}

                                {preflightData.status === 'blocked' && (
                                    <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light">
                                        This update is blocked. Resolve the errors above before requesting it.
                                    </Alert>
                                )}

                                {!canUpdate && (
                                    <Alert icon={<IconShieldCheck size={16} />} color="gray" variant="light">
                                        You can view compatibility but need the <Code>admin.system.update</Code> permission to request an update.
                                    </Alert>
                                )}

                                {canUpdate && isActive && (
                                    <Alert icon={<IconInfoCircle size={16} />} color="blue" variant="light">
                                        An update is already in progress. Wait for it to finish before requesting another
                                        update — core and frontend updates cannot run at the same time.
                                    </Alert>
                                )}

                                {canUpdate && (
                                    <Group justify="flex-end">
                                        <Button
                                            color="blue"
                                            disabled={!canRequest}
                                            // Spin for the WHOLE operation, not just the POST, so the
                                            // button reads as in-progress (disabled alone is too subtle)
                                            // and can never be re-triggered mid-update.
                                            loading={requestUpdate.isPending || isActive}
                                            onClick={handleRequest}
                                        >
                                            Request update for this instance
                                        </Button>
                                    </Group>
                                )}
                            </Stack>
                        )}
                    </Stack>
                </Paper>

                <Divider label="Update frontend only" labelPosition="center" />

                {/* Frontend-only update request. The frontend ships independently
                    of the core and is stateless, so this is a lightweight swap:
                    no destructive migration, no backup, no typed confirmation.
                    The preflight already reports the frontend ⇄ core compatibility
                    verdict (computed by the CMS against the signed registry, so it
                    matches the manager); the SelfHelp Manager re-resolves the signed
                    release, re-verifies signatures + image digests, and remains the
                    final authority at execution time. */}
                <Paper p="md" radius="md" withBorder pos="relative" data-testid="frontend-update-section">
                    <LoadingOverlay visible={frontendPreflight.isFetching || requestFrontendUpdate.isPending} />
                    <Stack gap="sm">
                        <Text size="sm" c="dimmed">
                            The frontend ships independently of the SelfHelp core. If this instance is already on the
                            newest core, you can still move it to a newer compatible frontend here. A frontend swap is
                            stateless — there is no database migration or backup — and the SelfHelp Manager rolls it back
                            automatically if the new container fails its health check.
                        </Text>

                        <Group align="flex-end" gap="sm">
                            <Autocomplete
                                label="Target frontend version"
                                data-testid="frontend-target-version-input"
                                placeholder={frontendReleaseOptions.length > 0 ? `e.g. ${frontendReleaseOptions[0]}` : 'e.g. 0.1.7'}
                                description={
                                    frontendReleasesData?.available
                                        ? 'Frontend releases from the official registry (newest first). You can also type a version manually.'
                                        : 'The registry could not be reached — type the target frontend version manually.'
                                }
                                data={frontendReleaseOptions}
                                value={frontendTargetInput}
                                onChange={setFrontendTargetInput}
                                style={{ flex: 1 }}
                            />
                            <Button
                                leftSection={<IconRefresh size={16} />}
                                onClick={handleCheckFrontend}
                                disabled={frontendTargetInput.trim() === ''}
                                variant="default"
                            >
                                Check frontend compatibility
                            </Button>
                        </Group>

                        {frontendPreflight.isError && (
                            <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                                Frontend preflight failed. Check the target version and try again.
                            </Alert>
                        )}

                        {frontendPreflightData && (
                            <Stack gap="sm">
                                <Group gap="xs">
                                    <Text fw={600}>Preflight</Text>
                                    <Badge color={PREFLIGHT_COLOR[frontendPreflightData.status]} variant="filled">
                                        {frontendPreflightData.status.toUpperCase()}
                                    </Badge>
                                    <Text size="sm" c="dimmed">
                                        <Code>{frontendPreflightData.current_version}</Code> → <Code>{frontendPreflightData.target_version}</Code>
                                    </Text>
                                </Group>

                                {frontendPreflightData.checks.length > 0 && (
                                    <Stack gap={6}>
                                        {frontendPreflightData.checks.map((check, idx) => (
                                            <Group key={`${check.code}-${idx}`} gap="xs" align="flex-start" wrap="nowrap">
                                                <Badge size="xs" color={SEVERITY_COLOR[check.severity]} variant="light">
                                                    {check.severity}
                                                </Badge>
                                                <Text size="sm">{check.message}</Text>
                                            </Group>
                                        ))}
                                    </Stack>
                                )}

                                {frontendPreflightData.status === 'blocked' && (
                                    <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light">
                                        This frontend update is blocked. Resolve the errors above before requesting it.
                                    </Alert>
                                )}

                                {!canUpdate && (
                                    <Alert icon={<IconShieldCheck size={16} />} color="gray" variant="light">
                                        You can view compatibility but need the <Code>admin.system.update</Code> permission to request a frontend update.
                                    </Alert>
                                )}

                                {canUpdate && isActive && (
                                    <Alert icon={<IconInfoCircle size={16} />} color="blue" variant="light">
                                        An update is already in progress. Wait for it to finish before requesting a
                                        frontend update — core and frontend updates cannot run at the same time.
                                    </Alert>
                                )}

                                {canUpdate && (
                                    <Group justify="flex-end">
                                        <Button
                                            color="blue"
                                            disabled={!canRequestFrontend}
                                            // Spin for the WHOLE operation (core or frontend), matching the
                                            // core button: while any update runs both paths are locked.
                                            loading={requestFrontendUpdate.isPending || isActive}
                                            onClick={handleRequestFrontend}
                                        >
                                            Request frontend update for this instance
                                        </Button>
                                    </Group>
                                )}
                            </Stack>
                        )}
                    </Stack>
                </Paper>

                <Divider label="Update / enable mobile preview" labelPosition="center" />

                {/* Mobile-preview update / enable request. The selfhelp-mobile-preview
                    web image is OPTIONAL and ships independently of the core. If it
                    is not provisioned yet, requesting a version here ENABLES it (the
                    SelfHelp Manager adds the container from the rewritten compose);
                    if it is already running, this is a stateless image swap — no
                    database migration, no backup, no typed confirmation. The
                    preflight reports the preview ⇄ core compatibility verdict
                    (computed by the CMS against the signed registry, so it matches
                    the manager); the SelfHelp Manager re-resolves the signed release,
                    re-verifies signatures + image digests, and remains the final
                    authority at execution time. */}
                <Paper p="md" radius="md" withBorder pos="relative" data-testid="mobile-preview-update-section">
                    <LoadingOverlay visible={mobilePreviewPreflight.isFetching || requestMobilePreviewUpdate.isPending} />
                    <Stack gap="sm">
                        <Text size="sm" c="dimmed">
                            The mobile preview is the optional <Code>selfhelp-mobile-preview</Code> web image embedded in the
                            page editor&apos;s <strong>Mobile preview</strong> panel. It ships independently of the SelfHelp
                            core. {mobilePreviewInstalled
                                ? 'You can move it to a newer compatible version here.'
                                : 'It is not provisioned on this instance yet — request a version to enable it.'}{' '}
                            A preview swap is stateless — there is no database migration or backup — and the SelfHelp Manager
                            rolls it back automatically if the new container fails its health check.
                        </Text>

                        {!mobilePreviewInstalled && (
                            <Alert icon={<IconInfoCircle size={16} />} color="grape" variant="light">
                                The mobile preview is not installed on this instance. New installs provision it by default;
                                instances created before that can enable it here. In local development the panel falls back to
                                a running Expo dev server (<Code>http://localhost:8081</Code>) for live-reload, so you do not
                                need to install the image to develop.
                            </Alert>
                        )}

                        <Group align="flex-end" gap="sm">
                            <Autocomplete
                                label={mobilePreviewInstalled ? 'Target mobile-preview version' : 'Mobile-preview version to install'}
                                data-testid="mobile-preview-target-version-input"
                                placeholder={mobilePreviewReleaseOptions.length > 0 ? `e.g. ${mobilePreviewReleaseOptions[0]}` : 'e.g. 0.1.0'}
                                description={
                                    mobilePreviewReleasesData?.available
                                        ? 'Mobile-preview releases from the official registry (newest first). You can also type a version manually.'
                                        : 'The registry could not be reached — type the target mobile-preview version manually.'
                                }
                                data={mobilePreviewReleaseOptions}
                                value={mobilePreviewTargetInput}
                                onChange={setMobilePreviewTargetInput}
                                style={{ flex: 1 }}
                            />
                            <Button
                                leftSection={<IconRefresh size={16} />}
                                onClick={handleCheckMobilePreview}
                                disabled={mobilePreviewTargetInput.trim() === ''}
                                variant="default"
                            >
                                Check mobile preview compatibility
                            </Button>
                        </Group>

                        {mobilePreviewPreflight.isError && (
                            <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
                                Mobile-preview preflight failed. Check the target version and try again.
                            </Alert>
                        )}

                        {mobilePreviewPreflightData && (
                            <Stack gap="sm">
                                <Group gap="xs">
                                    <Text fw={600}>Preflight</Text>
                                    <Badge color={PREFLIGHT_COLOR[mobilePreviewPreflightData.status]} variant="filled">
                                        {mobilePreviewPreflightData.status.toUpperCase()}
                                    </Badge>
                                    <Text size="sm" c="dimmed">
                                        <Code>{mobilePreviewPreflightData.current_version}</Code> → <Code>{mobilePreviewPreflightData.target_version}</Code>
                                    </Text>
                                </Group>

                                {mobilePreviewPreflightData.checks.length > 0 && (
                                    <Stack gap={6}>
                                        {mobilePreviewPreflightData.checks.map((check, idx) => (
                                            <Group key={`${check.code}-${idx}`} gap="xs" align="flex-start" wrap="nowrap">
                                                <Badge size="xs" color={SEVERITY_COLOR[check.severity]} variant="light">
                                                    {check.severity}
                                                </Badge>
                                                <Text size="sm">{check.message}</Text>
                                            </Group>
                                        ))}
                                    </Stack>
                                )}

                                {mobilePreviewPreflightData.status === 'blocked' && (
                                    <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light">
                                        This mobile-preview update is blocked. Resolve the errors above before requesting it.
                                    </Alert>
                                )}

                                {!canUpdate && (
                                    <Alert icon={<IconShieldCheck size={16} />} color="gray" variant="light">
                                        You can view compatibility but need the <Code>admin.system.update</Code> permission to request a mobile-preview update.
                                    </Alert>
                                )}

                                {canUpdate && isActive && (
                                    <Alert icon={<IconInfoCircle size={16} />} color="blue" variant="light">
                                        An update is already in progress. Wait for it to finish before requesting a
                                        mobile-preview update — updates cannot run at the same time.
                                    </Alert>
                                )}

                                {canUpdate && (
                                    <Group justify="flex-end">
                                        <Button
                                            color="grape"
                                            disabled={!canRequestMobilePreview}
                                            loading={requestMobilePreviewUpdate.isPending || isActive}
                                            onClick={handleRequestMobilePreview}
                                        >
                                            {mobilePreviewInstalled
                                                ? 'Request mobile-preview update for this instance'
                                                : 'Enable mobile preview for this instance'}
                                        </Button>
                                    </Group>
                                )}
                            </Stack>
                        )}
                    </Stack>
                </Paper>
            </Stack>
        </Paper>
    );
}
