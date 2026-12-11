import { getPlayEntitlement, isPlayAndroid, restorePlayPurchases, subscriptionChanged } from "./services/playBilling"
import AdvisorDiscoveries from "./components/conseiller/AdvisorDiscoveries"
import { useCallback, useState, useEffect } from "react"
import { useAuth } from "./hooks/useAuth"
import { useLanguage } from "./hooks/useLanguage"
import { buildExplicitBudgetEvidence } from "./services/ai/proactiveAdvisor"
import { useTransactions } from "./hooks/useTransactions"
import { useBudgets } from "./hooks/useBudgets"
import { useProfile } from "./hooks/useProfile"
import { useUserAbonnements } from "./hooks/useUserAbonnements"
import { useCustomBudgets } from "./hooks/useCustomBudgets"
import { useMonthlyHistory } from "./hooks/useMonthlyHistory"

import { supabase } from "./services/supabase"
import { filterOpportunitiesByTerritory } from "./utils/opportunities"
import { syncProfileIncomeForCurrentMonth } from "./services/income/profileIncomeService"

import LoginPage from "./components/auth/LoginPage"
import RegisterPage from "./components/auth/RegisterPage"
import AuthCallbackPage from "./components/auth/AuthCallbackPage"
import AuthLoadingScreen from "./components/auth/AuthLoadingScreen"
import Sidebar from "./components/sidebar/Sidebar"
import Header from "./components/header/Header"
import AddTransactionModal from "./components/modals/AddTransactionModal"
import EditTransactionModal from "./components/modals/EditTransactionModal"
import Dashboard from "./components/dashboard/Dashboard"
import HomePage from "./pages/HomePage"
import RevenusPage from "./components/dashboard/RevenusPage"
import DepensesPage from "./components/dashboard/DepensesPage"
import SoldePage from "./components/dashboard/SoldePage"
import ProfilePage from "./components/profile/ProfilePage"
import PremiumPage from "./components/premium/PremiumPage"
import AbonnementsPage from "./components/abonnements/AbonnementsPage"
import AidesPage from "./components/aides/AidesPage"
import HistoriquePage from "./components/historique/HistoriquePage"
import OpportunitesPage from "./components/opportunites/OpportunitesPage"
import ContactPage from "./components/contact/ContactPage"
import ConseillerPage from "./components/conseiller/ConseillerPage"
import ReceiptsPage from "./features/receipts/pages/ReceiptsPage"
import ShoppingHubPage from "./features/shopping/pages/ShoppingHubPage"
import ShoppingPremiumGate from "./components/premium/ShoppingPremiumGate"
import ShoppingInsightsPage from "./features/shopping/pages/ShoppingInsightsPage"
import SavingsPage from "./pages/SavingsPage"
import ShoppingListPage from "./pages/ShoppingListPage"
import StatisticsPage from "./pages/StatisticsPage"
import RewardsPage from "./pages/RewardsPage"
import GoodDealsPage from "./pages/GoodDealsPage"
import GoodDealsReviewPage from "./pages/admin/GoodDealsReviewPage"
import RetailPriceValidationPage from "./pages/admin/RetailPriceValidationPage"
import AdvisorRestrictionsPage from "./pages/admin/AdvisorRestrictionsPage"
import PremiumLandingPage from "./pages/PremiumLandingPage"
import PublicHomePage from "./pages/PublicHomePage"
import PrivacyPage from "./pages/PrivacyPage"
import LegalNoticesPage from "./pages/LegalNoticesPage"
import TermsPage from "./pages/TermsPage"
import SuppressionComptePage from "./pages/SuppressionComptePage"
import ResetPasswordPage from "./pages/ResetPasswordPage"
import { BkIcons } from "./components/icons-budgetkazpei"
import { createColorAliases, ds } from "./styles/designSystem"
import { useTheme } from "./styles/ThemeProvider"
import AppLogo from "./components/AppLogo"
import { getPlanFlags, normalizePlan } from "./config/plans"
import { createAdvisorHandoff, storeAdvisorHandoff } from "./services/advisorHandoff"
import { resolveAppSectionTarget } from "./services/appSectionNavigation"
import {
  APP_ROUTE,
  GOOD_DEALS_REVIEW_ADMIN_ROUTE,
  LOGIN_ROUTE,
  RETAIL_PRICE_VALIDATION_ADMIN_ROUTE,
  REGISTER_ROUTE,
  ROUTE_CHANGE_EVENT,
  getCurrentLocation,
  navigate,
  resolveAuthRoute,
} from "./services/authNavigation"

const COLORS = createColorAliases()

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024)

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 1024)
    window.addEventListener("resize", handler)
    return () => window.removeEventListener("resize", handler)
  }, [])

  return isMobile
}

export default function App() {
  const auth = useAuth()
  const location = useRouteLocation()
  const route = resolveAuthRoute({
    pathname: location.pathname,
    search: location.search,
    isAuthenticated: Boolean(auth.user),
    hasAuthenticatedBefore: Boolean(auth.hasAuthenticatedBefore),
    loading: auth.loading,
  })

  if (route.type === "loading") return <AuthLoadingScreen />
  if (route.type === "redirect") return <RouteRedirect to={route.to} replace={route.replace} />
  if (route.type === "auth-callback") return <AuthCallbackPage />

  if (route.page === "privacy") return <PrivacyPage />
  if (route.page === "mentions-legales") return <LegalNoticesPage />
  if (route.page === "terms") return <TermsPage />
  if (route.page === "suppression-compte") return <SuppressionComptePage />
  if (route.page === "reset-password") return <ResetPasswordPage />
  if (route.page === "premium") {
    return <PremiumLandingPage isAuthenticated={Boolean(auth.user)} email={auth.user?.email} userId={auth.user?.id} />
  }

  // Remount the authenticated shell when leaving auth or changing account.
  // In-app navigation must not survive a logout, but token refreshes keep it intact.
  if (route.page === "login") {
    return <BudgetKazPeiApp key="auth-form" auth={auth} initialAuthPage="login" next={route.next} />
  }

  if (route.page === "register") {
    return <BudgetKazPeiApp key="auth-form" auth={auth} initialAuthPage="register" next={route.next} />
  }

  if (route.page === "app") {
    return <BudgetKazPeiApp key={auth.user?.id || "signed-out"} auth={auth} initialAuthPage="login" next={APP_ROUTE} initialAppSection={new URLSearchParams(location.search).get("section") === "premium" ? "premium" : "dashboard"} initialPathname={location.pathname} />
  }

  if (route.page === "admin-good-deals-review") {
    return (
      <BudgetKazPeiApp
        key={auth.user?.id || "signed-out"}
        auth={auth}
        initialAuthPage="login"
        next={GOOD_DEALS_REVIEW_ADMIN_ROUTE}
        initialAppSection="goodDealsAdminReview"
        initialPathname={location.pathname}
      />
    )
  }

  if (route.page === "admin-retail-price-review") {
    return (
      <BudgetKazPeiApp
        key={auth.user?.id || "signed-out"}
        auth={auth}
        initialAuthPage="login"
        next={RETAIL_PRICE_VALIDATION_ADMIN_ROUTE}
        initialAppSection="retailPriceAdminReview"
        initialPathname={location.pathname}
      />
    )
  }

  return <PublicHomePage isAuthenticated={Boolean(auth.user)} />
}

function useRouteLocation() {
  const [location, setLocation] = useState(getCurrentLocation)

  useEffect(() => {
    const updateLocation = () => setLocation(getCurrentLocation())

    window.addEventListener("popstate", updateLocation)
    window.addEventListener(ROUTE_CHANGE_EVENT, updateLocation)

    return () => {
      window.removeEventListener("popstate", updateLocation)
      window.removeEventListener(ROUTE_CHANGE_EVENT, updateLocation)
    }
  }, [])

  return location
}

function RouteRedirect({ to, replace = true }) {
  useEffect(() => {
    navigate(to, { replace })
  }, [to, replace])

  return <AuthLoadingScreen />
}

function BudgetKazPeiApp({
  auth,
  initialAuthPage = "login",
  next = APP_ROUTE,
  initialAppSection = "dashboard",
  initialPathname = APP_ROUTE,
}) {
  const contextAuth = useAuth()
  const {
    user,
    loading,
    authMessage,
    clearAuthMessage,
    signIn,
    signUp,
    signOut,
    signInWithGoogle,
    resetPassword,
  } = auth || contextAuth

  const authPage = initialAuthPage
  const initialSectionTarget = resolveAppSectionTarget(initialAppSection)
  const [activeNav, setActiveNav] = useState(initialSectionTarget.section)
  const [shoppingTab, setShoppingTab] = useState(initialSectionTarget.shoppingTab || "overview")
  const [advisorDiscoveryTarget, setAdvisorDiscoveryTarget] = useState(null)
  const [advisorReturnSection, setAdvisorReturnSection] = useState(null)
  const [goodDealsNavigationTarget, setGoodDealsNavigationTarget] = useState(
    initialSectionTarget.context ? { ...initialSectionTarget.context, goodDealsView: initialSectionTarget.goodDealsView } : null,
  )
  const [showModal, setShowModal] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState(null)
  const [subscriptionPlan, setSubscriptionPlan] = useState("free")
  const [subscriptionHasBillingRecord, setSubscriptionHasBillingRecord] = useState(false)
  const [subscriptionLoading, setSubscriptionLoading] = useState(true)
  const [dashboardOpportunitiesCount, setDashboardOpportunitiesCount] = useState(0)
  const { themeName } = useTheme()

  const isMobile = useIsMobile()
  const { lang, toggleLang, t } = useLanguage()

  const appT = Object.assign(
    (section, key) => {
      if (section === "nav" && key === "goodDeals") {
        return lang === "fr" ? "Mes bons plans" : "Mon bann bon plan"
      }

      return t(section, key)
    },
    { lang },
  )

  const {
    transactions,
    allTransactions,
    fetchTransactions,
    loading: transactionsLoading,
    addTransaction,
    updateTransaction,
  } = useTransactions(user?.id)

  const { profile, loading: profileLoading } = useProfile(user?.id)
  const isAdmin = profile?.is_admin === true

  useEffect(() => {
    let canceled = false
    let timer = null
    let attempts = 0
    const returningFromCheckout = typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("premium_retour") === "1"

    async function loadSubscriptionPlan(claimCheckout = true) {
      if (!user?.id) {
        setSubscriptionPlan("free")
        setSubscriptionHasBillingRecord(false)
        return false
      }

      try {
        // A verified account may claim a Stripe checkout delivered before
        // the return redirect. Never trust a query string as proof of payment.
        if (claimCheckout) {
          const claim = await supabase.rpc("claim_budgetkazpei_stripe_subscription")
          if (claim.error) console.warn("Liaison Stripe différée", claim.error.code)
        }
        const { data, error } = await supabase
          .from("user_subscriptions")
          .select("plan, status, updated_at")
          .eq("user_id", user?.id)
          .order("updated_at", { ascending: false })
          .limit(10)

        if (error) throw error
        const playPremium = await getPlayEntitlement(user.id)
        const rows = Array.isArray(data) ? data : []
        const active = rows.find(row => ["active", "trialing"].includes(row.status))
        if (!canceled) {
          // A canceled subscription takes precedence over outdated profile
          // flags; profile fallback is reserved for genuine legacy accounts.
          setSubscriptionHasBillingRecord(rows.length > 0 || playPremium)
          setSubscriptionPlan(rows.length > 0 || playPremium
            ? (active?.plan || (playPremium ? "premium" : "free"))
            : (profile?.plan || "free"))
        }
        return Boolean(active || playPremium)
      } catch (error) {
        console.error("Erreur chargement abonnement:", error)
        if (!canceled) {
          setSubscriptionHasBillingRecord(true)
          setSubscriptionPlan("free")
        }
        return false
      }
    }

    async function refreshAfterCheckout() {
      const paid = await loadSubscriptionPlan()
      if (canceled) return
      if (returningFromCheckout && !paid && attempts < 10) {
        // Stripe webhook delivery is asynchronous. Retry briefly after the
        // verified checkout redirect; no local entitlement is granted here.
        attempts += 1
        timer = window.setTimeout(refreshAfterCheckout, 2500)
        return
      }
      setSubscriptionLoading(false)
      if (returningFromCheckout && paid && typeof window !== "undefined") {
        const url = new URL(window.location.href)
        url.searchParams.delete("premium_retour")
        url.searchParams.delete("session_id")
        window.history.replaceState(window.history.state, "", url.toString())
      }
    }

    let rechecking = false
    async function recheckSubscription() {
      if (!user?.id || canceled || rechecking || document.visibilityState !== "visible") return
      rechecking = true
      try {
        await loadSubscriptionPlan(false)
      } finally {
        rechecking = false
      }
    }

    setSubscriptionLoading(true)
    refreshAfterCheckout()
    const refreshPlayEntitlement = () => { void loadSubscriptionPlan(false) }
    window.addEventListener(subscriptionChanged, refreshPlayEntitlement)
    window.addEventListener("focus", recheckSubscription)
    document.addEventListener("visibilitychange", recheckSubscription)
    const subscriptionInterval = window.setInterval(recheckSubscription, 120000)
    return () => {
      canceled = true
      if (timer !== null) window.clearTimeout(timer)
      window.clearInterval(subscriptionInterval)
      window.removeEventListener(subscriptionChanged, refreshPlayEntitlement)
      window.removeEventListener("focus", recheckSubscription)
      document.removeEventListener("visibilitychange", recheckSubscription)
    }
  }, [user?.id, profile?.plan])

  useEffect(() => {
    if (!isPlayAndroid || !user?.id) return
    let lastSync = 0
    function syncPlayOnForeground() {
      if (document.visibilityState !== "visible" || Date.now() - lastSync < 30_000) return
      lastSync = Date.now()
      void restorePlayPurchases().catch(() => {})
    }
    syncPlayOnForeground()
    document.addEventListener("visibilitychange", syncPlayOnForeground)
    return () => document.removeEventListener("visibilitychange", syncPlayOnForeground)
  }, [user?.id])

  const plan = normalizePlan(subscriptionPlan || profile?.plan || "free")
  const planFlags = getPlanFlags(plan, subscriptionHasBillingRecord ? {} : {
    isPremium: profile?.premium === true || profile?.is_premium === true,
    isPremiumPlus: profile?.premium_plus === true,
  })
  const isPremium = !subscriptionLoading && planFlags.isPremium
  const isPremiumPlus = !subscriptionLoading && planFlags.isPremiumPlus

  const hasPremiumAccess = isPremium || isPremiumPlus

  const { customBudgets, saveBudgets, loading: budgetTargetsLoading } = useCustomBudgets(
    user?.id,
    hasPremiumAccess
  )

  const {
    abonnements,
    loading: abonnementsLoading,
    updateAbonnement,
    addAbonnement,
    deleteAbonnement,
    resetAbonnements,
  } = useUserAbonnements(user?.id)

  async function handleAddAbonnement(payload = {}) {
    const cleanPayload = {
      nom: payload.nom || "Nouvelle charge fixe",
      categorie: payload.categorie || "divers",
      montant: payload.montant || "0",
      color: payload.color || "#94A3B8",
      emoji: payload.emoji || "",
    }

    return addAbonnement(cleanPayload)
  }

  const {
    historiques,
    loading: historiqueLoading,
    savePreviousMonthHistory,
  } = useMonthlyHistory(user?.id, hasPremiumAccess)

  const {
    revenus,
    depenses,
    solde,
    chargesFixes,
    depensesVariables,
    resteAVivre,
    tauxChargesFixes,
    byCategory,
    pieData,
  } = useBudgets(transactions, abonnements, customBudgets)

  useEffect(() => {
    if (!user) {
      // This effect synchronizes transient authenticated UI state with an
      // external authentication change.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowSidebar(false)
      setShowModal(false)
      setEditingTransaction(null)
      setSubscriptionPlan("free")
    }
  }, [user])

  useEffect(() => {
    if (!isMobile) {
      // The viewport subscription lives in useIsMobile; close its transient
      // drawer when that external viewport state switches to desktop.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowSidebar(false)
    }
  }, [isMobile])

  useEffect(() => {
    if (!user?.id || !hasPremiumAccess) return
    if (typeof savePreviousMonthHistory !== "function") return

    savePreviousMonthHistory().catch(error => {
      console.error("Erreur archivage automatique mensuel:", error)
    })
  }, [user?.id, hasPremiumAccess, savePreviousMonthHistory])

  useEffect(() => {
    if (!user?.id || !profile?.id) return

    syncProfileIncomeForCurrentMonth({
      userId: user?.id,
      revenusFoyer: profile?.revenus_foyer,
      revenusDetails: profile?.revenus_details,
      mode: "ensure",
    })
      .then(result => {
        if (result.status === "created" || result.status === "deleted") {
          fetchTransactions()
        }
      })
      .catch(error => {
        console.error("Erreur renouvellement revenu profil:", error)
      })
  }, [user?.id, profile?.id, profile?.revenus_foyer, profile?.revenus_details, fetchTransactions])

  useEffect(() => {
    let ignore = false

    async function loadDashboardOpportunitiesCount() {
      if (!user?.id) {
        setDashboardOpportunitiesCount(0)
        return
      }

      const { data, error } = await supabase
        .from("opportunities")
        .select("id, territory")
        .eq("is_active", true)

      if (ignore) return

      if (error) {
        console.error("Erreur compteur opportunites dashboard:", error)
        setDashboardOpportunitiesCount(0)
        return
      }

      setDashboardOpportunitiesCount(
        filterOpportunitiesByTerritory(data || [], profile?.commune || "").length
      )
    }

    loadDashboardOpportunitiesCount()

    return () => {
      ignore = true
    }
  }, [user?.id, profile?.commune])

  const handleNavChange = useCallback((nav, options = {}) => {
    const target = resolveAppSectionTarget(nav)
    const normalizedNav = target.section
    const fromAdvisor = activeNav === "conseiller" && options.fromAdvisor === true && !["dashboard", "conseiller", "premium"].includes(normalizedNav)
    setAdvisorReturnSection(fromAdvisor ? normalizedNav : null)
    setAdvisorDiscoveryTarget(normalizedNav === "discoveries" ? { id: String(target.context?.discoveryId || ""), from: activeNav === "conseiller" ? "conseiller" : "dashboard" } : null)

    if (target.shoppingTab) setShoppingTab(target.shoppingTab)
    if (normalizedNav === "shopping" && !target.shoppingTab && activeNav !== "shopping") {
      setShoppingTab("overview")
    }
    if (target.advisorMode) {
      storeAdvisorHandoff(createAdvisorHandoff({
        mode: target.advisorMode,
        prompt: lang === "fr"
          ? "Analyse mon budget et mes dépenses à partir de mes données BudgetKazPéi."
          : "Analiz mon bidzé ek mon bann dépans ek done BudgetKazPéi.",
      }))
    }
    if (normalizedNav === "goodDeals") {
      setGoodDealsNavigationTarget(target.context
        ? { ...target.context, goodDealsView: target.goodDealsView || "product_promotion" }
        : null)
    } else {
      setGoodDealsNavigationTarget(null)
    }

    setActiveNav(normalizedNav)
    if (normalizedNav === "discoveries" || normalizedNav === "dashboard" || normalizedNav === "conseiller" || normalizedNav === "premium") window.scrollTo({top:0,behavior:"instant"})
    if (
      (initialPathname === GOOD_DEALS_REVIEW_ADMIN_ROUTE && normalizedNav !== "goodDealsAdminReview")
      || (initialPathname === RETAIL_PRICE_VALIDATION_ADMIN_ROUTE && normalizedNav !== "retailPriceAdminReview")
    ) {
      navigate(APP_ROUTE, { replace: true })
    }
    setShowSidebar(false)
  }, [activeNav, initialPathname, lang])

  useEffect(() => {
    function handleExternalNavigate(event) {
      const target = event.detail

      if (!target) return

      handleNavChange(target, { fromAdvisor: true })

      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    }

    window.addEventListener("budgetkazpei:navigate", handleExternalNavigate)

    return () => {
      window.removeEventListener("budgetkazpei:navigate", handleExternalNavigate)
    }
  }, [handleNavChange])

  if (loading) return <AuthLoadingScreen />

  if (!user) {
    if (authPage === "register") {
      return (
        <RegisterPage
          onRegister={signUp}
          onGoLogin={() => navigate(LOGIN_ROUTE)}
          onGoogleLogin={signInWithGoogle}
          next={next}
        />
      )
    }

    return (
      <LoginPage
        onLogin={signIn}
        onGoRegister={() => navigate(REGISTER_ROUTE)}
        onGoogleLogin={signInWithGoogle}
        onResetPassword={resetPassword}
        next={next}
        authMessage={authMessage}
        onAuthMessageRead={clearAuthMessage}
      />
    )
  }

  return (
    <div
      className={activeNav === "dashboard" ? "bkp-app-2026 bkp-dashboard-shell" : "bkp-app-2026"}
      style={{
        minHeight: "100vh",
        background: ds.appBackground,
        color: COLORS.text,
        fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif",
        opacity: 1,
        display: isMobile ? "block" : "flex",
      }}
      data-theme={themeName}
      data-bkp-section={activeNav}
    >
      {isMobile && (
        <div
          className="bkp-mobile-header"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            background: COLORS.card,
            borderBottom: `1px solid ${COLORS.border}`,
            backdropFilter: activeNav === "dashboard" ? "none" : undefined,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 10px",
            height: 60,
          }}
        >
          <button
            type="button"
            onClick={() => setShowSidebar(prev => !prev)}
            aria-label={lang === "fr" ? "Ouvrir le menu" : "Ouver lo menu"}
            className="bkp-hamburger"
            style={{
              background: "transparent",
              border: "none",
              color: COLORS.text,
              cursor: "pointer",
              padding: 4,
            }}
          >
            <BkIcons.menu size={22} />
          </button>

          <button
            type="button"
            onClick={() => handleNavChange("dashboard")}
            className="bkp-brand-link"
            aria-label={lang === "fr" ? "Retour à l’accueil" : "Retour akèy"}
            style={{
              position: "absolute",
              left: 48,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              minWidth: 0,
              minHeight: 44,
              padding: "0 8px",
              color: "inherit",
              background: "transparent",
              border: 0,
            }}
          >
            <AppLogo size={34} />
            <span style={{ fontSize: 15, fontWeight: 950, color: COLORS.text, lineHeight: 1, whiteSpace: "nowrap" }}>BudgetKazPéi</span>
          </button>

          <div className="bkp-mobile-header-actions" style={{ display: "flex", alignItems: "center", gap: 2 }}>
            <button
              type="button"
              className="bkp-header-lang"
              onClick={toggleLang}
              aria-label={lang === "fr" ? "Passer en créole" : "Passer en français"}
              style={{
                background: "transparent",
                border: "none",
                color: COLORS.text,
                cursor: "pointer",
                padding: "4px 5px",
                minWidth: 30,
                fontSize: 11,
                fontWeight: 900,
                fontFamily: "inherit",
              }}
            >
              {lang === "fr" ? "KR" : "FR"}
            </button>
            <button
              type="button"
              className="bkp-header-profile"
              onClick={() => handleNavChange("profil")}
              aria-label={lang === "fr" ? "Mon profil" : "Mon profil"}
              style={{
                background: "transparent",
                border: "none",
                color: COLORS.text,
                cursor: "pointer",
                padding: 4,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BkIcons.user size={21} />
            </button>
          </div>
        </div>
      )}

      {user && isMobile && showSidebar && (
        <div
          onClick={() => setShowSidebar(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(42, 34, 28, 0.38)",
            zIndex: 60,
          }}
        />
      )}

      {isMobile ? (
        <div
          role="dialog"
          aria-modal={showSidebar ? "true" : undefined}
          aria-label={lang === "fr" ? "Menu principal" : "Menu prinsipal"}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            zIndex: 70,
            height: "100dvh",
            transform: showSidebar ? "translateX(0)" : "translateX(-100%)",
            transition: "transform 0.3s ease",
          }}
        >
          <Sidebar
            activeNav={activeNav}
            onNavChange={handleNavChange}
            onSignOut={signOut}
            onClose={() => setShowSidebar(false)}
            user={user}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            isAdmin={isAdmin}
            lang={lang}
            t={appT}
          />
        </div>
      ) : (
        <div
          style={{
            position: "sticky",
            top: 0,
            height: "100vh",
            flexShrink: 0,
          }}
        >
          <Sidebar
            activeNav={activeNav}
            onNavChange={handleNavChange}
            onSignOut={signOut}
            user={user}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            isAdmin={isAdmin}
            lang={lang}
            t={appT}
          />
        </div>
      )}

      <div
        className="bkp-main-content"
        style={{
          flex: 1,
          padding: isMobile
            ? (activeNav === "dashboard" ? `76px 0 calc(24px + env(safe-area-inset-bottom))` : `76px clamp(12px, 3.5vw, 24px) calc(48px + env(safe-area-inset-bottom))`)
            : "32px 28px 48px",
          overflowY: "auto",
          maxHeight: isMobile ? "none" : "100vh",
          minWidth: 0,
        }}
      >
        {!isMobile && (
          <Header
            activeNav={activeNav}
            lang={lang}
            onToggleLang={toggleLang}
            t={appT}
            commune={profile?.commune || ""}
            onProfile={() => handleNavChange("profil")}
          />
        )}

        <div className={activeNav === "dashboard" ? "bkp-main-home" : "bkp-premium-zone"}>
        {activeNav !== "dashboard" && activeNav !== "discoveries" && (
          <button
            type="button"
            onClick={() => handleNavChange(advisorReturnSection === activeNav ? "conseiller" : "dashboard")}
            style={{
              minHeight: 44,
              marginBottom: 16,
              padding: "0 14px",
              borderRadius: 14,
              border: `1px solid ${COLORS.border}`,
              background: COLORS.card,
              color: COLORS.text,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontFamily: "inherit",
              fontSize: 13,
              fontWeight: 900,
              cursor: "pointer",
              boxShadow: "none",
            }}
          >
            {advisorReturnSection === activeNav ? <BkIcons.assistant size={17} /> : <BkIcons.dashboard size={17} />}
            {advisorReturnSection === activeNav
              ? (lang === "fr" ? "Retour au conseiller" : "Retour kot mon konseye")
              : (lang === "fr" ? "Retour à l’accueil" : "Retour akèy")}
          </button>
        )}

        {activeNav === "dashboard" && (
          <HomePage
            language={lang}
            isMobile={isMobile}
            profile={profile}
            user={user}
            isPremium={hasPremiumAccess}
            onNavigate={handleNavChange}
            onAddExpense={() => setShowModal(true)}
            budgetStats={{ revenus, depenses, solde }}
            budgetLoading={transactionsLoading || abonnementsLoading}
            budgetEvidence={buildExplicitBudgetEvidence({userId:user?.id,transactions,targets:customBudgets,loading:transactionsLoading||budgetTargetsLoading})}
          />
        )}

        {activeNav === "revenus" && (
          <RevenusPage
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            transactions={transactions}
            user={user}
            profile={profile}
            isMobile={isMobile}
            isPremiumPlus={isPremiumPlus}
            onEditTransaction={setEditingTransaction}
            onRefreshTransactions={fetchTransactions}
            onGoPremium={() => setActiveNav("premium")}
            t={t}
          />
        )}

        {activeNav === "depenses" && (
          <DepensesPage
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            transactions={transactions}
            byCategory={byCategory}
            pieData={pieData}
            isMobile={isMobile}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            customBudgets={customBudgets}
            onSaveBudgets={saveBudgets}
            onGoPremium={() => setActiveNav("premium")}
            onOpenReceipts={() => setActiveNav("receipts")}
            t={t}
          />
        )}

        {activeNav === "solde" && (
          <SoldePage
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            isMobile={isMobile}
            isPremiumPlus={isPremiumPlus}
            onGoPremium={() => setActiveNav("premium")}
            t={t}
          />
        )}

        {(activeNav === "aides" || activeNav === "demarches") && (
          <AidesPage
            key={activeNav}
            isMobile={isMobile}
            t={t}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            user={user}
            initialTab={activeNav === "demarches" ? "demarches" : "pour_moi"}
            onDiscover={() => handleNavChange("premium")}
          />
        )}

        {activeNav === "discoveries" && (
          <main className="bkp-discoveries-page">
            <AdvisorDiscoveries key={user.id} userId={user.id} isKreol={lang !== "fr"} open={true} focusId={advisorDiscoveryTarget?.id} standalone premium={hasPremiumAccess} returnToAdvisor={advisorDiscoveryTarget?.from === "conseiller"} onClose={()=>handleNavChange(advisorDiscoveryTarget?.from || "dashboard")} onDiscover={()=>handleNavChange("premium")}/>
          </main>
        )}

        {activeNav === "conseiller" && (
          <ConseillerPage
            isMobile={isMobile}
            t={t}
            user={user}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            transactions={transactions}
            historyTransactions={allTransactions}
            recurringCharges={abonnements}
            budgetTargets={customBudgets}
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            byCategory={byCategory}
            onDiscover={() => handleNavChange("premium")}
          />
        )}

        {activeNav === "contact" && (
          <ContactPage
            user={user}
            t={t}
          />
        )}

        {activeNav === "opportunites" && (
          <OpportunitesPage
            isMobile={isMobile}
            isPremium={isPremium}
            t={t}
            user={user}
            onNavigate={handleNavChange}
          />
        )}

        {activeNav === "receipts" && (
          <ReceiptsPage
            user={user}
            isAdmin={isAdmin}
            t={t}
            isMobile={isMobile}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            subscriptionLoading={profileLoading || subscriptionLoading}
            onAddTransaction={addTransaction}
            onOpenReceipts={() => setActiveNav("receipts")}
            onOpenShoppingList={() => handleNavChange("shoppingList")}
          />
        )}

        {/* Création de liste depuis l'accueil : écran dédié, sans onglets ni tableau de bord Courses. */}
        {(activeNav === "shoppingListOnly" || activeNav === "shoppingSavingsOnly") && !hasPremiumAccess && (
          <ShoppingPremiumGate language={lang} loading={subscriptionLoading} feature={activeNav === "shoppingListOnly" ? "list" : "savings"} onDiscover={() => handleNavChange("premium")} />
        )}

        {activeNav === "shoppingListOnly" && hasPremiumAccess && (
          <ShoppingListPage
            standalone
            user={user}
            isMobile={isMobile}
            language={lang}
            onOpenReceipts={() => setActiveNav("receipts")}
            onNavigate={handleNavChange}
          />
        )}

        {/* Raccourcis indépendants de l'accueil : une fonction = un écran, sans onglets Courses. */}
        {activeNav === "shoppingOverviewOnly" && (
          <main className="bkp-shopping-hub bkp-shopping-standalone" aria-label={lang === "fr" ? "Aperçu de mes achats" : "Koudzyé su mon bann courses"}>
            <ShoppingInsightsPage user={user} t={t} isMobile={isMobile} standalone />
          </main>
        )}

        {activeNav === "shoppingSavingsOnly" && hasPremiumAccess && (
          <main className="bkp-shopping-hub bkp-shopping-standalone" aria-label={lang === "fr" ? "Mes économies" : "Mon bann lékonomi"}>
            <SavingsPage user={user} language={lang} standalone />
          </main>
        )}

        {activeNav === "shopping" && (
          <ShoppingHubPage
            user={user}
            t={t}
            isMobile={isMobile}
            language={lang}
            transactions={transactions}
            activeTab={shoppingTab}
            hasPremiumAccess={hasPremiumAccess}
            subscriptionLoading={subscriptionLoading}
            onTabChange={setShoppingTab}
            onOpenReceipts={() => setActiveNav("receipts")}
            onNavigate={handleNavChange}
          />
        )}

        {activeNav === "goodDeals" && (
          <GoodDealsPage
            user={user}
            profile={profile}
            isMobile={isMobile}
            language={lang}
            navigationTarget={goodDealsNavigationTarget}
          />
        )}

        {activeNav === "goodDealsAdminReview" && (
          <GoodDealsReviewPage
            user={user}
            profile={profile}
            profileLoading={profileLoading}
            onGoBack={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
            onAccessDenied={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
          />
        )}

        {activeNav === "goodDealsEventsAdminReview" && (
          <GoodDealsReviewPage
            key="admin-events"
            user={user}
            profile={profile}
            profileLoading={profileLoading}
            initialContentKind="event"
            pageTitle="Événements à venir"
            pageDescription="Contrôlez, corrigez et publiez les événements locaux détectés avant leur affichage dans BudgetKazPéi. Le filtre Événements est appliqué automatiquement."
            onGoBack={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
            onAccessDenied={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
          />
        )}

        {activeNav === "advisorRestrictionsAdmin" && (
          <AdvisorRestrictionsPage profile={profile} profileLoading={profileLoading} />
        )}

        {activeNav === "retailPriceAdminReview" && (
          <RetailPriceValidationPage
            user={user}
            profile={profile}
            profileLoading={profileLoading}
            onGoBack={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
            onAccessDenied={() => {
              setActiveNav("dashboard")
              navigate(APP_ROUTE, { replace: true })
            }}
          />
        )}

        {activeNav === "statistics" && (
          <StatisticsPage
            user={user}
            transactions={transactions}
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            byCategory={byCategory}
            isMobile={isMobile}
            language={lang}
          />
        )}

        {activeNav === "rewards" && (
          <RewardsPage
            user={user}
            transactions={transactions}
            stats={{
              revenus,
              depenses,
              solde,
              chargesFixes,
              depensesVariables,
              resteAVivre,
              tauxChargesFixes,
            }}
            isMobile={isMobile}
            language={lang}
          />
        )}

        {activeNav === "abonnements" && (
          <AbonnementsPage
            abonnements={abonnements}
            loading={abonnementsLoading}
            onUpdate={updateAbonnement}
            onAdd={handleAddAbonnement}
            onDelete={deleteAbonnement}
            onReset={resetAbonnements}
            isMobile={isMobile}
            t={t}
          />
        )}

        {activeNav === "historique" && (
          <HistoriquePage
            historiques={historiques}
            loading={historiqueLoading}
            isPremium={hasPremiumAccess}
            isPremiumPlus={isPremiumPlus}
            onGoPremium={() => setActiveNav("premium")}
            t={t}
          />
        )}

        {activeNav === "profil" && (
          <ProfilePage user={user} isPremium={isPremium} isPremiumPlus={isPremiumPlus} t={t} />
        )}

        {activeNav === "premium" && (
          <PremiumPage
            user={user}
            isPremium={isPremium}
            isPremiumPlus={isPremiumPlus}
            currentPlan={plan}
            subscriptionLoading={profileLoading || subscriptionLoading}
            t={t}
          />
        )}
        </div>
      </div>

      {showModal && (
        <AddTransactionModal
          onAdd={addTransaction}
          onClose={() => setShowModal(false)}
          onOpenReceipts={() => {
            setShowModal(false)
            setActiveNav("receipts")
          }}
          t={t}
        />
      )}

      {editingTransaction && (
        <EditTransactionModal
          transaction={editingTransaction}
          onSave={updateTransaction}
          onClose={() => setEditingTransaction(null)}
          t={t}
        />
      )}

      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; padding: 0; }
        button, input, select, textarea { -webkit-tap-highlight-color: transparent; }
        button { min-height: 48px; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #1E3A5F; border-radius: 99px; }
      `}</style>
    </div>
  )
}
