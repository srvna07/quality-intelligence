import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ENVIRONMENT_LABELS } from '@quality-intelligence/shared/tokens';
import type { Environment, Project } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { getApiErrorMessage } from '../../lib/form-errors';
import { deleteEnvironment, deleteProject, projectsQueryKey } from '../../lib/projects-api';
import { useAppDispatch, useAppSelector } from '../../store';
import { clearProjectContext } from '../../store/slices/project-context-slice';
import { ConfirmDialog } from '../confirm-dialog';

export type DeleteTarget =
  | { kind: 'project'; project: Project }
  | { kind: 'environment'; project: Project; environment: Environment };

export interface DeleteTargetDialogProps {
  target: DeleteTarget | null;
  onClose: () => void;
}

const removeTarget = (target: DeleteTarget) =>
  target.kind === 'project'
    ? deleteProject(target.project.id)
    : deleteEnvironment(target.project.id, target.environment.id);

const affectsSelection = (
  target: DeleteTarget,
  selection: { projectId: string | null; environmentId: string | null },
) =>
  target.kind === 'project'
    ? target.project.id === selection.projectId
    : target.environment.id === selection.environmentId;

export function DeleteTargetDialog({ target, onClose }: DeleteTargetDialogProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const selection = useAppSelector((state) => state.projectContext);

  const { mutate, isPending, error, reset } = useMutation({
    meta: { successMessage: messages.toasts.deleted },
    mutationFn: removeTarget,
    onSuccess(_result, removed) {
      queryClient.invalidateQueries({ queryKey: projectsQueryKey });
      if (affectsSelection(removed, selection)) dispatch(clearProjectContext());
      onClose();
    },
  });

  const close = () => {
    reset();
    onClose();
  };

  if (!target) return null;
  const isProject = target.kind === 'project';

  return (
    <ConfirmDialog
      open
      title={isProject ? messages.projects.deleteProject : messages.projects.deleteEnvironment}
      message={
        isProject
          ? messages.projects.deleteProjectMessage(target.project.name)
          : messages.projects.deleteEnvironmentMessage(ENVIRONMENT_LABELS[target.environment.name])
      }
      confirmText={isProject ? target.project.name : undefined}
      confirmLabel={messages.common.delete}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onConfirm={() => mutate(target)}
      onClose={close}
    />
  );
}
