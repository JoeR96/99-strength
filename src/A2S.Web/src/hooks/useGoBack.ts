import { useLocation, useNavigate } from 'react-router-dom';

/** Goes back to where the person came from, or to `fallback` when the page was opened from a link. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const { key } = useLocation();
  // The first entry of a visit has the key "default": there is nothing of ours to go back to.
  return () => void (key === 'default' ? navigate(fallback, { replace: true }) : navigate(-1));
}
