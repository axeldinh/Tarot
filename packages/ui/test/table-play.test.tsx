import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { NearbyPlugin, SeatInfo, SessionSnapshot } from '@tarot/net';
import { newSession, recordHand } from '@tarot/net';
import { App } from '../src/App.tsx';
import { LobbyScreen } from '../src/screens/LobbyScreen.tsx';
import { TablePlayScreen } from '../src/screens/TablePlayScreen.tsx';
import { SeatList } from '../src/components/SeatList.tsx';
import { I18nContext, fr } from '../src/i18n/index.ts';
import { installStorage } from './setup.ts';
import { FakeRadio } from '../../net/test/fake-nearby.ts';
import { FakeRelay } from '../../net/test/fake-relay.ts';

afterEach(cleanup);

const withFrench = (node: React.ReactNode) => (
  <I18nContext.Provider value={{ lang: 'fr', t: fr, setLang: () => {} }}>{node}</I18nContext.Provider>
);

function seat(over: Partial<SeatInfo> & { seat: number }): SeatInfo {
  return {
    name: `Joueur ${over.seat + 1}`,
    kind: 'human',
    connected: false,
    awaitingReturn: false,
    standIn: false,
    ...over,
  };
}

describe('the seat list', () => {
  it('says what each chair is doing', () => {
    const seats: SeatInfo[] = [
      seat({ seat: 0, name: 'Ana', connected: true }),
      seat({ seat: 1, name: 'Ben', awaitingReturn: true }),
      seat({ seat: 2, name: 'Cam', standIn: true }),
      seat({ seat: 3, kind: 'bot', level: 'confirme', connected: true }),
    ];
    render(withFrench(<SeatList seats={seats} self={0} canArrange={false} />));
    const list = screen.getByTestId('seat-list');
    expect(list.textContent).toContain('Ana');
    expect(list.textContent).toContain('vous');
    expect(list.textContent).toContain('Reconnexion');
    expect(list.textContent).toContain('robot remplaçant');
    expect(list.textContent).toContain('Confirmé');
  });

  it('shows an empty chair as free', () => {
    render(withFrench(<SeatList seats={[seat({ seat: 0 })]} self={null} canArrange={false} />));
    expect(screen.getByTestId('seat-list').textContent).toContain('Place libre');
  });

  it('only offers the arranging buttons to the device running the table', () => {
    const seats = [seat({ seat: 0 }), seat({ seat: 1, kind: 'bot', connected: true })];
    const onSetSeat = vi.fn();
    const { rerender } = render(
      withFrench(<SeatList seats={seats} self={null} canArrange={false} onSetSeat={onSetSeat} />),
    );
    expect(screen.queryByRole('button', { name: 'Mettre un robot' })).toBeNull();

    rerender(
      withFrench(<SeatList seats={seats} self={null} canArrange onSetSeat={onSetSeat} />),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mettre un robot' }));
    expect(onSetSeat).toHaveBeenCalledWith(0, 'bot', 'normal');
    fireEvent.click(screen.getByRole('button', { name: 'Libérer la place' }));
    expect(onSetSeat).toHaveBeenCalledWith(1, 'human');
  });
});

describe('the lobby', () => {
  function session(seats: SeatInfo[]): SessionSnapshot {
    return { ...newSession({ id: 't', playerCount: 4, seats, dealer: 0 }), seats };
  }

  it('holds the deal until every chair is filled', () => {
    const onStart = vi.fn();
    const waiting = session([
      seat({ seat: 0, name: 'Ana', connected: true }),
      seat({ seat: 1 }),
      seat({ seat: 2, kind: 'bot', connected: true }),
      seat({ seat: 3, kind: 'bot', connected: true }),
    ]);
    const { rerender } = render(
      withFrench(
        <LobbyScreen
          session={waiting}
          self={0}
          isOwner
          onSetSeat={() => {}}
          onStart={onStart}
          onLeave={() => {}}
          rejection={null}
        />,
      ),
    );
    expect(screen.getByText(/En attente des joueurs/)).toBeTruthy();
    // No code (a Nearby table): nothing to copy.
    expect(screen.queryByRole('button', { name: 'Copier le code' })).toBeNull();
    const deal = screen.getByRole('button', { name: 'Distribuer' });
    expect(deal.hasAttribute('disabled')).toBe(true);

    const full = session(waiting.seats.map((s) => ({ ...s, connected: true })));
    rerender(
      withFrench(
        <LobbyScreen
          session={full}
          self={0}
          isOwner
          onSetSeat={() => {}}
          onStart={onStart}
          onLeave={() => {}}
          rejection={null}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Distribuer' }));
    expect(onStart).toHaveBeenCalled();
  });

  it('offers the deal button only to the device running the table', () => {
    const onLeave = vi.fn();
    render(
      withFrench(
        <LobbyScreen
          session={session([seat({ seat: 0, connected: true })])}
          self={0}
          isOwner={false}
          onSetSeat={() => {}}
          onStart={() => {}}
          onLeave={onLeave}
          rejection="Seul l'appareil qui tient la table peut faire cela"
        />,
      ),
    );
    expect(screen.queryByRole('button', { name: 'Distribuer' })).toBeNull();
    expect(screen.getByText(/Seul l'appareil/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la tablée' }));
    expect(onLeave).toHaveBeenCalled();
  });
});

describe('starting table play', () => {
  it('says plainly that a browser cannot do it', async () => {
    installStorage();
    render(<App initialSaved={null} nearby={null} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    expect(screen.getByText(/application Android/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    });
    expect(screen.getByText('Nouvelle partie')).toBeTruthy();
  });

  it('explains why it wants Bluetooth, and copes with being told no', async () => {
    installStorage();
    const radio = new FakeRadio();
    const device = radio.device('phone');
    device.granted = false;
    render(<App initialSaved={null} nearby={device as unknown as NearbyPlugin} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => expect(screen.getByText(/Bluetooth et le Wi-Fi/)).toBeTruthy());
    expect(screen.getByText(/seul le jeu en solo est possible/)).toBeTruthy();

    // Say yes on the second attempt.
    device.granted = true;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Autoriser' }));
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Créer une tablée' })).toBeTruthy());
  });

  it('hosts a table, seats the players who join, and deals', async () => {
    installStorage();
    const radio = new FakeRadio();
    const phone = radio.device('phone');
    render(<App initialSaved={null} nearby={phone as unknown as NearbyPlugin} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Créer une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });
    // Three seats, so the test only needs two more phones.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '3' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });

    // The lobby comes up, waiting for the other two.
    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Distribuer' }).hasAttribute('disabled')).toBe(true);

    // Two more phones find the table and sit down.
    const { joinTable } = await import('../src/state/useTableGame.ts');
    const { discoverTables } = await import('@tarot/net');
    const guests: Awaited<ReturnType<typeof joinTable>>[] = [];
    for (const [i, name] of ['Ben', 'Cam'].entries()) {
      const guestDevice = radio.device(`guest-${i}`);
      let found: Awaited<ReturnType<typeof discoverTables>> | null = null;
      const tables: { endpoint: string }[] = [];
      found = await discoverTables(guestDevice as unknown as NearbyPlugin, (list) => {
        tables.length = 0;
        tables.push(...list);
      });
      await found();
      expect(tables).toHaveLength(1);
      await act(async () => {
        guests.push(
          await joinTable({
            plugin: guestDevice as unknown as NearbyPlugin,
            table: tables[0] as never,
            yourName: name,
          }),
        );
      });
    }

    await waitFor(() =>
      expect(within(screen.getByTestId('seat-list')).getByText('Ben')).toBeTruthy(),
    );
    const deal = screen.getByRole('button', { name: 'Distribuer' });
    expect(deal.hasAttribute('disabled')).toBe(false);

    await act(async () => {
      fireEvent.click(deal);
    });
    // Everybody has cards, and this device is playing.
    await waitFor(() => expect(document.querySelectorAll('.hand-card').length).toBe(24));
    for (const guest of guests) {
      expect(guest.client.getState().view?.hand).toHaveLength(24);
    }
    // Nobody can take a card back at a real table.
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull();
    for (const guest of guests) guest.close();
  }, 30_000);

  it('lists the tables it can see and joins one', async () => {
    installStorage();
    const radio = new FakeRadio();
    const { hostTable } = await import('../src/state/useTableGame.ts');
    const hostDevice = radio.device('table');
    const hosted = await hostTable({
      plugin: hostDevice as unknown as NearbyPlugin,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 7,
    });

    const phone = radio.device('phone');
    render(<App initialSaved={null} nearby={phone as unknown as NearbyPlugin} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    });

    await waitFor(() => expect(screen.getByText('Chez Ana')).toBeTruthy());
    expect(screen.getByTestId('nearby-tables').textContent).toContain('places libres');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }));
    });
    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    // A guest gets no deal button.
    expect(screen.queryByRole('button', { name: 'Distribuer' })).toBeNull();
    hosted.close();
  }, 30_000);
});

describe('starting table play online', () => {
  it('hosts a table over the relay, seats the players who type in the code, and deals', async () => {
    installStorage();
    const relay = new FakeRelay();
    render(
      <App
        initialSaved={null}
        nearby={null}
        relayUrl={relay.url}
        relaySocketFactory={relay.factory}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Créer une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });
    // Three seats, so the test only needs two more browsers.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '3' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });

    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    const code = screen.getByTestId('table-code').textContent as string;
    expect(code).toHaveLength(6);

    const { joinOnlineTable } = await import('../src/state/useTableGame.ts');
    const guests: Awaited<ReturnType<typeof joinOnlineTable>>[] = [];
    for (const name of ['Ben', 'Cam']) {
      await act(async () => {
        guests.push(
          await joinOnlineTable({
            relayUrl: relay.url,
            code,
            yourName: name,
            socketFactory: relay.factory,
          }),
        );
      });
    }

    await waitFor(() =>
      expect(within(screen.getByTestId('seat-list')).getByText('Ben')).toBeTruthy(),
    );
    const deal = screen.getByRole('button', { name: 'Distribuer' });
    expect(deal.hasAttribute('disabled')).toBe(false);

    await act(async () => {
      fireEvent.click(deal);
    });
    await waitFor(() => expect(document.querySelectorAll('.hand-card').length).toBe(24));
    for (const guest of guests) {
      expect(guest.client.getState().view?.hand).toHaveLength(24);
      guest.close();
    }
  }, 30_000);

  it('joins a table over the relay by typing in its code', async () => {
    installStorage();
    const relay = new FakeRelay();
    const { hostOnlineTable } = await import('../src/state/useTableGame.ts');
    const hosted = await hostOnlineTable({
      relayUrl: relay.url,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 7,
      socketFactory: relay.factory,
    });
    const code = hosted.server?.host.getSession().id as string;

    render(
      <App
        initialSaved={null}
        nearby={null}
        relayUrl={relay.url}
        relaySocketFactory={relay.factory}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    });

    fireEvent.change(screen.getByLabelText('Code de la tablée'), { target: { value: code } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }));
    });

    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Distribuer' })).toBeNull();
    hosted.close();
  });

  it('gives up and says so if nobody is behind the code', async () => {
    const relay = new FakeRelay();
    const { joinOnlineTable } = await import('../src/state/useTableGame.ts');
    await expect(
      joinOnlineTable({
        relayUrl: relay.url,
        code: 'zzzzzz',
        yourName: 'Ana',
        timeoutMs: 20,
        socketFactory: relay.factory,
      }),
    ).rejects.toThrow();
  });

  it('shows the error the app surfaces for a code nobody is behind', () => {
    render(
      withFrench(
        <TablePlayScreen
          plugin={null}
          relayUrl="https://relay.test"
          yourName="Ana"
          onChoose={() => {}}
          onBack={() => {}}
          joinError="Aucune tablée avec ce code. Vérifiez le code et réessayez."
          onDismissJoinError={() => {}}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    expect(screen.getByText(/Aucune tablée avec ce code/)).toBeTruthy();
  });

  it('says plainly that a browser with no relay configured cannot do it either', async () => {
    installStorage();
    render(<App initialSaved={null} nearby={null} relayUrl={null} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    expect(screen.getByText(/ni via un relais en ligne/)).toBeTruthy();
  });
});

describe('reconnecting to a table over the relay', () => {
  it('lets a guest pick its seat back up after the page reloads mid-hand', async () => {
    const store = installStorage();
    const relay = new FakeRelay();
    const { hostOnlineTable, joinOnlineTable } = await import('../src/state/useTableGame.ts');
    const hosted = await hostOnlineTable({
      relayUrl: relay.url,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 7,
      socketFactory: relay.factory,
    });
    const code = hosted.server?.host.getSession().id as string;

    const { unmount } = render(
      <App
        initialSaved={null}
        nearby={null}
        relayUrl={relay.url}
        relaySocketFactory={relay.factory}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre une tablée' }));
    });
    fireEvent.change(screen.getByLabelText('Code de la tablée'), { target: { value: code } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }));
    });
    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());

    // A third player fills the table and the host deals.
    const cam = await joinOnlineTable({
      relayUrl: relay.url,
      code,
      yourName: 'Cam',
      socketFactory: relay.factory,
    });
    await act(async () => {
      hosted.client.start();
    });
    await waitFor(() => expect(document.querySelectorAll('.hand-card').length).toBe(24));
    await waitFor(() => expect(store.getItem('tarot.table.v1')).toBeTruthy());
    const savedToken = (JSON.parse(store.getItem('tarot.table.v1') as string) as { token: string })
      .token;

    // The page reloads: the whole component tree is torn down and rebuilt,
    // with nothing left in memory but what was on disk.
    unmount();
    cleanup();

    render(
      <App
        initialSaved={null}
        nearby={null}
        relayUrl={relay.url}
        relaySocketFactory={relay.factory}
      />,
    );
    // Straight back to the table, with the same seat's cards — no code to
    // type in again, and no lobby to sit back down in.
    await waitFor(() => expect(document.querySelectorAll('.hand-card').length).toBe(24));
    expect(
      (JSON.parse(store.getItem('tarot.table.v1') as string) as { token: string }).token,
    ).toBe(savedToken);

    cam.close();
    hosted.close();
  }, 30_000);

  it('lets a host redeal under the same code after its own reload, with the scoreboard carried over', async () => {
    const { hostOnlineTable } = await import('../src/state/useTableGame.ts');
    const relay = new FakeRelay();
    const original = await hostOnlineTable({
      relayUrl: relay.url,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 7,
      socketFactory: relay.factory,
    });
    const code = original.server?.host.getSession().id as string;
    const carried = recordHand(
      newSession({ id: code, playerCount: 3, seats: [], dealer: 0 }),
      null,
      0,
    );
    original.close();

    // The reload: a fresh host under the same code, told to carry the old
    // scoreboard over rather than start counting from zero.
    const resumed = await hostOnlineTable({
      relayUrl: relay.url,
      code,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 99,
      initialSession: carried,
      socketFactory: relay.factory,
    });
    const session = resumed.server?.host.getSession();
    expect(session?.id).toBe(code);
    expect(session?.handsDealt).toBe(1);
    // Not a half-played hand: back in the lobby, same as solo play's resume.
    expect(session?.phase).toBe('lobby');
    resumed.close();
  });

  it('keeps the seat when the first try fails, and gets it back on the next', async () => {
    const store = installStorage();
    const relay = new FakeRelay();
    const { hostOnlineTable, joinOnlineTable } = await import('../src/state/useTableGame.ts');
    const hosted = await hostOnlineTable({
      relayUrl: relay.url,
      playerCount: 3,
      tableName: 'Chez Ana',
      yourName: 'Ana',
      level: 'debutant',
      seed: 7,
      socketFactory: relay.factory,
    });
    const code = hosted.server?.host.getSession().id as string;
    const ben = await joinOnlineTable({ relayUrl: relay.url, code, yourName: 'Ben', socketFactory: relay.factory });
    const { token, session } = ben.client.getState();
    ben.close();
    store.setItem(
      'tarot.table.v1',
      JSON.stringify({ role: 'guest', code, yourName: 'Ben', token, playerCount: 3, session }),
    );

    // Back from another app, before the phone has found its network again.
    let offline = true;
    const factory: typeof relay.factory = (url) => {
      const socket = relay.factory(url);
      if (offline) queueMicrotask(() => socket.onerror?.());
      if (offline) (socket as { closed?: boolean }).closed = true;
      return socket;
    };
    render(<App initialSaved={null} nearby={null} relayUrl={relay.url} relaySocketFactory={factory} />);
    const again = await waitFor(() => screen.getByRole('button', { name: 'Réessayer' }));
    expect(store.getItem('tarot.table.v1')).toBeTruthy();

    offline = false;
    await act(async () => {
      fireEvent.click(again);
    });
    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    expect(hosted.server?.host.getSession().seats[1]).toMatchObject({ name: 'Ben', connected: true });
    hosted.close();
  });

  it('clears what is on disk when the player leaves on purpose', async () => {
    const store = installStorage();
    const relay = new FakeRelay();
    render(
      <App
        initialSaved={null}
        nearby={null}
        relayUrl={relay.url}
        relaySocketFactory={relay.factory}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer en tablée' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Créer une tablée' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '3' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Créer une tablée' }));
    });
    await waitFor(() => expect(screen.getByText('Salon')).toBeTruthy());
    await waitFor(() => expect(store.getItem('tarot.table.v1')).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Quitter la tablée' }));
    });
    expect(store.getItem('tarot.table.v1')).toBeNull();
  });
});

describe('the online lobby', () => {
  it('copies an invite link that carries the table code', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const seats = [seat({ seat: 0, connected: true }), seat({ seat: 1 }), seat({ seat: 2 })];
    render(
      withFrench(
        <LobbyScreen
          session={{ ...newSession({ id: 't', playerCount: 3, seats, dealer: 0 }), seats }}
          self={0}
          isOwner
          onSetSeat={() => {}}
          onStart={() => {}}
          onLeave={() => {}}
          rejection={null}
          code="ab12cd"
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copier le code' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\?table=ab12cd$/));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Code copié' })).toBeTruthy());
  });
});
