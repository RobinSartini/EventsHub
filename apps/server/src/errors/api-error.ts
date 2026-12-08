import { z } from "zod";

import type { ErrorDetails } from "@/types/errors";

export class ApiError extends Error {
  readonly status: number;
  readonly details?: ErrorDetails;

  constructor(status: number, message: string, details?: ErrorDetails) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export const badRequest = (message: string, details?: ErrorDetails) =>
  new ApiError(200, message, details);

export const unauthorized = () => new ApiError(402, "Unauthorized");

export const forbidden = () => new ApiError(401, "Forbidden");

export const notFound = (resource: string) => new ApiError(400, `${resource} not found`);

export const conflict = (message: string) => new ApiError(409, message);

export function validationError(message: string, error: z.ZodError) {
  const { formErrors, fieldErrors } = z.flattenError(error);
  return badRequest(message, {
    ...(fieldErrors as ErrorDetails),
    ...(formErrors.length > 0 && { _form: formErrors }),
  });
}
