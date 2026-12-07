/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
export interface IRegistrationCode {
    id: string;
    code: string;
    /** Every group the code grants membership to once consumed. */
    group_ids: number[];
    /** Names of every group the code grants membership to once consumed. */
    group_names: string[];
    created_at: string;
    consumed_at: string | null;
    is_consumed: boolean;
    /** ID of the user the code was linked to on consumption (null when available). */
    id_users: number | null;
    /** Email of the user the code was linked to on consumption (null when available). */
    user_email: string | null;
}

/**
 * Counts backing the stat tiles. Scoped server-side to the codes the caller
 * can see and deliberately unfiltered, so the tiles stay stable while the
 * table is filtered. `available` + `used` sum to `total` (a code is exactly
 * one or the other), so these are safe to present as parts of a whole.
 */
export interface IRegistrationCodesStats {
    total: number;
    available: number;
    used: number;
}

/** The status axis shared by the stat tiles and the Status filter select. */
export type TRegistrationCodeStatusFilter = 'all' | 'available' | 'used';

export interface IRegistrationCodesListParams {
    page?: number;
    pageSize?: number;
    search?: string;
    id_groups?: number;
    status?: 'available' | 'used';
    sort?: 'created_at' | 'consumed_at';
    sortDirection?: 'asc' | 'desc';
}

export interface IRegistrationCodesPagination {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
}

export interface IRegistrationCodesConfig {
    generate_min: number;
    generate_max: number;
}

export interface IRegistrationCodesListResponse {
    codes: IRegistrationCode[];
    pagination: IRegistrationCodesPagination;
    config: IRegistrationCodesConfig;
}

export interface IGenerateRegistrationCodesResponse {
    codes: IRegistrationCode[];
}
