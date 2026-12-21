import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getProjectAccess, projectAccessQueryKey } from '../lib/projects-api';
import { useAppDispatch, useAppSelector } from '../store';
import { setProjectAccess } from '../store/slices/project-access-slice';

/** Loads the user's role and permissions in the selected project, so the UI can match them. */
export function ProjectAccessSync() {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const token = useAppSelector((state) => state.auth.token);
  const { data } = useQuery({
    queryKey: projectAccessQueryKey(projectId ?? ''),
    queryFn: () => getProjectAccess(projectId ?? ''),
    enabled: Boolean(projectId && token),
    staleTime: 30_000,
  });

  useEffect(() => {
    dispatch(setProjectAccess(data ?? null));
  }, [data, dispatch]);

  return null;
}
