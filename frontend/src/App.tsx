import { UIProvider } from './context/UIContext';
import { AuthProvider } from './context/AuthContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <UIProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </UIProvider>
  );
}
