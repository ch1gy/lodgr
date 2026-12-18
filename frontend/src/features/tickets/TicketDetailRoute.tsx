import { useParams } from 'react-router-dom';
import { TicketDetailScreen } from './TicketDetailScreen';

export function TicketDetailRoute() {
  const { id = '' } = useParams<{ id: string }>();
  return <TicketDetailScreen key={id} id={id} />;
}
