import 'leaflet/dist/leaflet.css';
import { latLngBounds } from 'leaflet';
import { type ReactNode, useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import type { Coordinates } from '../../lib/types';
import { SEOUL, TILE_ATTRIBUTION, TILE_URL } from './mapTiles';
import './map.css';

export interface MapPin {
  id: number;
  lat: number;
  lng: number;
  emphasis?: boolean;
  popup: ReactNode;
}

interface WordMapProps {
  pins: MapPin[];
  learner?: Coordinates | undefined;
  label: string;
}

function FitToContent({ pins, learner }: { pins: MapPin[]; learner?: Coordinates | undefined }) {
  const map = useMap();
  const key = pins.map((pin) => pin.id).join(',');

  useEffect(() => {
    const points = pins.map((pin) => [pin.lat, pin.lng] as [number, number]);
    if (points.length > 0) {
      map.fitBounds(latLngBounds(points), { padding: [48, 48], maxZoom: 16 });
    } else if (learner) {
      map.setView([learner.lat, learner.lng], 15);
    }
    // Refit only when the set of pins changes, not every time the learner moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);

  return null;
}

export function WordMap({ pins, learner, label }: WordMapProps) {
  return (
    <MapContainer center={SEOUL} zoom={12} className="word-map" aria-label={label}>
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <FitToContent pins={pins} learner={learner} />
      {pins.map((pin) => (
        <CircleMarker
          key={`${pin.id}-${pin.emphasis ? "due" : "ok"}`}
          center={[pin.lat, pin.lng]}
          radius={pin.emphasis ? 10 : 8}
          className={pin.emphasis ? 'pin pin--due' : 'pin'}
        >
          <Popup>{pin.popup}</Popup>
        </CircleMarker>
      ))}
      {learner && <CircleMarker center={[learner.lat, learner.lng]} radius={7} className="pin-you" />}
    </MapContainer>
  );
}
