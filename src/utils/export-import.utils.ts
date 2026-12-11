/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { notifications } from '@mantine/notifications';
import {
    SECTION_BUNDLE_FORMAT,
    SECTION_BUNDLE_VERSION,
    type ISectionBundle,
    type IImportValidationError,
} from '../api/admin/section.api';
import type { IBundleProblem } from '../shared';
import { getApiErrorData } from './api-error-texts';

/** The problems of a refused bundle import (`400 bundle_reference` / `bundle_invalid`). */
export interface IBundleProblems {
    errors: IBundleProblem[];
    warnings: IBundleProblem[];
}

function problemList(raw: unknown): IBundleProblem[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
        .map((item) => ({
            path: typeof item.path === 'string' ? item.path : '',
            code: typeof item.code === 'string' ? item.code : '',
            message: typeof item.message === 'string' ? item.message : '',
        }));
}

/**
 * Every problem of a refused bundle import: `data.errors` and `data.warnings` of the refusal; null when the refusal
 * lists none (a wrong format, no right, no answer).
 */
export function bundleProblemsOf(error: unknown): IBundleProblems | null {
    const data = getApiErrorData<{ errors?: unknown; warnings?: unknown }>(error);
    const errors = problemList(data?.errors);
    const warnings = problemList(data?.warnings);
    return errors.length > 0 || warnings.length > 0 ? { errors, warnings } : null;
}

/**
 * Downloads JSON data as a file
 */
export function downloadJsonFile(data: unknown, filename: string): void {
    try {
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        URL.revokeObjectURL(url);
        
        notifications.show({
            title: 'Export Successful',
            message: `File "${filename}" has been downloaded`,
            color: 'green'
        });
    } catch {

        notifications.show({
            title: 'Export Failed',
            message: 'Failed to download the export file',
            color: 'red'
        });
    }
}

/**
 * Triggers a browser download for an already-built Blob (e.g. a CSV/JSON/ZIP
 * payload returned by the backend with `responseType: 'blob'`).
 */
export function downloadBlobFile(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

/**
 * Generates a timestamp-based filename
 */
export function generateExportFilename(prefix: string, extension: string = 'json'): string {
    const timestamp = new Date().toISOString()
        .replace(/[:.]/g, '-')
        .replace('T', '_')
        .slice(0, -5); // Remove milliseconds and Z
    
    return `${prefix}_${timestamp}.${extension}`;
}

/**
 * Reads and parses a section bundle file: the envelope (`format`, `version`, `sections`) every export writes.
 * The server checks it again and refuses a wrong format or version before it reads anything else.
 */
export function readJsonFile(file: File): Promise<ISectionBundle> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (event) => {
            try {
                const jsonString = event.target?.result as string;
                const bundle = JSON.parse(jsonString);

                if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) {
                    throw new Error(`Invalid file format: expected a section bundle (format "${SECTION_BUNDLE_FORMAT}", version "${SECTION_BUNDLE_VERSION}"), not a bare list of sections`);
                }
                if (bundle.format !== SECTION_BUNDLE_FORMAT) {
                    throw new Error(`Invalid file format: expected "${SECTION_BUNDLE_FORMAT}", got "${String(bundle.format)}"`);
                }
                if (bundle.version !== SECTION_BUNDLE_VERSION) {
                    throw new Error(`Unsupported bundle version "${String(bundle.version)}": this CMS reads version "${SECTION_BUNDLE_VERSION}". Export the sections again from a current CMS.`);
                }

                // Validate the sections. `section_name` is optional (the backend
                // generates one). Only `style_name` is strictly required: every
                // other property and text is filled in by the backend from the
                // style schema.
                const data: unknown = bundle.sections;
                if (!Array.isArray(data)) {
                    throw new Error('Invalid file format: "sections" must be an array of sections');
                }

                const checkSection = (section: unknown, path: string): void => {
                    if (!section || typeof section !== 'object') {
                        throw new Error(`Invalid section at ${path}: expected an object`);
                    }
                    const s = section as { style_name?: unknown; children?: unknown };
                    if (!s.style_name || typeof s.style_name !== 'string') {
                        throw new Error(`Invalid section at ${path}: missing required field "style_name"`);
                    }
                    if (Array.isArray(s.children)) {
                        s.children.forEach((child: unknown, idx: number) =>
                            checkSection(child, `${path}.children[${idx}]`)
                        );
                    }
                };

                data.forEach((section: unknown, idx: number) =>
                    checkSection(section, `[${idx}]`)
                );

                resolve(bundle as ISectionBundle);
            } catch (error) {
                reject(new Error(`Failed to parse JSON file: ${error instanceof Error ? error.message : 'Unknown error'}`));
            }
        };
        
        reader.onerror = () => {
            reject(new Error('Failed to read file'));
        };
        
        reader.readAsText(file);
    });
}

/**
 * Extracts the structured `errors[]` array from a 422 import-validation error.
 * The backend returns them inside `response.data.errors` via `ServiceException`.
 * Falls back to an empty array when the error doesn't match that shape.
 */
export function parseImportValidationErrors(error: unknown): IImportValidationError[] {
    if (!error || typeof error !== 'object') return [];

    const err = error as {
        response?: { status?: number; data?: { errors?: unknown } };
        errors?: unknown;
    };

    if (err.response?.status !== 422) return [];

    const raw = err.response?.data?.errors ?? err.errors;
    if (!Array.isArray(raw)) return [];

    return raw
        .filter(
            (item): item is Record<string, unknown> =>
                !!item && typeof item === 'object'
        )
        .map((item) => ({
            path: typeof item.path === 'string' ? item.path : '',
            type: typeof item.type === 'string' ? item.type : 'unknown',
            detail: typeof item.detail === 'string' ? item.detail : String(item.detail ?? ''),
        }));
}
