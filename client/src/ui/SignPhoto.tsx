import { Focus, Maximize } from 'lucide-react';
import { useState } from 'react';
import type { Highlight } from '../lib/types';

interface SignPhotoProps {
  src: string;
  alt: string;
  highlight: Highlight | null;
  size?: 'large' | 'small';
}

/**
 * A saved photo of a sign. When the text was boxed while scanning, a toggle dims
 * everything around that box so the words stand out, and turns it off again.
 */
export function SignPhoto({ src, alt, highlight, size = 'large' }: SignPhotoProps) {
  const [focused, setFocused] = useState(false);

  return (
    <figure className={`sign-photo sign-photo--${size}`}>
      <div className="sign-photo__frame">
        <img className="sign-photo__image" src={src} alt={alt} loading="lazy" />
        {highlight && (
          <svg
            className={focused ? 'sign-photo__overlay sign-photo__overlay--on' : 'sign-photo__overlay'}
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              className="sign-photo__dim"
              fillRule="evenodd"
              d={`M0 0H1V1H0Z M${highlight.x} ${highlight.y}h${highlight.width}v${highlight.height}h${-highlight.width}Z`}
            />
            <rect className="sign-photo__edge" x={highlight.x} y={highlight.y} width={highlight.width} height={highlight.height} vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>
      {highlight && (
        <button type="button" className="button button--quiet sign-photo__toggle" aria-pressed={focused} onClick={() => setFocused((value) => !value)}>
          {focused ? <Maximize size={16} aria-hidden="true" /> : <Focus size={16} aria-hidden="true" />}
          {focused ? 'Show the whole photo' : 'Highlight the text'}
        </button>
      )}
    </figure>
  );
}
