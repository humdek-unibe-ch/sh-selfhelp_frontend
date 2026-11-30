/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/**
 * FE request/result DTOs for CMS apps. Contract response shapes live in
 * `@selfhelp/shared` (`ICmsApp`, `ICmsAppPage`, `TCmsAppRole`).
 */

import type { ICmsAppSummary, TCmsAppRole } from '@selfhelp/shared';
import type { IMarkableDeleted, TDeletedFilter } from '../../common/deleted.types';

export {
    CMS_APP_PRIMARY_ROLES,
    CMS_APP_ROLES,
    type ICmsApp,
    type ICmsAppDetail,
    type ICmsAppPage,
    type ICmsAppAssignedPage,
    type ICmsAppSummary,
    type TCmsAppRole,
} from '@selfhelp/shared';

/** Query params of `GET /admin/cms-apps`. */
export interface ICmsAppsListParams {
    deleted?: TDeletedFilter;
}

/** List row with mark-deleted fields the server sends when `deleted` is asked. */
export type ICmsAppListItem = ICmsAppSummary & IMarkableDeleted & {
    can_delete?: boolean;
};

export interface ICreateCmsAppShellRequest {
    name: string;
    slug: string;
    description?: string | null;
}

export interface IUpdateCmsAppRequest {
    name?: string;
    slug?: string;
    description?: string | null;
}

export interface IAssignCmsAppPageRequest {
    page_id: number;
    role: TCmsAppRole;
}

export interface IChangeCmsAppPageRoleRequest {
    role: TCmsAppRole;
}

/** Scaffold payload for POST /admin/cms-apps/{id}/scaffold */
export type TCmsAppFormFieldStyle =
    | 'text-input'
    | 'textarea'
    | 'select'
    | 'checkbox'
    | 'radio'
    | 'number-input'
    | 'image'
    | 'files'
    | 'file-input';

export interface ICmsAppFormField {
    name: string;
    style: TCmsAppFormFieldStyle;
    label?: string;
    /** Only for text-input / textarea: store one value per language. Omit or false = default. */
    translatable?: boolean;
}

export interface IScaffoldCmsAppRequest {
    base_name?: string;
    data_table?: string;
    create_form?: boolean;
    form_field_name?: string;
    form_field_label?: string;
    form_fields?: ICmsAppFormField[];
    /** Draft/published status field + publish quick actions + public filter. Default true on the server. */
    with_status?: boolean;
    create_public?: boolean;
    create_admin?: boolean;
    record_id_param?: string;
    list_title?: string;
    detail_title?: string;
    access_groups?: number[];
}

export interface IScaffoldCmsAppResult {
    app_id: number;
    created: Array<{
        keyword: string;
        page_id: number;
        surface: string;
        role: TCmsAppRole;
    }>;
}
