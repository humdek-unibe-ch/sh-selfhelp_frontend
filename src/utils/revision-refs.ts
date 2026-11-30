/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * A reference to one version of one item of the journal is `<kind>:<id>@v<n>` (contract C1), for
 * example `action:3@v2` or `record:812@v5`; the kind of a resource revision carries its type
 * (`res:cms_app:7@v1`). The server writes them (`action_ref`, `record_ref`, `content_ref`,
 * `page_ref`, `membership_ref`); a screen reads them to link to the version and to word them.
 *
 * @module utils/revision-refs
 */

/** What a reference names. */
export interface IRevisionRef {
    /** `record`, `page`, `page_access`, `action`, `asset`, `group`, `role`, `membership` or `res:<type>`. */
    kind: string;
    id: number;
    version: number;
}

const REVISION_REF = /^([a-z_]+(?::[a-z_]+)?):(\d+)@v(\d+)$/;

/** The parts of a `<kind>:<id>@v<n>` reference, or null when the text is not one. */
export function parseRevisionRef(ref: string | null | undefined): IRevisionRef | null {
    if (typeof ref !== 'string') {
        return null;
    }
    const match = REVISION_REF.exec(ref);
    if (match === null) {
        return null;
    }
    return { kind: match[1], id: Number(match[2]), version: Number(match[3]) };
}

const KIND_WORDS: Readonly<Record<string, string>> = {
    record: 'Record',
    page: 'Page',
    page_access: 'Page access',
    action: 'Action',
    asset: 'Asset',
    group: 'Group',
    role: 'Role',
    membership: 'Memberships of user',
};

/** "Action 3, version 2" for a reference; the text itself when it is not a reference. */
export function describeRevisionRef(ref: string | null | undefined): string {
    const parsed = parseRevisionRef(ref);
    if (parsed === null) {
        return typeof ref === 'string' ? ref : '';
    }
    const word = KIND_WORDS[parsed.kind] ?? (parsed.kind.startsWith('res:') ? 'Resource' : parsed.kind);
    return `${word} ${parsed.id}, version ${parsed.version}`;
}
