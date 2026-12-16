import { createContext, useContext } from 'react';
import type { Layout } from '../layout.ts';

export const LayoutCtx = createContext<Layout | null>(null);
export function useLayout() {
  const l = useContext(LayoutCtx);
  if (!l) throw new Error('useLayout outside LayoutCtx');
  return l;
}
