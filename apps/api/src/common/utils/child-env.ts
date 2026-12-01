const PASSTHROUGH_VARIABLES = [
  'PATH',
  'Path',
  'SYSTEMROOT',
  'SystemRoot',
  'WINDIR',
  'TEMP',
  'TMP',
  'HOME',
  'USERPROFILE',
  'LOCALAPPDATA',
  'APPDATA',
  'PROGRAMDATA',
  'COMSPEC',
  'PATHEXT',
  'LANG',
];

export function childProcessEnv(extra: Record<string, string>): Record<string, string> {
  const base = Object.fromEntries(
    PASSTHROUGH_VARIABLES.flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
  return { ...base, ...extra };
}
