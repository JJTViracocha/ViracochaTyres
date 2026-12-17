import { PageHeader } from '../../components/common/ui';
import { AccountSecurityPanel } from '../../components/auth/AccountSecurityPanel';

export default function AdminProfile() {
  return (
    <>
      <PageHeader title="Mi perfil y seguridad" subtitle="Actualice sus datos personales, contraseña y administre sus sesiones activas" />
      <AccountSecurityPanel />
    </>
  );
}
