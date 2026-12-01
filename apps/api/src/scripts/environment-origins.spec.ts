import { blockedStatus, environmentOrigins } from './environment-origins';

describe('environmentOrigins', () => {
  it('allows the www twin of a bare domain', () => {
    expect(environmentOrigins('https://cricbuzz.com/live')).toEqual([
      'https://cricbuzz.com',
      'https://www.cricbuzz.com',
    ]);
  });

  it('allows the bare twin of a www domain and keeps the port', () => {
    expect(environmentOrigins('http://www.example.test:8080')).toEqual([
      'http://www.example.test:8080',
      'http://example.test:8080',
    ]);
  });
});

describe('blockedStatus', () => {
  it('reports the status when every page the browser reached was an HTTP error', () => {
    expect(
      blockedStatus([
        '### Page - Page URL: https://www.cricbuzz.com/ - Page Title: Access Denied - HTTP status: 403',
        'Navigation outside the selected environment is not allowed.',
      ]),
    ).toBe(403);
  });

  it('returns null once any page loaded normally or no page was seen', () => {
    expect(
      blockedStatus([
        '### Page - Page URL: https://example.test/ - HTTP status: 503',
        '### Page - Page URL: https://example.test/ - Page Title: Home',
      ]),
    ).toBeNull();
    expect(blockedStatus(['clicked the button'])).toBeNull();
  });
});
