import { useState, useEffect, useCallback } from 'react';
import { Folder } from '../types';
import { foldersApi } from '../services/api';

export function useFolders() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const data = await foldersApi.list();
      setFolders(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { folders, loading, refresh };
}
