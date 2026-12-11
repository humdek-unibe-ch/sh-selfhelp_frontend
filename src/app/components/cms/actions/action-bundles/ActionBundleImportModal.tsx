/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Button, FileInput, Group, Modal, Stack, Text } from '@mantine/core';
import { IconFileImport } from '@tabler/icons-react';
import { useImportActions } from '../../../../../hooks/useActions';
import type { IActionBundle, IActionBundleImportResult } from '../../../../../shared';
import { describeApiError } from '../../../../../utils/api-error-texts';
import { bundleProblemsOf, type IBundleProblems } from '../../../../../utils/export-import.utils';
import { BundleProblemList } from '../../shared/bundle-problems/BundleProblemList';

interface IActionBundleImportModalProps {
    opened: boolean;
    onClose: () => void;
}

/** The bundle in the file, or the reason it is none (the server checks it again). */
async function readActionBundle(file: File): Promise<IActionBundle> {
    let parsed: unknown;
    try {
        parsed = JSON.parse(await file.text());
    } catch {
        throw new Error('The file is no JSON file.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (parsed as { format?: unknown }).format !== 'selfhelp/action-bundle') {
        throw new Error('The file is no action bundle (format "selfhelp/action-bundle").');
    }
    return parsed as IActionBundle;
}

/**
 * Imports an action bundle: the file is sent as it is; the import creates new actions, all or nothing. A refusal lists
 * every problem with its place in the bundle; a success names the created actions and the warnings.
 */
export function ActionBundleImportModal({ opened, onClose }: IActionBundleImportModalProps) {
    const importMutation = useImportActions();
    const [file, setFile] = useState<File | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);
    const [problems, setProblems] = useState<IBundleProblems | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [result, setResult] = useState<IActionBundleImportResult | null>(null);

    const reset = () => {
        setFile(null);
        setFileError(null);
        setProblems(null);
        setFailure(null);
        setResult(null);
    };

    const close = () => {
        reset();
        onClose();
    };

    const handleImport = async () => {
        if (!file) return;
        setProblems(null);
        setFailure(null);
        setResult(null);
        let bundle: IActionBundle;
        try {
            bundle = await readActionBundle(file);
        } catch (error) {
            setFileError(error instanceof Error ? error.message : 'The file could not be read.');
            return;
        }
        importMutation.mutate(bundle, {
            onSuccess: (answer) => setResult(answer),
            onError: (error) => {
                const listed = bundleProblemsOf(error);
                if (listed) {
                    setProblems(listed);
                    return;
                }
                setFailure(describeApiError(error, 'The bundle could not be imported.'));
            },
        });
    };

    return (
        <Modal opened={opened} onClose={close} title="Import actions" size="lg">
            <Stack gap="md">
                <Text size="sm" c="dimmed">
                    An action bundle creates new actions with new ids. Its tables, groups and files must exist here by name; if
                    one does not, nothing is imported.
                </Text>
                <FileInput
                    label="Action bundle"
                    placeholder="Choose a .json file"
                    accept="application/json,.json"
                    value={file}
                    onChange={(next) => {
                        reset();
                        setFile(next);
                    }}
                    error={fileError}
                    clearable
                />
                {failure ? <Alert color="red" role="alert">{failure}</Alert> : null}
                {problems ? <BundleProblemList errors={problems.errors} warnings={problems.warnings} /> : null}
                {result ? (
                    <Stack gap="xs">
                        <Alert color="green" title={`${result.imported} action${result.imported === 1 ? '' : 's'} created`}>
                            {result.actions.map((action) => action.name).join(', ')}
                        </Alert>
                        <BundleProblemList errors={[]} warnings={result.warnings} />
                    </Stack>
                ) : null}
                <Group justify="flex-end">
                    <Button variant="default" onClick={close}>
                        {result ? 'Close' : 'Cancel'}
                    </Button>
                    {!result ? (
                        <Button
                            leftSection={<IconFileImport size={16} />}
                            onClick={() => void handleImport()}
                            disabled={!file}
                            loading={importMutation.isPending}
                        >
                            Import
                        </Button>
                    ) : null}
                </Group>
            </Stack>
        </Modal>
    );
}
