import { Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import dashboardService from "../services/dashboard.service";
import useIsWeb from "../hooks/useIsWeb";
import { PreferencesContext, usePreferencesStore } from "../hooks/usePreferences";
import AppShellWeb from "../ui/shell/AppShellWeb";
import MobileShell, { MobileTopBar } from "../ui/shell/MobileShell";
import MobileDrawer from "../ui/shell/MobileDrawer";
import Fab from "../ui/shell/Fab";
import { ShellContext } from "../ui/shell/ShellContext";
import PillButton from "../ui/primitives/PillButton";
import Toast from "../ui/primitives/Toast";
import { CategoriesSheet, NewActivitySheet, SettingsSheet } from "./ShellSheets";
import { FEATURES, whenEnabled } from "../constants/features";
import styles from "./MainLayout.module.css";

// En móvil, el Fab "+" de la pantalla de un módulo abre directo su formulario ("Nueva tarea",
// "Nuevo evento", "Nuevo hábito"); en las demás, "Nueva actividad" (ENTREGA_FASE3 §2).
const CREATE_SHORTCUTS = {
  "/tasks": "Nueva tarea",
  "/events": "Nuevo evento",
  "/habits": "Nuevo hábito",
};

// Finanzas: por ahora sin "+" (los accesos rápidos de la pantalla crean ingresos, gastos y
// recurrentes); en la Parte B su Fab abrirá "Nuevo movimiento". Recurrentes es una subpantalla
// con "Volver" propio: sin barra superior, barra inferior ni Fab.
const NO_ADD_PATHS = ["/expenses"];
const SUB_SCREENS = ["/expenses/recurrences"];

/**
 * Shell de las pantallas con sesión: AppShellWeb (≥ 760 px) o MobileShell (< 760 px).
 * El nombre del usuario sale de GET /dashboard (user.name); el resto de cada pantalla lo carga la página.
 * Las preferencias (tema incluido) son del usuario: usePreferencesStore con su id, compartidas
 * con PreferencesContext.
 */
function MainLayout() {
  const { user, logout } = useContext(AuthContext);
  const isWeb = useIsWeb();
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const preferencesStore = usePreferencesStore(profile?.id ?? null);
  const { preferences, setPreference } = preferencesStore;
  const theme = preferences.theme;
  const [titleSlot, setTitleSlot] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [pageRail, setPageRail] = useState(null);
  // Estado de la página que sobrevive al cambio de shell (usePageState); vive aquí porque
  // MainLayout no se vuelve a montar al cruzar los 760 px.
  const [pageStore] = useState(() => new Map());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let active = true;
    dashboardService.getDashboard()
      .then((data) => active && setProfile(data.user))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Al cambiar de pantalla se cierran el cajón y las hojas.
  const [shownPath, setShownPath] = useState(location.pathname);
  if (shownPath !== location.pathname) {
    setShownPath(location.pathname);
    setDrawerOpen(false);
    setSheet(null);
  }

  // Al salir de una pantalla se descarta lo que guardó con usePageState.
  useEffect(() => {
    for (const key of pageStore.keys()) {
      if (!key.startsWith(`${location.pathname}|`)) pageStore.delete(key);
    }
  }, [pageStore, location.pathname]);

  const notify = useCallback((message, type = "success") => {
    setToast({ id: Date.now(), message, type });
  }, []);

  const comingSoon = useCallback((feature) => {
    notify(`${feature}: próximamente.`);
  }, [notify]);

  const toggleTheme = useCallback(() => {
    setPreference("theme", theme === "dark" ? "light" : "dark");
  }, [setPreference, theme]);

  const shell = useMemo(() => ({
    profile,
    isWeb,
    theme,
    toggleTheme,
    notify,
    comingSoon,
    titleSlot,
    setRailItems: setPageRail,
    openSettings: () => setSheet("settings"),
    pageStore,
  }), [profile, isWeb, theme, toggleTheme, notify, comingSoon, titleSlot, pageStore]);

  const userName = profile?.name?.trim() || "";
  const email = user?.correo || "";
  const isHome = location.pathname === "/dashboard";
  const createLabel = CREATE_SHORTCUTS[location.pathname];
  const hideAdd = NO_ADD_PATHS.includes(location.pathname);
  const isSubScreen = SUB_SCREENS.includes(location.pathname);
  const showFab = !isWeb && !hideAdd && !isSubScreen;

  // Campana: oculta mientras no existan notificaciones (constants/features.js).
  const onNotifications = FEATURES.notifications ? () => comingSoon("Notificaciones") : undefined;

  // Rail del Inicio; cada pantalla puede poner el suyo con useShellRail.
  const homeRail = [
    { label: "Inicio", icon: "home", to: "/dashboard", end: true },
    { label: "Calendario", icon: "calendarDays", to: "/events" },
    ...whenEnabled(FEATURES.journal, { label: "Mi journal", icon: "journal", onClick: () => comingSoon("Mi journal") }),
    { label: "Categorías", icon: "tag", onClick: () => setSheet("categories") },
    { label: "Ajustes", icon: "settings", onClick: () => setSheet("settings") },
  ];

  function startActivity(path) {
    setSheet(null);
    navigate(path, { state: { create: true } });
  }

  const sheets = (
    <>
      <NewActivitySheet open={sheet === "new"} onClose={() => setSheet(null)} onPick={startActivity} />
      <SettingsSheet
        open={sheet === "settings"}
        onClose={() => setSheet(null)}
        userName={userName}
        email={email}
        preferences={preferences}
        onPreferenceChange={setPreference}
        onCustomize={() => {
          setSheet(null);
          navigate("/dashboard", { state: { customize: true } });
        }}
        onCategories={() => setSheet("categories")}
        onLogout={logout}
      />
      {sheet === "categories" && <CategoriesSheet open onClose={() => setSheet(null)} notify={notify} />}
      <Toast toast={toast} onDone={() => setToast(null)} aboveFab={showFab} />
    </>
  );

  // Preferencias y shell para todo lo que está debajo (páginas, hojas y cajón).
  const provide = (children) => (
    <PreferencesContext.Provider value={preferencesStore}>
      <ShellContext.Provider value={shell}>{children}</ShellContext.Provider>
    </PreferencesContext.Provider>
  );

  if (isWeb) {
    return provide(
      <>
        <AppShellWeb
          userName={userName || email}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNotifications={onNotifications}
          onAccount={() => setSheet("settings")}
          headerAction={isHome && (
            // Inicio.dc.html: píldora gris entre dos espaciadores; las demás pantallas web no la tienen.
            <PillButton icon="plus" size="nav" onClick={() => setSheet("new")}>Nueva actividad</PillButton>
          )}
          title={<div ref={setTitleSlot} className={styles.titleSlot} />}
          railItems={pageRail || homeRail}
          onLogout={logout}
        >
          <Suspense fallback={null}><Outlet /></Suspense>
        </AppShellWeb>
        {sheets}
      </>,
    );
  }

  return provide(
    <>
      <MobileShell layout={isHome ? "home" : "default"} showTabBar={!isSubScreen} withFab={showFab}>
        {!isSubScreen && (
          <MobileTopBar
            elevated={Boolean(createLabel) || hideAdd}
            onMenu={() => setDrawerOpen(true)}
            onNotifications={onNotifications}
          />
        )}
        <Suspense fallback={null}><Outlet /></Suspense>
      </MobileShell>
      {showFab && (
        <Fab
          label={createLabel || "Nueva actividad"}
          onClick={() => (createLabel ? startActivity(location.pathname) : setSheet("new"))}
        />
      )}
      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        userName={userName}
        email={email}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSettings={() => {
          setDrawerOpen(false);
          setSheet("settings");
        }}
        onLogout={logout}
      />
      {sheets}
    </>,
  );
}

export default MainLayout;
