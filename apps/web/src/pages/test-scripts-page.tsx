import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';

export default function TestScriptsPage() {
  return (
    <EmptyStateCard
      title={NAV_LABELS.testScripts}
      accent={NAV_ACCENTS.testScripts}
      message={messages.placeholders.testScripts}
    />
  );
}
