import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { iconSizes } from '@quality-intelligence/shared';
import { BRAND_NAME, DASHBOARD_ROUTE } from '@quality-intelligence/shared/tokens';
import { loginSchema } from '@quality-intelligence/shared/types';
import type { LoginInput } from '@quality-intelligence/shared/types';
import { PageLoader } from '../components/page-loader';
import { PixelGrid } from '../components/pixel-grid/pixel-grid';
import type { RedirectState } from '../components/protected-route';
import { assets } from '../config/assets';
import { messages } from '../config/messages';
import { ApiError } from '../lib/api-client';
import { login } from '../lib/auth-api';
import { useAppDispatch, useAuthUser } from '../store';
import { setAuth } from '../store/slices/auth-slice';
import {
  loginAlertSx,
  loginBackdropSx,
  loginCardSx,
  loginFormPanelSx,
  loginFormSx,
  loginLogoSx,
  loginPageSx,
  loginSubtitleSx,
  loginTitleSx,
} from './login-page-styles';

const loginDefaults: LoginInput = { email: '', password: '' };

function getApiErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  if (!(error instanceof ApiError)) return messages.errors.unexpected;
  return error.fieldErrors.length > 0 ? null : error.message;
}

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { isLoggedIn, isRestoring } = useAuthUser();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: loginDefaults,
  });

  const { mutate, isPending, error } = useMutation({
    mutationFn: login,
    onSuccess(session) {
      dispatch(setAuth(session));
    },
    onError(mutationError) {
      if (!(mutationError instanceof ApiError)) return;
      mutationError.fieldErrors.forEach(({ field, message }) => {
        const fieldName = loginSchema.keyof().safeParse(field);
        if (fieldName.success) setError(fieldName.data, { message });
      });
    },
  });

  const redirectTo = (location.state as RedirectState | null)?.from?.pathname ?? DASHBOARD_ROUTE;

  if (isRestoring) return <PageLoader />;
  if (isLoggedIn) return <Navigate to={redirectTo} replace />;

  const apiErrorMessage = getApiErrorMessage(error);

  return (
    <Box component="main" sx={loginPageSx}>
      <Box sx={loginBackdropSx}>
        <PixelGrid />
      </Box>
      <Box sx={loginFormPanelSx}>
        <Paper elevation={6} sx={loginCardSx}>
          <Box component="img" src={assets.logoLockup} alt={BRAND_NAME} sx={loginLogoSx} />
          <Typography variant="h3" component="h1" sx={loginTitleSx}>
            {messages.login.title}
          </Typography>
          <Typography variant="body2" sx={loginSubtitleSx}>
            {messages.login.subtitle}
          </Typography>

          {apiErrorMessage && (
            <Alert severity="error" sx={loginAlertSx}>
              {apiErrorMessage}
            </Alert>
          )}

          <Box
            component="form"
            noValidate
            onSubmit={handleSubmit((values) => mutate(values))}
            sx={loginFormSx}
          >
            <TextField
              {...register('email')}
              type="email"
              label={messages.login.emailLabel}
              autoComplete="email"
              autoFocus
              fullWidth
              disabled={isPending}
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
            />
            <TextField
              {...register('password')}
              type={showPassword ? 'text' : 'password'}
              label={messages.login.passwordLabel}
              autoComplete="current-password"
              fullWidth
              disabled={isPending}
              error={Boolean(errors.password)}
              helperText={errors.password?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={
                          showPassword ? messages.login.hidePassword : messages.login.showPassword
                        }
                        disabled={isPending}
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={isPending}
              startIcon={
                isPending ? <CircularProgress size={iconSizes.sm} color="inherit" /> : undefined
              }
            >
              {isPending ? messages.login.submitting : messages.login.submit}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
