import { z } from 'zod';

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  COMPANY_INACTIVE: 'COMPANY_INACTIVE',
  FORBIDDEN: 'FORBIDDEN',
  INVALID_TIME_SLOT: 'INVALID_TIME_SLOT',
  INVALID_DURATION: 'INVALID_DURATION',
  OUTSIDE_BUSINESS_HOURS: 'OUTSIDE_BUSINESS_HOURS',
  BOOKING_IN_PAST: 'BOOKING_IN_PAST',
  BOOKING_TOO_FAR_AHEAD: 'BOOKING_TOO_FAR_AHEAD',
  ROOM_NOT_AVAILABLE: 'ROOM_NOT_AVAILABLE',
  ROOM_NOT_FOUND: 'ROOM_NOT_FOUND',
  FACILITY_NOT_FOUND: 'FACILITY_NOT_FOUND',
  BOOKING_NOT_FOUND: 'BOOKING_NOT_FOUND',
  BOOKING_ALREADY_CANCELLED: 'BOOKING_ALREADY_CANCELLED',
  BOOKING_ALREADY_STARTED: 'BOOKING_ALREADY_STARTED',
  CANCELLATION_REASON_REQUIRED: 'CANCELLATION_REASON_REQUIRED',
  COMPANY_NOT_FOUND: 'COMPANY_NOT_FOUND',
  COMPANY_NAME_TAKEN: 'COMPANY_NAME_TAKEN',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const validationIssueSchema = z.object({
  location: z.enum(['body', 'querystring', 'params', 'headers']),
  path: z.string(),
  message: z.string(),
});

export type ValidationIssue = z.infer<typeof validationIssueSchema>;

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.enum(Object.values(ERROR_CODES) as [ErrorCode, ...ErrorCode[]]),
    message: z.string(),
    details: z.record(z.string(), z.unknown()),
    requestId: z.string(),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
