import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { Coordinates } from '../../lib/types';
import { SEOUL, TILE_ATTRIBUTION, TILE_URL } from './mapTiles';
import './map.css';

interface PlacePickerProps {
  value: Coordinates | undefined;
  /** A few words on the map saying where the pin came from. */
  badge?: string | undefined;
  onChange(value: Coordinates): void;
}

function ClickToPlace({ onChange }: Pick<PlacePickerProps, 'onChange'>) {
  useMapEvents({ click: (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

function FollowValue({ value }: Pick<PlacePickerProps, 'value'>) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16));
  }, [map, value]);
  return null;
}

/** A small map: tap anywhere to put the pin there. */
export function PlacePicker({ value, badge, onChange }: PlacePickerProps) {
  return (
    <div className="place-picker-frame">
      <MapContainer
        center={value ? [value.lat, value.lng] : SEOUL}
        zoom={value ? 16 : 11}
        className="place-picker"
        aria-label="Where you saw the sign. Tap to move the pin."
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ClickToPlace onChange={onChange} />
        <FollowValue value={value} />
        {value && <CircleMarker center={[value.lat, value.lng]} radius={10} className="pin pin--chosen" />}
      </MapContainer>
      {badge && <span className="place-picker__badge">{badge}</span>}
    </div>
  );
}
