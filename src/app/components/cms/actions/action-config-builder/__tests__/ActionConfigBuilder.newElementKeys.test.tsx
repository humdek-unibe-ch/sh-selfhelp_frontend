/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IActionConfig } from '../../../../../../types/requests/admin/actions.types';

const state = vi.hoisted(() => ({
    empty: [] as never[],
}));

vi.mock('../../../plugins/hooks/usePluginJobTypes', () => ({
    usePluginJobTypes: () => ({ data: state.empty, isLoading: false }),
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => state.empty,
}));

vi.mock('../../../../../../hooks/useActionTranslations', () => ({
    useActionTranslations: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/usePageKeywords', () => ({
    usePageKeywords: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: state.empty }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => []) },
}));

vi.mock('../../../../../../api/admin/data.api', () => ({
    AdminDataApi: { listDataTables: vi.fn(async () => ({ dataTables: [] })) },
}));

vi.mock('../../../../../../api/admin/asset.api', () => ({
    AdminAssetApi: { getAssets: vi.fn(async () => ({ assets: [] })) },
}));

vi.mock('next/dynamic', () => ({
    default: () => {
        function Dyn() {
            return null;
        }
        return Dyn;
    },
}));

import { ActionConfigBuilder } from '../ActionConfigBuilder';
import { newActionConfig } from '../config-keys';

/** The element key shape the server keeps (`ActionKeyService::KEY_PATTERN`). */
const ELEMENT_KEY = /^[a-z0-9]{12,32}$/;
/** A text key segment that names a position, which the server refuses (`action_text_index_key`). */
const INDEX_SEGMENT = /(?:^|\.)(?:block_|job_|reminders\.)\d{1,11}(?=\.)/;

const INITIAL: IActionConfig = {
    blocks: [{
        key: 'qablockkey0001',
        block_name: 'Block',
        jobs: [{
            key: 'qajobkey000001',
            job_name: 'Job',
            job_type: 'notification',
            schedule_time: { job_schedule_types: 'immediately' },
            notification: {
                notification_types: 'email',
                recipient: '{{recipient.email}}',
                subject: 'block_qablockkey0001.job_qajobkey000001.notification.subject',
                body: 'block_qablockkey0001.job_qajobkey000001.notification.body',
            },
        }],
    }],
};

function Harness({ onUpdate }: { onUpdate: (cfg: IActionConfig) => void }) {
    const [cfg, setCfg] = useState<IActionConfig>(INITIAL);
    return (
        <ActionConfigBuilder
            value={cfg}
            onChange={(next) => {
                setCfg(next);
                onUpdate(next);
            }}
        />
    );
}

function expectKeyed(config: IActionConfig) {
    for (const block of config.blocks ?? []) {
        expect(block.key).toMatch(ELEMENT_KEY);
        for (const job of block.jobs ?? []) {
            expect(job.key).toMatch(ELEMENT_KEY);
            for (const value of [job.notification?.subject, job.notification?.body]) {
                if (value) expect(value).not.toMatch(INDEX_SEGMENT);
            }
        }
    }
}

describe('ActionConfigBuilder new elements', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('gives an added block and an added job their own element keys, never a position', async () => {
        const onUpdate = vi.fn();
        renderWithProviders(<Harness onUpdate={onUpdate} />);

        fireEvent.click(await screen.findByRole('button', { name: 'Add job' }));
        await waitFor(() => expect(onUpdate.mock.calls.at(-1)?.[0].blocks?.[0]?.jobs).toHaveLength(2));

        fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
        await waitFor(() => expect(onUpdate.mock.calls.at(-1)?.[0].blocks).toHaveLength(2));

        const last = onUpdate.mock.calls.at(-1)?.[0] as IActionConfig;
        expectKeyed(last);
        const addedJob = last.blocks?.[0]?.jobs?.[1];
        expect(addedJob?.notification?.subject).toBe(`block_qablockkey0001.job_${addedJob?.key}.notification.subject`);
        expect(addedJob?.key).not.toBe('qajobkey000001');
        expect(last.blocks?.[1]?.key).not.toBe('qablockkey0001');
    });

    it('starts a new action with keyed elements whose text keys follow the keys', () => {
        const config = newActionConfig();
        expectKeyed(config);
        const block = config.blocks?.[0];
        const job = block?.jobs?.[0];
        expect(job?.notification?.subject).toBe(`block_${block?.key}.job_${job?.key}.notification.subject`);
        expect(job?.notification?.body).toBe(`block_${block?.key}.job_${job?.key}.notification.body`);
        expect(newActionConfig().blocks?.[0]?.key).not.toBe(block?.key);
    });
});
