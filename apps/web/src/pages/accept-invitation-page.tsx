import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { BRAND_NAME, LOGIN_ROUTE, PASSWORD_MIN_LENGTH } from '@quality-intelligence/shared/tokens';
import { QiLoader } from '../components/qi-loader';
import { assets } from '../config/assets';
import { adminMessages } from '../config/admin-messages';
import { formatDateTime } from '../lib/format-date';
import { getApiErrorMessage } from '../lib/form-errors';
import { acceptInvitation, previewInvitation } from '../lib/rbac-api';
import { loginCardSx, loginLogoSx, loginPageSx, loginTitleSx } from './login-page-styles';

const text = adminMessages.accept;

/**
 * Public page the invitation email links to. The token stays in this page only: it is sent to
 * the API to show the invitation and to accept it, and is never stored in the browser.
 */
export default function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const preview = useQuery({
    queryKey: ['invitation-preview', token],
    queryFn: () => previewInvitation(token),
    enabled: token.length > 0,
    retry: false,
  });
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const accept = useMutation({ mutationFn: acceptInvitation });

  const first = firstName || preview.data?.firstName || '';
  const last = lastName || preview.data?.lastName || '';
  const tooShort = password.length < PASSWORD_MIN_LENGTH;
  const mismatch = password !== confirm;
  const invalid = !first.trim() || !last.trim() || tooShort || mismatch;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    accept.mutate({ token, firstName: first.trim(), lastName: last.trim(), password });
  };

  return (
    <Box component="main" sx={loginPageSx}>
      <Paper
        elevation={0}
        sx={{
          ...loginCardSx,
          maxWidth: 520,
          p: 4,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <Box component="img" src={assets.logoLockup} alt={BRAND_NAME} sx={loginLogoSx} />
        <Typography variant="h4" component="h1" sx={loginTitleSx}>
          {text.title}
        </Typography>
        {!token && <Alert severity="error">{text.missingToken}</Alert>}
        {preview.isPending && token && <QiLoader caption={text.loading} />}
        {preview.isError && <Alert severity="error">{getApiErrorMessage(preview.error)}</Alert>}
        {accept.isSuccess && (
          <>
            <Alert severity="success">{text.done}</Alert>
            <Button component={RouterLink} to={LOGIN_ROUTE} variant="contained">
              {text.goToLogin}
            </Button>
          </>
        )}
        {preview.data && !accept.isSuccess && (
          <Box
            component="form"
            noValidate
            onSubmit={submit}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <Typography>
              {text.intro(preview.data.inviterName, preview.data.organizationName)}
            </Typography>
            <Typography variant="body2">{text.role(preview.data.roleName)}</Typography>
            {preview.data.projects.length > 0 && (
              <Box>
                <Typography variant="body2" fontWeight={600}>
                  {text.projects}
                </Typography>
                {preview.data.projects.map((project) => (
                  <Typography key={project.name} variant="body2">
                    {project.name} ({project.roleName})
                  </Typography>
                ))}
              </Box>
            )}
            <Typography variant="body2" color="text.secondary">
              {text.expires(formatDateTime(preview.data.expiresAt))}
            </Typography>
            <TextField label={text.email} value={preview.data.email} disabled fullWidth />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label={text.firstName}
                value={first}
                onChange={(event) => setFirstName(event.target.value)}
                error={touched && !first.trim()}
                required
                fullWidth
              />
              <TextField
                label={text.lastName}
                value={last}
                onChange={(event) => setLastName(event.target.value)}
                error={touched && !last.trim()}
                required
                fullWidth
              />
            </Box>
            <TextField
              label={text.password}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={touched && tooShort}
              helperText={adminMessages.employees.passwordHelper.split('.')[0]}
              required
              fullWidth
            />
            <TextField
              label={text.confirmPassword}
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              error={touched && mismatch}
              helperText={touched && mismatch ? text.mismatch : undefined}
              required
              fullWidth
            />
            {accept.isError && <Alert severity="error">{getApiErrorMessage(accept.error)}</Alert>}
            <Button type="submit" variant="contained" disabled={accept.isPending}>
              {text.submit}
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
