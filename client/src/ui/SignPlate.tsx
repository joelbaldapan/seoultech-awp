import type { ReactNode } from 'react';

interface SignPlateProps {
  children: ReactNode;
  sub?: ReactNode;
  size?: 'large' | 'small';
  lang?: string;
}

/** Text set like a Korean road-name sign: white on sign blue, with an inset white rule. */
export function SignPlate({ children, sub, size = 'large', lang = 'ko' }: SignPlateProps) {
  return (
    <div className={size === 'small' ? 'plate plate--small' : 'plate'}>
      <span className="plate__text" lang={lang}>
        {children}
      </span>
      {sub && <span className="plate__sub">{sub}</span>}
    </div>
  );
}
