// Se compilan los servicios reales del navegador. El test reemplaza solo el transporte.
export { api } from '../../frontend/src/services/api';
export { authService } from '../../frontend/src/services/auth.service';
export { evaluatePassword } from '../../frontend/src/components/auth/PasswordStrength';
