/**
 * French is the source dictionary: the game's own vocabulary is French, and the
 * English one is a translation of it rather than the other way round.
 */
export const fr = {
  app: {
    title: 'Tarot',
    subtitle: 'à 3, 4 ou 5 joueurs',
    language: 'English',
  },
  setup: {
    heading: 'Nouvelle partie',
    players: 'Joueurs',
    playersAt: (n: number) => `${n} joueurs`,
    level: 'Niveau des robots',
    yourName: 'Votre nom',
    defaultName: 'Vous',
    start: 'Commencer',
    resume: 'Reprendre la partie',
    resumeDetail: (hands: number) => `${hands} donne${hands > 1 ? 's' : ''} jouée${hands > 1 ? 's' : ''}`,
    rules: 'Règles du jeu',
    discard: 'Abandonner',
    solo: 'Jouer seul',
    table: 'Jouer en tablée',
  },
  table_play: {
    heading: 'Jouer en tablée',
    intro:
      'Chacun sur son téléphone, autour de la même table. Aucune connexion internet n’est nécessaire.',
    notConfigured:
      'La tablée n’est disponible ni via l’application Android, ni via un relais en ligne : aucun des deux n’est configuré sur ce build.',
    onlineIntro:
      'Chacun sur son appareil, où qu’il soit. Partagez le code de la tablée avec les autres joueurs pour qu’ils rejoignent.',
    host: 'Créer une tablée',
    join: 'Rejoindre une tablée',
    joinShort: 'Rejoindre',
    tableName: 'Nom de la tablée',
    seats: 'Places',
    codeLabel: 'Code de la tablée',
    codePlaceholder: 'ex. ab12cd',
    shareCode: 'Partagez ce code avec les autres joueurs pour qu’ils rejoignent la tablée.',
    notFound: 'Aucune tablée avec ce code. Vérifiez le code et réessayez.',
    searching: 'Recherche des tablées à proximité…',
    noTables: 'Aucune tablée trouvée pour l’instant.',
    freeSeats: (n: number) => `${n} place${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`,
    inProgress: 'Partie en cours',
    permissions: 'Autorisations',
    permissionsWhy:
      'Le jeu utilise le Bluetooth et le Wi-Fi pour parler directement aux autres téléphones. Rien n’est envoyé sur internet, et aucune donnée ne quitte la tablée.',
    grant: 'Autoriser',
    denied: 'Sans ces autorisations, seul le jeu en solo est possible.',
    lobby: 'Salon',
    waiting: 'En attente des joueurs…',
    empty: 'Place libre',
    addBot: 'Mettre un robot',
    openSeat: 'Libérer la place',
    startGame: 'Distribuer',
    leaveTable: 'Quitter la tablée',
    you: 'vous',
    away: 'déconnecté',
    standIn: 'robot remplaçant',
    reconnecting: 'Reconnexion…',
    resuming: 'Reprise de la tablée…',
    resumeFailed: 'La tablée est injoignable pour le moment. Votre place reste mémorisée.',
    tryAgain: 'Réessayer',
    betterHandsNote:
      'Cette tablée est réglée sur « Meilleures donnes » : les joueurs humains sont un peu mieux servis que les robots.',
    copyCode: 'Copier le code',
    copied: 'Code copié',
    shareLink: 'Envoyer le lien',
    shareText: (code: string) => `Rejoignez ma tablée de tarot : code ${code}`,
  },
  social: {
    reactionsLabel: 'Réactions rapides',
    reactionsOpen: 'Réagir',
    reactions: {
      'well-played': 'Bien joué',
      oops: 'Oups',
      'nice-hand': 'Belle main',
      thanks: 'Merci',
    },
    said: (name: string, text: string) => `${name} : ${text}`,
    qrLabel: "QR code du lien d'invitation",
    qrCaption: 'Ou faites scanner ce code',
  },
  levelHint: {
    debutant: 'Annonce un peu trop haut et joue au jugé, sans calcul. Pour apprendre sans pression.',
    normal: 'Calcule avant de jouer chaque carte en simulant la suite du pli. Un adversaire solide.',
    confirme: 'Comme Normal, et cherche aussi son écart. La différence se voit peu : mesurée, elle reste faible.',
  },
  level: {
    debutant: 'Débutant',
    normal: 'Normal',
    confirme: 'Confirmé',
  },
  bid: {
    pass: 'Passe',
    petite: 'Petite',
    garde: 'Garde',
    gardeSans: 'Garde Sans',
    gardeContre: 'Garde Contre',
    yourTurn: 'À vous d’enchérir',
    waiting: (who: string) => `${who} enchérit…`,
    toBeat: (bid: string, who: string) => `À battre : ${bid} de ${who}`,
    nothingYet: 'Personne n’a encore pris',
    handStats: (bouts: number, trumps: number, kings: number, points: string) =>
      `${bouts} bout${bouts > 1 ? 's' : ''} · ${trumps} atout${trumps > 1 ? 's' : ''} · ${kings} roi${kings > 1 ? 's' : ''} · ${points} points en main`,
    chienFate: {
      petite: 'Le chien est montré, puis vous revient',
      garde: 'Le chien est montré, puis vous revient',
      gardeSans: 'Personne ne le voit ; ses points sont à vous',
      gardeContre: 'Il part, caché, chez la défense',
    },
  },
  phase: {
    bidding: 'Enchères',
    calling: 'Roi appelé',
    discard: 'Écart',
    chelem: 'Chelem',
    playing: 'Jeu',
    done: 'Donne terminée',
    passed: 'Tous ont passé',
  },
  call: {
    heading: 'Appelez un roi',
    detail: 'Le détenteur de cette carte sera votre partenaire, sans le dire.',
    confirm: 'Appeler',
  },
  chien: {
    heading: 'Le chien',
    takeIn: 'il entre dans votre main.',
    hidden: 'Le chien reste caché.',
    forTaker: 'Le chien compte pour le preneur.',
    forDefence: 'Le chien compte pour la défense.',
    ofTaker: (who: string) => `Chien de ${who}`,
    button: 'Chien',
  },
  ecart: {
    heading: 'Faites votre écart',
    remaining: (n: number) => `Encore ${n} carte${n > 1 ? 's' : ''} à écarter`,
    confirm: 'Valider l’écart',
    auto: 'Écart automatique',
    trumpsShown: 'Atouts écartés, montrés à tous',
    noKing: 'On ne peut pas écarter un roi',
    noBout: 'On ne peut pas écarter un bout',
    tooManyTrumps: 'On n’écarte un atout que si on ne peut pas faire autrement',
    fromChien: 'Vient du chien',
  },
  chelem: {
    heading: 'Annoncer un chelem ?',
    detail: 'Toutes les levées. Annoncé et réussi : +400. Annoncé et chuté : −200.',
    yes: 'Chelem !',
    no: 'Non',
    announcedBy: (who: string) => `${who} annonce un chelem`,
  },
  poignee: {
    offer: (kind: string) => `Montrer une poignée ${kind} ?`,
    show: 'Montrer',
    skip: 'Non merci',
    simple: 'simple',
    double: 'double',
    triple: 'triple',
    shownBy: (who: string, kind: string) => `${who} montre une poignée ${kind}`,
    shownCards: (who: string, kind: string) => `Poignée ${kind} de ${who}`,
    heading: 'Poignées montrées',
  },
  table: {
    taker: 'Preneur',
    defence: 'Défense',
    partner: 'Partenaire',
    dealer: 'Donneur',
    you: 'Vous',
    tricks: (n: number) => `${n} pli${n > 1 ? 's' : ''}`,
    calledKing: 'Roi appelé',
    yourTurn: 'À vous de jouer',
    undo: 'Annuler',
    menu: 'Menu',
    scoreboard: 'Scores',
    rules: 'Règles',
    quit: 'Quitter la partie',
    close: 'Fermer',
    trickTo: (who: string) => `Pli pour ${who}`,
    lastTrick: 'Dernier pli',
    allTricks: 'Tous les plis',
    trickN: (n: number) => `Pli ${n}`,
    earlierTricks: 'Plis précédents',
    dealerTag: 'donne',
    playCard: (card: string) => `Jouer ${card}`,
    tapAgain: 'Touchez-la encore pour la jouer',
    otherCard: 'Changer de carte',
    partnerRevealed: (who: string) => `${who} est le partenaire`,
    takerHas: (points: string, target: number) => `Preneur ${points} sur ${target}`,
    defenceHas: (points: string) => `Défense ${points}`,
    boutCount: (n: number) => `${n} bout${n > 1 ? 's' : ''} au preneur`,
    bouts: {
      petit: 'Le Petit',
      vingtEtUn: 'Le 21',
      excuse: 'L’Excuse',
    },
    boutWhere: {
      out: 'pas encore tombé',
      taker: 'au preneur',
      defence: 'à la défense',
      mine: 'dans votre main',
    },
    quitConfirm: 'Oui, quitter la partie',
    quitSoloNote: 'La partie est enregistrée : vous pourrez la reprendre.',
    quitTableNote: 'Les autres joueurs continueront sans vous.',
  },
  illegal: {
    'must-follow-suit': 'Vous devez fournir à la couleur',
    'must-play-trump': 'Vous devez couper',
    'must-overtrump': 'Vous devez monter à l’atout',
    'must-follow-trump': 'Vous devez jouer un atout',
    'not-in-hand': 'Cette carte n’est pas dans votre main',
    'called-suit-first-lead':
      'Au premier tour, on n’ouvre pas dans la couleur du roi appelé, sauf avec le roi lui-même',
  },
  score: {
    heading: 'Décompte de la donne',
    passed: 'Tout le monde a passé. On redonne.',
    contract: 'Contrat',
    takerLabel: (who: string) => `Preneur : ${who}`,
    withPartner: (who: string) => `avec ${who}`,
    alone: 'seul',
    points: 'Points du preneur',
    bouts: 'Bouts',
    target: 'Objectif',
    diff: 'Différence',
    made: 'Contrat réussi',
    failed: 'Contrat chuté',
    multiplier: 'Multiplicateur',
    base: 'Base',
    petitAuBout: 'Petit au bout',
    poignee: 'Poignée',
    misere: (kind: 'atouts' | 'tetes', who: string) =>
      `Misère ${kind === 'atouts' ? 'd’atouts' : 'de têtes'} · ${who}`,
    chelem: 'Chelem',
    total: 'Score de la donne',
    deltas: 'Gains et pertes',
    running: 'Total de la partie',
    next: 'Donne suivante',
    formula: 'base = 25 + |différence| + petit au bout, puis \u00d7 multiplicateur',
    forYou: 'Pour vous',
    sentence: (who: string, contract: string, made: boolean, by: string, you = false) =>
      you
        ? made
          ? `Vous réussissez votre ${contract} de ${by}`
          : `Vous chutez votre ${contract} de ${by}`
        : made
          ? `${who} réussit sa ${contract} de ${by}`
          : `${who} chute sa ${contract} de ${by}`,
    player: 'Joueur',
    thisHand: 'Cette donne',
    total2: 'Total',
    chien: 'Le chien',
  },
  summary: {
    heading: 'Ce qui a fait la donne',
    chelem: (side: 'taker' | 'defence', points: number, announcedFailed: boolean) =>
      announcedFailed
        ? `Le chelem annoncé a échoué (-${points} pour le preneur)`
        : side === 'taker'
          ? `Le camp du preneur a fait tous les plis : chelem (+${points})`
          : `La défense a fait tous les plis : chelem (${points} pour la défense)`,
    petit: (points: number) =>
      points > 0
        ? `Le camp du preneur a gagné le petit au bout (+${points})`
        : `Le petit a été perdu au dernier pli (${points})`,
    allBouts: (side: 'taker' | 'defence', target: number) =>
      side === 'taker'
        ? `Les trois bouts sont allés au camp du preneur : seulement ${target} points à faire`
        : `Les trois bouts sont allés à la défense : le preneur devait faire ${target} points`,
    bouts: (bouts: number, taken: string, target: number) =>
      `Le camp du preneur avait ${bouts} bout${bouts > 1 ? 's' : ''} : ${taken} points pour un contrat de ${target}`,
    close: (by: string, made: boolean) =>
      made
        ? `Contrat rempli de seulement ${by} point${Number(by) > 1 ? 's' : ''}`
        : `Contrat manqué de seulement ${by} point${Number(by) > 1 ? 's' : ''}`,
    poignee: (side: 'taker' | 'defence', points: number) =>
      side === 'taker' ? `Poignée +${points} pour le camp du preneur` : `Poignée : ${points} pour la défense`,
    misere: (who: string, kind: 'atouts' | 'tetes') =>
      `${who} a annoncé une misère ${kind === 'atouts' ? 'd’atouts' : 'de têtes'}, payée par tous les autres`,
  },
  scoreboard: {
    heading: 'Scores de la partie',
    hand: 'Donne',
    none: 'Aucune donne jouée.',
    passedShort: 'passé',
  },
  rules: {
    heading: 'Règles et aide-mémoire',
    contents: 'Sommaire',
    back: 'Retour',
    sections: {
      deck: 'Le jeu',
      deal: 'La donne',
      bidding: 'Les enchères',
      chien: 'Le chien',
      play: 'Le jeu de la carte',
      excuse: 'L’Excuse',
      scoring: 'Le décompte',
      bonuses: 'Les primes',
    },
  },
  stats: {
    open: 'Statistiques',
    heading: 'Statistiques',
    intro: 'Vos parties contre les robots, sur cet appareil. Rien ne quitte le téléphone.',
    empty: 'Aucune donnée pour le moment : jouez une donne pour commencer.',
    hands: 'Donnes jouées',
    points: 'Points cumulés',
    best: 'Meilleure donne',
    worst: 'Pire donne',
    asTaker: 'Comme preneur',
    asDefender: 'En défense ou en partenaire',
    madeOf: (made: number, of: number) => `${made} réussie${made > 1 ? 's' : ''} sur ${of}`,
    wonOf: (won: number, of: number) => `${won} gagnée${won > 1 ? 's' : ''} sur ${of}`,
    byContract: 'Contrats pris',
    passedOut: (n: number) => `${n} donne${n > 1 ? 's' : ''} passée${n > 1 ? 's' : ''} par tous`,
    reset: 'Effacer les statistiques',
    resetConfirm: 'Effacer pour de bon ?',
  },
  settings: {
    heading: 'Réglages',
    open: 'Réglages',
    game: 'Partie',
    display: 'Affichage',
    device: 'Téléphone',
    pace: 'Rythme de la table',
    paceHint: 'Le temps laissé pour lire le chien et chaque pli. Prend effet à la prochaine partie.',
    paces: { slow: 'Lent', normal: 'Normal', fast: 'Rapide' },
    confirmPlay: 'Confirmer avant de jouer',
    confirmPlayHint: 'Un premier toucher soulève la carte, un second la joue.',
    largeCards: 'Grandes cartes',
    largeCardsHint: 'Pour lire sa main de plus loin.',
    fourColour: 'Jeu à quatre couleurs',
    fourColourHint: 'Trèfle en vert, carreau en orange.',
    betterHands: 'Meilleures donnes',
    betterHandsHint:
      'Les humains sont un peu mieux servis que le hasard, face aux robots. En tablée, tous les joueurs humains reçoivent le même coup de pouce et la table en est informée. Les statistiques ne comptent pas ces parties. Prend effet à la prochaine partie.',
    leftHanded: 'Disposition gaucher',
    leftHandedHint: 'Inverse les boutons d’action : le principal passe sous le pouce gauche.',
    keepAwake: 'Garder l’écran allumé',
    keepAwakeHint: 'Pendant une donne seulement.',
    sound: 'Sons',
    soundHint: 'Un petit bruit pour les cartes, les plis et votre tour. Aucun fichier : tout est synthétisé.',
    haptics: 'Vibrations',
    hapticsHint: 'De courtes vibrations aux mêmes moments, si le téléphone le permet.',
    language: 'Langue',
  },
  guide: {
    label: 'Guide de la première donne',
    kicker: 'Guide',
    gotIt: 'Compris',
    skip: 'Passer le guide',
    replay: 'Revoir le guide',
    replayHint: 'Les explications reviendront au début de votre prochaine partie solo.',
    replayDone: 'C’est noté : le guide reviendra à la prochaine partie solo.',
    bidding: {
      title: 'Les enchères',
      body: 'Chacun parle une fois, dans l’ordre : Passe, Petite, Garde, Garde Sans, Garde Contre. Chaque annonce doit battre la précédente. Le plus haut devient le preneur, les autres forment la défense. Si tout le monde passe, on redonne. Comptez vos bouts, vos atouts et vos rois pour choisir.',
    },
    calling: {
      title: 'Appeler un roi',
      body: 'À cinq, vous appelez un roi avant de voir le chien. Son détenteur est votre partenaire secret : il ne se révèle qu’en jouant cette carte. Si vous appelez un roi que vous avez vous-même, vous jouez seul. Avec les quatre rois, on appelle une dame.',
    },
    chien: {
      title: 'Le chien',
      shown: (n: number) =>
        `Le chien, ${n} cartes mises de côté à la donne, est montré à tous. Le preneur l’ajoute à sa main puis écarte le même nombre de cartes.`,
      toTaker: (n: number) =>
        `En Garde Sans, les ${n} cartes du chien ne sont vues de personne : leurs points comptent pour le preneur à la fin.`,
      toDefence: (n: number) =>
        `En Garde Contre, les ${n} cartes du chien ne sont vues de personne : leurs points comptent pour la défense à la fin.`,
    },
    ecart: {
      title: 'L’écart',
      body: (n: number) =>
        `Choisissez ${n} carte${n > 1 ? 's' : ''} à écarter, face cachée. Pas de roi ni de bout. Un atout seulement si vous n’avez pas d’autre choix, et il est alors montré à tous. L’écart compte dans vos plis. Le bouton d’écart automatique vous propose un choix.`,
    },
    firstLead: {
      title: 'La première levée',
      body: (five: boolean) =>
        `Le joueur à la droite du donneur entame, sauf si quelqu’un annonce un chelem : il entame alors. Il faut fournir la couleur demandée ; sans elle, couper à l’atout ; et monter à l’atout quand on peut. Les cartes grisées sont injouables : touchez-en une pour savoir pourquoi.${five ? ' À cinq, personne n’entame la couleur du roi appelé à ce premier pli, sauf avec le roi lui-même.' : ''}`,
    },
    bouts: {
      title: 'Les bouts et l’Excuse',
      body: 'Les trois bouts sont le Petit (atout 1), le 21 et l’Excuse ; chacun vaut 4,5 points. Plus le preneur en a, plus son objectif baisse : 56 points avec aucun bout, 51 avec un, 41 avec deux, 36 avec trois. L’Excuse se joue à tout moment, ne gagne jamais le pli et retourne dans votre tas (sauf au dernier pli). Le Petit gagné au dernier pli rapporte une prime de 10 points.',
    },
    scoring: {
      title: 'Le décompte',
      body: 'Le preneur compte ses plis et son écart (plus le chien en Garde Sans) et les compare à son objectif. Le score vaut 25 plus l’écart à l’objectif, plus la prime du Petit au bout, le tout multiplié par le contrat (Petite ×1, Garde ×2, Garde Sans ×4, Garde Contre ×6). Poignées et chelem s’ajoutent. Le total est toujours à somme nulle : ce que les uns gagnent, les autres le perdent.',
    },
  },
  hint: {
    button: 'Conseil',
    hide: 'Masquer',
    say: (bid: string) => `Un robot annoncerait : ${bid}.`,
    sayPass: 'Un robot passerait.',
    held: (bouts: number, trumps: number, kings: number, voids: number) =>
      `${bouts} bout${bouts > 1 ? 's' : ''}, ${trumps} atout${trumps > 1 ? 's' : ''}, ${kings} roi${kings > 1 ? 's' : ''}, ${voids} couleur${voids > 1 ? 's' : ''} sans carte :`,
    reachesBid: (score: string, bid: string, needed: string) =>
      `valeur ${score}, et ${bid} demande ${needed}.`,
    tooWeak: (score: string, needed: string) =>
      `valeur ${score}, alors qu’une Petite demande ${needed}.`,
    outbid: (wanted: string, highest: string) =>
      `la main vaut une ${wanted}, mais ${highest} est déjà annoncé.`,
  },
  common: {
    cancel: 'Annuler',
    confirm: 'Confirmer',
    yes: 'Oui',
    no: 'Non',
  },
  a11y: {
    hand: 'Votre main',
    trick: 'Pli en cours',
    tally: 'Points de la donne en cours',
    scores: 'Tableau des scores',
    previousTrick: 'Dernier pli : cartes jouées',
    cardBy: (card: string, who: string) => `${card}, ${who}`,
    played: (who: string, card: string) => `${who} joue ${card}`,
    youPlayed: (card: string) => `Vous jouez ${card}`,
    turnOf: (who: string) => `Au tour de ${who}`,
    yourTurnBid: 'À vous d’enchérir',
    card: {
      excuse: 'L’Excuse',
      trump: (n: number) => `Atout ${n}`,
      rank: (n: number) =>
        ({ 1: 'As', 11: 'Valet', 12: 'Cavalier', 13: 'Dame', 14: 'Roi' })[n] ?? String(n),
      suit: { spades: 'pique', hearts: 'cœur', diamonds: 'carreau', clubs: 'trèfle' },
      of: (rank: string, suit: string) => `${rank} de ${suit}`,
    },
  },
};

export type Dict = typeof fr;
