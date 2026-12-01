import { useEffect, useState } from 'react';
import { fetchArtifact } from './runs-api';

export function useArtifactUrl(runId: string, name: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!name) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    setFailed(false);
    fetchArtifact(runId, name)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [runId, name]);

  return { url, failed };
}

export async function downloadArtifact(runId: string, name: string) {
  const blob = await fetchArtifact(runId, name);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = name;
  link.click();
  URL.revokeObjectURL(objectUrl);
}
