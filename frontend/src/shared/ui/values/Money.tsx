import { cx } from '../cx';
import styles from './Money.module.css';

export interface MoneyProps {
  amount: number;
  currency: string;
  size: 'sm' | 'md' | 'lg' | 'xl' | 'display';
  tone?: 'default' | 'muted' | 'struck';
}

export function Money({ amount, currency, size, tone = 'default' }: MoneyProps) {
  return (
    <span className={cx(styles.root, styles[size], styles[tone])}>
      <span className={styles.currency}>{currency}</span>
      {' '}
      <span>{amount.toLocaleString('en-US')}</span>
    </span>
  );
}

export interface MoneyByCurrencyProps {
  totals: Record<string, number>;
  size: MoneyProps['size'];
  restSize?: MoneyProps['size'];
}

export function MoneyByCurrency({ totals, size, restSize = size }: MoneyByCurrencyProps) {
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  return (
    <span className={styles.group}>
      {entries.map(([currency, amount], index) => (
        <Money key={currency} amount={amount} currency={currency} size={index === 0 ? size : restSize} />
      ))}
    </span>
  );
}
