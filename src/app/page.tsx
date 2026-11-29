import { redirect } from 'next/navigation';
import { DEFAULT_ROUTE } from '@config/routes_config';

export default function HomePage() {
  redirect(DEFAULT_ROUTE);
}
