import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { AdminRoute, ProtectedRoute } from './components/ProtectedRoute';
import Loader from './components/Loader';

const AdminLayout = lazy(() => import('./components/AdminLayout'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage'));
const CompanyPreparationPage = lazy(() => import('./pages/CompanyPreparationPage'));
const CollegesPage = lazy(() => import('./pages/CollegesPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const PlacementHubPage = lazy(() => import('./pages/PlacementHubPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'));
const ResourceDetailPage = lazy(() => import('./pages/ResourceDetailPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const UploadPage = lazy(() => import('./pages/UploadPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));

function Page({ component: Component, ...props }) {
  return (
    <Suspense fallback={<Loader label="Loading page" />}>
      <Component {...props} />
    </Suspense>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="admin" element={<AdminRoute><Suspense fallback={<Loader label="Loading admin console" />}><AdminLayout /></Suspense></AdminRoute>}>
        <Route index element={<Page component={AdminPage} section="overview" />} />
        <Route path="students" element={<Page component={AdminPage} section="students" />} />
        <Route path="audit-log" element={<Page component={AdminPage} section="audit-logs" />} />
        <Route path="colleges" element={<Page component={AdminPage} section="colleges" />} />
        <Route path="uploads" element={<Page component={AdminPage} section="uploads" />} />
        <Route path="reports" element={<Page component={AdminPage} section="reports" />} />
        <Route path="categories" element={<Page component={AdminPage} section="categories" />} />
        <Route path="statistics" element={<Page component={AdminPage} section="statistics" />} />
        <Route path="*" element={<Page component={AdminPage} section="overview" />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Page component={HomePage} />} />
        <Route path="explore" element={<Page component={ExplorePage} />} />
        <Route path="placements" element={<Page component={PlacementHubPage} />} />
        <Route path="placements/:slug" element={<Page component={CompanyPreparationPage} />} />
        <Route path="register" element={<Page component={AuthPage} mode="signup" />} />
        <Route path="privacy" element={<Page component={LegalPage} kind="privacy" />} />
        <Route path="terms" element={<Page component={LegalPage} kind="terms" />} />
        <Route path="login" element={<Page component={AuthPage} mode="login" />} />
        <Route path="signup" element={<Page component={AuthPage} mode="signup" />} />
        <Route path="forgot-password" element={<Page component={ForgotPasswordPage} />} />
        <Route path="reset-password/:token" element={<Page component={ResetPasswordPage} />} />
        <Route path="verify-email/:token" element={<Page component={VerifyEmailPage} />} />
        <Route path="resources" element={<Page component={ExplorePage} />} />
        <Route path="resources/:id" element={<Page component={ResourceDetailPage} />} />
        <Route path="users/:id" element={<Page component={PublicProfilePage} />} />
        <Route path="colleges" element={<Page component={CollegesPage} />} />
        <Route path="dashboard" element={<ProtectedRoute><Page component={DashboardPage} /></ProtectedRoute>} />
        <Route path="upload" element={<ProtectedRoute><Page component={UploadPage} /></ProtectedRoute>} />
        <Route path="bookmarks" element={<ProtectedRoute><Page component={BookmarksPage} /></ProtectedRoute>} />
        <Route path="profile" element={<ProtectedRoute><Page component={ProfilePage} /></ProtectedRoute>} />
        <Route path="*" element={<Page component={NotFoundPage} />} />
      </Route>
    </Routes>
  );
}
