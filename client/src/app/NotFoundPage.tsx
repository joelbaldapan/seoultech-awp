import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="page">
      <h1>This page does not exist</h1>
      <p className="page__lede">
        The link may be old, or the sign was deleted. <Link to="/">Go back to your map</Link>.
      </p>
    </div>
  );
}
