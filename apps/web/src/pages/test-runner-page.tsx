import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';

export default function TestRunnerPage() {
  return (
    <EmptyStateCard
      title={NAV_LABELS.testRunner}
      accent={NAV_ACCENTS.testRunner}
      message={messages.placeholders.testRunner}
    />
  );
}
