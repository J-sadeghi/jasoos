import { useEffect, useState } from 'react';

/** False for a moment after `step` changes, so a double tap cannot also press a button of the next step. */
export function useArmed(step, ms = 600) {
  const [armed, setArmed] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => setArmed(step), ms);
    return () => clearTimeout(id);
  }, [step, ms]);
  return armed === step;
}
