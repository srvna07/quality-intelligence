import Box from '@mui/material/Box';
import { PLAYFUL_SHAPES, playfulBackgroundSx, playfulShapeSx } from './playful-background-styles';

export function PlayfulBackground() {
  return (
    <Box sx={playfulBackgroundSx} aria-hidden>
      {PLAYFUL_SHAPES.map((shape) => (
        <Box key={shape.id} sx={playfulShapeSx(shape)} />
      ))}
    </Box>
  );
}
