// Archivo: mobile/src/modules/identidad/data/GoogleAuthError.test.ts
import { AppError } from '../../../core/errors/AppError';
import { convertirErrorGoogle } from './GoogleAuthError';

describe('convertirErrorGoogle', () => {
  it('identifies cancellation without treating it as a server failure', () => {
    const error = convertirErrorGoogle({ code: 'CANCELLED', message: 'User cancelled' });
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe('CANCELADO');
  });

  it('explains when the Android credential provider cannot validate the app', () => {
    const error = convertirErrorGoogle({
      code: 'CREDENTIAL_PROVIDER_UNAVAILABLE',
      message: 'Developer console is not set up correctly',
      android: {
        playServicesStatus: 0,
        nativeExceptionType: 'NoCredentialException',
        nativeMessage: 'Developer console is not set up correctly',
      },
    });
    expect(error.code).toBe('SERVIDOR');
    expect(error.message).toContain('paquete Android');
    expect(error.message).toContain('SHA-1');
  });

  it('asks the user to add a Google account when no credentials are available', () => {
    const error = convertirErrorGoogle({ code: 'NO_CREDENTIALS', message: 'No credentials' });
    expect(error.message).toContain('Agregá una cuenta');
  });


  it('explains when iOS has no active window to present Google sign-in', () => {
    const error = convertirErrorGoogle({ code: 'NO_ACTIVE_WINDOW', message: 'No active window' });
    expect(error.code).toBe('VALIDACION');
    expect(error.message).toContain('Ruta Compartida no estaba activa');
  });

  it('handles Play Services update and availability failures', () => {
    const error = convertirErrorGoogle({
      code: 'PLAY_SERVICES_UPDATE_REQUIRED',
      message: 'Update required',
    });
    expect(error.message).toContain('Actualizá Google Play Services');
  });
});
