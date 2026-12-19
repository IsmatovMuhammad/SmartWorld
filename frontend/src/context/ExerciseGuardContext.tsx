import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export const LEAVE_EXERCISE_MESSAGE =
  'Are you sure you want to leave? Your progress in this exercise will not be saved.';

interface ExerciseGuardValue {
  /** True only while a student is in the middle of an exercise. */
  isActive: boolean;
  /** Read synchronously at navigation time (e.g. by useBlocker). */
  isActiveRef: React.MutableRefObject<boolean>;
  setActive: (active: boolean) => void;
}

const ExerciseGuardContext = createContext<ExerciseGuardValue | undefined>(undefined);

export const ExerciseGuardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isActive, setIsActive] = useState(false);
  const isActiveRef = useRef(false);

  const setActive = useCallback((active: boolean) => {
    isActiveRef.current = active;
    setIsActive(active);
  }, []);

  // Closing or reloading the tab mid-exercise: browsers show their own generic confirmation text.
  useEffect(() => {
    if (!isActive) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = LEAVE_EXERCISE_MESSAGE;
      return LEAVE_EXERCISE_MESSAGE;
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isActive]);

  const value = useMemo(() => ({ isActive, isActiveRef, setActive }), [isActive, setActive]);
  return <ExerciseGuardContext.Provider value={value}>{children}</ExerciseGuardContext.Provider>;
};

export function useExerciseGuard(): ExerciseGuardValue {
  const ctx = useContext(ExerciseGuardContext);
  if (!ctx) throw new Error('useExerciseGuard must be used within ExerciseGuardProvider');
  return ctx;
}
