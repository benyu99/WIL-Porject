import { useEffect, useState } from 'react';
import { listCategories } from '../api/campaigns.js';

// Loads the category list (GET /api/categories) once.
// Usage: const { categories, loading, error } = useCategories();
export function useCategories() {
  const [state, setState] = useState({ categories: [], loading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    listCategories()
      .then((categories) => {
        if (!cancelled) setState({ categories, loading: false, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ categories: [], loading: false, error });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
