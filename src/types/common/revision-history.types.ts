/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The kinds of the revision journal that have a plain history list (contract C2). Records have
 * their own viewer (restore preview and compare); pages have the page versions screen.
 */
export type TRevisionHistoryKind = 'group' | 'role' | 'asset' | 'page_access' | 'membership' | 'action';
