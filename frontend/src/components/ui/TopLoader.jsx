import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';

export function TopLoader() {
  const location = useLocation();
  const isFetching = useIsFetching();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setVisible(true);
    setProgress(28);
    const t1 = setTimeout(() => setProgress(68), 110);
    const t2 = setTimeout(() => setProgress(100), 280);
    const t3 = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (isFetching > 0) {
      setVisible(true);
      setProgress((p) => (p > 20 && p < 85 ? p : 35));
      const timer = setInterval(() => {
        setProgress((p) => (p < 88 ? p + (90 - p) * 0.14 : p));
      }, 160);
      return () => clearInterval(timer);
    }
    if (visible) {
      setProgress(100);
      const done = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 260);
      return () => clearTimeout(done);
    }
    return undefined;
  }, [isFetching]);

  if (!visible) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[100] h-[3px] pointer-events-none bg-transparent"
      aria-hidden="true"
    >
      <div
        className="h-full bg-gradient-to-r from-red-500 via-rose-500 to-blue-500 shadow-[0_0_10px_rgba(239,68,68,0.65)] transition-all duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
