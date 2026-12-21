import type { ReactNode } from 'react';
import { GoalTile, KpiTile } from './overview-tiles';
import styles from './overview-summary.module.css';

export function OverviewSummary({ revenue }: { revenue: ReactNode }) {
  return (
    <div className={styles.summary}>
      <div className={styles.revenue}>{revenue}</div>
      <KpiTile kpiKey='customers' />
      <KpiTile kpiKey='accounts' />
      <GoalTile />
      <KpiTile kpiKey='orders' bars />
    </div>
  );
}
