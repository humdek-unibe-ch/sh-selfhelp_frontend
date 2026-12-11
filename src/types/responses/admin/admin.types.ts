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
    /** May this page ever be added to a public menu? */
    menu_eligible: boolean;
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
     * (translatable copy), `common` (unprefixed behavior/data + portable
     * presentation property, not translatable), `web`/`mobile` (prefixed
     * platform-only presentation properties). The CMS section inspector groups
     * fields by this value and must not re-derive it from the field name or
     * the translatable flag. Optional only to tolerate cached responses; treated as a
     * contract error when absent in dev/tests.
     */
    scope?: 'content' | 'common' | 'web' | 'mobile';
    type: string | null;
    default_value: string | null;
    title: string | null;
    help: string | null;
    disabled: boolean;
    hidden: number;
    /** true: the field holds a text per language (`translations`); false: a property, one value for everybody (`value`). */
    translatable: boolean;
    /** The stored value of a property field (null: not set); absent for a translatable field. */
    value?: string | null;
    translations: ISectionFieldTranslation[];
    /** Only for a structured property (options, list columns): the texts of its items, one entry per item and text member. */
    item_texts?: ISectionFieldItemText[];
    config?: IFieldConfig;
}

export interface ISectionFieldTranslation {
    language_id: number;
    language_code: string | null;
    content: string | null;
}

/** The texts of one item of a structured property (an option's label), with the text of every language that has one. */
export interface ISectionFieldItemText {
    /** The lasting id of the item (an option's value). */
    item_id: string;
    /** The id of the child item (a choice of a list control); null or absent for the item itself. */
    child_id?: string | null;
    /** The text member of the item; null for its first (usually only) text. */
    part: string | null;
    translations: ISectionFieldTranslation[];
}

export interface ISectionStyle {
    id: number;
    name: string;
    description: string;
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


export interface ISectionDetails {
    id: number;
    name: string;
    style: ISectionStyle;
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

/** Option values a save added that records of the input already hold (item identity: old answers read as the new option). */
export interface IReusedOptionValues {
    /** The option catalogue field (options, radio_options, combobox_options, segmented_control_data). */
    field: string;
    values: string[];
}

export interface ISectionDetailsData {
    section: ISectionDetails;
    fields: ISectionField[];
    /** Only in the answer of a save: the added option values that records already hold. */
    reused_values?: IReusedOptionValues[];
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
