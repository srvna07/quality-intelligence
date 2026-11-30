import { NAV_ACCENTS, NAV_CHIP_LABELS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import { DashboardPreview } from '../components/dashboard-preview';
import { EmptyStateCard } from '../components/empty-state-card';
import { messages } from '../config/messages';
import { useAuthUser } from '../store';

export default function DashboardPage() {
  const { displayName } = useAuthUser();

  return (
    <EmptyStateCard
      title={NAV_LABELS.dashboard}
      accent={NAV_ACCENTS.dashboard}
      description={messages.dashboard.welcome(displayName)}
      badge={NAV_CHIP_LABELS.comingSoon}
      message={messages.placeholders.dashboard}
      preview={<DashboardPreview />}
    />
  );
}
