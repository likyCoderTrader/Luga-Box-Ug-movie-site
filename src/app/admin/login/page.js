import { AuthProvider } from '@/context/AuthContext';
import AdminLogin from '@/components/admin/AdminLogin';

export const metadata = {
  title: 'LugaBox | Admin Login',
  description: 'Secure access to the LugaBox Infrastructure Control console.',
};

export default function AdminLoginPage() {
  return (
    <AuthProvider>
      <AdminLogin />
    </AuthProvider>
  );
}
