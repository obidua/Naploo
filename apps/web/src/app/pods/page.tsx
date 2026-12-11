import { redirect } from 'next/navigation';

export default function PodsPage() {
  redirect('/search?mode=pods');
}
