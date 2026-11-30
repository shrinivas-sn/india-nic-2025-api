import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_SITE_URL } from '../content/site';

const OriginContext = createContext('');

export function OriginProvider({ value, children }) {
  return <OriginContext.Provider value={value || ''}>{children}</OriginContext.Provider>;
}

export function useOrigin() {
  const ctx = useContext(OriginContext);
  const [origin, setOrigin] = useState(ctx || DEFAULT_SITE_URL);

  useEffect(() => {
    if (!ctx && typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, [ctx]);

  return ctx || origin;
}
