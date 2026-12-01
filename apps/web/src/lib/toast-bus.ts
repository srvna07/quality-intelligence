import type { AlertColor } from '@mui/material/Alert';

type ToastListener = (message: string, severity: AlertColor) => void;

const listeners = new Set<ToastListener>();

export const toastBus = {
  emit(message: string, severity: AlertColor = 'success') {
    listeners.forEach((listener) => listener(message, severity));
  },
  subscribe(listener: ToastListener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
