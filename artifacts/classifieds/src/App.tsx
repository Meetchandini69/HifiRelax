import { privatePageTitle } from "../../../lib/publicSeo";
import { useSEO } from "@/hooks/useSEO";
import { useLocation, Switch, Redirect, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { Toaster } from "sonner";
import { lazy, Suspense } from "react";

import HomePage from "@/pages/HomePage";
const BlogPage = lazy(() => import("@/pages/BlogPage"));
const BlogPostPage = lazy(() => import("@/pages/BlogPostPage"));
import CustomPage from "@/pages/CustomPage";
const AdminBlogPage = lazy(() => import("@/pages/admin/AdminBlogPage"));
import ListingsPage from "@/pages/ListingsPage";
import LocationPage from "@/pages/LocationPage";
import StatePage from "@/pages/StatePage";
import ProfilePage from "@/pages/ProfilePage";
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const PostProfilePage = lazy(() => import("@/pages/PostProfilePage"));
const AdminDashboardPage = lazy(() => import("@/pages/admin/AdminDashboardPage"));
const AdminProfilesPage = lazy(() => import("@/pages/admin/AdminProfilesPage"));
const AdminLocationsPage = lazy(() => import("@/pages/admin/AdminLocationsPage"));
const AdminSettingsPage = lazy(() => import("@/pages/admin/AdminSettingsPage"));
const AdminBoostsPage = lazy(() => import("@/pages/admin/AdminBoostsPage"));
const AdminPageContentPage = lazy(() => import("@/pages/admin/AdminPageContentPage"));
const AdminUsersPage = lazy(() => import("@/pages/admin/AdminUsersPage"));
const BoostPage = lazy(() => import("@/pages/BoostPage"));
const UserSettingsPage = lazy(() => import("@/pages/UserSettingsPage"));
import DisclaimerModal from "@/components/DisclaimerModal";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

function PrivateMeta({ path }: { path: string }) {
  const title = privatePageTitle(path);
  useSEO({ title, description: title, privatePage: true });
  return null;
}

function RouteMeta() {
  const [path] = useLocation();
  return /^\/(admin|dashboard|login|register)(\/|$)/.test(path) ? <PrivateMeta path={path} /> : null;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/blog" component={BlogPage} />
      <Route path="/blog/:slug" component={BlogPostPage} />
      <Route path="/pages/:slug" component={CustomPage} />
      <Route path="/admin/blog" component={AdminBlogPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/dashboard" component={DashboardPage} />
      <Route path="/dashboard/post" component={PostProfilePage} />
      <Route path="/admin" component={AdminDashboardPage} />
      <Route path="/admin/profiles" component={AdminProfilesPage} />
      <Route path="/admin/locations" component={AdminLocationsPage} />
      <Route path="/admin/settings" component={AdminSettingsPage} />
      <Route path="/admin/boosts" component={AdminBoostsPage} />
      <Route path="/admin/page-content" component={AdminPageContentPage} />
      <Route path="/admin/users" component={AdminUsersPage} />
      <Route path="/dashboard/boost/:profileId" component={BoostPage} />
      <Route path="/dashboard/settings" component={UserSettingsPage} />

      <Route path="/escorts" component={ListingsPage} />
      <Route path="/escorts/:slug/:profile_slug" component={ProfilePage} />
      <Route path="/tamilnadu"><Redirect to="/escorts/tamilnadu" replace /></Route>
      <Route path="/escorts/tamilnadu"><StatePage slug="tamilnadu" /></Route>
      <Route path="/escorts/:slug" component={LocationPage} />
      <Route path="/:state_slug"><StatePage /></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <AuthProvider>
          <DisclaimerModal />
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            {/* Admin, account and blog pages load on demand to keep the public bundle small */}
            <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
              <RouteMeta />
              <Router />
            </Suspense>
          </WouterRouter>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </SettingsProvider>
    </QueryClientProvider>
  );
}
