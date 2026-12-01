import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import { messages } from '../../config/messages';
import { progressPanelSx } from './test-design-styles';

const STEP_ADVANCE_MS = 12000;

export interface GenerationProgressProps {
  steps: readonly string[];
}

export function GenerationProgress({ steps }: GenerationProgressProps) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setActiveStep((current) => Math.min(current + 1, steps.length - 1)),
      STEP_ADVANCE_MS,
    );
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <Box sx={progressPanelSx} role="status" aria-live="polite">
      <Typography variant="subtitle2">{messages.testDesign.generatingHint}</Typography>
      <Stepper activeStep={activeStep} alternativeLabel>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <LinearProgress />
    </Box>
  );
}
