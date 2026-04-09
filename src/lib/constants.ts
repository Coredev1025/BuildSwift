export const FREE_MONTHLY_DOCUMENT_LIMIT = 5;

export const DOCUMENT_TYPES = ["rfi", "submittal", "change_order"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_STATUSES = ["draft", "sent", "final"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];
