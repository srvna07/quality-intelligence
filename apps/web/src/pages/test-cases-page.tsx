import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';

export default function TestCasesPage() {
  return (
    <EmptyStateCard
      title={NAV_LABELS.testCases}
      accent={NAV_ACCENTS.testCases}
      message={messages.placeholders.testCases}
    />
  );
}
