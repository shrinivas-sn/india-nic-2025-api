import { createContext, useContext } from 'react';

const OriginContext = createContext('');

export function OriginProvider({ value, children }) {
  return <OriginContext.Provider value={value || ''}>{children}</OriginContext.Provider>;
}

export function useOrigin() {
  const ctx = useContext(OriginContext);
  if (ctx) return ctx;
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return 'https://india-nic-2025-api.vercel.app';
}
