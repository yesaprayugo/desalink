import { Link } from 'react-router-dom';
import { RoleLoginPage } from '../components/auth/RoleLoginPage';

export function LoginAdminDesaPage() {
  return (
    <RoleLoginPage
      role="admin_desa"
      footer={
        <>
          Desa belum bermitra?{' '}
          <Link to="/daftar-mitra" className="font-semibold text-primary hover:underline">
            Ajukan kemitraan desa
          </Link>
        </>
      }
    />
  );
}
