import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import { REVIEW_VERDICT_LABELS } from '@quality-intelligence/shared/tokens';
import { qualityMessages } from '../../config/quality-messages';
import { getLatestReview, qualityKeys, reviewTestCase } from '../../lib/quality-api';
import { useAiAction } from '../../lib/use-ai-action';
import { ToneChip, scoreAccent } from '../ui/tone-chip';

const text = qualityMessages.review;
const ISSUE_ACCENTS = { low: 'sky', medium: 'lemon', high: 'rose' } as const;

/** AI quality review of one test case. Loads only when opened, so long lists stay fast. */
export function TestCaseReview({ testCaseId }: { testCaseId: string }) {
  const [open, setOpen] = useState(false);
  const key = qualityKeys.review(testCaseId);
  const { data: review, isPending } = useQuery({
    queryKey: key,
    queryFn: () => getLatestReview(testCaseId),
    enabled: open,
  });
  const run = useAiAction(reviewTestCase, { invalidate: [key], success: text.done });

  return (
    <Box>
      <Button
        size="small"
        startIcon={<RateReviewOutlined />}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {text.title}
      </Button>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pt: 1 }}>
          {(isPending || run.isPending) && <LinearProgress />}
          {!isPending && !review && !run.isPending && (
            <Typography variant="body2" color="text.secondary">
              {text.none}
            </Typography>
          )}
          {review && (
            <>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <ToneChip
                  label={`${text.score} ${review.score}`}
                  accent={scoreAccent(review.score)}
                />
                <ToneChip
                  label={REVIEW_VERDICT_LABELS[review.verdict]}
                  accent={scoreAccent(review.score)}
                />
              </Box>
              <Typography variant="body2">{review.content.summary}</Typography>
              {review.content.issues.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" component="h4">
                    {text.issues}
                  </Typography>
                  {review.content.issues.map((issue, index) => (
                    <Box
                      key={index}
                      sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mb: 0.5 }}
                    >
                      <ToneChip label={issue.severity} accent={ISSUE_ACCENTS[issue.severity]} />
                      <Typography variant="body2">
                        {issue.stepNumber ? `Step ${issue.stepNumber}: ` : ''}
                        {issue.message}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
              {review.content.suggestions.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" component="h4">
                    {text.suggestions}
                  </Typography>
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {review.content.suggestions.map((item, index) => (
                      <Typography key={index} component="li" variant="body2">
                        {item}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              )}
            </>
          )}
          <Box>
            <Button
              size="small"
              variant="outlined"
              disabled={run.isPending}
              onClick={() => run.mutate(testCaseId)}
            >
              {review ? text.rerun : text.run}
            </Button>
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}
