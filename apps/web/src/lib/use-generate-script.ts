import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { testScriptDetailRoute } from '@quality-intelligence/shared/tokens';
import { messages } from '../config/messages';
import { generateScript, scriptQueryKey } from './scripts-api';

export function useGenerateScript() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    meta: { successMessage: messages.toasts.scriptGenerated },
    mutationFn: generateScript,
    onSuccess(script) {
      queryClient.setQueryData(scriptQueryKey(script.id), script);
      queryClient.invalidateQueries({ queryKey: ['scripts'] });
      navigate(testScriptDetailRoute(script.id));
    },
  });
}
