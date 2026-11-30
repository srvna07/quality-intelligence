import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';

export default function RequirementsPage() {
  return (
    <EmptyStateCard
      title={NAV_LABELS.requirements}
      accent={NAV_ACCENTS.requirements}
      message={messages.placeholders.requirements}
    />
  );
}
