import { decomposeColor, recomposeColor } from '@mui/material/styles';

export function mix(from: string, to: string, amount: number): string {
  const start = decomposeColor(from);
  const end = decomposeColor(to);
  const [r, g, b] = start.values.map((value, index) =>
    Math.round(Number(value) + (Number(end.values[index]) - Number(value)) * amount),
  );
  return recomposeColor({ type: 'rgb', values: [r, g, b] });
}
