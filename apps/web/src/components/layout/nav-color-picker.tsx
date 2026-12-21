import { useId, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import Check from '@mui/icons-material/Check';
import Tune from '@mui/icons-material/Tune';
import {
  DEFAULT_NAV_COLOR,
  DEFAULT_NAV_INTENSITY,
  NAV_COLOR_LABELS,
  NAV_COLORS,
  NAV_INTENSITIES,
  NAV_INTENSITY_LABELS,
  type NavColor,
} from '@quality-intelligence/shared/tokens';
import { qualityMessages } from '../../config/quality-messages';
import { useColorMode } from '../../theme/color-mode';
import { navTone } from '../../theme/nav-tone';
import { navCustomizeSx, navSwatchSx } from './nav-color-picker-styles';

const text = qualityMessages.account;
const INTENSITY_MARKS = NAV_INTENSITIES.map((intensity, value) => ({
  value,
  label: NAV_INTENSITY_LABELS[intensity],
}));

export function NavColorPicker() {
  const { navColor, setNavColor, navIntensity, setNavIntensity } = useColorMode();
  const theme = useTheme();
  const [customizing, setCustomizing] = useState(false);
  const panelId = useId();
  const labelId = useId();

  const reset = () => {
    setNavColor(DEFAULT_NAV_COLOR);
    setNavIntensity(DEFAULT_NAV_INTENSITY);
  };

  return (
    <Box>
      <RadioGroup
        row
        aria-label={text.navColor}
        value={navColor}
        onChange={(_event, value) => setNavColor(value as NavColor)}
      >
        {NAV_COLORS.map((color) => {
          const tone = navTone(theme, color, navIntensity);
          return (
            <FormControlLabel
              key={color}
              value={color}
              label={NAV_COLOR_LABELS[color]}
              labelPlacement="bottom"
              control={
                <Radio
                  icon={<Box sx={navSwatchSx(tone, false)} />}
                  checkedIcon={
                    <Box sx={navSwatchSx(tone, true)}>
                      <Check fontSize="small" />
                    </Box>
                  }
                />
              }
            />
          );
        })}
      </RadioGroup>
      <Button
        size="small"
        startIcon={<Tune />}
        aria-expanded={customizing}
        aria-controls={panelId}
        onClick={() => setCustomizing((open) => !open)}
      >
        {customizing ? text.navCustomizeClose : text.navCustomize}
      </Button>
      <Collapse in={customizing} id={panelId} unmountOnExit>
        <Box sx={navCustomizeSx}>
          <Typography id={labelId} variant="body2">
            {text.navIntensity}
          </Typography>
          <Slider
            aria-labelledby={labelId}
            value={NAV_INTENSITIES.indexOf(navIntensity)}
            min={0}
            max={NAV_INTENSITIES.length - 1}
            step={1}
            marks={INTENSITY_MARKS}
            getAriaValueText={(value) => NAV_INTENSITY_LABELS[NAV_INTENSITIES[value]]}
            onChange={(_event, value) => setNavIntensity(NAV_INTENSITIES[value as number])}
          />
          <Button size="small" onClick={reset}>
            {text.navReset}
          </Button>
        </Box>
      </Collapse>
    </Box>
  );
}
