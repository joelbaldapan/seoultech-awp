import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../auth/AuthContext';
import { AuthPage } from '../auth/AuthPage';
import { RequireAuth } from '../auth/RequireAuth';
import { LocationProvider } from '../location/LocationContext';
import { AppShell } from './AppShell';
import { DueCountProvider } from './DueCountContext';
import { features } from './features';
import { NotFoundPage } from './NotFoundPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LocationProvider>
          <Routes>
            <Route path="/signin" element={<AuthPage mode="signin" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route
              element={
                <RequireAuth>
                  <DueCountProvider>
                    <AppShell features={features} />
                  </DueCountProvider>
                </RequireAuth>
              }
            >
              {features.map(({ id, path, Page }) => (
                <Route key={id} path={path} element={<Page />} />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </LocationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
