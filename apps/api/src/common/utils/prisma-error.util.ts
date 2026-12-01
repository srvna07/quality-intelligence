import { Prisma } from '@prisma/client';
import { PRISMA_UNIQUE_VIOLATION } from '../constants';

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === PRISMA_UNIQUE_VIOLATION;
