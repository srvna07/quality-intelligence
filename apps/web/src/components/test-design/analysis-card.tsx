import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type {
  RequirementAnalysis,
  RequirementAnalysisOutput,
} from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { formatDateTime } from '../../lib/format-date';
import { AiLabel } from './review-chips';
import {
  analysisCardSx,
  analysisGridSx,
  bulletListSx,
  chipRowSx,
  sectionLabelSx,
} from './test-design-styles';

type ListSection = Exclude<keyof RequirementAnalysisOutput, 'summary'>;

const SECTIONS: ListSection[] = [
  'functionalPoints',
  'businessRules',
  'actors',
  'dataInputs',
  'risks',
  'ambiguities',
  'outOfScope',
];

export function AnalysisCard({ analysis }: { analysis: RequirementAnalysis }) {
  return (
    <Box sx={analysisCardSx}>
      <Box sx={chipRowSx}>
        <Typography variant="subtitle1" sx={sectionLabelSx}>
          {messages.testDesign.analysisTitle}
        </Typography>
        <AiLabel origin="ai" />
        <Typography variant="caption" color="text.secondary">
          {formatDateTime(analysis.createdAt)}
        </Typography>
      </Box>
      <Typography>{analysis.content.summary}</Typography>
      <Box sx={analysisGridSx}>
        {SECTIONS.filter((section) => analysis.content[section].length > 0).map((section) => (
          <Box key={section}>
            <Typography variant="body2" sx={sectionLabelSx}>
              {messages.testDesign.analysisSections[section]}
            </Typography>
            <Box component="ul" sx={bulletListSx}>
              {analysis.content[section].map((item) => (
                <li key={item}>
                  <Typography variant="body2">{item}</Typography>
                </li>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
