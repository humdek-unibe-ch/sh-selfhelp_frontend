/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Words for one revision header of the journal (contract C2): what happened, through which door and
 * who did it. One place for every history screen (a record, a group, a role, an asset, the access of
 * a page, the memberships of a user, an action), so the same header never reads two ways.
 *
 * `actor_kind` is independent of impersonation: an entry written for a participant by an
 * interviewer is `on_behalf` (the actor is the interviewer, the owner is the participant), and an
 * administrator who impersonates somebody is `impersonated_by` on top of that.
 *
 * @module utils/revision-words
 */
import type { IRevisionActorRef, TRevisionActorKind } from '../shared';

/** The parts of a revision header the words need. Record, group, role, asset and action histories all have them. */
export interface IRevisionHeaderLike {
    operation: string;
    source: string;
    actor_kind?: TRevisionActorKind;
    actor?: IRevisionActorRef | null;
    impersonated_by?: IRevisionActorRef | null;
    job_id?: number | null;
    restored_from_version?: number | null;
}

export const REVISION_OPERATION_WORDS: Readonly<Record<string, string>> = {
    create: 'Created',
    update: 'Updated',
    delete: 'Deleted',
    mark_deleted: 'Marked deleted',
    restore: 'Restored',
    baseline: 'Earlier state',
    exclude: 'Excluded from analysis',
    include: 'Included again',
    publish: 'Published',
    unpublish: 'Unpublished',
    hide: 'Hidden',
    pause: 'Paused',
    resume: 'Resumed',
    rename: 'Renamed',
    replace: 'Replaced',
    erase: 'Erased',
    join: 'Joined',
    leave: 'Left',
    grant: 'Access granted',
    revoke: 'Access revoked',
};

export const REVISION_SOURCE_WORDS: Readonly<Record<string, string>> = {
    form: 'form',
    admin: 'administration',
    quick_action: 'quick action',
    job: 'scheduled job',
    import: 'import',
    system: 'system',
    plugin: 'plugin',
    api: 'API',
    cli: 'command line',
    registration: 'registration',
};

function capitalise(text: string): string {
    return text === '' ? text : `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** "Created", "Updated": the operation in words; an operation without a word reads as itself, capitalised. */
export function revisionOperationWord(operation: string): string {
    return REVISION_OPERATION_WORDS[operation] ?? capitalise(operation.replace(/_/g, ' '));
}

/** "form", "administration": the door in words. */
export function revisionSourceWord(source: string): string {
    return REVISION_SOURCE_WORDS[source] ?? source.replace(/_/g, ' ');
}

function personText(person: IRevisionActorRef | null | undefined): string {
    if (!person) {
        return 'unknown';
    }
    return person.name ?? `user ${person.id}`;
}

/**
 * Who did it, after "by": a person's name, "scheduled job 12", "the system", "a visitor". An entry
 * written for a participant says "on behalf by" so a reader never takes the interviewer for the
 * participant. A change an administrator made while impersonating adds "(impersonated by X)".
 */
export function revisionActorPhrase(revision: IRevisionHeaderLike): string {
    const kind = revision.actor_kind ?? 'user';
    let who: string;
    switch (kind) {
        case 'job':
            who = revision.job_id ? `scheduled job ${revision.job_id}` : 'a scheduled job';
            break;
        case 'system':
            who = 'the system';
            break;
        case 'visitor':
            who = 'a visitor';
            break;
        case 'on_behalf':
            return `on behalf by ${personText(revision.actor)}${impersonationSuffix(revision)}`;
        default:
            who = personText(revision.actor);
    }
    return `by ${who}${impersonationSuffix(revision)}`;
}

function impersonationSuffix(revision: IRevisionHeaderLike): string {
    return revision.impersonated_by ? ` (impersonated by ${personText(revision.impersonated_by)})` : '';
}

/**
 * One line for a revision header: "Updated by Ada via form", "Updated on behalf by Bob via form",
 * "Restored from version 3 by Ada via administration".
 */
export function describeRevision(revision: IRevisionHeaderLike): string {
    const restored =
        revision.operation === 'restore' && revision.restored_from_version !== null && revision.restored_from_version !== undefined
            ? ` from version ${revision.restored_from_version}`
            : '';
    return `${revisionOperationWord(revision.operation)}${restored} ${revisionActorPhrase(revision)} via ${revisionSourceWord(revision.source)}`;
}
