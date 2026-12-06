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
import ShellCreateForm from "./ShellCreateForm";
import { DATA_CHANGED_EVENT } from "../hooks/data/useToday";
import { getBogotaNow } from "../utils/dates";
import { syncSystemBars } from "../utils/systemBars";
import { FEATURES, whenEnabled } from "../constants/features";
import styles from "./MainLayout.module.css";

// En móvil, el Fab "+" de la pantalla de un módulo abre directo su formulario ("Nueva tarea",
// "Nuevo evento", "Nuevo hábito"); en las demás, "Nueva actividad" (ENTREGA_FASE3 §2).
const CREATE_SHORTCUTS = {
  "/tasks": "Nueva tarea",
  "/events": "Nuevo evento",
  "/habits": "Nuevo hábito",
  "/expenses": "Nuevo movimiento",
};

// Recurrentes es una subpantalla con "Volver" propio: sin barra superior, barra inferior ni Fab.
const NO_ADD_PATHS = [];
// "Nueva actividad" abre estos formularios encima de la pantalla actual (ENTREGA_FASE3 3.7);
// Hábito sigue llevando a /habits con su formulario.
const SHELL_FORMS = { "/tasks": "task", "/events": "event", "/expenses": "expense" };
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
  const [shellForm, setShellForm] = useState(null);
  const [toast, setToast] = useState(null);
  const [pageRail, setPageRail] = useState(null);
  // Fecha que la pantalla propone para "Nueva actividad" (el día elegido en /calendar).
  const [activityDate, setActivityDate] = useState(null);
  // Estado de la página que sobrevive al cambio de shell (usePageState); vive aquí porque
  // MainLayout no se vuelve a montar al cruzar los 760 px.
  const [pageStore] = useState(() => new Map());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    syncSystemBars(theme);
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
    setShellForm(null);
    setActivityDate(null);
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
    // "Agregar algo" (Agenda vacía del Inicio web): la misma hoja de "Nueva actividad".
    openNewActivity: () => setSheet("new"),
    // /calendar: los formularios que abre "Nueva actividad" empiezan en este día (null = hoy).
    setActivityDate,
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
    ...whenEnabled(FEATURES.calendar, { label: "Calendario", icon: "calendarDays", to: "/calendar" }),
    ...whenEnabled(FEATURES.journal, { label: "Mi journal", icon: "journal", onClick: () => comingSoon("Mi journal") }),
    { label: "Categorías", icon: "tag", onClick: () => setSheet("categories") },
    { label: "Ajustes", icon: "settings", onClick: () => setSheet("settings") },
  ];

  function startActivity(path) {
    setSheet(null);
    if (SHELL_FORMS[path] && path !== location.pathname) {
      setShellForm(SHELL_FORMS[path]);
      return;
    }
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
      {shellForm && (
        <ShellCreateForm
          kind={shellForm}
          defaultDate={activityDate || getBogotaNow().dateKey}
          notify={notify}
          onClose={() => setShellForm(null)}
          onSaved={() => window.dispatchEvent(new Event(DATA_CHANGED_EVENT))}
        />
      )}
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
          headerAction={(
            // ENTREGA_FASE3 4.1: botón negro "Nueva …" en todas las pantallas web (en web no hay Fab).
            <PillButton
              icon="plus"
              size="nav"
              variant="primary"
              onClick={() => {
                if (createLabel) startActivity(location.pathname);
                else if (isSubScreen) startActivity("/expenses");
                else setSheet("new");
              }}
            >
              {createLabel || (isSubScreen ? "Nuevo movimiento" : "Nueva actividad")}
            </PillButton>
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
