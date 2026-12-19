import { MoneyByCurrency } from '../../shared/ui/values/Money';
import styles from './PaidToDate.module.css';

export interface PaidToDateProps {
  paid: Record<string, number>;
  outstanding: Record<string, number>;
}

function None() {
  return <span className={styles.none}>–</span>;
}

export function PaidToDate({ paid, outstanding }: PaidToDateProps) {
  const hasPaid = Object.keys(paid).length > 0;
  const hasOutstanding = Object.keys(outstanding).length > 0;
  return (
    <div className={styles.root}>
      <p className={styles.label}>Paid to date</p>
      <div className={styles.paid}>{hasPaid ? <MoneyByCurrency totals={paid} size="display" restSize="xl" /> : <None />}</div>
      <p className={styles.label}>Outstanding</p>
      <div className={styles.outstanding}>
        {hasOutstanding ? <MoneyByCurrency totals={outstanding} size="lg" /> : <None />}
      </div>
    </div>
  );
}
