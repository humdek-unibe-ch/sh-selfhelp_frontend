/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type IBaseApiResponse } from '../common/response-envelope.types';
import { type IFieldConfig } from '../../requests/admin/fields.types';
import type { IMarkableDeleted } from '../../common/deleted.types';

export interface INavigationMembershipBadge {
    menu_key: string;
    menu_item_id: number;
    explicit: boolean;
}

export interface IAdminPage extends IMarkableDeleted {
    id_pages: number;
    keyword: string;
    url: string;
    id_parent_page: number | null;
    navigationMembership?: INavigationMembershipBadge[];
    is_headless: boolean;
    is_open_access: boolean;
    id_page_access_types: number;
    id_page_types: number;
    /** Derived from the page type's kind (`system`). */
    is_system: boolean;
    /** Derived from the page type's kind (`settings`). Required from the page-kinds API. */
    is_settings: boolean;
    crud: number;
    /**
     * May this page ever be added to a public menu? Page type only — headless
     * pages stay eligible because the flag is fixable. Absent on cores older
     * than 0.1.43, which is treated as eligible.
     */
    menu_eligible?: boolean;
    /**
     * CMS-in-CMS organization axis (issue #30): `public` website pages vs `cms`
     * application pages. The admin pages list groups by this value. Optional to
     * tolerate cached responses; absent is treated as `public`.
     */
    page_surface?: 'public' | 'cms';
    /** First-class CMS app assignment (null = ordinary content page). */
    cms_app_id?: number | null;
    cms_app_slug?: string | null;
    cms_app_role?: string | null;
    /** Page title in the CMS default language (from the `title` page field). */
    title?: string | null;
    /** Page title per language, for language-aware pickers. */
    titles?: Array<{ language_id: number; title: string }>;
    /** Per-row write gate on the list (rule 4.11); absent counts as no. */
    can_delete?: boolean;
}

export interface ISectionField {
    id: number;
    name: string;
    /**
     * Backend-derived field scope (mobile rendering plan, section 6.4): `content`
     * (translatable copy, display=1), `common` (unprefixed behavior/data +
     * portable presentation property, display=0), `web`/`mobile` (prefixed
     * platform-only presentation properties). The CMS section inspector groups
     * fields by this value and must not re-derive it from the field name or
     * display flag. Optional only to tolerate cached responses; treated as a
     * contract error when absent in dev/tests.
     */
    scope?: 'content' | 'common' | 'web' | 'mobile';
    type: string | null;
    default_value: string | null;
    title: string | null;
    help: string | null;
    disabled: boolean;
    hidden: number;
    display: boolean;
    translations: ISectionFieldTranslation[];
    config?: IFieldConfig;
}

export interface ISectionFieldTranslation {
    language_id: number;
    language_code: string | null;
    content: string | null;
    meta: string | null | object;
}

export interface ISectionStyle {
    id: number;
    name: string;
    description: string;
    typeId: number;
    type: string;
    canHaveChildren: boolean;
    relationships?: {
        allowedChildren: Array<{
            id: number;
            name: string;
        }>;
        allowedParents: Array<{
            id: number;
            name: string;
        }>;
    };
}

export interface ISectionGlobalFields {
    condition: string | null;
    data_config: string | null;
    css: string | null;
    css_mobile: string | null;
    debug: boolean;
}

export interface ISectionDetails {
    id: number;
    name: string;
    style: ISectionStyle;
    global_fields: ISectionGlobalFields;
}

/**
 * Underlying data table of a form section (issue #56). Present only for form
 * sections so the inspector can show where submissions are stored, flag an
 * admin-locked label, and deep link to the Data browser. `name` is the immutable
 * storage name (== form section id) used as the deep-link target.
 */
export interface ISectionDataTableInfo {
    id: number;
    name: string;
    display_name: string | null;
    locked: boolean;
}

/** One column an entry list may name: the immutable key to store, its readable name and value type. */
export interface IFormListSourceColumn {
    field: string;
    label: string;
    type: string;
}

/** A field every record has (entry date, record number, who wrote it) and where a list may use it. */
export interface IFormListSourceRowField extends IFormListSourceColumn {
    column: boolean;
    sort: boolean;
    filter: boolean;
}

/**
 * What the editor of an entry list or data view may offer its author, computed by
 * the server (never cached): the table the list reads and its fields. A list stores
 * columns by immutable key (`section_<input id>`), which nobody can know by heart.
 */
export interface IFormListSource {
    data_table: { id: number; name: string } | null;
    form_section_id: number | null;
    columns: IFormListSourceColumn[];
    row_fields: IFormListSourceRowField[];
}

export interface ISectionDetailsData {
    section: ISectionDetails;
    fields: ISectionField[];
    data_table?: ISectionDataTableInfo;
    /** Only for `entry-form-list` and `data-view` sections whose table can be found. */
    list_source?: IFormListSource;
}

export type TSectionDetailsResponse = IBaseApiResponse<ISectionDetailsData>;

export interface IPageHierarchy {
    id: number;
    keyword: string;
    label: string;
    link: string;
    hasChildren: boolean;
    children: IPageHierarchy[];
    level: number;
    is_system: boolean;
    is_settings?: boolean;
    is_headless: boolean;
}
