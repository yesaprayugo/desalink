import { Link } from 'react-router-dom';
import { RoleLoginPage } from '../components/auth/RoleLoginPage';

export function LoginWargaPage() {
  return (
    <RoleLoginPage
      role="warga"
      footer={
        <>
          Belum punya akun?{' '}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Daftar sebagai warga
          </Link>
        </>
      }
    />
  );
}
