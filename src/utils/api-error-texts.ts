/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The refusals of the December 2026 contracts, by code (C3, C5, C6, C10, C12, C17, C18).
 *
 * Every refusal is `{ status, message, error, meta, data }`: `error` is a stable code
 * (`name_taken`, `queued_jobs_decision_required`, `arms_hidden`, ...) a screen branches on and
 * never shows, `message` the text a person reads (the HTTP reason phrase when the refusal has no
 * text), `meta.message_key` the catalogue key of a keyed text, and `data` the domain payload
 * (counts, the colliding name). A screen asks for the code to branch and for
 * {@link describeApiError} to word what the person reads. The server decides; this file only
 * words the codes that arrive without a text, in one place, so two screens never say the same
 * thing differently.
 *
 * @module utils/api-error-texts
 */
import { getApiErrorText } from './mutation-error-handler';

interface IApiEnvelopeError {
    response?: {
        status?: number;
        data?: {
            error?: unknown;
            data?: unknown;
        };
    };
}

/** The domain payload of a refusal (`data` of the envelope), when it is an object. */
export function getApiErrorData<T extends object = Record<string, unknown>>(error: unknown): T | undefined {
    const data = (error as IApiEnvelopeError | null | undefined)?.response?.data?.data;
    return data !== null && typeof data === 'object' && !Array.isArray(data) ? (data as T) : undefined;
}

/** The HTTP status of a refusal, when the server answered. */
export function getApiErrorStatus(error: unknown): number | undefined {
    const status = (error as IApiEnvelopeError | null | undefined)?.response?.status;
    return typeof status === 'number' ? status : undefined;
}

/** The code of a refusal: `error` of the envelope, else `data.code`, else `data.reason`. */
export function getApiErrorCode(error: unknown): string | undefined {
    const code = (error as IApiEnvelopeError | null | undefined)?.response?.data?.error;
    if (typeof code === 'string' && code !== '') {
        return code;
    }
    const data = getApiErrorData(error);
    for (const candidate of [data?.code, data?.reason]) {
        if (typeof candidate === 'string' && candidate !== '') {
            return candidate;
        }
    }
    return undefined;
}

/** True when the server refused with this code (and, when given, this status). */
export function isApiErrorCode(error: unknown, code: string, status?: number): boolean {
    return getApiErrorCode(error) === code && (status === undefined || getApiErrorStatus(error) === status);
}

/** What a restore says when a live item took the name meanwhile (`409 name_taken`, contract C3). */
export interface INameTakenData {
    code: 'name_taken';
    /** Human noun of the item: `page`, `group`, `role`, `data table`, `data column`, `cms app`, `asset folder`, `action`. */
    kind?: string;
    /** The name (or keyword, slug, key) a live item holds now. */
    name?: string;
}

/** The sentence of `409 name_taken`, built from the server's `kind` and `name`. */
export function nameTakenText(data: Partial<INameTakenData> | undefined): string {
    const kind = typeof data?.kind === 'string' && data.kind !== '' ? data.kind : 'item';
    const name = typeof data?.name === 'string' && data.name !== '' ? ` "${data.name}"` : '';
    return `A live ${kind}${name} already exists. Rename or delete it first, then restore this one.`;
}

/** Shown wherever the server hid the arm of a randomized action from a caller who may not see it (C10, C19). */
export const ARMS_HIDDEN_TEXT = 'Hidden (randomized)';

/** The explanation behind `403 arms_hidden` on the detail, history and compare of a randomized action. */
export const ARMS_HIDDEN_EXPLANATION =
    'This action is randomized. Its arms, texts and versions are hidden from you without the right to see arms.';

/** Words for the codes the server sends without a text. A function receives the refusal's `data`. */
const CODE_TEXTS: Readonly<Record<string, string | ((data: Record<string, unknown> | undefined) => string)>> = {
    name_taken: (data) => nameTakenText(data as Partial<INameTakenData> | undefined),
    arms_hidden: ARMS_HIDDEN_EXPLANATION,
    on_behalf_not_allowed: 'This form does not allow entry on behalf of a participant.',
    on_behalf_not_permitted: 'You may not enter records on behalf of others.',
    not_managed: 'You do not manage this participant, so nothing was saved for them.',
    invalid_on_behalf_of_user_id: 'The participant could not be read. Choose the participant again.',
    user_not_managed: 'You do not manage this participant, so nothing was saved for them.',
    confirm_name_mismatch: 'The name you typed does not match the name of the table. Nothing was erased.',
    not_a_test_user: 'Only a test participant has a clock you can move.',
    invalid_advance: 'The clock can be moved by a number of hours, days or weeks, for example 1d or 1w.',
    already_excluded: 'This record is already excluded from analysis.',
    not_excluded: 'This record is not excluded from analysis.',
    apply_text_not_possible:
        'The queued jobs cannot take the new texts: the change is more than text. Keep them or cancel them.',
};

/**
 * One sentence for a refusal: the server's `message` when it is a text of its own, else the
 * wording of its most specific code (`data.code`, `data.reason`, then `error`; a refusal that
 * arrives with only the HTTP reason phrase), else `fallback`.
 */
export function describeApiError(error: unknown, fallback: string): string {
    const serverText = getApiErrorText(error);
    if (serverText !== undefined) {
        return serverText;
    }
    const data = getApiErrorData(error);
    const envelopeCode = (error as IApiEnvelopeError | null | undefined)?.response?.data?.error;
    for (const code of [data?.code, data?.reason, envelopeCode]) {
        if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(CODE_TEXTS, code)) {
            const text = CODE_TEXTS[code];
            return typeof text === 'function' ? text(data) : text;
        }
    }
    return fallback;
}
