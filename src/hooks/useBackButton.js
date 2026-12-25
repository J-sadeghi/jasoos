import { useEffect, useRef } from 'react';

/**
 * Phone "Back" button/gesture: instead of closing the app, `onBack` runs whenever `active` is true.
 * Works by keeping one extra entry in the browser history while we are away from the home screen.
 */
export function useBackButton(active, onBack) {
  const cb = useRef(onBack);
  cb.current = onBack;
  const isActive = useRef(active);
  isActive.current = active;

  const ownBack = useRef(false); // we removed the extra entry ourselves

  useEffect(() => {
    const onPop = () => {
      if (ownBack.current) {
        ownBack.current = false;
        if (isActive.current) window.history.pushState({ jasoos: true }, '');
        return;
      }
      if (!isActive.current || window.history.state?.jasoos) return;
      window.history.pushState({ jasoos: true }, '');
      cb.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const guarded = !!window.history.state?.jasoos;
    if (active && !guarded) window.history.pushState({ jasoos: true }, '');
    if (!active && guarded && !ownBack.current) { ownBack.current = true; window.history.back(); }
  }, [active]);
}
