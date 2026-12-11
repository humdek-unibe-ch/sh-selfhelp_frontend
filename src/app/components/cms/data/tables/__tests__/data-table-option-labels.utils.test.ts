/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
  alignOptionLabelMapsToFieldKeys,
  buildOptionLabelMapsFromExport,
  resolveStoredCodesToLabels,
} from '../data-table-option-labels.utils';
import type { ISectionExportData } from '../../../../../../api/admin/section.api';

const languages = [
  { id: 1, language: 'Deutsch (Schweiz)', locale: 'de-CH' },
  { id: 2, language: 'English', locale: 'en-GB' },
];

const roleSection: ISectionExportData = {
  style_name: 'select',
  properties: {
    name: 'role',
    options: [
      { value: 'lead-engineer', sort: 1 },
      { value: 'researcher', sort: 2 },
    ],
  },
  texts: {
    'options.lead-engineer': { 'de-CH': 'Leitende Entwicklung', 'en-GB': 'Lead Engineer' },
    'options.researcher': { 'de-CH': 'Forschung', 'en-GB': 'Researcher' },
  },
};

describe('data-table-option-labels.utils', () => {
  it('builds per-field code-to-label maps from exported form children', () => {
    const maps = buildOptionLabelMapsFromExport([roleSection], 1, languages);

    expect(maps.role).toEqual({
      'lead-engineer': 'Leitende Entwicklung',
      researcher: 'Forschung',
    });
  });

  it('switches labels when the language id changes', () => {
    const maps = buildOptionLabelMapsFromExport([roleSection], 2, languages);

    expect(maps.role['lead-engineer']).toBe('Lead Engineer');
  });

  it('reads the options of a catalogue that is a JSON string as well as a list', () => {
    const maps = buildOptionLabelMapsFromExport([
      {
        ...roleSection,
        properties: {
          name: 'role',
          options: '[{"value":"lead-engineer","sort":1},{"value":"researcher","sort":2}]',
        },
      },
    ], 1, languages);

    expect(Object.keys(maps.role)).toEqual(['lead-engineer', 'researcher']);
  });

  it('falls back to the first language with a text, then to the code itself', () => {
    const maps = buildOptionLabelMapsFromExport([
      {
        style_name: 'radio',
        properties: {
          name: 'mood',
          radio_options: [{ value: 'calm', sort: 1 }, { value: 'tense', sort: 2 }],
        },
        texts: {
          'radio_options.calm': { 'en-GB': 'Calm' },
        },
      },
    ], 1, languages);

    expect(maps.mood).toEqual({ calm: 'Calm', tense: 'tense' });
  });

  it('walks the children of an exported form', () => {
    const maps = buildOptionLabelMapsFromExport([
      { style_name: 'form-record', properties: { name: 'profile' }, children: [roleSection] },
    ], 1, languages);

    expect(maps.role.researcher).toBe('Forschung');
  });

  it('aligns input-name maps onto immutable field keys from column metadata', () => {
    const maps = {
      role: { 'lead-engineer': 'Lead Engineer' },
    };

    expect(alignOptionLabelMapsToFieldKeys(maps, [
      { fieldKey: 'section_238', displayName: 'role' },
    ])).toEqual({
      role: { 'lead-engineer': 'Lead Engineer' },
      section_238: { 'lead-engineer': 'Lead Engineer' },
    });
  });

  it('resolves comma-separated stored codes to labels', () => {
    expect(resolveStoredCodesToLabels('release,notice', {
      release: 'Freigabe',
      notice: 'Hinweis',
    })).toBe('Freigabe, Hinweis');
  });
});