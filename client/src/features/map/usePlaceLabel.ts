import { useCallback, useEffect, useRef, useState } from 'react';
import { placesApi } from '../../api/places';
import type { Coordinates } from '../../lib/types';

/** Where the current label came from: typed by the learner, filled in for them, or nothing yet. */
export type LabelSource = 'user' | 'auto' | 'empty';

const LOOKUP_DELAY_MS = 600;
const MAX_LABEL = 80;
const keyOf = (at: Coordinates | undefined) => (at ? `${at.lat.toFixed(5)},${at.lng.toFixed(5)}` : '');

/**
 * The place-name field. Whenever the pin moves, the name of the spot is looked up and
 * filled in, until the learner types their own; a typed name is never overwritten.
 */
export function usePlaceLabel(initial: string, place: Coordinates | undefined) {
  const [label, setLabel] = useState(initial);
  const [source, setSource] = useState<LabelSource>(initial.trim() ? 'user' : 'empty');
  const [lookingUp, setLookingUp] = useState(false);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  // The starting pin already has the starting label; only a moved pin needs a new name.
  const namedKey = useRef(keyOf(place));
  const latestKey = useRef(keyOf(place));

  const type = useCallback((value: string) => {
    setLabel(value);
    setSource(value.trim() ? 'user' : 'empty');
  }, []);

  /** Offers a name; ignored when the learner has typed their own. */
  const suggest = useCallback((value: string, at?: Coordinates) => {
    if (at) namedKey.current = keyOf(at);
    if (sourceRef.current === 'user') return;
    setLabel(value.slice(0, MAX_LABEL));
    setSource('auto');
  }, []);

  useEffect(() => {
    const key = keyOf(place);
    latestKey.current = key;
    if (!place || key === namedKey.current || sourceRef.current === 'user') return;

    const timer = setTimeout(() => {
      setLookingUp(true);
      placesApi
        .reverse(place)
        .then((found) => {
          if (latestKey.current !== key) return;
          namedKey.current = key;
          if (found) suggest(found.name);
        })
        .catch(() => {
          // The learner can still type a name; nothing to report.
        })
        .finally(() => setLookingUp(false));
    }, LOOKUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [place, suggest]);

  const hint =
    source === 'auto'
      ? 'Filled in from the pin. Change it to something you will recognise.'
      : lookingUp && source === 'empty'
        ? 'Finding the name of this spot…'
        : undefined;

  return { label, source, hint, type, suggest };
}
