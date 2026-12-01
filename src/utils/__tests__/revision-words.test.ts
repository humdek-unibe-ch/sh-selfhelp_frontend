/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { describeRevision, revisionActorPhrase, revisionOperationWord } from '../revision-words';

describe('revision words (contract C2)', () => {
    it('keeps the wording of an ordinary user change', () => {
        expect(describeRevision({ operation: 'update', source: 'plugin', actor_kind: 'user', actor: { id: 5, name: 'Ada' } })).toBe(
            'Updated by Ada via plugin',
        );
        expect(describeRevision({ operation: 'update', source: 'form', actor: { id: 5, name: null } })).toBe('Updated by user 5 via form');
    });

    it('says "on behalf by" for an entry typed for a participant, and who stood behind an impersonation', () => {
        expect(
            describeRevision({ operation: 'create', source: 'form', actor_kind: 'on_behalf', actor: { id: 9, name: 'Bob' } }),
        ).toBe('Created on behalf by Bob via form');
        expect(
            revisionActorPhrase({
                operation: 'update',
                source: 'admin',
                actor_kind: 'user',
                actor: { id: 5, name: 'Ada' },
                impersonated_by: { id: 1, name: 'Admin' },
            }),
        ).toBe('by Ada (impersonated by Admin)');
    });

    it('names a job, the system and a visitor, and a restore names the version it came from', () => {
        expect(revisionActorPhrase({ operation: 'update', source: 'job', actor_kind: 'job', job_id: 12 })).toBe('by scheduled job 12');
        expect(revisionActorPhrase({ operation: 'create', source: 'system', actor_kind: 'system' })).toBe('by the system');
        expect(revisionActorPhrase({ operation: 'create', source: 'form', actor_kind: 'visitor' })).toBe('by a visitor');
        expect(
            describeRevision({
                operation: 'restore',
                source: 'admin',
                actor_kind: 'user',
                actor: { id: 1, name: 'Admin' },
                restored_from_version: 3,
            }),
        ).toBe('Restored from version 3 by Admin via administration');
    });

    it('words every operation code the server writes, so none reads as a code', () => {
        const codes: Record<string, string> = {
            create: 'Created',
            update: 'Updated',
            delete: 'Deleted',
            mark_deleted: 'Marked deleted',
            restore: 'Restored',
            baseline: 'Earlier state',
            publish: 'Published',
            unpublish: 'Unpublished',
            exclude: 'Excluded from analysis',
            include: 'Included again',
        };
        for (const [operation, word] of Object.entries(codes)) {
            expect(revisionOperationWord(operation)).toBe(word);
        }
        expect(describeRevision({ operation: 'mark_deleted', source: 'admin', actor_kind: 'user', actor: { id: 1, name: 'Admin' } })).toBe(
            'Marked deleted by Admin via administration',
        );
    });
});
