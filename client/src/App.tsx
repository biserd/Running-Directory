import { Redirect, Switch, Route } from "wouter";
import { QueryClientProvider, QueryClient, HydrationBoundary, DehydratedState } from "@tanstack/react-query";
import { queryClient as defaultQueryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { LoginModal } from "@/components/login-modal";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import RacesHub from "@/pages/races/index";
import RacesUSAPage from "@/pages/races/usa";
import RacesCityPage from "@/pages/races/city";
import RacesYearPage from "@/pages/races/year";
import RacesNearbyPage from "@/pages/races/nearby";
import RaceDetail from "@/pages/races/detail";
import MapPage from "@/pages/map";
import RoutesHub from "@/pages/routes/index";
import RoutesStatePage from "@/pages/routes/state";
import RoutesCityPage from "@/pages/routes/city";
import RouteDetail from "@/pages/routes/detail";
import ToolsHub from "@/pages/tools/index";
import ToolDetail from "@/pages/tools/detail";
import GuidesHub from "@/pages/guides/index";
import CollectionsHub from "@/pages/collections/index";
import CollectionDetail from "@/pages/collections/detail";
import InfluencersHub from "@/pages/influencers/index";
import InfluencerDetail from "@/pages/influencers/detail";
import PodcastsHub from "@/pages/podcasts/index";
import PodcastDetail from "@/pages/podcasts/detail";
import BooksHub from "@/pages/books/index";
import BookDetail from "@/pages/books/detail";
import StateHub from "@/pages/state/index";
import CityHub from "@/pages/state/city";
import TermsOfService from "@/pages/terms";
import PrivacyPolicy from "@/pages/privacy";
import AboutPage from "@/pages/about";
import ContactPage from "@/pages/contact";
import BlogPage from "@/pages/blog";
import BlogPostPage from "@/pages/blog-post";
import { RaceGuidePage, RaceGuidesIndex } from "@/pages/race-guides";
import { RACE_GUIDES_HREF } from "@shared/race-guides";
import AuthVerifyPage from "@/pages/auth/verify";
import FavoritesPage from "@/pages/favorites";
import AlertsPage from "@/pages/alerts";
import RaceShopperPage from "@/pages/race-shopper";
import ComparePage from "@/pages/compare";
import { PriceWatchPage } from "@/pages/coming-soon";
import ThisWeekendPage from "@/pages/this-weekend";
import ForOrganizersPage from "@/pages/organizers/for-organizers";
import OrganizerDashboardPage from "@/pages/organizers/dashboard";
import OrganizerDetailPage from "@/pages/organizers/detail";
import AuthVerifyClaimPage from "@/pages/auth/verify-claim";
import TurkeyTrotsPage from "@/pages/seo/turkey-trots";
import CityDistancePage from "@/pages/seo/city-distance";
import StateDistancePage from "@/pages/seo/state-distance";
import BestPage from "@/pages/seo/best";
import BestDistanceMonthPage from "@/pages/seo/best-distance-month";
import RaceVsRacePage from "@/pages/seo/race-vs-race";
import ConstraintPage from "@/pages/seo/constraint";
import SeriesDetailPage from "@/pages/series/detail";
import PricingPage from "@/pages/pricing";
import DevelopersPage from "@/pages/developers";
import ReportsHubPage from "@/pages/reports/index";
import ReportDetailPage from "@/pages/reports/detail";
import AdminMonetizationPage from "@/pages/admin/monetization";

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/auth/verify" component={AuthVerifyPage} />
      <Route path="/auth/verify-claim" component={AuthVerifyClaimPage} />
      <Route path="/favorites" component={FavoritesPage} />
      <Route path="/alerts" component={AlertsPage} />
      <Route path="/races" component={RacesHub} />
      <Route path="/races/usa" component={RacesUSAPage} />
      <Route path="/races/state/:state/city/:city" component={RacesCityPage} />
      <Route path="/races/state/:state/page/:page" component={RacesHub} />
      <Route path="/races/state/:state" component={RacesHub} />
      <Route path="/races/year/:year/month/:month" component={RacesYearPage} />
      <Route path="/races/year/:year" component={RacesYearPage} />
      <Route path="/races/nearby" component={RacesNearbyPage} />
      <Route path="/map" component={MapPage} />
      <Route path="/races/:slug" component={RaceDetail} />
      <Route path="/routes" component={RoutesHub} />
      <Route path="/routes/state/:state/city/:city" component={RoutesCityPage} />
      <Route path="/routes/state/:state" component={RoutesStatePage} />
      <Route path="/routes/:slug" component={RouteDetail} />
      <Route path="/tools" component={ToolsHub} />
      <Route path="/tools/:slug" component={ToolDetail} />
      <Route path="/guides" component={GuidesHub} />
      <Route path="/collections" component={CollectionsHub} />
      <Route path="/collections/:slug" component={CollectionDetail} />
      <Route path="/influencers" component={InfluencersHub} />
      <Route path="/influencers/:slug" component={InfluencerDetail} />
      <Route path="/podcasts" component={PodcastsHub} />
      <Route path="/podcasts/:slug" component={PodcastDetail} />
      <Route path="/books" component={BooksHub} />
      <Route path="/books/:slug" component={BookDetail} />
      <Route path="/state/:state/city/:city" component={CityHub} />
      <Route path="/state/:state" component={StateHub} />
      <Route path="/terms" component={TermsOfService} />
      <Route path="/privacy" component={PrivacyPolicy} />
      <Route path="/about" component={AboutPage} />
      <Route path="/contact" component={ContactPage} />
      <Route path="/blog" component={BlogPage} />
      <Route path="/blog/:slug" component={BlogPostPage} />
      <Route path={RACE_GUIDES_HREF} component={RaceGuidesIndex} />
      <Route path={`${RACE_GUIDES_HREF}/:state`} component={RaceGuidePage} />
      <Route path="/race-shopper/:goal" component={RaceShopperPage} />
      <Route path="/race-shopper" component={RaceShopperPage} />
      <Route path="/shopper/:goal" component={RaceShopperPage} />
      <Route path="/shopper" component={RaceShopperPage} />
      <Route path="/compare" component={ComparePage} />
      <Route path="/this-weekend" component={ThisWeekendPage} />
      <Route path="/best/this-weekend"><Redirect to="/this-weekend" /></Route>
      <Route path="/price-watch" component={PriceWatchPage} />
      <Route path="/organizers/dashboard" component={OrganizerDashboardPage} />
      <Route path="/organizers/:slug" component={OrganizerDetailPage} />
      <Route path="/organizers" component={ForOrganizersPage} />
      <Route path="/for-organizers" component={ForOrganizersPage} />
      <Route path="/series/:slug" component={SeriesDetailPage} />
      <Route path="/pricing" component={PricingPage} />
      <Route path="/developers" component={DevelopersPage} />
      <Route path="/reports" component={ReportsHubPage} />
      <Route path="/reports/:metro/:distance" component={ReportDetailPage} />
      <Route path="/admin/monetization" component={AdminMonetizationPage} />
      <Route path="/turkey-trots/:metro" component={TurkeyTrotsPage} />
      <Route path="/turkey-trots" component={TurkeyTrotsPage} />
      <Route path="/best-races/:distance/:month" component={BestDistanceMonthPage} />
      <Route path="/vs/:slugs" component={RaceVsRacePage} />
      <Route path="/best/:slug" component={BestPage} />
      <Route path="/walker-friendly-5k/:metro" component={ConstraintPage} />
      <Route path="/stroller-friendly-5k/:metro" component={ConstraintPage} />
      <Route path="/state/:state/:distance" component={StateDistancePage} />
      <Route path="/:metro/:distance/:month" component={CityDistancePage} />
      <Route path="/:metro/:distance" component={CityDistancePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

interface AppProps {
  queryClient?: QueryClient;
  dehydratedState?: DehydratedState;
}

export default function App({ queryClient, dehydratedState }: AppProps = {}) {
  const client = queryClient || defaultQueryClient;

  return (
    <QueryClientProvider client={client}>
      <HydrationBoundary state={dehydratedState}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <LoginModal />
            <AppRouter />
          </TooltipProvider>
        </AuthProvider>
      </HydrationBoundary>
    </QueryClientProvider>
  );
}
