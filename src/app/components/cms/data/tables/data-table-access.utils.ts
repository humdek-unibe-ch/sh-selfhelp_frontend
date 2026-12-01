/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** Bits of the per-table grant the server sends as a whole number (`crud: 15` = everything). */
const CRUD_UPDATE_BIT = 4;

/**
 * Whether the per-table grant allows update. The server sends the grant as a bit mask (create 1, read 2,
 * update 4, delete 8); the written API reference shows it as a string of four `0`/`1` digits (create, read,
 * update, delete). Both are understood, so a change of either side cannot crash the data browser.
 */
export function dataTableCrudAllowsUpdate(crud: number | string | null | undefined): boolean {
    if (typeof crud === 'number') {
        return Number.isInteger(crud) && (crud & CRUD_UPDATE_BIT) === CRUD_UPDATE_BIT;
    }
    if (typeof crud === 'string') {
        if (/^[01]{4}$/.test(crud)) {
            return crud.charAt(2) === '1';
        }
        const mask = Number(crud);
        return crud.trim() !== '' && Number.isInteger(mask) && (mask & CRUD_UPDATE_BIT) === CRUD_UPDATE_BIT;
    }
    return false;
}
