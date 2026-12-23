import { useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { markAnalyticsMounted } from '../utils/analytics';

export function VercelAnalyticsBridge() {
  const shouldLoadScript =
    typeof window !== 'undefined' &&
    (window.location.hostname.endsWith('.vercel.app') ||
      import.meta.env.VITE_VERCEL_ANALYTICS === '1');

  useEffect(() => {
    markAnalyticsMounted();
  }, []);

  return shouldLoadScript ? <Analytics /> : null;
}
