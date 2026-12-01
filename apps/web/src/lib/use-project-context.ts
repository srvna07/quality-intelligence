import { useQuery } from '@tanstack/react-query';
import { useAppSelector } from '../store';
import { listProjects, projectsQueryKey } from './projects-api';

export function useProjectContext() {
  const { projectId, environmentId } = useAppSelector((state) => state.projectContext);
  const { data: projects } = useQuery({ queryKey: projectsQueryKey, queryFn: listProjects });
  const project = projects?.find((item) => item.id === projectId) ?? null;
  const environment = project?.environments.find((item) => item.id === environmentId) ?? null;

  return { projectId, environmentId, project, environment };
}
