/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import {
  OPTION_STYLE_CONFIGS,
  parseOptionCatalog,
  textItemKey,
  type TOptionStyleName,
} from '@selfhelp/shared';
import type { ISectionExportData } from '../../../../../api/admin/section.api';
import type { ILanguage } from '../../../../../types/responses/admin/languages.types';

export type TOptionLabelMaps = Record<string, Record<string, string>>;

export function isNumericDataTableName(tableName: string): boolean {
  return /^\d+$/.test(tableName) && parseInt(tableName, 10) > 0;
}

/** A property of an exported section as text (the form input's `name`). */
function exportProperty(section: ISectionExportData, fieldName: string): string | undefined {
  const value = section.properties?.[fieldName];
  return typeof value === 'string' ? value : undefined;
}

/**
 * The label of one option in an exported section: its text in the requested language, else in the first language that
 * has one (the visitor falls back the same way), else any text it has. `undefined` when the export holds none.
 */
function exportOptionLabel(
  section: ISectionExportData,
  catalogField: string,
  optionValue: string,
  languageId: number,
  languages: ILanguage[],
): string | undefined {
  const texts = section.texts?.[textItemKey(catalogField, optionValue)];
  if (!texts) {
    return undefined;
  }

  const locale = languages.find((language) => language.id === languageId)?.locale;
  if (locale && texts[locale]?.trim()) {
    return texts[locale];
  }

  for (const language of languages) {
    const content = texts[language.locale];
    if (content?.trim()) {
      return content;
    }
  }

  for (const content of Object.values(texts)) {
    if (content.trim()) {
      return content;
    }
  }

  return undefined;
}

function appendSectionOptionLabels(
  maps: TOptionLabelMaps,
  section: ISectionExportData,
  languageId: number,
  languages: ILanguage[],
): void {
  const styleName = section.style_name;
  if (!(styleName in OPTION_STYLE_CONFIGS)) {
    return;
  }

  const styleConfig = OPTION_STYLE_CONFIGS[styleName as TOptionStyleName];
  const fieldKey = exportProperty(section, 'name')?.trim();
  const catalog = parseOptionCatalog(section.properties?.[styleConfig.catalogField]);
  if (!fieldKey || catalog.length === 0) {
    return;
  }

  maps[fieldKey] ??= {};
  for (const option of catalog) {
    maps[fieldKey][option.value] =
      exportOptionLabel(section, styleConfig.catalogField, option.value, languageId, languages) ?? option.value;
  }
}

export function buildOptionLabelMapsFromExport(
  sections: ISectionExportData[],
  languageId: number,
  languages: ILanguage[],
): TOptionLabelMaps {
  const maps: TOptionLabelMaps = {};

  const walk = (nodes: ISectionExportData[]): void => {
    for (const section of nodes) {
      appendSectionOptionLabels(maps, section, languageId, languages);
      if (section.children?.length) {
        walk(section.children);
      }
    }
  };

  walk(sections);
  return maps;
}

export function resolveStoredCodesToLabels(
  storedValue: string,
  labelMap: Record<string, string> | undefined,
): string {
  if (!labelMap || storedValue.trim() === '') {
    return storedValue;
  }

  return storedValue
    .split(',')
    .map((code) => code.trim())
    .filter((code) => code !== '')
    .map((code) => labelMap[code] ?? code)
    .join(', ');
}

/**
 * Admin data rows are keyed by immutable `section_<id>` field keys while option
 * catalogs are keyed by the form input name. Align maps onto column field keys.
 */
export function alignOptionLabelMapsToFieldKeys(
  maps: TOptionLabelMaps,
  columns: Array<{ fieldKey: string | null; displayName: string | null }>,
): TOptionLabelMaps {
  const aligned: TOptionLabelMaps = { ...maps };

  for (const column of columns) {
    const fieldKey = column.fieldKey;
    const displayName = column.displayName?.trim();
    if (!fieldKey || !displayName) {
      continue;
    }

    if (maps[displayName] && !aligned[fieldKey]) {
      aligned[fieldKey] = maps[displayName];
    }
    if (maps[fieldKey]) {
      aligned[fieldKey] = maps[fieldKey];
    }
  }

  return aligned;
}
