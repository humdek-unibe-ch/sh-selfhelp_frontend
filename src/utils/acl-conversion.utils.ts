/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IAclPage } from '../app/components/cms/groups/advanced-acl-modal/AdvancedAclModal';
import type { IAclRequest } from '../types/requests/admin/groups.types';
import type { IGroupPageAcl } from '../types/responses/admin/groups.types';

/**
 * Convert UI ACL format to API request format (C1: page_id + acl_select only).
 */
export function convertAclsToApiFormat(pages: IAclPage[]): IAclRequest[] {
  return pages
    .filter(page => page.permissions.select)
    .map(page => ({
      page_id: page.id,
      acl_select: true,
    }));
}

/**
 * Convert API response format to UI ACL format.
 *
 * The server sends `page_id`, `page_keyword`, `page_url`, `acl_select`. Kind flags
 * (`isSystem` / `isConfiguration`) and a display title come from the admin pages
 * list when the dialog builds its picker; the conversion only needs id + keyword
 * to mark which pages are already selected.
 */
export function convertApiAclsToUiFormat(acls: IGroupPageAcl[]): IAclPage[] {
  return acls
    .filter(acl => acl.acl_select)
    .map(acl => ({
      id: acl.page_id,
      keyword: acl.page_keyword || '',
      url: acl.page_url || '',
      title: null,
      isSystem: false,
      isConfiguration: false,
      permissions: {
        select: true,
      },
    }));
}
