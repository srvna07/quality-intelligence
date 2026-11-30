import { BadRequestException, HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodIssue, ZodSchema } from 'zod';
import { API_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { ApiErrorResponse } from '@quality-intelligence/shared/types';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodSchema) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const body: ApiErrorResponse = {
        statusCode: HttpStatus.BAD_REQUEST,
        message: API_ERROR_MESSAGES.validationFailed,
        errors: result.error.issues.map((err: ZodIssue) => ({
          field: err.path.join('.'),
          message: err.message,
        })),
      };
      throw new BadRequestException(body);
    }
    return result.data;
  }
}
