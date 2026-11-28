import React, { createContext, useContext, useState } from 'react';
import { Product } from '../types/index.ts';
import { ProductQuickViewModal } from '../components/ProductQuickViewModal.tsx';

interface QuickViewContextType {
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
}

const QuickViewContext = createContext<QuickViewContextType | undefined>(undefined);

export const QuickViewProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [product, setProduct] = useState<Product | null>(null);

  return (
    <QuickViewContext.Provider
      value={{
        openQuickView: (p) => setProduct(p),
        closeQuickView: () => setProduct(null)
      }}
    >
      {children}
      <ProductQuickViewModal product={product} onClose={() => setProduct(null)} />
    </QuickViewContext.Provider>
  );
};

export const useQuickView = () => {
  const ctx = useContext(QuickViewContext);
  if (!ctx) throw new Error('useQuickView must be used within QuickViewProvider');
  return ctx;
};
