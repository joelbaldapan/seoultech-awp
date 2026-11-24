import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { Coordinates } from '../lib/types';

export type LocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable';

interface LocationState {
  status: LocationStatus;
  position: Coordinates | undefined;
  /** Asks the browser for the current position. Resolves with it, or undefined when refused. */
  locate(): Promise<Coordinates | undefined>;
}

const LocationContext = createContext<LocationState | undefined>(undefined);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LocationStatus>(() => ('geolocation' in navigator ? 'idle' : 'unavailable'));
  const [position, setPosition] = useState<Coordinates>();

  const locate = useCallback(
    () =>
      new Promise<Coordinates | undefined>((resolve) => {
        if (!('geolocation' in navigator)) {
          setStatus('unavailable');
          return resolve(undefined);
        }
        setStatus('locating');
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const next = { lat: coords.latitude, lng: coords.longitude };
            setPosition(next);
            setStatus('ready');
            resolve(next);
          },
          (error) => {
            setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable');
            resolve(undefined);
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
        );
      }),
    [],
  );

  const value = useMemo(() => ({ status, position, locate }), [status, position, locate]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLearnerLocation(): LocationState {
  const context = useContext(LocationContext);
  if (!context) throw new Error('useLearnerLocation must be used inside <LocationProvider>.');
  return context;
}
