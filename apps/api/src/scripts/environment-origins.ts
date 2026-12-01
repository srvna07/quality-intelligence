import {
  HTTP_ERROR_MIN_STATUS,
  HTTP_STATUS_PATTERN,
  PAGE_URL_MARKER,
  WWW_PREFIX,
} from './scripts.constants';

export function environmentOrigins(baseUrl: string): string[] {
  const url = new URL(baseUrl);
  const twin = new URL(url.origin);
  twin.hostname = url.hostname.startsWith(WWW_PREFIX)
    ? url.hostname.slice(WWW_PREFIX.length)
    : `${WWW_PREFIX}${url.hostname}`;
  return [url.origin, twin.origin];
}

export function blockedStatus(summaries: string[]): number | null {
  const pages = summaries.filter((summary) => summary.includes(PAGE_URL_MARKER));
  const statuses = pages.map((summary) => Number(HTTP_STATUS_PATTERN.exec(summary)?.[1] ?? 0));
  if (statuses.length === 0 || statuses.some((status) => status < HTTP_ERROR_MIN_STATUS)) {
    return null;
  }
  return statuses[statuses.length - 1];
}
