/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The language a visitor reads the site in, for the `language_id` query of every visitor request,
 * so the server answers a message (a refused login, a form error) in that language. The admin CMS
 * stays English and never sends it. `LanguageContext` sets it on every change of the language.
 *
 * @module api/request-language
 */

let requestLanguageId: number | null = null;

export function setRequestLanguageId(id: number | null): void {
    requestLanguageId = id;
}

export function getRequestLanguageId(): number | null {
    return requestLanguageId;
}
