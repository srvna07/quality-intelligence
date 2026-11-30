import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';

export default function TestScenariosPage() {
  return (
    <EmptyStateCard
      title={NAV_LABELS.testScenarios}
      accent={NAV_ACCENTS.testScenarios}
      message={messages.placeholders.testScenarios}
    />
  );
}
