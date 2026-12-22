import { useCallback, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import { NearbyConnections, nearbyAvailable } from '@tarot/capacitor-nearby';
import type { NearbyPlugin, RelaySocketFactory, SeatKind } from '@tarot/net';
import type { Level } from '@tarot/bots';
import { ScoreBreakdown } from './components/ScoreBreakdown.tsx';
import { ScoringCoach } from './components/GuideCoach.tsx';
import { DEFAULT_LANG, DICTS, I18nContext, type Lang } from './i18n/index.ts';
import { LobbyScreen, codeFromLink } from './screens/LobbyScreen.tsx';
import { RulesScreen } from './screens/RulesScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { StatsScreen } from './screens/StatsScreen.tsx';
import { BACK_LEVEL, useBackHandler } from './state/back.ts';
import { SetupScreen } from './screens/SetupScreen.tsx';
import { TablePlayScreen, type TableChoice } from './screens/TablePlayScreen.tsx';
import { TableScreen } from './screens/TableScreen.tsx';
import {
  clearGame,
  clearOnlineTable,
  loadGame,
  loadLang,
  loadOnlineTable,
  saveLang,
  saveOnlineTable,
  type GameConfig,
  type SavedGame,
} from './state/storage.ts';
import {
  SettingsContext,
  TimingContext,
  loadSettings,
  saveSettings,
  timingFor,
  useTiming,
  type Settings,
  type SettingsApi,
  type Timing,
} from './state/settings.ts';
import { useSoloGame } from './state/useSoloGame.ts';
import {
  hostOnlineTable,
  hostTable,
  joinOnlineTable,
  joinTable,
  useTable,
  type TableRole,
} from './state/useTableGame.ts';

type Screen = 'setup' | 'solo' | 'table-setup' | 'table' | 'table-resuming' | 'rules' | 'settings' | 'stats';

type Live = Awaited<ReturnType<typeof hostTable>>;

/**
 * Where the web build's relay lives, so browsers can play together over the
 * internet instead of Nearby's local radio. Unset in a build nobody has
 * configured yet — table play then just isn't offered outside the Android
 * app, the same as before this existed.
 */
const RELAY_URL = (import.meta.env.VITE_RELAY_URL as string | undefined) ?? null;

export interface AppProps {
  /** Injected in tests so a run does not touch the real store. */
  initialSaved?: SavedGame | null;
  initialLang?: Lang;
  /**
   * Start straight into a game with this configuration, skipping the setup
   * screen. A pinned seed deals the same hand every time, which is what makes a
   * bug report reproducible and a test deterministic.
   */
  initialConfig?: GameConfig | null;
  /** Injected in tests; in the app it is the Capacitor plugin, or nothing. */
  nearby?: NearbyPlugin | null;
  /** Injected in tests; in the app it is `VITE_RELAY_URL`, or nothing. */
  relayUrl?: string | null;
  /** Injected in tests; in the app it is the real `WebSocket`. */
  relaySocketFactory?: RelaySocketFactory;
}

export function App({
  initialSaved,
  initialLang,
  initialConfig,
  nearby,
  relayUrl,
  relaySocketFactory,
}: AppProps = {}): JSX.Element {
  const relay = relayUrl !== undefined ? relayUrl : RELAY_URL;
  const [lang, setLangState] = useState<Lang>(() => initialLang ?? loadLang() ?? DEFAULT_LANG);
  const [saved, setSaved] = useState<SavedGame | null>(() =>
    initialSaved !== undefined ? initialSaved : loadGame(),
  );
  const [config, setConfig] = useState<GameConfig | null>(initialConfig ?? null);
  const [resume, setResume] = useState<SavedGame | null>(null);
  // Opened from an invite link: read the code once, then take it out of the
  // address bar so a reload does not keep sending the player back to join.
  const [inviteCode] = useState(() => {
    const code = codeFromLink(globalThis.location?.search ?? '');
    if (code) globalThis.history?.replaceState(null, '', globalThis.location.pathname);
    return code;
  });
  // A table this device was sitting at over the relay when a reload wiped the
  // page out from under it — read once, so the same reload that lost the game
  // is the one that gets it straight back rather than dumping the player at
  // setup. Read even when this build has no relay: `online` and the resume
  // effect below both check `relay` again before acting on it.
  // An invite to that same table is a player finding their way back; an invite
  // to another one is a player who has moved on.
  const [resumeTable] = useState(() => {
    const table = loadOnlineTable();
    return table && inviteCode && inviteCode !== table.code ? null : table;
  });
  /** Which attempt at resuming this is; null once there is nothing to resume. */
  const [resumeTry, setResumeTry] = useState<number | null>(resumeTable && relay ? 0 : null);
  const [resumeFailed, setResumeFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>(() => {
    if (initialConfig) return 'solo';
    if (resumeTable && relay) return 'table-resuming';
    if (inviteCode && relay) return 'table-setup';
    return 'setup';
  });
  const [returnTo, setReturnTo] = useState<Screen>('setup');
  const [live, setLive] = useState<Live | null>(null);
  const [role, setRole] = useState<TableRole>('guest');
  /** Set only while sitting at a table over the relay — not Nearby, which a
   *  reload cannot resume the same way (no radio survives a page reload). */
  const [online, setOnline] = useState(false);
  const [hostMeta, setHostMeta] = useState<{ tableName: string; level: Level } | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [yourName, setYourName] = useState('');

  // During a game, back never closes it by accident: the table answers it by
  // opening its menu, and every other in-game screen (the score, the lobby)
  // simply ignores it.
  useBackHandler(() => {}, BACK_LEVEL.game, screen === 'solo' || screen === 'table' || screen === 'table-resuming');

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    saveLang(next);
  }, []);

  const i18n = useMemo(() => ({ lang, t: DICTS[lang], setLang }), [lang, setLang]);

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  const settingsApi = useMemo<SettingsApi>(
    () => ({ settings, update: updateSettings }),
    [settings, updateSettings],
  );
  // The two display switches act on the whole page, cards and layout alike.
  useEffect(() => {
    const root = document.documentElement.classList;
    root.toggle('large-cards', settings.largeCards);
    root.toggle('four-colour', settings.fourColour);
  }, [settings.largeCards, settings.fourColour]);
  useEffect(() => {
    document.documentElement.classList.toggle('left-handed', settings.leftHanded);
  }, [settings.leftHanded]);
  // A solo game keeps the pace it was dealt with; a shared table always runs
  // at the normal pace, so every device animates in step with the host.
  const timing = useMemo<Timing>(
    () => timingFor(screen === 'solo' && config?.pace ? config.pace : 'normal'),
    [screen, config],
  );
  const solo = useSoloGame(screen === 'solo' ? config : null, resume);
  const table = useTable(live, role);

  // A browser has no radio. The plugin is only real inside the Android app.
  const plugin = useMemo<NearbyPlugin | null>(() => {
    if (nearby !== undefined) return nearby;
    return nearbyAvailable() ? (NearbyConnections as unknown as NearbyPlugin) : null;
  }, [nearby]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => () => live?.close(), [live]);

  // Pick a saved table back up, once, right after mount — the reload that
  // wiped the page is the same one that should get the player back to their
  // seat rather than stranding them at setup. A guest reclaims its seat by
  // token; a host redeals the current hand under the same code, carrying the
  // scoreboard over the same way solo play resumes an interrupted sitting.
  //
  // The connection this opens is asynchronous, so — unlike `useSoloGame`,
  // which builds its resource synchronously and can just close it in the
  // cleanup — a `cancelled` flag is what stands in for "close the one
  // StrictMode's dev-mode double-invoke made redundant": without it, mount →
  // cleanup → remount opens a second relay connection while the first is
  // still pending, and only closing the loser once it resolves keeps a table
  // from ending up wired to a dead socket that live traffic can no longer
  // move through — the connection sits there looking fine, having received
  // its last good state before going quiet.
  useEffect(() => {
    if (resumeTry === null || !resumeTable || !relay) return;
    let cancelled = false;
    setResumeFailed(false);
    setYourName(resumeTable.yourName);
    setRole(resumeTable.role);
    setOnline(true);
    if (resumeTable.role === 'host') {
      setHostMeta({ tableName: resumeTable.tableName, level: resumeTable.level });
    }
    const started: Promise<Live> =
      resumeTable.role === 'host'
        ? hostOnlineTable({
            relayUrl: relay,
            code: resumeTable.code,
            playerCount: resumeTable.playerCount,
            tableName: resumeTable.tableName,
            yourName: resumeTable.yourName,
            level: resumeTable.level,
            // The flag is part of the session, so a resumed table keeps its lean.
            ...(resumeTable.session.betterHands ? { betterHands: true } : {}),
            initialSession: resumeTable.session,
            ...(relaySocketFactory ? { socketFactory: relaySocketFactory } : {}),
          })
        : joinOnlineTable({
            relayUrl: relay,
            code: resumeTable.code,
            yourName: resumeTable.yourName,
            ...(resumeTable.token ? { token: resumeTable.token } : {}),
            ...(relaySocketFactory ? { socketFactory: relaySocketFactory } : {}),
          });
    void started
      .then((game) => {
        if (cancelled) {
          game.close();
          return;
        }
        setLive(game);
        setScreen('table');
      })
      .catch(() => {
        if (cancelled) return;
        // A phone just back from another app often has no network for a second
        // or two, and the host may be away as well. What is on disk is the only
        // way back to this seat, so the player decides when to give up on it.
        setResumeFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // `resumeTable` is read from storage once, in its own initializer, and
    // never changes; `relay` and `relaySocketFactory` are likewise fixed for
    // the life of the app.
  }, [resumeTry]);

  const abandonResume = useCallback(() => {
    setResumeTry(null);
    clearOnlineTable();
    setOnline(false);
    setHostMeta(null);
    setScreen('setup');
  }, []);

  // Keep enough of an online table on disk to get back to it after a reload:
  // updated on every state change while seated, the same way solo play's
  // scoreboard is kept current.
  useEffect(() => {
    if (!online || !relay || screen !== 'table') return;
    const session = table.session;
    if (!session || table.seat === null) return;
    saveOnlineTable(
      role === 'host' && hostMeta
        ? {
            role: 'host',
            code: session.id,
            yourName,
            token: table.token,
            playerCount: session.playerCount,
            session,
            tableName: hostMeta.tableName,
            level: hostMeta.level,
          }
        : {
            role: 'guest',
            code: session.id,
            yourName,
            token: table.token,
            playerCount: session.playerCount,
            session,
          },
    );
  }, [online, relay, screen, role, hostMeta, yourName, table.session, table.seat, table.token]);

  const startSolo = useCallback((next: GameConfig) => {
    setResume(null);
    setConfig(next);
    setYourName(next.name);
    setScreen('solo');
  }, []);

  const resumeGame = useCallback((previous: SavedGame) => {
    setResume(previous);
    setConfig({ ...previous.config, seed: (previous.config.seed + 104_729) >>> 0 });
    setScreen('solo');
  }, []);

  const quit = useCallback(() => {
    setConfig(null);
    setResume(null);
    setSaved(loadGame());
    setScreen('setup');
  }, []);

  const leaveTable = useCallback(() => {
    table.leave();
    live?.close();
    setLive(null);
    setOnline(false);
    setHostMeta(null);
    clearOnlineTable();
    setScreen('setup');
  }, [live, table]);

  const openRules = useCallback(() => {
    setReturnTo(screen);
    setScreen('rules');
  }, [screen]);

  const openSettings = useCallback(() => {
    setReturnTo(screen);
    setScreen('settings');
  }, [screen]);

  const openStats = useCallback(() => {
    setReturnTo(screen);
    setScreen('stats');
  }, [screen]);

  const chooseTable = useCallback(
    (choice: TableChoice) => {
      const name = yourName || DICTS[lang].setup.defaultName;
      let started: Promise<Live>;
      switch (choice.kind) {
        case 'host':
          if (!plugin) return;
          started = hostTable({
            plugin,
            playerCount: choice.playerCount,
            tableName: choice.tableName,
            yourName: name,
            level: choice.level,
            ...(choice.betterHands ? { betterHands: true } : {}),
          });
          break;
        case 'join':
          if (!plugin) return;
          started = joinTable({ plugin, table: choice.table, yourName: name });
          break;
        case 'host-online':
          if (!relay) return;
          started = hostOnlineTable({
            relayUrl: relay,
            playerCount: choice.playerCount,
            tableName: choice.tableName,
            yourName: name,
            level: choice.level,
            ...(choice.betterHands ? { betterHands: true } : {}),
            ...(relaySocketFactory ? { socketFactory: relaySocketFactory } : {}),
          });
          break;
        case 'join-online': {
          if (!relay) return;
          // Typing the code of a table we already hold a seat at: ask for that
          // seat, not a new one the table no longer has.
          const held = loadOnlineTable();
          const token = held?.role === 'guest' && held.code === choice.code ? held.token : null;
          started = joinOnlineTable({
            relayUrl: relay,
            code: choice.code,
            yourName: name,
            ...(token ? { token } : {}),
            ...(relaySocketFactory ? { socketFactory: relaySocketFactory } : {}),
          });
          break;
        }
      }
      setRole(choice.kind === 'host' || choice.kind === 'host-online' ? 'host' : 'guest');
      setOnline(choice.kind === 'host-online' || choice.kind === 'join-online');
      setHostMeta(
        choice.kind === 'host-online'
          ? { tableName: choice.tableName, level: choice.level }
          : null,
      );
      setJoinError(null);
      void started
        .then((game) => {
          setLive(game);
          setScreen('table');
        })
        .catch(() => {
          setJoinError(DICTS[lang].table_play.notFound);
        });
    },
    [plugin, relay, relaySocketFactory, yourName, lang],
  );

  if (screen === 'rules') {
    return (
      <Providers i18n={i18n} settings={settingsApi} timing={timing}>
        <div className="app">
          <RulesScreen onBack={() => setScreen(returnTo)} />
        </div>
      </Providers>
    );
  }

  if (screen === 'settings') {
    return (
      <Providers i18n={i18n} settings={settingsApi} timing={timing}>
        <div className="app">
          <SettingsScreen onBack={() => setScreen(returnTo)} />
        </div>
      </Providers>
    );
  }

  if (screen === 'stats') {
    return (
      <Providers i18n={i18n} settings={settingsApi} timing={timing}>
        <div className="app">
          <StatsScreen onBack={() => setScreen(returnTo)} />
        </div>
      </Providers>
    );
  }

  if (screen === 'table-resuming') {
    return (
      <Providers i18n={i18n} settings={settingsApi} timing={timing}>
        <div className="app">
          <div className="screen">
            <h2>{DICTS[lang].table_play.heading}</h2>
            <p className="muted" role="status">
              {resumeFailed ? DICTS[lang].table_play.resumeFailed : DICTS[lang].table_play.resuming}
            </p>
            {resumeFailed && (
              <button type="button" className="primary" onClick={() => setResumeTry((n) => (n ?? 0) + 1)}>
                {DICTS[lang].table_play.tryAgain}
              </button>
            )}
            <button type="button" className="ghost" onClick={abandonResume}>
              {DICTS[lang].table_play.leaveTable}
            </button>
          </div>
        </div>
      </Providers>
    );
  }

  if (screen === 'table-setup') {
    return (
      <Providers i18n={i18n} settings={settingsApi} timing={timing}>
        <div className="app">
          <TablePlayScreen
            plugin={plugin}
            relayUrl={relay}
            yourName={yourName || DICTS[lang].setup.defaultName}
            onChoose={chooseTable}
            onBack={() => setScreen('setup')}
            joinError={joinError}
            onDismissJoinError={() => setJoinError(null)}
            initialCode={inviteCode}
          />
        </div>
      </Providers>
    );
  }

  // Solo and table play share every screen from here on: the only difference is
  // which client is feeding them.
  const game = screen === 'table' ? table : solo;
  const { view, session } = game;
  const playing = (screen === 'solo' || screen === 'table') && session !== null;
  const inLobby = playing && session.phase === 'lobby';
  const handOver = playing && view !== null && (view.phase === 'done' || view.phase === 'passed');

  return (
    <Providers i18n={i18n} settings={settingsApi} timing={timing}>
      <div className="app">
        {screen === 'table' && table.reconnecting && (
          <div className="link-banner" role="status">
            {DICTS[lang].table_play.reconnecting}
          </div>
        )}
        {!playing && (
          <SetupScreen
            saved={saved}
            onStart={startSolo}
            onResume={resumeGame}
            onDiscardSaved={() => {
              clearGame();
              setSaved(null);
            }}
            onRules={openRules}
            onSettings={openSettings}
            onStats={openStats}
            onTablePlay={(name) => {
              setYourName(name);
              setScreen('table-setup');
            }}
          />
        )}

        {playing && inLobby && (
          <LobbyScreen
            session={session}
            self={game.seat}
            isOwner={role === 'host'}
            onSetSeat={(seat: number, kind: SeatKind, level?: string) =>
              table.setSeat(seat, kind, level)
            }
            onStart={() => table.start()}
            onLeave={leaveTable}
            rejection={game.rejection?.message ?? null}
            code={online && role === 'host' ? session.id : null}
          />
        )}

        {playing && !inLobby && handOver && view !== null && (
          <HandResult
            // A new hand is a new gate: it must hold its own last trick.
            key={session.handsDealt}
            // Keep the table up while the final trick is read and gathered, as
            // after any other trick; a passed-out hand has no trick to show.
            hold={view.phase === 'done' && view.tricks.length > 0}
            table={
              <TableScreen
                solo={screen === 'solo'}
                game={game}
                view={view}
                session={session}
                onRules={openRules}
                onSettings={openSettings}
                onQuit={screen === 'table' ? leaveTable : quit}
              />
            }
            result={
              <>
                {screen === 'solo' && view.phase === 'done' && <ScoringCoach solo />}
                <ScoreBreakdown
                  result={view.result ?? null}
                  session={session}
                  onNext={() => game.nextHand()}
                  self={game.seat}
                  chien={view.revealedChien}
                  tricks={view.tricks}
                />
              </>
            }
          />
        )}

        {playing && !inLobby && !handOver && view !== null && (
          <TableScreen
            solo={screen === 'solo'}
            game={game}
            view={view}
            session={session}
            onRules={openRules}
            onSettings={openSettings}
            onQuit={screen === 'table' ? leaveTable : quit}
          />
        )}
      </div>
    </Providers>
  );
}

/**
 * Shows the table for one more trick-pause after the hand's last card, then the
 * score. Without it the final trick was swapped for the score screen the instant
 * it was won, so the last trick of every hand was never seen.
 */
function HandResult({
  hold,
  table,
  result,
}: {
  hold: boolean;
  table: JSX.Element;
  result: JSX.Element;
}): JSX.Element {
  const [shown, setShown] = useState(!hold);
  const { pause } = useTiming();
  useEffect(() => {
    if (!hold) return;
    const id = setTimeout(() => setShown(true), pause + 150);
    return () => clearTimeout(id);
  }, [hold, pause]);
  return shown ? result : table;
}

/** Every screen sees the same language, settings and table pace. */
function Providers({
  i18n,
  settings,
  timing,
  children,
}: {
  i18n: { lang: Lang; t: (typeof DICTS)[Lang]; setLang(lang: Lang): void };
  settings: SettingsApi;
  timing: Timing;
  children: ReactNode;
}): JSX.Element {
  return (
    <I18nContext.Provider value={i18n}>
      <SettingsContext.Provider value={settings}>
        <TimingContext.Provider value={timing}>{children}</TimingContext.Provider>
      </SettingsContext.Provider>
    </I18nContext.Provider>
  );
}
