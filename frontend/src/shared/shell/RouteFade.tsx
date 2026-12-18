import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useMorph } from '../../theme/MorphContext';
import styles from './AppShell.module.css';

function Fade({ children }: { children: ReactNode }) {
  const { morphId } = useMorph();
  const [morphing] = useState(() => morphId !== null);
  return <div className={morphing ? undefined : styles.fade}>{children}</div>;
}

export function RouteFade({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Fade key={pathname}>{children}</Fade>;
}
