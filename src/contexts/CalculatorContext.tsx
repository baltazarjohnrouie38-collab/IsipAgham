import React, { createContext, useCallback, useContext, useState } from 'react';

export interface CalculatorOpenOptions {
  initialExpression?: string;
  insertLabel?: string;
  onInsert?: (formattedResult: string) => void;
}

interface CalculatorContextValue {
  isOpen: boolean;
  initialExpression: string;
  insertLabel?: string;
  onInsert?: (formattedResult: string) => void;
  openCalculator: (options?: CalculatorOpenOptions) => void;
  closeCalculator: () => void;
  toggleCalculator: () => void;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

export const CalculatorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<CalculatorOpenOptions>({});

  const openCalculator = useCallback((nextOptions?: CalculatorOpenOptions) => {
    setOptions(nextOptions || {});
    setIsOpen(true);
  }, []);

  const closeCalculator = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleCalculator = useCallback(() => {
    setIsOpen((prev) => {
      if (prev) return false;
      setOptions({});
      return true;
    });
  }, []);

  return (
    <CalculatorContext.Provider
      value={{
        isOpen,
        initialExpression: options.initialExpression || '',
        insertLabel: options.insertLabel,
        onInsert: options.onInsert,
        openCalculator,
        closeCalculator,
        toggleCalculator,
      }}
    >
      {children}
    </CalculatorContext.Provider>
  );
};

export function useCalculator(): CalculatorContextValue {
  const ctx = useContext(CalculatorContext);
  if (!ctx) {
    throw new Error('useCalculator must be used inside CalculatorProvider');
  }
  return ctx;
}
