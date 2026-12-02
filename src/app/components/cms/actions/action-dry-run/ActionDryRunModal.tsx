/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useMemo, useState } from 'react';
import { Alert, Box, Button, Grid, Group, ScrollArea, Select, Stack, Text, TextInput } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { ActionOutcomeTree } from '../outcome-tree';
import { useActionArmsBlinded, useDryRunAction } from '../../../../../hooks/useActions';
import { useUsers } from '../../../../../hooks/useUsers';
import { describeApiError } from '../../../../../utils/api-error-texts';
import type { ITriggerOutcome } from '../../../../../shared';

interface IActionDryRunModalProps {
    opened: boolean;
    onClose: () => void;
    actionId: number;
    actionName: string;
}

const WRITES_NOTHING =
    'A dry run writes nothing: it only shows what the planner would do for the participant or record you pick.';

export function ActionDryRunModal({ opened, onClose, actionId, actionName }: IActionDryRunModalProps) {
    // A blinded caller of a randomized action gets the outcome without arms and blocks; the tree says so.
    const blinded = useActionArmsBlinded(actionId, { enabled: opened });

    const [userId, setUserId] = useState<string | null>(null);
    const [userSearch, setUserSearch] = useState('');
    const [recordRef, setRecordRef] = useState('');
    const [inlineError, setInlineError] = useState<string | null>(null);
    const [validationError, setValidationError] = useState<string | null>(null);
    const [outcome, setOutcome] = useState<ITriggerOutcome | null>(null);

    const dryRun = useDryRunAction(actionId);

    const { data: usersData } = useUsers(
        { page: 1, pageSize: 25, search: userSearch, sort: 'email', sortDirection: 'asc' },
        { enabled: opened },
    );

    const userOptions = useMemo(
        () =>
            usersData?.users?.map((u) => ({
                value: String(u.id),
                label: u.name ? `${u.name} (${u.email})` : u.email,
            })) ?? [],
        [usersData?.users],
    );

    const reset = useCallback(() => {
        setUserId(null);
        setUserSearch('');
        setRecordRef('');
        setInlineError(null);
        setValidationError(null);
        setOutcome(null);
        dryRun.reset();
    }, [dryRun]);

    const handleClose = () => {
        reset();
        onClose();
    };

    const runDryRun = async () => {
        setInlineError(null);
        setValidationError(null);
        const uid = userId !== null && userId !== '' ? Number(userId) : undefined;
        const ref = recordRef.trim() !== '' ? recordRef.trim() : undefined;
        if ((uid === undefined || Number.isNaN(uid)) && ref === undefined) {
            setValidationError('Pick a participant and/or enter a record ref (record:<id>@v<n>).');
            return;
        }
        try {
            const result = await dryRun.mutateAsync({
                user_id: uid !== undefined && !Number.isNaN(uid) ? uid : undefined,
                record_ref: ref,
            });
            setOutcome(result.outcome);
        } catch (error: unknown) {
            setOutcome(null);
            setInlineError(describeApiError(error, 'The dry run could not be done.'));
        }
    };

    return (
        <ModalWrapper
            opened={opened}
            onClose={handleClose}
            title={`Dry run · ${actionName}`}
            size="xl"
            onCancel={handleClose}
            cancelLabel="Close"
        >
            <Stack gap="sm" data-testid="action-dry-run-modal">
                <Text size="sm" c="dimmed" data-testid="dry-run-writes-nothing">
                    {WRITES_NOTHING}
                </Text>
                <Grid gap="md">
                    <Grid.Col span={{ base: 12, md: 6 }}>
                        <Stack gap="sm">
                            <Select
                                aria-label="Participant"
                                label="Participant"
                                data-testid="dry-run-participant-select"
                                placeholder="Search by email or name"
                                searchable
                                clearable
                                data={userOptions}
                                value={userId}
                                searchValue={userSearch}
                                onSearchChange={setUserSearch}
                                onChange={setUserId}
                                nothingFoundMessage="No users"
                            />
                            <TextInput
                                aria-label="Record ref"
                                label="Record"
                                description="Format: record:<id>@v<n>"
                                placeholder="record:42@v3"
                                value={recordRef}
                                onChange={(e) => setRecordRef(e.currentTarget.value)}
                            />
                            {validationError !== null && (
                                <Alert color="red" data-testid="dry-run-validation-error">
                                    {validationError}
                                </Alert>
                            )}
                            {inlineError !== null && (
                                <Alert color="red" data-testid="dry-run-inline-error">
                                    {inlineError}
                                </Alert>
                            )}
                            <Group>
                                <Button onClick={() => void runDryRun()} loading={dryRun.isPending}>
                                    Run dry run
                                </Button>
                            </Group>
                        </Stack>
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, md: 6 }}>
                        <Text size="sm" fw={500} mb={4}>
                            Result
                        </Text>
                        <Box
                            style={{
                                border: '1px solid var(--mantine-color-default-border)',
                                borderRadius: 'var(--mantine-radius-sm)',
                                minHeight: 280,
                                maxHeight: 360,
                            }}
                        >
                            <ScrollArea h={360} p="sm" type="auto">
                                {outcome === null ? (
                                    <Text size="sm" c="dimmed">
                                        Run a dry run to see the outcome here.
                                    </Text>
                                ) : (
                                    <ActionOutcomeTree outcome={outcome} blinded={blinded} />
                                )}
                            </ScrollArea>
                        </Box>
                    </Grid.Col>
                </Grid>
            </Stack>
        </ModalWrapper>
    );
}