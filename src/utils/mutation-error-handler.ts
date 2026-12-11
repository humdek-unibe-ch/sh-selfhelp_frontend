/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Centralized error handling utility for React Query mutations.
 * Provides consistent error parsing and formatting across the application.
 * 
 * @module utils/mutation-error-handler
 */

export interface IParsedError {
    errorMessage: string;
    errorTitle: string;
}

/** Per-item error detail returned inside a bulk-operation response. */
interface IApiErrorItem {
    sectionId?: string | number;
    id?: string | number;
    error?: string;
}

/** Structural view of the error shapes {@link parseApiError} understands. */
interface IApiErrorShape {
    response?: {
        status?: number;
        data?: {
            error?: string;
            message?: string;
            data?: { errors?: IApiErrorItem[]; detail?: unknown };
        };
    };
    status?: number;
    error?: string;
    message?: string;
}

/**
 * The text a person reads for a refusal: `data.message` of the API envelope, e.g.
 * "Group name already exists" (a visitor message already in the caller's language).
 * `data.error` is the stable code (`group_name_taken`) a client branches on and never shows;
 * read it with `getApiErrorCode`. A bare HTTP reason phrase ("Bad Request", sent when the
 * refusal has no text of its own) counts as no text: the caller shows its own.
 */
export function getApiErrorText(error: unknown): string | undefined {
    const text = (error as IApiErrorShape | null | undefined)?.response?.data?.message;
    if (typeof text !== 'string') {
        return undefined;
    }
    const trimmed = text.trim();
    return trimmed !== '' && !isHttpReasonPhrase(trimmed) ? trimmed : undefined;
}

/**
 * The HTTP reason phrases the server sends as `message` when a refusal has a code and no text
 * (Symfony `Response::$statusTexts`). Such a `message` is not a sentence for a person.
 */
const HTTP_REASON_PHRASES: ReadonlySet<string> = new Set([
    'Bad Request', 'Unauthorized', 'Payment Required', 'Forbidden', 'Not Found', 'Method Not Allowed',
    'Not Acceptable', 'Request Timeout', 'Conflict', 'Gone', 'Length Required', 'Precondition Failed',
    'Content Too Large', 'Unsupported Media Type', 'Unprocessable Content', 'Unprocessable Entity', 'Locked',
    'Failed Dependency', 'Upgrade Required', 'Precondition Required', 'Too Many Requests',
    'Internal Server Error', 'Not Implemented', 'Bad Gateway', 'Service Unavailable', 'Gateway Timeout',
    'Unknown status',
]);

/** True when `text` is only the HTTP reason phrase of a refusal without a text of its own. */
export function isHttpReasonPhrase(text: string | undefined): boolean {
    return text !== undefined && HTTP_REASON_PHRASES.has(text);
}

/**
 * What a person reads for the page draft checks of the live-sync contracts (C8, C9). The server
 * names them by code (`data.error`); the page editor shows the banner and the toast for them
 * itself for the first two (`usePageEditLock`), so {@link showErrorNotification} stays silent for them.
 */
export const PAGE_CONFLICT_TEXTS: Readonly<Record<string, { title: string; message: string }>> = {
    stale_page_version: {
        title: 'This page was changed elsewhere',
        message: 'The latest version was loaded. Your unsaved changes are still shown; save them again to apply them.',
    },
    page_locked: {
        title: 'Someone else is editing this page',
        message: 'The page is open read-only until the other person is done or you take over.',
    },
    page_version_required: {
        title: 'The page has to be reloaded',
        message: 'The editor did not know which version of the page it was changing. Reload the page and try again.',
    },
};

function pageConflictTextFor(
    code: unknown,
    data?: { holder?: { name?: string | null } | null } | null,
): { title: string; message: string } | undefined {
    if (typeof code !== 'string' || !Object.prototype.hasOwnProperty.call(PAGE_CONFLICT_TEXTS, code)) {
        return undefined;
    }
    const base = PAGE_CONFLICT_TEXTS[code];
    if (code === 'page_locked') {
        const holder = data?.holder?.name?.trim();
        if (holder) {
            return {
                title: `${holder} is editing this page`,
                message: `${holder} is editing this page. Publishing and deleting are paused until they are done.`,
            };
        }
    }
    return base;
}

/** True when the error is a stale or locked refusal, which the page editor reports itself (banner and toast). */
export function isPageConflictError(error: unknown): boolean {
    const code = (error as IApiErrorShape | null | undefined)?.response?.data?.error;
    return code === 'stale_page_version' || code === 'page_locked';
}

/**
 * Parses API errors into consistent format for user display
 * @param error - The error object from API call or mutation
 * @returns Parsed error with title and message
 */
export function parseApiError(error: unknown): IParsedError {
    const err = error as IApiErrorShape | null | undefined;
    let errorMessage = 'Operation failed. Please try again.';
    let errorTitle = 'Operation Failed';
    
    // Handle Axios errors (most common)
    if (err?.response) {
        const status = err.response.status;
        
        // 204 No Content is a success status, not an error
        if (status === 204) {
            return {
                errorMessage: 'Operation completed successfully.',
                errorTitle: 'Success'
            };
        }
        
        const responseData = err.response.data;

        const pageConflict = pageConflictTextFor(
            responseData?.error,
            responseData?.data as { holder?: { name?: string | null } | null } | null | undefined,
        );
        if (pageConflict) {
            return { errorMessage: pageConflict.message, errorTitle: pageConflict.title };
        }
        
        if (responseData?.error || responseData?.message) {
            errorMessage = responseData.message || errorMessage;
            // A refusal with only a reason phrase may explain itself in `data.detail` (bundle refusals).
            const detail = responseData?.data?.detail;
            if (isHttpReasonPhrase(responseData.message) && typeof detail === 'string' && detail.trim() !== '') {
                errorMessage = detail.trim();
            }

            const itemErrors = responseData?.data?.errors;
            if (Array.isArray(itemErrors) && itemErrors.length > 0) {
                const details = itemErrors
                    .slice(0, 5)
                    .map((item) => `#${item.sectionId ?? item.id}: ${item.error ?? 'Failed'}`)
                    .join('; ');
                const suffix = itemErrors.length > 5 ? `; +${itemErrors.length - 5} more` : '';
                errorMessage = `${errorMessage}: ${details}${suffix}`;
            }
            
            if (status === 500) {
                errorTitle = 'Server Error';
            } else if (status === 400 || status === 422) {
                errorTitle = 'Validation Error';
            } else if (status === 409) {
                errorTitle = 'Conflict Error';
            } else if (status === 403) {
                errorTitle = 'Access Denied';
            } else if (status === 404) {
                errorTitle = 'Not Found';
            }
        } else {
            // No response data, use status-based messages
            if (status === 500) {
                errorTitle = 'Server Error';
                errorMessage = 'Internal server error occurred.';
            } else if (status === 400) {
                errorTitle = 'Bad Request';
                errorMessage = 'Invalid request data.';
            } else if (status === 403) {
                errorTitle = 'Access Denied';
                errorMessage = 'You do not have permission to perform this action.';
            } else if (status === 404) {
                errorTitle = 'Not Found';
                errorMessage = 'The requested resource was not found.';
            } else if (status !== undefined && status >= 400) {
                errorMessage = `Request failed with status ${status}.`;
            }
        }
    }
    // Handle direct error objects
    else if (err?.status && (err.error || err.message)) {
        errorMessage = err.message || errorMessage;
        if (err.status === 500) {
            errorTitle = 'Server Error';
        } else if (err.status === 400 || err.status === 422) {
            errorTitle = 'Validation Error';
        } else if (err.status === 403) {
            errorTitle = 'Access Denied';
        } else if (err.status === 404) {
            errorTitle = 'Not Found';
        }
    }
    // Handle network errors
    else if (err?.message) {
        if (err.message.includes('fetch') || err.message.includes('network')) {
            errorTitle = 'Network Error';
            errorMessage = 'Unable to connect to the server. Please check your connection.';
        } else if (err.message.includes('timeout')) {
            errorTitle = 'Request Timeout';
            errorMessage = 'The request took too long to complete. Please try again.';
        } else {
            errorMessage = err.message;
        }
    }
    
    return { errorMessage, errorTitle };
}

/**
 * Common error messages for different operation types
 */
export const ERROR_MESSAGES = {
    CREATE: {
        title: 'Creation Failed',
        message: 'Failed to create item. Please try again.',
    },
    UPDATE: {
        title: 'Update Failed', 
        message: 'Failed to update item. Please try again.',
    },
    DELETE: {
        title: 'Deletion Failed',
        message: 'Failed to delete item. Please try again.',
    },
    FETCH: {
        title: 'Loading Failed',
        message: 'Failed to load data. Please try again.',
    },
    NETWORK: {
        title: 'Network Error',
        message: 'Unable to connect to the server. Please check your connection.',
    },
    VALIDATION: {
        title: 'Validation Error',
        message: 'Please check your input and try again.',
    },
    PERMISSION: {
        title: 'Access Denied',
        message: 'You do not have permission to perform this action.',
    },
} as const;

/**
 * Gets appropriate error message based on operation type
 * @param operationType - The type of operation that failed
 * @param customMessage - Optional custom message to override default
 * @returns Error message object
 */
export function getOperationErrorMessage(
    operationType: keyof typeof ERROR_MESSAGES,
    customMessage?: string
): { title: string; message: string } {
    const defaultError = ERROR_MESSAGES[operationType];
    return {
        title: defaultError.title,
        message: customMessage || defaultError.message,
    };
}

/**
 * Standardized notification helper for showing errors
 * @param error - The error object to parse and display
 * @param customTitle - Optional custom title to override parsed title
 * @param customMessage - Optional custom message to override parsed message
 * @param position - Notification position (default: 'top-center')
 * @param autoClose - Auto close delay in ms (default: 8000)
 */
export function showErrorNotification(
    error: unknown,
    customTitle?: string,
    customMessage?: string,
    position: 'top-center' | 'top-right' | 'bottom-center' = 'top-center',
    autoClose: number = 8000
) {
    if (isPageConflictError(error)) {
        return;
    }
    const { errorMessage, errorTitle } = parseApiError(error);

    // Import notifications dynamically to avoid circular dependencies
    void import('@mantine/notifications').then(({ notifications }) => {
        void import('@tabler/icons-react').then(({ IconX }) => {
            void import('react').then((React) => {
                notifications.show({
                    title: customTitle || errorTitle,
                    message: customMessage || errorMessage,
                    icon: React.createElement(IconX, { size: '1rem' }),
                    color: 'red',
                    autoClose,
                    position,
                });
            });
        });
    });
}

/**
 * Standardized notification helper for showing success messages
 * @param title - Success title
 * @param message - Success message
 * @param position - Notification position (default: 'top-center')
 * @param autoClose - Auto close delay in ms (default: 5000)
 */
export function showSuccessNotification(
    title: string,
    message: string,
    position: 'top-center' | 'top-right' | 'bottom-center' = 'top-center',
    autoClose: number = 5000
) {
    // Import notifications dynamically to avoid circular dependencies
    void import('@mantine/notifications').then(({ notifications }) => {
        void import('@tabler/icons-react').then(({ IconCheck }) => {
            void import('react').then((React) => {
                notifications.show({
                    title,
                    message,
                    icon: React.createElement(IconCheck, { size: '1rem' }),
                    color: 'green',
                    autoClose,
                    position,
                });
            });
        });
    });
}

/**
 * Standardized error handling wrapper for async operations
 * @param operation - The async operation to wrap
 * @param options - Configuration options
 * @returns Promise that resolves with operation result or rejects with parsed error
 */
export async function withErrorHandling<T>(
    operation: () => Promise<T>,
    options: {
        operationType?: keyof typeof ERROR_MESSAGES;
        customTitle?: string;
        customMessage?: string;
        showNotification?: boolean;
        position?: 'top-center' | 'top-right' | 'bottom-center';
        autoClose?: number;
    } = {}
): Promise<T> {
    const {
        customTitle,
        customMessage,
        showNotification = true,
        position = 'top-center',
        autoClose = 8000
    } = options;

    try {
        return await operation();
    } catch (error) {
        if (showNotification) {
            showErrorNotification(error, customTitle, customMessage, position, autoClose);
        }
        throw error; // Re-throw for component-level error handling
    }
}
