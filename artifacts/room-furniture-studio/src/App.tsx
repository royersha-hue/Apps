import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowRight,
  Bookmark,
  Box,
  Camera,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  FileImage,
  Hammer,
  ImagePlus,
  Layers3,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Palette,
  Paintbrush,
  Plus,
  Minus,
  ExternalLink,
  Send,
  ShoppingBag,
  Ruler,
  Save,
  Search,
  Scissors,
  Sparkles,
  Trash2,
  Printer,
  UserRound,
  X,
} from 'lucide-react';
import {
  Link,
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';
const queryClient = new QueryClient();

type RoomType = 'Living room' | 'Bedroom' | 'Entryway' | 'Home office';
type RoomStyle = 'Quiet modern' | 'Warm minimal' | 'Collected' | 'Workshop';
type ConceptCategory = 'Storage' | 'Seating' | 'Surface' | 'Display';
type ShopCategory = 'seating' | 'storage' | 'lighting' | 'surface';

type RoomProfile = {
  roomType: RoomType;
  width: number;
  length: number;
  ceilingHeight: number;
  style: RoomStyle;
  needs: string[];
  constraints: string;
};

type FurnitureConcept = {
  id: string;
  name: string;
  category: ConceptCategory;
  description: string;
  fitReason: string;
  dimensions: { width: number; depth: number; height: number };
  estimatedCost: number;
  buildTime: string;
  materials: string[];
  finish: string;
  accentColor: string;
  tags: string[];
};

type ShopProduct = {
  id: string;
  name: string;
  retailer: string;
  price: number;
  category: ShopCategory;
  description: string;
  url: string;
  swatch: string;
};

type SavedProject = {
  id: string;
  name: string;
  roomProfile: RoomProfile;
  selectedConcept: FurnitureConcept;
  savedTimestamp: string;
};

type BoardItem =
  | { id: string; type: 'photo'; src: string; fileName: string }
  | { id: string; type: 'product'; conceptId: string }
  | { id: string; type: 'buyable-product'; productId: string }
  | { id: string; type: 'color'; hex: string; label: string };

type DesignBoard = {
  id: string;
  name: string;
  items: BoardItem[];
  createdAt: string;
  updatedAt: string;
};

type ClientMessage = {
  id: string;
  author: 'you' | 'client';
  body: string;
  sentAt: string;
  read: boolean;
};

type ClientThread = {
  id: string;
  clientName: string;
  projectName: string;
  status: 'active' | 'waiting';
  messages: ClientMessage[];
  updatedAt: string;
};

const roomTypes: Array<{ name: RoomType; note: string; mark: string }> = [
  { name: 'Living room', note: 'Gathering + storage', mark: 'LR' },
  { name: 'Bedroom', note: 'Rest + reset', mark: 'BR' },
  { name: 'Entryway', note: 'A landing place', mark: 'EN' },
  { name: 'Home office', note: 'Focus + flow', mark: 'OF' },
];

const roomStyles: Array<{ name: RoomStyle; note: string }> = [
  { name: 'Quiet modern', note: 'clean, tactile, calm' },
  { name: 'Warm minimal', note: 'soft edges, less noise' },
  { name: 'Collected', note: 'character with restraint' },
  { name: 'Workshop', note: 'honest, useful, sturdy' },
];

const needOptions = ['Hide the everyday', 'A place to perch', 'Display a few things', 'Flexible surface'];

const concepts: FurnitureConcept[] = [
  {
    id: 'lowline-console',
    name: 'Lowline Console',
    category: 'Storage',
    description: 'A long, low cabinet that makes the room feel settled without closing it in.',
    fitReason: 'A shallow footprint keeps your circulation clear while giving everyday objects a home.',
    dimensions: { width: 68, depth: 15, height: 28 },
    estimatedCost: 385,
    buildTime: '2 weekends',
    materials: ['White oak', 'Birch ply', 'Brushed brass'],
    finish: 'Natural hardwax oil',
    accentColor: '#c8795c',
    tags: ['shallow depth', 'closed storage', 'quiet profile'],
  },
  {
    id: 'window-seat',
    name: 'Window Seat',
    category: 'Seating',
    description: 'A compact perch for slow mornings, built around the light you already have.',
    fitReason: 'Its built-in storage base turns an underused wall into a useful pause point.',
    dimensions: { width: 52, depth: 21, height: 18 },
    estimatedCost: 290,
    buildTime: '1 weekend',
    materials: ['Poplar', 'Plywood', 'Linen'],
    finish: 'Chalky clay paint',
    accentColor: '#778d76',
    tags: ['hidden storage', 'soft landing', 'wall-friendly'],
  },
  {
    id: 'maker-desk',
    name: 'Maker Desk',
    category: 'Surface',
    description: 'A generous work surface with a simple trestle base and room for tools.',
    fitReason: 'The open base keeps a smaller office visually light while the depth supports real work.',
    dimensions: { width: 60, depth: 27, height: 30 },
    estimatedCost: 340,
    buildTime: '2 weekends',
    materials: ['Ash', 'Steel angle', 'Cork'],
    finish: 'Clear matte varnish',
    accentColor: '#c69a4a',
    tags: ['cable gap', 'open base', 'maker-friendly'],
  },
  {
    id: 'hall-tree',
    name: 'Hall Tree',
    category: 'Storage',
    description: 'A narrow landing station for the things that tend to travel through the door.',
    fitReason: 'Vertical storage uses height instead of precious floor area in a tight arrival zone.',
    dimensions: { width: 36, depth: 14, height: 72 },
    estimatedCost: 245,
    buildTime: '1 weekend',
    materials: ['Pine', 'Oak dowel', 'Blackened steel'],
    finish: 'Smoked tung oil',
    accentColor: '#aa7554',
    tags: ['vertical', 'drop zone', 'small footprint'],
  },
  {
    id: 'record-shelf',
    name: 'Record Shelf',
    category: 'Display',
    description: 'A relaxed open shelf for records, books, and the objects worth seeing.',
    fitReason: 'Low modules make a wall feel intentional without stealing the room’s visual quiet.',
    dimensions: { width: 48, depth: 16, height: 30 },
    estimatedCost: 315,
    buildTime: '2 weekends',
    materials: ['Walnut veneer', 'Maple', 'Brass pins'],
    finish: 'Satin oil',
    accentColor: '#6c8390',
    tags: ['modular', 'open storage', 'display'],
  },
  {
    id: 'bedside-nest',
    name: 'Bedside Nest',
    category: 'Surface',
    description: 'A small bedside table with one generous drawer and a grounded, roundover edge.',
    fitReason: 'The narrow body fits beside most beds while giving cables and rituals a landing place.',
    dimensions: { width: 20, depth: 18, height: 24 },
    estimatedCost: 175,
    buildTime: '2–3 days',
    materials: ['Beech', 'Birch ply', 'Cork'],
    finish: 'Natural soap finish',
    accentColor: '#b78063',
    tags: ['compact', 'one drawer', 'soft edge'],
  },
];

const shopProducts: ShopProduct[] = [
  {
    id: 'glostad-sofa',
    name: 'GLOSTAD Sofa, Knisa dark gray',
    retailer: 'IKEA Canada',
    price: 229,
    category: 'seating',
    description: 'A compact, easy-care sofa with a grounded profile for everyday lounging.',
    url: 'https://www.ikea.com/ca/en/p/glostad-sofa-knisa-dark-gray-40595942',
    swatch: '#68706d',
  },
  {
    id: 'billy-bookcase',
    name: 'BILLY Bookcase with height extension unit',
    retailer: 'IKEA Canada',
    price: 140,
    category: 'storage',
    description: 'A tall, flexible bookcase that makes use of vertical wall space.',
    url: 'https://www.ikea.com/ca/en/p/billy-bookcase-with-height-extension-unit-s89581887',
    swatch: '#d7d2c1',
  },
  {
    id: 'kallax-shelf-unit',
    name: 'KALLAX Shelf unit, white, 77x147 cm',
    retailer: 'IKEA Canada',
    price: 99,
    category: 'storage',
    description: 'Open square shelving for books, baskets, records, and visible everyday storage.',
    url: 'https://www.ikea.com/ca/en/cat/kallax-shelving-units-58285',
    swatch: '#ebe8dd',
  },
  {
    id: 'ranarp-floor-lamp',
    name: 'RANARP Floor/reading lamp, black',
    retailer: 'IKEA Canada',
    price: 79.99,
    category: 'lighting',
    description: 'An adjustable task lamp that puts a warmer pool of light beside a chair or desk.',
    url: 'https://www.ikea.com/ca/en/cat/ranarp-series-25225',
    swatch: '#353b38',
  },
  {
    id: 'lack-coffee-table',
    name: 'LACK Coffee table, black-brown, 35 3/8x21 5/8 in',
    retailer: 'IKEA',
    price: 29.99,
    category: 'surface',
    description: 'A light, low coffee table that gives the seating area a useful landing place.',
    url: 'https://www.ikea.com/us/en/p/lack-coffee-table-black-brown-40104294',
    swatch: '#50443d',
  },
];

const shopCategoryLabels: Record<ShopCategory, string> = {
  seating: 'Seating',
  storage: 'Storage',
  lighting: 'Lighting',
  surface: 'Surface',
};

const formatCad = (amount: number) => new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
}).format(amount);

const defaultRoom: RoomProfile = {
  roomType: 'Living room',
  width: 144,
  length: 192,
  ceilingHeight: 96,
  style: 'Quiet modern',
  needs: ['Hide the everyday', 'Display a few things'],
  constraints: 'One outlet near the left wall. Keep the walkway to the window open.',
};

function readProjects(): SavedProject[] {
  try {
    const raw = window.localStorage.getItem('room-furniture-studio-projects');
    return raw ? (JSON.parse(raw) as SavedProject[]) : [];
  } catch {
    return [];
  }
}

function writeProjects(projects: SavedProject[]) {
  window.localStorage.setItem('room-furniture-studio-projects', JSON.stringify(projects));
}

function readBoard(): DesignBoard | null {
  try {
    const raw = window.localStorage.getItem('room-furniture-studio-board');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DesignBoard>;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    const now = new Date().toISOString();
    return {
      id: typeof parsed.id === 'string' ? parsed.id : `board-${Date.now()}`,
      name: typeof parsed.name === 'string' ? parsed.name : 'Untitled moodboard',
      items: parsed.items,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : now,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : now,
    };
  } catch {
    return null;
  }
}

function writeBoard(board: DesignBoard): boolean {
  try {
    window.localStorage.setItem('room-furniture-studio-board', JSON.stringify(board));
    return true;
  } catch {
    return false;
  }
}

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  }[character] ?? character));
}

const starterThreads: ClientThread[] = [
  {
    id: 'thread-maya-maple-street',
    clientName: 'Maya Chen',
    projectName: 'Maple Street living room',
    status: 'waiting',
    updatedAt: '2026-09-18T16:10:00.000Z',
    messages: [
      {
        id: 'message-maya-1',
        author: 'client',
        body: 'The low console direction feels right. Could we keep the walkway to the window as open as possible?',
        sentAt: '2026-09-18T15:42:00.000Z',
        read: false,
      },
      {
        id: 'message-maya-2',
        author: 'you',
        body: 'Absolutely. I kept the piece shallow and pulled the visual weight toward the north wall. I’ll update the board with one lighter finish option next.',
        sentAt: '2026-09-18T16:10:00.000Z',
        read: true,
      },
    ],
  },
  {
    id: 'thread-jon-office',
    clientName: 'Jon Bell',
    projectName: 'South room office',
    status: 'active',
    updatedAt: '2026-09-17T13:25:00.000Z',
    messages: [
      {
        id: 'message-jon-1',
        author: 'you',
        body: 'I added the maker desk study to the board. The open base should keep the room feeling light.',
        sentAt: '2026-09-17T13:25:00.000Z',
        read: true,
      },
    ],
  },
];

function readClientThreads(): ClientThread[] {
  try {
    const raw = window.localStorage.getItem('room-furniture-studio-client-messages');
    if (!raw) return starterThreads;
    const parsed = JSON.parse(raw) as ClientThread[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : starterThreads;
  } catch {
    return starterThreads;
  }
}

function writeClientThreads(threads: ClientThread[]): boolean {
  try {
    window.localStorage.setItem('room-furniture-studio-client-messages', JSON.stringify(threads));
    return true;
  } catch {
    return false;
  }
}

function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navItems = [
    { href: '/', label: 'Workspace', icon: LayoutDashboard },
    { href: '/board', label: 'Design board', icon: Palette },
    { href: '/messages', label: 'Client messages', icon: MessageCircle },
    { href: '/shop', label: 'Shop pieces', icon: ShoppingBag },
    { href: '/saved', label: 'Saved projects', icon: Bookmark },
    { href: '/materials', label: 'Materials library', icon: Layers3 },
  ];

  return (
    <div className="studio-shell studio-grain flex">
      <aside className="studio-sidebar hidden w-[248px] shrink-0 flex-col px-5 py-6 md:flex">
        <Brand />
        <div className="mt-12">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[hsl(43_20%_61%)]">Studio</p>
          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-testid={`link-${item.label.toLowerCase().replaceAll(' ', '-')}`}
                  className={`studio-button flex items-center gap-3 rounded-xl px-3 py-3 text-sm no-underline ${active ? 'bg-[hsl(158_17%_25%)] text-[hsl(39_75%_72%)]' : 'text-[hsl(43_22%_75%)] hover:bg-[hsl(158_17%_23%)] hover:text-[hsl(43_35%_91%)]'}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[hsl(39_75%_66%)]" />}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="mt-auto rounded-2xl border border-[hsl(158_15%_31%)] bg-[hsl(158_17%_21%)] p-4">
          <div className="mb-3 flex items-center gap-2 text-[hsl(39_75%_70%)]">
            <CircleHelp size={16} />
            <span className="text-xs font-semibold">A little guidance</span>
          </div>
          <p className="text-xs leading-relaxed text-[hsl(43_20%_68%)]">Start with the life of the room. The measurements can get more precise as your idea takes shape.</p>
        </div>
        <div className="mt-5 flex items-center gap-2 px-3 text-[10px] uppercase tracking-[0.18em] text-[hsl(43_20%_54%)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[hsl(93_23%_56%)]" /> Local studio
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-[76px] items-center justify-between border-b border-[hsl(var(--border))] bg-[hsl(var(--background)/.88)] px-5 backdrop-blur-md md:px-9">
          <button
            type="button"
            aria-label="Open navigation"
            data-testid="button-open-navigation"
            className="rounded-lg p-2 text-[hsl(var(--foreground))] md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={21} />
          </button>
          <div className="hidden text-xs font-semibold tracking-[0.14em] text-[hsl(var(--muted-foreground))] md:block">ROOM / FURNITURE / STUDIO</div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[hsl(var(--muted-foreground))] sm:inline">A companion for making</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[hsl(var(--primary))] text-[11px] font-bold text-[hsl(var(--primary-foreground))]">RS</div>
          </div>
        </header>
        {children}
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button className="absolute inset-0 bg-[hsl(158_20%_18%/.4)]" onClick={() => setMobileOpen(false)} aria-label="Close navigation" data-testid="button-close-navigation-overlay" />
          <aside className="studio-sidebar relative z-10 flex h-full w-[280px] flex-col px-5 py-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Brand />
              <button type="button" className="rounded-lg p-2 text-[hsl(43_35%_91%)]" onClick={() => setMobileOpen(false)} data-testid="button-close-navigation"><X size={20} /></button>
            </div>
            <nav className="mt-12 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[hsl(43_22%_78%)]" data-testid={`mobile-link-${item.label.toLowerCase().replaceAll(' ', '-')}`}><Icon size={17} />{item.label}</Link>;
              })}
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 no-underline" data-testid="link-brand">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(39_75%_66%/.35)] bg-[hsl(39_75%_66%/.12)] text-[hsl(39_75%_70%)]">
        <Hammer size={20} strokeWidth={1.7} />
      </div>
      <div>
        <div className="font-display text-[19px] leading-none tracking-tight text-[hsl(43_35%_91%)]">Room / Furniture</div>
        <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.22em] text-[hsl(39_75%_66%)]">Studio</div>
      </div>
    </Link>
  );
}

function Workspace() {
  const [room, setRoom] = useState<RoomProfile>(defaultRoom);
  const [selectedId, setSelectedId] = useState('lowline-console');
  const [projectName, setProjectName] = useState('Living room study');
  const [savedNotice, setSavedNotice] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const recommendations = useMemo(() => {
    const preferred = room.roomType === 'Bedroom' ? ['bedside-nest', 'window-seat'] : room.roomType === 'Home office' ? ['maker-desk', 'lowline-console'] : room.roomType === 'Entryway' ? ['hall-tree', 'lowline-console'] : ['lowline-console', 'record-shelf'];
    const styleBoost = room.style === 'Workshop' ? ['maker-desk', 'hall-tree'] : room.style === 'Collected' ? ['record-shelf', 'window-seat'] : [];
    return [...new Set([...styleBoost, ...preferred, ...concepts.map((item) => item.id)])].map((id) => concepts.find((item) => item.id === id)!).slice(0, 4);
  }, [room.roomType, room.style]);
  const selectedConcept = concepts.find((item) => item.id === selectedId) ?? recommendations[0];

  useEffect(() => {
    const timeout = window.setTimeout(() => setHydrated(true), 260);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (recommendations[0] && !recommendations.some((item) => item.id === selectedId)) setSelectedId(recommendations[0].id);
  }, [room.roomType, room.style, recommendations, selectedId]);

  const updateRoom = <K extends keyof RoomProfile>(key: K, value: RoomProfile[K]) => setRoom((current) => ({ ...current, [key]: value }));
  const toggleNeed = (need: string) => updateRoom('needs', room.needs.includes(need) ? room.needs.filter((item) => item !== need) : [...room.needs, need]);
  const saveProject = () => {
    const projects = readProjects();
    const next: SavedProject = {
      id: `project-${Date.now()}`,
      name: projectName.trim() || `${room.roomType} study`,
      roomProfile: room,
      selectedConcept,
      savedTimestamp: new Date().toISOString(),
    };
    writeProjects([next, ...projects]);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  if (!hydrated) return <WorkspaceLoading />;

  return (
    <main className="mx-auto max-w-[1560px] px-4 pb-10 pt-7 sm:px-6 md:px-9 lg:pt-10">
      <div className="studio-fade mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[hsl(var(--accent))]"><Sparkles size={13} /> Your next good piece</div>
          <h1 className="font-display text-[clamp(2.35rem,5vw,4.55rem)] leading-[.95] tracking-[-.045em] text-[hsl(var(--foreground))]">Make room<br /><em className="text-[hsl(var(--primary))]">for an idea.</em></h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[hsl(var(--muted-foreground))]">A guided workbench for turning the way you live into something you can measure, make, and keep.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block"><div className="text-[10px] font-bold uppercase tracking-[.17em] text-[hsl(var(--muted-foreground))]">Current study</div><div className="mt-1 text-sm font-semibold text-[hsl(var(--foreground))]">{room.roomType} · {room.style}</div></div>
          <button type="button" onClick={saveProject} className="studio-button flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-sm font-bold text-[hsl(var(--primary-foreground))]" data-testid="button-save-project"><Save size={16} /> Save study</button>
        </div>
      </div>

      {savedNotice && <div className="studio-fade mb-5 flex items-center gap-2 rounded-xl border border-[hsl(93_23%_49%/.35)] bg-[hsl(93_23%_49%/.11)] px-4 py-3 text-sm font-semibold text-[hsl(158_33%_28%)]" data-testid="status-project-saved"><Check size={16} /> Study saved to your local studio.</div>}

      <div className="grid gap-5 xl:grid-cols-[270px_minmax(380px,1fr)_340px]">
        <section className="studio-card studio-rise rounded-2xl p-5 studio-delay-1" aria-label="Room profile">
          <SectionKicker number="01" title="Set the scene" />
          <div className="mt-6 space-y-6">
            <div>
              <FieldLabel>What kind of room?</FieldLabel>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {roomTypes.map((item) => {
                  const active = room.roomType === item.name;
                  return <button type="button" key={item.name} onClick={() => updateRoom('roomType', item.name)} className={`studio-button rounded-xl border px-3 py-3 text-left ${active ? 'border-[hsl(var(--primary))] bg-[hsl(166_33%_35%/.1)]' : 'border-[hsl(var(--border))] bg-transparent hover:border-[hsl(var(--primary)/.45)]'}`} data-testid={`button-room-type-${item.name.toLowerCase().replaceAll(' ', '-')}`}><span className={`mb-2 flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-bold ${active ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]'}`}>{item.mark}</span><span className="block text-xs font-bold text-[hsl(var(--foreground))]">{item.name}</span><span className="mt-1 block text-[10px] leading-tight text-[hsl(var(--muted-foreground))]">{item.note}</span></button>;
                })}
              </div>
            </div>
            <div>
              <FieldLabel>Room proportions</FieldLabel>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <MeasureInput label="Width" value={room.width} onChange={(value) => updateRoom('width', value)} testId="input-room-width" />
                <MeasureInput label="Length" value={room.length} onChange={(value) => updateRoom('length', value)} testId="input-room-length" />
                <MeasureInput label="Ceiling" value={room.ceilingHeight} onChange={(value) => updateRoom('ceilingHeight', value)} testId="input-ceiling-height" />
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]">Inches are plenty for now. We’ll use these to keep the piece honest in the room.</p>
            </div>
            <div>
              <FieldLabel>Atmosphere</FieldLabel>
              <div className="mt-2 space-y-1.5">
                {roomStyles.map((item) => <button key={item.name} type="button" onClick={() => updateRoom('style', item.name)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition-colors ${room.style === item.name ? 'bg-[hsl(39_75%_66%/.2)] font-bold text-[hsl(158_19%_18%)]' : 'text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]'}`} data-testid={`button-style-${item.name.toLowerCase().replaceAll(' ', '-')}`}><span>{item.name}</span><span className="text-[10px] opacity-70">{item.note}</span></button>)}
              </div>
            </div>
            <div>
              <FieldLabel>Room needs</FieldLabel>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {needOptions.map((need) => <button key={need} type="button" onClick={() => toggleNeed(need)} className={`rounded-full border px-2.5 py-1.5 text-[10px] transition-colors ${room.needs.includes(need) ? 'border-[hsl(var(--accent))] bg-[hsl(15_53%_56%/.12)] font-bold text-[hsl(15_53%_43%)]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--accent)/.5)]'}`} data-testid={`button-need-${need.toLowerCase().replaceAll(' ', '-')}`}>{need}</button>)}
              </div>
            </div>
            <div>
              <FieldLabel>One thing to respect</FieldLabel>
              <textarea value={room.constraints} onChange={(event) => updateRoom('constraints', event.target.value)} rows={3} className="mt-2 w-full resize-none rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.6)] px-3 py-2.5 text-xs leading-relaxed text-[hsl(var(--foreground))] outline-none transition-colors placeholder:text-[hsl(var(--muted-foreground))] focus:border-[hsl(var(--primary))]" placeholder="A door swing, a radiator, a beloved chair…" data-testid="input-room-constraint" />
            </div>
          </div>
        </section>

        <section className="studio-rise studio-delay-2 min-w-0" aria-label="Room preview">
          <div className="mb-3 flex items-center justify-between">
            <SectionKicker number="02" title="See it in place" />
            <div className="font-mono-studio text-[10px] text-[hsl(var(--muted-foreground))]" data-testid="text-room-scale">{room.width}" × {room.length}" · {room.ceilingHeight}" high</div>
          </div>
          <div className="studio-card relative overflow-hidden rounded-2xl p-3 sm:p-5">
            <div className="blueprint-grid room-floor relative flex min-h-[390px] items-center justify-center overflow-hidden rounded-xl p-5 sm:min-h-[510px]">
              <div className="absolute left-5 top-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[hsl(158_19%_31%/.65)]"><Ruler size={13} /> Floor plan / {room.roomType}</div>
              <div className="absolute bottom-4 left-4 text-[10px] text-[hsl(158_19%_31%/.6)]">north wall</div>
              <div className="absolute right-4 top-4 rounded-full border border-[hsl(158_19%_31%/.16)] bg-[hsl(45_43%_97%/.55)] px-2.5 py-1 text-[10px] font-semibold text-[hsl(158_19%_31%/.7)]">1 square = 12 in</div>
              <div className="relative flex w-[82%] max-w-[560px] items-center justify-center" style={{ aspectRatio: `${room.width} / ${room.length}`, minHeight: 220, maxHeight: 350 }}>
                <div className="absolute inset-0 border-2 border-[hsl(158_19%_31%/.35)] bg-[hsl(45_43%_97%/.24)]" />
                <div className="absolute -left-7 top-1/2 -rotate-90 font-mono-studio text-[9px] text-[hsl(158_19%_31%/.58)]">{room.length}"</div>
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 font-mono-studio text-[9px] text-[hsl(158_19%_31%/.58)]">{room.width}"</div>
                <div className="absolute bottom-[10%] left-[8%] h-[4px] w-[26%] rounded-full bg-[hsl(158_19%_31%/.22)]" />
                <div className="absolute right-[8%] top-[9%] h-[22%] w-[4px] rounded-full bg-[hsl(158_19%_31%/.22)]" />
                <FurnitureShape concept={selectedConcept} room={room} />
              </div>
              <div className="absolute bottom-4 right-4 flex items-center gap-1.5 text-[10px] text-[hsl(158_19%_31%/.7)]"><span className="h-2 w-2 rounded-full bg-[var(--piece-color)]" style={{ '--piece-color': selectedConcept.accentColor } as CSSProperties} /> selected piece</div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
              <div><p className="text-xs font-bold text-[hsl(var(--foreground))]">{selectedConcept.name} sits comfortably here.</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">Scaled to your {room.width}" × {room.length}" room footprint.</p></div>
              <div className="flex items-center gap-2 rounded-full bg-[hsl(var(--muted))] px-3 py-1.5 text-[10px] font-semibold text-[hsl(var(--muted-foreground))]"><span className="h-1.5 w-1.5 rounded-full bg-[hsl(93_23%_49%)]" /> fit looks considered</div>
            </div>
          </div>
          <div className="mt-5">
            <div className="mb-3 flex items-end justify-between"><div><SectionKicker number="03" title="Explore a direction" /><p className="mt-2 text-xs text-[hsl(var(--muted-foreground))]">A short list, tuned to this room and the way you want it to feel.</p></div><span className="font-mono-studio text-[10px] text-[hsl(var(--muted-foreground))]">{recommendations.length} studies</span></div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {recommendations.map((concept) => <ConceptCard key={concept.id} concept={concept} selected={selectedId === concept.id} onSelect={() => setSelectedId(concept.id)} />)}
            </div>
          </div>
        </section>

        <aside className="studio-rise studio-delay-3 space-y-5" aria-label="Build details">
          <div className="studio-card rounded-2xl p-5">
            <SectionKicker number="04" title="Build sheet" />
            <div className="mt-5 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${selectedConcept.accentColor}25`, color: selectedConcept.accentColor }}><Box size={21} strokeWidth={1.7} /></div>
              <div><h2 className="font-display text-2xl leading-none text-[hsl(var(--foreground))]" data-testid="text-selected-concept">{selectedConcept.name}</h2><p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">{selectedConcept.category} · {selectedConcept.finish}</p></div>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]" data-testid="text-concept-description">{selectedConcept.description}</p>
            <div className="mt-5 rounded-xl bg-[hsl(var(--muted))] p-3.5"><div className="flex gap-2 text-[hsl(var(--primary))]"><Sparkles size={14} className="mt-0.5 shrink-0" /><p className="text-xs font-semibold leading-relaxed">{selectedConcept.fitReason}</p></div></div>
            <div className="mt-5 grid grid-cols-2 gap-2 border-y border-[hsl(var(--border))] py-4">
              <BuildStat icon={<Ruler size={14} />} label="Footprint" value={`${selectedConcept.dimensions.width}" × ${selectedConcept.dimensions.depth}"`} />
              <BuildStat icon={<Clock3 size={14} />} label="Build time" value={selectedConcept.buildTime} />
              <BuildStat icon={<Scissors size={14} />} label="Height" value={`${selectedConcept.dimensions.height}"`} />
              <BuildStat icon={<span className="text-sm">$</span>} label="Est. materials" value={`$${selectedConcept.estimatedCost}`} />
            </div>
            <div className="mt-4"><FieldLabel>Materials</FieldLabel><div className="mt-2 flex flex-wrap gap-1.5">{selectedConcept.materials.map((material) => <span key={material} className="rounded-full border border-[hsl(var(--border))] px-2.5 py-1.5 text-[10px] text-[hsl(var(--muted-foreground))]">{material}</span>)}</div></div>
            <div className="mt-5"><FieldLabel>Save this study as</FieldLabel><div className="mt-2 flex gap-2"><input value={projectName} onChange={(event) => setProjectName(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-[hsl(var(--border))] bg-transparent px-3 py-2 text-xs text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" data-testid="input-project-name" /><button type="button" onClick={saveProject} className="studio-button rounded-lg bg-[hsl(var(--accent))] px-3 text-[hsl(var(--accent-foreground))]" aria-label="Save named study" data-testid="button-save-named-project"><Save size={15} /></button></div></div>
          </div>
          <div className="rounded-2xl border border-[hsl(166_33%_35%/.16)] bg-[hsl(166_33%_35%/.08)] p-5"><div className="flex items-center gap-2 text-xs font-bold text-[hsl(var(--primary))]"><ArrowRight size={15} /> What happens next</div><p className="mt-2 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Save this direction, then use the materials library to make the shopping list feel just as intentional.</p><Link href="/materials" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-materials-next">Browse materials <ChevronRight size={13} /></Link></div>
        </aside>
      </div>

    </main>
  );
}

function WorkspaceLoading() {
  return <main className="mx-auto w-full max-w-[1560px] px-5 py-12 md:px-9"><div className="animate-pulse space-y-6"><div className="h-24 w-2/3 rounded-2xl bg-[hsl(var(--muted))]" /><div className="grid gap-5 lg:grid-cols-3"><div className="h-[620px] rounded-2xl bg-[hsl(var(--muted))]" /><div className="h-[620px] rounded-2xl bg-[hsl(var(--muted))]" /><div className="h-[620px] rounded-2xl bg-[hsl(var(--muted))]" /></div></div></main>;
}

function SectionKicker({ number, title }: { number: string; title: string }) {
  return <div className="flex items-center gap-2"><span className="font-mono-studio text-[10px] font-bold text-[hsl(var(--accent))]">{number}</span><span className="text-[10px] font-bold uppercase tracking-[.18em] text-[hsl(var(--muted-foreground))]">{title}</span></div>;
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="text-[10px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">{children}</label>;
}

function MeasureInput({ label, value, onChange, testId }: { label: string; value: number; onChange: (value: number) => void; testId: string }) {
  return <label className="relative block"><span className="absolute left-2.5 top-2 text-[9px] uppercase tracking-wide text-[hsl(var(--muted-foreground))]">{label}</span><input type="number" min="1" value={value} onChange={(event) => onChange(Number(event.target.value) || 1)} className="w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.6)] pb-2 pl-2.5 pr-1 pt-6 text-xs font-bold text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" data-testid={testId} /></label>;
}

function FurnitureShape({ concept, room }: { concept: FurnitureConcept; room: RoomProfile }) {
  const width = Math.min(72, Math.max(29, (concept.dimensions.width / room.width) * 100));
  const depth = Math.min(38, Math.max(12, (concept.dimensions.depth / room.length) * 100));
  return <div className="relative z-10 flex items-center justify-center transition-all duration-500" style={{ width: `${width}%`, height: `${depth}%`, minHeight: 42, minWidth: 62 }}><div className="absolute inset-0 rounded-[5px] border-2 border-[hsl(158_19%_18%/.34)] shadow-[7px_8px_0_hsl(158_19%_18%/.1)]" style={{ backgroundColor: `${concept.accentColor}d9` }} /><div className="absolute inset-x-[8%] top-[20%] h-[4px] rounded-full bg-[hsl(45_43%_97%/.38)]" /><div className="absolute -bottom-2 left-[14%] h-3 w-1 rounded-full bg-[hsl(158_19%_18%/.6)]" /><div className="absolute -bottom-2 right-[14%] h-3 w-1 rounded-full bg-[hsl(158_19%_18%/.6)]" /></div>;
}

function ConceptCard({ concept, selected, onSelect }: { concept: FurnitureConcept; selected: boolean; onSelect: () => void }) {
  return <button type="button" onClick={onSelect} className={`studio-button group flex items-center gap-3 rounded-xl border p-3 text-left ${selected ? 'border-[hsl(var(--primary))] bg-[hsl(var(--card))] shadow-[0_7px_18px_hsl(158_20%_18%/.1)]' : 'border-[hsl(var(--border))] bg-[hsl(var(--card)/.65)] hover:border-[hsl(var(--primary)/.45)]'}`} data-testid={`button-concept-${concept.id}`}>
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ backgroundColor: `${concept.accentColor}22` }}><div className="h-7 w-9 rounded-sm border border-[hsl(158_19%_18%/.22)]" style={{ backgroundColor: `${concept.accentColor}cc` }} /><div className="absolute bottom-2 h-1 w-9 rounded-full bg-[hsl(158_19%_18%/.25)]" /></div>
    <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-[hsl(var(--foreground))]">{concept.name}</span>{selected && <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"><Check size={10} /></span>}</div><p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]">{concept.tags.join(' · ')}</p><p className="mt-1.5 text-[10px] font-bold text-[hsl(var(--accent))]">${concept.estimatedCost} materials</p></div>
  </button>;
}

function BuildStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div><div className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]">{icon}<span className="text-[10px]">{label}</span></div><div className="mt-1 text-xs font-bold text-[hsl(var(--foreground))]">{value}</div></div>;
}

function SavedProjects() {
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { setProjects(readProjects()); setReady(true); }, []);
  const removeProject = (id: string) => { const next = projects.filter((project) => project.id !== id); setProjects(next); writeProjects(next); };
  return <main className="mx-auto max-w-[1220px] px-5 pb-12 pt-9 md:px-9 md:pt-12"><div className="studio-fade flex flex-col justify-between gap-5 border-b border-[hsl(var(--border))] pb-8 sm:flex-row sm:items-end"><div><div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><Bookmark size={13} /> The shelf</div><h1 className="font-display text-5xl tracking-[-.04em] text-[hsl(var(--foreground))]">Saved projects</h1><p className="mt-3 max-w-lg text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">The directions you decided were worth keeping. Pick one up whenever the room is ready.</p></div><Link href="/" className="studio-button inline-flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-sm font-bold text-[hsl(var(--primary-foreground))] no-underline" data-testid="link-start-new-project"><Plus size={16} /> Start a new study</Link></div>
    {!ready ? <div className="mt-8 grid gap-4 md:grid-cols-2"><div className="h-56 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" /><div className="h-56 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" /></div> : projects.length === 0 ? <div className="studio-card studio-rise mt-8 flex min-h-[330px] flex-col items-center justify-center rounded-2xl px-6 text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[hsl(39_75%_66%/.16)] text-[hsl(var(--accent))]"><Bookmark size={28} strokeWidth={1.4} /></div><h2 className="font-display text-3xl text-[hsl(var(--foreground))]">Nothing on the shelf yet.</h2><p className="mt-2 max-w-sm text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">When a direction feels like yours, save it here. Your studies stay in this browser, close at hand.</p><Link href="/" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-empty-start">Open the workspace <ArrowRight size={15} /></Link></div> : <div className="mt-8 grid gap-4 md:grid-cols-2">{projects.map((project, index) => <article key={project.id} className={`studio-card studio-rise rounded-2xl p-5 ${index > 1 ? 'studio-delay-1' : ''}`} data-testid={`card-saved-project-${project.id}`}><div className="flex items-start justify-between gap-4"><div><p className="font-mono-studio text-[10px] uppercase tracking-[.16em] text-[hsl(var(--accent))]">{project.roomProfile.roomType} · {project.roomProfile.style}</p><h2 className="mt-2 font-display text-3xl tracking-[-.025em] text-[hsl(var(--foreground))]">{project.name}</h2></div><button type="button" onClick={() => removeProject(project.id)} className="rounded-lg p-2 text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--destructive))]" aria-label={`Delete ${project.name}`} data-testid={`button-delete-project-${project.id}`}><Trash2 size={16} /></button></div><div className="mt-6 flex items-center gap-4"><div className="flex h-20 w-24 items-center justify-center rounded-xl" style={{ backgroundColor: `${project.selectedConcept.accentColor}27` }}><div className="h-9 w-14 rounded border border-[hsl(158_19%_18%/.25)]" style={{ backgroundColor: `${project.selectedConcept.accentColor}c9` }} /></div><div><p className="text-sm font-bold text-[hsl(var(--foreground))]">{project.selectedConcept.name}</p><p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">{project.selectedConcept.dimensions.width}" × {project.selectedConcept.dimensions.depth}" · ${project.selectedConcept.estimatedCost} est.</p><p className="mt-2 text-[10px] text-[hsl(var(--muted-foreground))]">Saved {new Date(project.savedTimestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p></div></div><div className="mt-6 flex items-center justify-between border-t border-[hsl(var(--border))] pt-4"><span className="text-[10px] text-[hsl(var(--muted-foreground))]">{project.roomProfile.width}" × {project.roomProfile.length}" room</span><Link href="/" className="flex items-center gap-1 text-xs font-bold text-[hsl(var(--primary))] no-underline" data-testid={`link-revisit-project-${project.id}`}>Revisit study <ChevronRight size={13} /></Link></div></article>)}</div>}
  </main>;
}

function MaterialsLibrary() {
  const materialMap = useMemo(() => {
    const entries = new Map<string, { uses: number; concepts: string[]; tone: string }>();
    concepts.forEach((concept) => concept.materials.forEach((material) => {
      const current = entries.get(material) ?? { uses: 0, concepts: [], tone: concept.accentColor };
      current.uses += 1;
      current.concepts.push(concept.name);
      entries.set(material, current);
    }));
    return [...entries.entries()];
  }, []);
  return <main className="mx-auto max-w-[1220px] px-5 pb-12 pt-9 md:px-9 md:pt-12"><div className="studio-fade max-w-2xl"><div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><Layers3 size={13} /> The materials library</div><h1 className="font-display text-5xl tracking-[-.04em] text-[hsl(var(--foreground))]">Good materials<br /><em className="text-[hsl(var(--primary))]">make good plans.</em></h1><p className="mt-4 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">A small, opinionated library of surfaces and structures that suit the pieces in your studio. Start with how it behaves, not how it photographs.</p></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{materialMap.map(([material, details], index) => <article key={material} className={`studio-card studio-rise rounded-2xl p-5 ${index % 3 === 1 ? 'studio-delay-1' : index % 3 === 2 ? 'studio-delay-2' : ''}`} data-testid={`card-material-${material.toLowerCase().replaceAll(' ', '-')}`}><div className="flex items-start justify-between"><div className="material-swatch h-12 w-12 rounded-xl border border-[hsl(158_19%_18%/.14)]" style={{ '--swatch': `${details.tone}cc` } as CSSProperties} /><span className="font-mono-studio text-[10px] text-[hsl(var(--muted-foreground))]">{details.uses} {details.uses === 1 ? 'study' : 'studies'}</span></div><h2 className="mt-6 font-display text-2xl text-[hsl(var(--foreground))]">{material}</h2><p className="mt-2 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">{materialDescription(material)}</p><div className="mt-5 border-t border-[hsl(var(--border))] pt-3"><p className="text-[9px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">Works beautifully in</p><p className="mt-1 text-xs font-semibold text-[hsl(var(--foreground))]">{details.concepts.join(' · ')}</p></div></article>)}</div><div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl bg-[hsl(158_33%_25%)] p-6 text-[hsl(43_35%_91%)] sm:flex-row sm:items-center sm:p-8"><div><div className="flex items-center gap-2 text-xs font-bold text-[hsl(39_75%_70%)]"><Paintbrush size={15} /> A note from the workbench</div><p className="mt-2 max-w-xl font-display text-2xl leading-tight">Buy one beautiful board before you buy six ordinary ones.</p></div><Link href="/" className="flex shrink-0 items-center gap-2 rounded-xl bg-[hsl(39_75%_66%)] px-4 py-3 text-xs font-bold text-[hsl(158_20%_18%)] no-underline" data-testid="link-materials-workspace">Back to workspace <ArrowRight size={14} /></Link></div></main>;
}

function materialDescription(material: string) {
  const descriptions: Record<string, string> = {
    'White oak': 'A warm, resilient hardwood with a quiet grain that gets better with touch.',
    'Birch ply': 'Stable, honest, and forgiving. The reliable backbone for cabinets and drawers.',
    'Brushed brass': 'A small glint that softens a utilitarian piece without making it precious.',
    Poplar: 'Easy to shape and happy under paint; a friendly choice for a first build.',
    Plywood: 'Layered strength for the parts that need to stay true through seasons.',
    Linen: 'A breathable, tactile finish for the moments when wood needs a softer counterpoint.',
    Ash: 'Light, strong, and open-grained — brightens a workspace without glare.',
    'Steel angle': 'A slim structural detail that keeps a long span feeling visually light.',
    Cork: 'Warm under hand, sound-dampening, and a lovely place for the small things.',
    Pine: 'Accessible and characterful, especially when the knots are allowed to speak.',
    'Oak dowel': 'A simple round detail that turns joinery into a visible line of craft.',
    'Blackened steel': 'A grounded contrast for entry pieces and hardworking edges.',
    'Walnut veneer': 'Deep color without the weight — a little drama for open display.',
    Maple: 'Pale and durable, with a clean visual rhythm for small details.',
    'Brass pins': 'A precise glimmer that makes modular work feel assembled, not mass-made.',
    Beech: 'Smooth, sturdy, and gentle on the eyes for bedside rituals.',
    'Natural soap finish': 'A soft, low-sheen finish that lets the material stay close to the surface.',
  };
  return descriptions[material] ?? 'A dependable material chosen for how it wears, works, and lives with you.';
}

function ShopPieces() {
  const [addedProductId, setAddedProductId] = useState('');
  const [filter, setFilter] = useState<'all' | ShopCategory>('all');
  const [marketplaceQuery, setMarketplaceQuery] = useState('used furniture');
  const [marketplaceLocation, setMarketplaceLocation] = useState('');
  const visibleProducts = filter === 'all' ? shopProducts : shopProducts.filter((product) => product.category === filter);
  const marketplaceSearchPhrase = [marketplaceQuery.trim() || 'used furniture', marketplaceLocation.trim()].filter(Boolean).join(' ');
  const marketplaceUrl = `https://www.facebook.com/marketplace/search?query=${encodeURIComponent(marketplaceSearchPhrase)}`;

  const addToBoard = (productId: string) => {
    const stored = readBoard();
    const now = new Date().toISOString();
    const board = stored ?? {
      id: `board-${Date.now()}`,
      name: 'Untitled moodboard',
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    const next: DesignBoard = {
      ...board,
      items: [...board.items, {
        id: `buyable-product-${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'buyable-product',
        productId,
      }],
      updatedAt: now,
    };
    if (writeBoard(next)) {
      setAddedProductId(productId);
      window.setTimeout(() => setAddedProductId(''), 2200);
    }
  };

  return (
    <main className="mx-auto max-w-[1220px] px-5 pb-12 pt-9 md:px-9 md:pt-12">
      <div className="studio-fade flex flex-col justify-between gap-6 border-b border-[hsl(var(--border))] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><ShoppingBag size={13} /> Pieces you can bring home</div>
          <h1 className="font-display text-[clamp(2.7rem,6vw,5rem)] leading-[.94] tracking-[-.055em] text-[hsl(var(--foreground))]">Good bones,<br /><em className="text-[hsl(var(--primary))]">ready to buy.</em></h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[hsl(var(--muted-foreground))]">A short shelf of real pieces for the parts of a room that need to work hard. Add them to your board, then see the project total take shape.</p>
        </div>
        <Link href="/board" className="studio-button inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-sm font-bold text-[hsl(var(--primary-foreground))] no-underline" data-testid="link-shop-view-board"><Palette size={16} /> View project board <ArrowRight size={15} /></Link>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Filter products">
          {(['all', ...Object.keys(shopCategoryLabels)] as Array<'all' | ShopCategory>).map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              className={`rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[.12em] transition-colors ${filter === category ? 'border-[hsl(var(--primary))] bg-[hsl(166_33%_35%/.1)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.45)]'}`}
              data-testid={`button-filter-shop-${category}`}
            >
              {category === 'all' ? 'All pieces' : shopCategoryLabels[category]}
            </button>
          ))}
        </div>
        <span className="font-mono-studio text-[10px] uppercase tracking-[.14em] text-[hsl(var(--muted-foreground))]" data-testid="text-shop-result-count">{visibleProducts.length} pieces</span>
      </div>

      <section className="studio-card studio-rise mt-6 overflow-hidden rounded-2xl" aria-label="Search Facebook Marketplace">
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[hsl(166_33%_35%/.12)] text-[hsl(var(--primary))]"><Search size={20} /></div>
              <div>
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-[hsl(var(--accent))]"><span>More ways to find it</span><span className="rounded-full bg-[hsl(39_75%_66%/.2)] px-2 py-0.5 text-[8px] text-[hsl(26_49%_42%)]">Live search</span></div>
                <h2 className="mt-2 font-display text-3xl tracking-[-.03em] text-[hsl(var(--foreground))]">Look on Facebook Marketplace.</h2>
                <p className="mt-2 max-w-xl text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Search local listings for pieces with good bones, then bring the find back to your project board manually. Marketplace results depend on your account and location.</p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]">
              <label className="text-[9px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">What are you looking for?<input value={marketplaceQuery} onChange={(event) => setMarketplaceQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') window.open(marketplaceUrl, '_blank', 'noopener,noreferrer'); }} className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.55)] px-3 py-3 text-xs font-semibold normal-case tracking-normal text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" placeholder="e.g. solid wood dresser" data-testid="input-marketplace-query" /></label>
              <label className="text-[9px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">Your area<input value={marketplaceLocation} onChange={(event) => setMarketplaceLocation(event.target.value)} className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.55)] px-3 py-3 text-xs font-semibold normal-case tracking-normal text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" placeholder="e.g. Edmonton, AB" data-testid="input-marketplace-location" /></label>
              <a href={marketplaceUrl} target="_blank" rel="noreferrer" className="studio-button inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[hsl(var(--accent))] px-4 py-3 text-xs font-bold text-[hsl(var(--accent-foreground))] no-underline" data-testid="link-search-facebook-marketplace"><Search size={15} /> Search Marketplace</a>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-[.13em] text-[hsl(var(--muted-foreground))]">Try a search</span>
              {['solid wood dresser', 'vintage nightstand', 'small sofa', 'bookcase'].map((query) => <button type="button" key={query} onClick={() => setMarketplaceQuery(query)} className="rounded-full border border-[hsl(var(--border))] px-2.5 py-1.5 text-[10px] font-semibold text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.45)] hover:text-[hsl(var(--primary))]" data-testid={`button-marketplace-search-${query.replaceAll(' ', '-')}`}>{query}</button>)}
            </div>
          </div>
          <div className="flex flex-col justify-between border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/.48)] p-5 lg:border-l lg:border-t-0">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[hsl(var(--foreground))]"><ShoppingBag size={15} className="text-[hsl(var(--accent))]" /> Before you buy used</div>
              <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">
                <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--accent))]" />Confirm dimensions against the room.</li>
                <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--accent))]" />Ask for close-ups of wear and joinery.</li>
                <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--accent))]" />Meet safely and confirm the final price.</li>
              </ul>
            </div>
            <p className="mt-5 text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]"><strong className="text-[hsl(var(--foreground))]">{marketplaceLocation.trim() || 'Your location'}</strong> is included in the search phrase. Facebook Marketplace also uses your account's location and filters when you open the live search.</p>
          </div>
        </div>
      </section>

      {addedProductId && <div className="board-saved mt-5 flex items-center justify-between gap-4 rounded-xl border border-[hsl(93_23%_49%/.35)] bg-[hsl(93_23%_49%/.11)] px-4 py-3 text-sm font-semibold text-[hsl(158_33%_28%)]" role="status" data-testid="status-shop-added"><span>Added to your design board.</span><Link href="/board" className="inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-shop-added-board">Open board <ChevronRight size={13} /></Link></div>}

      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {visibleProducts.map((product, index) => (
          <article key={product.id} className={`studio-card studio-rise rounded-2xl p-4 sm:p-5 ${index % 2 === 1 ? 'studio-delay-1' : ''}`} data-testid={`card-shop-product-${product.id}`}>
            <div className="flex gap-4">
              <div className="shop-swatch h-28 w-28 shrink-0 rounded-xl sm:h-36 sm:w-36" style={{ '--swatch': product.swatch } as CSSProperties} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono-studio text-[9px] uppercase tracking-[.15em] text-[hsl(var(--accent))]">{shopCategoryLabels[product.category]}</span>
                    <h2 className="mt-1 font-display text-[1.45rem] leading-tight tracking-[-.025em] text-[hsl(var(--foreground))]">{product.name}</h2>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[hsl(var(--primary))]" data-testid={`text-shop-price-${product.id}`}>{formatCad(product.price)}</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">{product.description}</p>
                <p className="mt-3 text-[10px] font-semibold text-[hsl(var(--foreground))]">{product.retailer} <span className="font-normal text-[hsl(var(--muted-foreground))]">· listed in CAD</span></p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[hsl(var(--border))] pt-4">
              <a href={product.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[hsl(var(--primary))] no-underline hover:underline" data-testid={`link-shop-purchase-${product.id}`}>View at retailer <ExternalLink size={13} /></a>
              <button type="button" onClick={() => addToBoard(product.id)} className="studio-button inline-flex items-center gap-1.5 rounded-lg bg-[hsl(var(--accent))] px-3 py-2 text-xs font-bold text-[hsl(var(--accent-foreground))]" data-testid={`button-add-shop-product-${product.id}`}><Plus size={14} /> Add to board</button>
            </div>
          </article>
        ))}
      </div>
      <div className="mt-7 flex items-start gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted)/.5)] px-4 py-3 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]" data-testid="note-shop-price-change"><CircleHelp size={15} className="mt-0.5 shrink-0 text-[hsl(var(--accent))]" /> Retailer price and availability can change. Check the retailer listing before purchasing.</div>
    </main>
  );
}

function BoardLoading() {
  return <main className="mx-auto w-full max-w-[1480px] px-5 py-10 md:px-9"><div className="animate-pulse space-y-6"><div className="h-24 w-2/3 rounded-2xl bg-[hsl(var(--muted))]" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]"><div className="min-h-[560px] rounded-2xl bg-[hsl(var(--muted))]" /><div className="h-[560px] rounded-2xl bg-[hsl(var(--muted))]" /></div></div></main>;
}

function DesignBoard() {
  const [board, setBoard] = useState<DesignBoard | null>(null);
  const [ready, setReady] = useState(false);
  const [colorHex, setColorHex] = useState('#c8795c');
  const [colorLabel, setColorLabel] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [pngWidth, setPngWidth] = useState<1200 | 1920 | 3200>(1920);

  useEffect(() => {
    const stored = readBoard();
    if (stored && Array.isArray(stored.items)) {
      setBoard(stored);
    } else {
      const now = new Date().toISOString();
      setBoard({ id: `board-${Date.now()}`, name: 'Untitled moodboard', items: [], createdAt: now, updatedAt: now });
    }
    setReady(true);
  }, []);

  if (!ready || !board) return <BoardLoading />;

  const updateBoardItems = (items: BoardItem[]) => {
    setBoard((current) => {
      if (!current) return current;
      const next = { ...current, items, updatedAt: new Date().toISOString() };
      writeBoard(next);
      return next;
    });
  };

  const addProduct = (conceptId: string) => {
    updateBoardItems([...board.items, { id: `product-${conceptId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type: 'product', conceptId }]);
  };

  const addBuyableProduct = (productId: string) => {
    updateBoardItems([...board.items, { id: `buyable-product-${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type: 'buyable-product', productId }]);
  };

  const addColor = () => {
    const label = colorLabel.trim() || 'Untitled color';
    updateBoardItems([...board.items, { id: `color-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type: 'color', hex: colorHex, label }]);
    setColorLabel('');
  };

  const removeItem = (id: string) => updateBoardItems(board.items.filter((item) => item.id !== id));

  const updateQuantity = (productId: string, delta: 1 | -1) => {
    const matches = board.items.filter((item) => item.type === 'buyable-product' && item.productId === productId);
    if (delta === 1) {
      addBuyableProduct(productId);
      return;
    }
    const removeId = matches[0]?.id;
    if (removeId) removeItem(removeId);
  };

  const priceLines = shopProducts
    .map((product) => ({
      product,
      quantity: board.items.filter((item) => item.type === 'buyable-product' && item.productId === product.id).length,
    }))
    .filter((line) => line.quantity > 0);
  const grandTotal = priceLines.reduce((total, line) => total + line.product.price * line.quantity, 0);

  const readPhoto = (file: File) => new Promise<{ src: string; fileName: string } | null>((resolve) => {
    if (!file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? { src: reader.result, fileName: file.name } : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.currentTarget.value = '';
    if (files.length === 0) return;
    setPhotoError('');
    const loaded = await Promise.all(files.map(readPhoto));
    const photos = loaded.filter((photo): photo is { src: string; fileName: string } => photo !== null);
    if (photos.length === 0) {
      setPhotoError('Those images could not be read. Try another photo from this device.');
      return;
    }
    if (photos.length < files.length) setPhotoError('One or more files could not be read, so they were skipped.');
    const stamp = Date.now();
    updateBoardItems([...board.items, ...photos.map((photo, index) => ({ id: `photo-${stamp}-${index}-${photo.fileName}`, type: 'photo' as const, ...photo }))]);
  };

  const saveCurrentBoard = () => {
    const next = { ...board, name: board.name.trim() || 'Untitled moodboard', updatedAt: new Date().toISOString() };
    setBoard(next);
    setSaveMessage(writeBoard(next) ? 'Board saved in this browser.' : 'The board could not be saved. Free some browser storage and try again.');
    window.setTimeout(() => setSaveMessage(''), 3000);
  };

  const downloadBoardSvg = () => {
    triggerBoardSvgDownload(board);
    setExportOpen(false);
  };

  const downloadBoardPng = async () => {
    setIsExportingPng(true);
    setExportError('');
    setExportMessage('');
    try {
      await triggerBoardPngDownload(board, pngWidth);
      setExportOpen(false);
    } catch {
      setExportError('The PNG could not be created. Try downloading the SVG instead.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const copyBoardPng = async () => {
    setIsExportingPng(true);
    setExportError('');
    setExportMessage('');
    try {
      if (!window.isSecureContext || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        setExportError('Copying images is not supported in this browser or page. Download the PNG instead.');
        return;
      }
      const pngBlob = await renderBoardPng(board, pngWidth);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setExportMessage('Board image copied. Paste it into a message or document.');
    } catch (error) {
      if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) {
        setExportError('The browser blocked clipboard access. Allow clipboard access for this site, then try again or download the PNG.');
      } else {
        setExportError('The board image could not be copied. Try downloading the PNG instead.');
      }
    } finally {
      setIsExportingPng(false);
    }
  };

  const printBoard = () => {
    setExportOpen(false);
    window.setTimeout(() => window.print(), 60);
  };

  return (
    <>
      <main className="mx-auto max-w-[1480px] px-4 pb-12 pt-7 sm:px-6 md:px-9 md:pt-10">
      <div className="studio-fade mb-8 flex flex-col justify-between gap-5 border-b border-[hsl(var(--border))] pb-7 lg:flex-row lg:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><Palette size={13} /> Make a visual note</div>
          <h1 className="font-display text-[clamp(2.5rem,5vw,4.7rem)] leading-[.95] tracking-[-.05em] text-[hsl(var(--foreground))]">Design board</h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[hsl(var(--muted-foreground))]">Collect the colors, places, and pieces that make a room feel like yours before you make the first cut.</p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <label className="sr-only" htmlFor="board-name">Board name</label>
          <input id="board-name" value={board.name} onChange={(event) => setBoard({ ...board, name: event.target.value })} className="min-w-0 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card)/.7)] px-3 py-3 text-sm font-semibold text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))] sm:w-56" placeholder="Board name" data-testid="input-board-name" />
          <button type="button" onClick={saveCurrentBoard} className="studio-button flex items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-sm font-bold text-[hsl(var(--primary-foreground))]" data-testid="button-save-board"><Save size={16} /> Save board</button>
          <button type="button" onClick={() => { setExportError(''); setExportMessage(''); setExportOpen(true); }} className="studio-button flex items-center justify-center gap-2 rounded-xl border border-[hsl(var(--primary)/.4)] bg-[hsl(var(--card)/.7)] px-4 py-3 text-sm font-bold text-[hsl(var(--primary))]" data-testid="button-export-board"><Download size={16} /> Export board</button>
        </div>
      </div>

      {saveMessage && <div className={`board-saved mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${saveMessage.startsWith('Board') ? 'border-[hsl(93_23%_49%/.35)] bg-[hsl(93_23%_49%/.11)] text-[hsl(158_33%_28%)]' : 'border-[hsl(var(--destructive)/.35)] bg-[hsl(var(--destructive)/.08)] text-[hsl(var(--destructive))]'}`} role="status" data-testid="status-board-save">{saveMessage.startsWith('Board') ? <Check size={16} /> : <CircleHelp size={16} />}{saveMessage}</div>}

      {exportOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[hsl(158_20%_18%/.5)] p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="export-board-title" data-testid="dialog-export-board">
          <div className="studio-card w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><FileImage size={14} /> Share your visual note</div>
                <h2 id="export-board-title" className="font-display text-3xl tracking-[-.03em] text-[hsl(var(--foreground))]">Export {board.name.trim() || 'this board'}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">Choose a format for the board as it is now. Exporting does not change your local board.</p>
              </div>
              <button type="button" onClick={() => setExportOpen(false)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))]" aria-label="Close export options" data-testid="button-close-export-board"><X size={17} /></button>
            </div>
            {exportError && <p className="mt-4 rounded-lg border border-[hsl(var(--destructive)/.35)] bg-[hsl(var(--destructive)/.08)] px-3 py-2 text-xs font-semibold text-[hsl(var(--destructive))]" role="alert" data-testid="status-board-export-error">{exportError}</p>}
            {exportMessage && <p className="mt-4 rounded-lg border border-[hsl(93_23%_49%/.35)] bg-[hsl(93_23%_49%/.11)] px-3 py-2 text-xs font-semibold text-[hsl(158_33%_28%)]" role="status" data-testid="status-board-export-success">{exportMessage}</p>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={downloadBoardSvg} className="studio-button flex min-h-32 flex-col items-start justify-between rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.4)] p-4 text-left hover:border-[hsl(var(--primary)/.55)]" data-testid="button-download-board-svg">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(166_33%_35%/.12)] text-[hsl(var(--primary))]"><Download size={17} /></span>
                <span><span className="block text-sm font-bold text-[hsl(var(--foreground))]">Download SVG</span><span className="mt-1 block text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]">A crisp, scalable board with photos, labels, references, and swatches.</span></span>
              </button>
              <section className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.4)] p-4" aria-labelledby="png-size-title">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(166_33%_35%/.12)] text-[hsl(var(--primary))]"><FileImage size={17} /></span>
                  <div>
                    <h3 id="png-size-title" className="text-sm font-bold text-[hsl(var(--foreground))]">PNG image size</h3>
                    <p className="text-[10px] text-[hsl(var(--muted-foreground))]">Board height scales to match.</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="PNG image width">
                  {([
                    { width: 1200, label: 'Messages', detail: '1200 px' },
                    { width: 1920, label: 'Slides', detail: '1920 px' },
                    { width: 3200, label: 'High-res', detail: '3200 px' },
                  ] as const).map((size) => (
                    <button
                      key={size.width}
                      type="button"
                      role="radio"
                      aria-checked={pngWidth === size.width}
                      onClick={() => setPngWidth(size.width)}
                      className={`studio-button rounded-lg border px-2 py-2 text-center ${pngWidth === size.width ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.1)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.55)]'}`}
                      data-testid={`button-png-size-${size.width}`}
                    >
                      <span className="block text-[10px] font-bold">{size.label}</span>
                      <span className="mt-0.5 block text-[9px]">{size.detail}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={downloadBoardPng} disabled={isExportingPng} className="studio-button mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[hsl(var(--primary))] px-3 py-2.5 text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:cursor-wait disabled:opacity-65" data-testid="button-download-board-png">
                  <Download size={14} /> {isExportingPng ? 'Preparing PNG…' : `Download PNG · ${pngWidth} px wide`}
                </button>
                <button type="button" onClick={copyBoardPng} disabled={isExportingPng} className="studio-button mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[hsl(var(--primary)/.4)] px-3 py-2.5 text-xs font-bold text-[hsl(var(--primary))] disabled:cursor-wait disabled:opacity-65" data-testid="button-copy-board-png">
                  <Copy size={14} /> {isExportingPng ? 'Preparing PNG…' : `Copy image · ${pngWidth} px wide`}
                </button>
              </section>
              <button type="button" onClick={printBoard} className="studio-button flex min-h-32 flex-col items-start justify-between rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.4)] p-4 text-left hover:border-[hsl(var(--primary)/.55)]" data-testid="button-print-board">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(39_75%_66%/.16)] text-[hsl(var(--accent))]"><Printer size={17} /></span>
                <span><span className="block text-sm font-bold text-[hsl(var(--foreground))]">Print / save PDF</span><span className="mt-1 block text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]">Use your browser’s print dialog to save a clean, printable board as a PDF.</span></span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="studio-rise studio-card overflow-hidden rounded-2xl" aria-label="Design board canvas">
          <div className="flex items-center justify-between gap-3 border-b border-[hsl(var(--border))] px-4 py-4 sm:px-5">
            <div><SectionKicker number="01" title="The board" /><p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">A working collection, not a finished answer.</p></div>
            <span className="font-mono-studio text-[10px] text-[hsl(var(--muted-foreground))]" data-testid="text-board-item-count">{board.items.length} {board.items.length === 1 ? 'piece' : 'pieces'}</span>
          </div>
          <div className="board-canvas min-h-[540px] p-4 sm:min-h-[650px] sm:p-7">
            {board.items.length === 0 ? (
              <div className="flex min-h-[500px] flex-col items-center justify-center rounded-xl border border-dashed border-[hsl(158_19%_18%/.18)] px-6 text-center sm:min-h-[580px]">
                <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[hsl(var(--accent)/.35)] bg-[hsl(var(--accent)/.12)] text-[hsl(var(--accent))]"><ImagePlus size={28} strokeWidth={1.5} /></div>
                <h2 className="font-display text-3xl tracking-[-.025em] text-[hsl(var(--foreground))]">Leave a little room for instinct.</h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">Add a photo from your camera roll, a piece from the studio, or a color you keep coming back to.</p>
                <label htmlFor="board-photos-empty" className="studio-button mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-xs font-bold text-[hsl(var(--primary-foreground))]" data-testid="label-add-first-photo"><Camera size={15} /> Add a photo</label>
                <input id="board-photos-empty" type="file" accept="image/*" capture="environment" multiple onChange={handlePhotoUpload} className="sr-only" data-testid="input-board-photos-empty" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {board.items.map((item) => {
                  const product = item.type === 'product' ? concepts.find((concept) => concept.id === item.conceptId) : undefined;
                  const buyableProduct = item.type === 'buyable-product' ? shopProducts.find((piece) => piece.id === item.productId) : undefined;
                  if (item.type === 'product' && !product) return null;
                  if (item.type === 'buyable-product' && !buyableProduct) return null;
                  return (
                    <article key={item.id} className="board-paper relative overflow-hidden rounded-xl border border-[hsl(158_19%_18%/.12)] bg-[hsl(45_43%_97%)]" data-testid={`card-board-item-${item.id}`}>
                      <div className="board-pin absolute left-1/2 top-2 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[hsl(15_53%_56%)]" />
                      <button type="button" onClick={() => removeItem(item.id)} className="absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-[hsl(45_43%_97%/.9)] text-[hsl(var(--muted-foreground))] shadow-sm hover:text-[hsl(var(--destructive))]" aria-label={`Remove ${item.type} from board`} data-testid={`button-remove-board-item-${item.id}`}><X size={14} /></button>
                      {item.type === 'photo' && <><img src={item.src} alt={item.fileName} className="board-photo w-full object-cover" data-testid={`img-board-photo-${item.id}`} /><div className="truncate px-3 py-3 text-[10px] font-semibold text-[hsl(var(--foreground))]">{item.fileName}</div></>}
                       {item.type === 'product' && product && <div className="p-3 pt-7"><div className="flex aspect-[4/3] items-center justify-center rounded-lg" style={{ backgroundColor: `${product.accentColor}22` }}><div className="relative h-12 w-20 rounded border-2 border-[hsl(158_19%_18%/.28)]" style={{ backgroundColor: `${product.accentColor}d9` }}><div className="absolute inset-x-2 top-2 h-1 rounded-full bg-[hsl(45_43%_97%/.5)]" /></div></div><p className="mt-3 text-xs font-bold text-[hsl(var(--foreground))]">{product.name}</p><p className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">{product.category} · {product.finish}</p></div>}
                       {item.type === 'buyable-product' && buyableProduct && <div className="p-3 pt-7"><div className="shop-swatch flex aspect-[4/3] items-center justify-center rounded-lg" style={{ '--swatch': buyableProduct.swatch } as CSSProperties} /><p className="mt-3 line-clamp-2 text-xs font-bold text-[hsl(var(--foreground))]">{buyableProduct.name}</p><p className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">{buyableProduct.retailer} · {formatCad(buyableProduct.price)}</p><a href={buyableProduct.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[hsl(var(--primary))] no-underline" data-testid={`link-board-buy-${buyableProduct.id}-${item.id}`}>Buy <ExternalLink size={11} /></a></div>}
                      {item.type === 'color' && <div className="p-3 pt-7"><div className="aspect-[4/3] rounded-lg border border-[hsl(158_19%_18%/.12)]" style={{ backgroundColor: item.hex }} /><p className="mt-3 truncate text-xs font-bold text-[hsl(var(--foreground))]">{item.label}</p><p className="mt-1 font-mono-studio text-[10px] uppercase text-[hsl(var(--muted-foreground))]">{item.hex}</p></div>}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <aside className="studio-rise studio-delay-2 space-y-4" aria-label="Board tools">
          <div className="studio-card rounded-2xl p-5">
            <SectionKicker number="02" title="Bring in a photo" />
            <p className="mt-3 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Save a detail from your home, a texture from a walk, or the light at a certain hour.</p>
            <label htmlFor="board-photos" className="studio-button mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[hsl(var(--primary)/.45)] bg-[hsl(166_33%_35%/.08)] px-3 py-3 text-xs font-bold text-[hsl(var(--primary))]" data-testid="label-add-board-photo"><ImagePlus size={15} /> Add photos from device</label>
            <input id="board-photos" type="file" accept="image/*" capture="environment" multiple onChange={handlePhotoUpload} className="sr-only" data-testid="input-board-photos" />
            {photoError && <p className="mt-3 text-xs font-semibold leading-relaxed text-[hsl(var(--destructive))]" role="alert" data-testid="status-photo-error">{photoError}</p>}
          </div>

          <div className="studio-card rounded-2xl p-5">
            <SectionKicker number="03" title="Reference a piece" />
            <p className="mt-3 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Pin a studio concept beside the things that inspired it.</p>
            <div className="mt-4 space-y-2">
              {concepts.map((concept) => <button type="button" key={concept.id} onClick={() => addProduct(concept.id)} className="studio-button flex w-full items-center gap-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.35)] p-2.5 text-left hover:border-[hsl(var(--primary)/.5)]" data-testid={`button-add-product-${concept.id}`}><span className="h-9 w-9 shrink-0 rounded-lg" style={{ backgroundColor: concept.accentColor }} /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-[hsl(var(--foreground))]">{concept.name}</span><span className="mt-0.5 block text-[10px] text-[hsl(var(--muted-foreground))]">{concept.category}</span></span><Plus size={15} className="shrink-0 text-[hsl(var(--primary))]" /></button>)}
            </div>
          </div>

          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div><SectionKicker number="04" title="Shop real pieces" /><p className="mt-3 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Add buyable furniture to this board and keep its price in the project list below.</p></div>
              <ShoppingBag size={17} className="mt-0.5 shrink-0 text-[hsl(var(--accent))]" />
            </div>
            <div className="mt-4 space-y-2">
              {shopProducts.map((product) => <button type="button" key={product.id} onClick={() => addBuyableProduct(product.id)} className="studio-button flex w-full items-center gap-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.35)] p-2.5 text-left hover:border-[hsl(var(--primary)/.5)]" data-testid={`button-board-add-shop-${product.id}`}><span className="shop-swatch h-9 w-9 shrink-0 rounded-lg" style={{ '--swatch': product.swatch } as CSSProperties} /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-[hsl(var(--foreground))]">{product.name}</span><span className="mt-0.5 block text-[10px] text-[hsl(var(--muted-foreground))]">{formatCad(product.price)} · {shopCategoryLabels[product.category]}</span></span><Plus size={15} className="shrink-0 text-[hsl(var(--primary))]" /></button>)}
            </div>
            <Link href="/shop" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-board-shop-pieces">Browse full shop <ChevronRight size={13} /></Link>
          </div>

          <div className="studio-card rounded-2xl p-5">
            <SectionKicker number="05" title="Mix in a color" />
            <div className="mt-4 flex items-center gap-3">
              <label className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[hsl(var(--border))]" aria-label="Choose a color">
                <input type="color" value={colorHex} onChange={(event) => setColorHex(event.target.value)} className="absolute -inset-2 h-16 w-16 cursor-pointer" data-testid="input-board-color" />
              </label>
              <div className="min-w-0 flex-1"><label className="text-[9px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]" htmlFor="board-color-label">Color label</label><input id="board-color-label" value={colorLabel} onChange={(event) => setColorLabel(event.target.value)} placeholder="e.g. evening clay" className="mt-1 w-full border-b border-[hsl(var(--border))] bg-transparent py-1 text-xs text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" data-testid="input-board-color-label" /></div>
            </div>
            <button type="button" onClick={addColor} className="studio-button mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--accent))] px-3 py-3 text-xs font-bold text-[hsl(var(--accent-foreground))]" data-testid="button-add-color"><Palette size={15} /> Add color swatch</button>
          </div>
         </aside>
       </div>

       <section className="studio-card studio-rise studio-delay-1 mt-5 overflow-hidden rounded-2xl" aria-label="Project price list">
         <div className="flex flex-col justify-between gap-3 border-b border-[hsl(var(--border))] px-5 py-5 sm:flex-row sm:items-end">
           <div><SectionKicker number="06" title="Project price list" /><h2 className="mt-2 font-display text-3xl tracking-[-.03em] text-[hsl(var(--foreground))]">The pieces with a price.</h2><p className="mt-1 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Only real, buyable products count here. Photos, colors, and studio concepts stay part of the visual note.</p></div>
           {priceLines.length > 0 && <div className="text-left sm:text-right"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[hsl(var(--muted-foreground))]">Grand total</span><p className="mt-1 font-display text-3xl text-[hsl(var(--primary))]" data-testid="text-project-grand-total">{formatCad(grandTotal)}</p></div>}
         </div>
         {priceLines.length === 0 ? (
           <div className="flex min-h-[190px] flex-col items-center justify-center px-6 py-10 text-center" data-testid="empty-project-price-list">
             <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[hsl(39_75%_66%/.15)] text-[hsl(var(--accent))]"><ShoppingBag size={21} strokeWidth={1.6} /></div>
             <h3 className="font-display text-2xl text-[hsl(var(--foreground))]">No buyable pieces yet.</h3>
             <p className="mt-1 max-w-sm text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Browse the shop to add something real to this board. Your total will appear here.</p>
             <Link href="/shop" className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-empty-price-list-shop">Shop pieces <ArrowRight size={14} /></Link>
           </div>
         ) : (
           <div className="divide-y divide-[hsl(var(--border))]">
             {priceLines.map(({ product, quantity }) => (
               <div key={product.id} className="flex flex-col gap-4 px-5 py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_120px_110px_110px] sm:items-center sm:gap-4" data-testid={`row-price-list-${product.id}`}>
                 <div className="flex min-w-0 items-center gap-3">
                   <div className="shop-swatch h-11 w-11 shrink-0 rounded-lg" style={{ '--swatch': product.swatch } as CSSProperties} aria-hidden="true" />
                   <div className="min-w-0"><p className="truncate text-sm font-bold text-[hsl(var(--foreground))]">{product.name}</p><p className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">{product.retailer} · <a href={product.url} target="_blank" rel="noreferrer" className="font-semibold text-[hsl(var(--primary))] no-underline hover:underline" data-testid={`link-price-purchase-${product.id}`}>Buy at retailer <ExternalLink size={10} className="inline" /></a></p></div>
                 </div>
                 <div><span className="block text-[9px] font-bold uppercase tracking-[.12em] text-[hsl(var(--muted-foreground))]">Quantity</span><div className="mt-1 inline-flex items-center rounded-lg border border-[hsl(var(--border))]"><button type="button" onClick={() => updateQuantity(product.id, -1)} className="flex h-7 w-7 items-center justify-center text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]" aria-label={`Decrease ${product.name} quantity`} data-testid={`button-decrease-quantity-${product.id}`}><Minus size={13} /></button><span className="font-mono-studio w-7 text-center text-xs font-bold text-[hsl(var(--foreground))]" data-testid={`text-quantity-${product.id}`}>{quantity}</span><button type="button" onClick={() => updateQuantity(product.id, 1)} className="flex h-7 w-7 items-center justify-center text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]" aria-label={`Increase ${product.name} quantity`} data-testid={`button-increase-quantity-${product.id}`}><Plus size={13} /></button></div></div>
                 <div><span className="block text-[9px] font-bold uppercase tracking-[.12em] text-[hsl(var(--muted-foreground))]">Unit price</span><span className="mt-1 block text-sm font-semibold text-[hsl(var(--foreground))]" data-testid={`text-unit-price-${product.id}`}>{formatCad(product.price)}</span></div>
                 <div className="sm:text-right"><span className="block text-[9px] font-bold uppercase tracking-[.12em] text-[hsl(var(--muted-foreground))]">Line total</span><span className="mt-1 block text-sm font-bold text-[hsl(var(--primary))]" data-testid={`text-line-total-${product.id}`}>{formatCad(product.price * quantity)}</span></div>
               </div>
             ))}
           </div>
         )}
         <div className="flex items-start gap-2 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/.45)] px-5 py-3 text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]"><CircleHelp size={13} className="mt-0.5 shrink-0 text-[hsl(var(--accent))]" /> CAD prices are the listed prices in the catalog and may change with retailer availability, promotions, or location.</div>
       </section>
     </main>
      <BoardPrintSheet board={board} />
    </>
   );
 }

function BoardPrintSheet({ board }: { board: DesignBoard }) {
  const title = board.name.trim() || 'Untitled moodboard';
  return (
    <section className="board-print-sheet" aria-label="Printable design board">
      <header className="board-print-header">
        <p className="board-print-kicker">ROOM / FURNITURE / STUDIO</p>
        <h1>{title}</h1>
        <p className="board-print-summary">{board.items.length} {board.items.length === 1 ? 'piece' : 'pieces'} · Exported {new Date().toLocaleDateString('en-CA')}</p>
      </header>
      {board.items.length === 0 ? (
        <p className="board-print-empty">This board is ready for its first reference.</p>
      ) : (
        <div className="board-print-grid">
          {board.items.map((item) => {
            if (item.type === 'photo') {
              return <article key={item.id} className="board-print-card"><img src={item.src} alt={item.fileName} /><h2>{item.fileName || 'Room photo'}</h2><p>Room photo</p></article>;
            }
            if (item.type === 'color') {
              return <article key={item.id} className="board-print-card"><div className="board-print-swatch" style={{ backgroundColor: item.hex }} /><h2>{item.label || 'Untitled color'}</h2><p>{item.hex.toUpperCase()}</p></article>;
            }
            if (item.type === 'product') {
              const product = concepts.find((concept) => concept.id === item.conceptId);
              if (!product) return null;
              return <article key={item.id} className="board-print-card">
                <div className="board-print-product" style={{ backgroundColor: `${product.accentColor}22` }}>
                  <span style={{ backgroundColor: product.accentColor }} />
                </div>
                <h2>{product.name}</h2>
                <p>{product.category} · {product.finish}</p>
                <small>Studio concept reference</small>
              </article>;
            }
            const product = shopProducts.find((piece) => piece.id === item.productId);
            if (!product) return null;
            return <article key={item.id} className="board-print-card">
              <div className="board-print-product" style={{ backgroundColor: `${product.swatch}22` }}>
                <span style={{ backgroundColor: product.swatch }} />
              </div>
              <h2>{product.name}</h2>
              <p>{product.retailer} · {formatCad(product.price)}</p>
              <small>{product.url}</small>
            </article>;
          })}
        </div>
      )}
    </section>
  );
}

function ClientMessages() {
  const [threads, setThreads] = useState<ClientThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [draft, setDraft] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [showNewThread, setShowNewThread] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const storedThreads = readClientThreads();
    setThreads(storedThreads);
    setActiveThreadId(storedThreads[0]?.id ?? '');
    setReady(true);
  }, []);

  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0];
  const unreadCount = threads.reduce((total, thread) => total + thread.messages.filter((message) => message.author === 'client' && !message.read).length, 0);

  const commitThreads = (nextThreads: ClientThread[], message?: string) => {
    setThreads(nextThreads);
    if (message) {
      setNotice(writeClientThreads(nextThreads) ? message : 'Messages could not be saved in this browser.');
      window.setTimeout(() => setNotice(''), 2800);
    } else {
      writeClientThreads(nextThreads);
    }
  };

  const selectThread = (threadId: string) => {
    setActiveThreadId(threadId);
    const nextThreads = threads.map((thread) => thread.id === threadId
      ? { ...thread, messages: thread.messages.map((message) => ({ ...message, read: true })) }
      : thread);
    if (nextThreads.some((thread, index) => thread.messages.length !== threads[index]?.messages.length || thread.messages.some((message, messageIndex) => message.read !== threads[index]?.messages[messageIndex]?.read))) {
      commitThreads(nextThreads);
    }
  };

  const sendMessage = () => {
    const body = draft.trim();
    if (!body || !activeThread) return;
    const now = new Date().toISOString();
    const nextThreads = threads.map((thread) => thread.id === activeThread.id
      ? {
          ...thread,
          status: 'waiting' as const,
          updatedAt: now,
          messages: [...thread.messages, { id: `message-${Date.now()}`, author: 'you' as const, body, sentAt: now, read: true }],
        }
      : thread);
    commitThreads(nextThreads, 'Message saved to this conversation.');
    setDraft('');
  };

  const createThread = () => {
    const clientName = newClientName.trim();
    const projectName = newProjectName.trim();
    if (!clientName || !projectName) return;
    const now = new Date().toISOString();
    const thread: ClientThread = {
      id: `thread-${Date.now()}`,
      clientName,
      projectName,
      status: 'active',
      updatedAt: now,
      messages: [],
    };
    commitThreads([thread, ...threads], 'New client conversation created.');
    setActiveThreadId(thread.id);
    setNewClientName('');
    setNewProjectName('');
    setShowNewThread(false);
  };

  const sendQuickReply = (body: string) => {
    setDraft(body);
  };

  if (!ready || !activeThread) return <main className="mx-auto w-full max-w-[1480px] px-5 py-12 md:px-9"><div className="animate-pulse space-y-5"><div className="h-24 rounded-2xl bg-[hsl(var(--muted))]" /><div className="h-[620px] rounded-2xl bg-[hsl(var(--muted))]" /></div></main>;

  return (
    <main className="mx-auto max-w-[1480px] px-4 pb-12 pt-7 sm:px-6 md:px-9 md:pt-10">
      <div className="studio-fade mb-8 flex flex-col justify-between gap-5 border-b border-[hsl(var(--border))] pb-7 lg:flex-row lg:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[hsl(var(--accent))]"><MessageCircle size={13} /> Keep the work moving</div>
          <h1 className="font-display text-[clamp(2.5rem,5vw,4.7rem)] leading-[.95] tracking-[-.05em] text-[hsl(var(--foreground))]">Client messages</h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[hsl(var(--muted-foreground))]">A quiet place to talk through decisions, share progress, and keep every room study close to the conversation.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block"><div className="text-[10px] font-bold uppercase tracking-[.17em] text-[hsl(var(--muted-foreground))]">Open conversations</div><div className="mt-1 text-sm font-semibold text-[hsl(var(--foreground))]">{threads.length} {threads.length === 1 ? 'client' : 'clients'}{unreadCount > 0 ? ` · ${unreadCount} unread` : ''}</div></div>
          <button type="button" onClick={() => setShowNewThread((current) => !current)} className="studio-button flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 text-sm font-bold text-[hsl(var(--primary-foreground))]" data-testid="button-new-client-message"><Plus size={16} /> New conversation</button>
        </div>
      </div>

      {notice && <div className={`board-saved mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${notice.includes('could not') ? 'border-[hsl(var(--destructive)/.35)] bg-[hsl(var(--destructive)/.08)] text-[hsl(var(--destructive))]' : 'border-[hsl(93_23%_49%/.35)] bg-[hsl(93_23%_49%/.11)] text-[hsl(158_33%_28%)]'}`} role="status" data-testid="status-message-save"><Check size={16} />{notice}</div>}

      {showNewThread && (
        <section className="studio-card studio-rise mb-5 rounded-2xl p-5" aria-label="New client conversation">
          <div className="flex items-start justify-between gap-4">
            <div><SectionKicker number="01" title="Start a conversation" /><p className="mt-2 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Give the thread a client and project name so it stays easy to find later.</p></div>
            <button type="button" onClick={() => setShowNewThread(false)} className="rounded-lg p-2 text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]" aria-label="Close new conversation form" data-testid="button-close-new-conversation"><X size={16} /></button>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <label className="text-[10px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">Client name<input value={newClientName} onChange={(event) => setNewClientName(event.target.value)} placeholder="e.g. Avery Morgan" className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.6)] px-3 py-3 text-xs font-semibold normal-case tracking-normal text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" data-testid="input-new-client-name" /></label>
            <label className="text-[10px] font-bold uppercase tracking-[.15em] text-[hsl(var(--muted-foreground))]">Project name<input value={newProjectName} onChange={(event) => setNewProjectName(event.target.value)} placeholder="e.g. Cedar Avenue entryway" className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.6)] px-3 py-3 text-xs font-semibold normal-case tracking-normal text-[hsl(var(--foreground))] outline-none focus:border-[hsl(var(--primary))]" data-testid="input-new-project-name" /></label>
            <button type="button" onClick={createThread} disabled={!newClientName.trim() || !newProjectName.trim()} className="studio-button self-end rounded-xl bg-[hsl(var(--accent))] px-4 py-3 text-xs font-bold text-[hsl(var(--accent-foreground))] disabled:cursor-not-allowed disabled:opacity-45" data-testid="button-create-conversation">Create thread</button>
          </div>
        </section>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)_260px]">
        <aside className="studio-card studio-rise overflow-hidden rounded-2xl" aria-label="Client conversations">
          <div className="border-b border-[hsl(var(--border))] px-5 py-4"><SectionKicker number="02" title="Conversations" /><p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">Your client threads, in one place.</p></div>
          <div className="p-3">
            {threads.map((thread) => {
              const lastMessage = thread.messages[thread.messages.length - 1];
              const unread = thread.messages.filter((message) => message.author === 'client' && !message.read).length;
              return <button type="button" key={thread.id} onClick={() => selectThread(thread.id)} className={`studio-button w-full rounded-xl p-3 text-left ${activeThread.id === thread.id ? 'bg-[hsl(166_33%_35%/.1)] ring-1 ring-[hsl(var(--primary)/.28)]' : 'hover:bg-[hsl(var(--muted)/.7)]'}`} data-testid={`button-client-thread-${thread.id}`}>
                <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[hsl(39_75%_66%/.22)] text-[hsl(158_33%_28%)]"><UserRound size={16} /></span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-[hsl(var(--foreground))]">{thread.clientName}</span>{unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[hsl(var(--accent))] px-1 text-[10px] font-bold text-[hsl(var(--accent-foreground))]">{unread}</span>}</span><span className="mt-1 block truncate text-[10px] text-[hsl(var(--muted-foreground))]">{thread.projectName}</span><span className="mt-2 block truncate text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]">{lastMessage?.body ?? 'No messages yet — start the thread.'}</span></span></div>
              </button>;
            })}
          </div>
          <div className="border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/.35)] px-5 py-3 text-[10px] leading-relaxed text-[hsl(var(--muted-foreground))]"><MessageCircle size={13} className="mr-1 inline text-[hsl(var(--accent))]" /> Conversations are saved in this browser.</div>
        </aside>

        <section className="studio-card studio-rise studio-delay-1 overflow-hidden rounded-2xl" aria-label={`Conversation with ${activeThread.clientName}`}>
          <div className="flex items-center justify-between gap-4 border-b border-[hsl(var(--border))] px-5 py-4">
            <div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[hsl(166_33%_35%/.13)] text-[hsl(var(--primary))]"><UserRound size={18} /></span><div className="min-w-0"><h2 className="truncate font-display text-2xl leading-none text-[hsl(var(--foreground))]" data-testid="text-active-client">{activeThread.clientName}</h2><p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[.12em] text-[hsl(var(--muted-foreground))]">{activeThread.projectName}</p></div></div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.14em] ${activeThread.status === 'waiting' ? 'bg-[hsl(39_75%_66%/.2)] text-[hsl(26_49%_42%)]' : 'bg-[hsl(93_23%_49%/.14)] text-[hsl(158_33%_28%)]'}`}>{activeThread.status === 'waiting' ? 'Awaiting reply' : 'Active'}</span>
          </div>
          <div className="min-h-[430px] max-h-[560px] space-y-5 overflow-y-auto bg-[hsl(var(--background)/.25)] px-4 py-5 sm:px-6" data-testid="message-list">
            {activeThread.messages.length === 0 ? <div className="flex min-h-[360px] flex-col items-center justify-center text-center"><div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[hsl(39_75%_66%/.16)] text-[hsl(var(--accent))]"><MessageCircle size={24} /></div><h3 className="font-display text-2xl text-[hsl(var(--foreground))]">A fresh thread.</h3><p className="mt-2 max-w-xs text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Send the first note to open the conversation around this project.</p></div> : activeThread.messages.map((message) => {
              const fromYou = message.author === 'you';
              return <div key={message.id} className={`flex ${fromYou ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[86%] sm:max-w-[72%] ${fromYou ? 'items-end' : 'items-start'} flex flex-col`}><div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${fromYou ? 'rounded-br-md bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'rounded-bl-md border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))]'}`}>{message.body}</div><div className={`mt-1.5 flex items-center gap-1.5 text-[10px] text-[hsl(var(--muted-foreground))] ${fromYou ? 'justify-end' : ''}`}>{new Date(message.sentAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}{fromYou && <CheckCheck size={13} className="text-[hsl(var(--primary))]" />}</div></div></div>;
            })}
          </div>
          <div className="border-t border-[hsl(var(--border))] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap gap-2">
              {['I’ll send an updated direction today.', 'Can we confirm the room dimensions?', 'Would you like to compare one more finish?'].map((reply) => <button type="button" key={reply} onClick={() => sendQuickReply(reply)} className="rounded-full border border-[hsl(var(--border))] px-3 py-1.5 text-[10px] font-semibold text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.45)] hover:text-[hsl(var(--primary))]" data-testid={`button-quick-reply-${reply.slice(0, 8).replaceAll(' ', '-').toLowerCase()}`}>{reply}</button>)}
            </div>
            <div className="flex items-end gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background)/.55)] p-2 focus-within:border-[hsl(var(--primary))]">
              <label className="sr-only" htmlFor="message-draft">Write a message</label>
              <textarea id="message-draft" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} rows={2} placeholder={`Write to ${activeThread.clientName}…`} className="min-h-[52px] flex-1 resize-none bg-transparent px-2 py-1 text-sm leading-relaxed text-[hsl(var(--foreground))] outline-none placeholder:text-[hsl(var(--muted-foreground))]" data-testid="input-message-draft" />
              <button type="button" onClick={sendMessage} disabled={!draft.trim()} className="studio-button flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] disabled:cursor-not-allowed disabled:opacity-40" aria-label="Send message" data-testid="button-send-message"><Send size={16} /></button>
            </div>
            <p className="mt-2 text-[10px] text-[hsl(var(--muted-foreground))]">Press Enter to send · Shift + Enter for a new line</p>
          </div>
        </section>

        <aside className="studio-rise studio-delay-2 space-y-4" aria-label="Conversation context">
          <div className="studio-card rounded-2xl p-5">
            <SectionKicker number="03" title="Project context" />
            <div className="mt-4 rounded-xl bg-[hsl(var(--muted)/.65)] p-4"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[hsl(var(--muted-foreground))]">Working on</p><p className="mt-2 font-display text-2xl leading-tight text-[hsl(var(--foreground))]">{activeThread.projectName}</p><p className="mt-2 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">Keep the conversation close to the room study, visual references, and pieces you are considering together.</p></div>
            <Link href="/board" className="studio-button mt-4 flex items-center justify-between rounded-xl border border-[hsl(var(--border))] px-3 py-3 text-xs font-bold text-[hsl(var(--primary))] no-underline hover:border-[hsl(var(--primary)/.45)]" data-testid="link-message-board"><span className="flex items-center gap-2"><Palette size={15} /> Open design board</span><ChevronRight size={14} /></Link>
            <Link href="/" className="studio-button mt-2 flex items-center justify-between rounded-xl border border-[hsl(var(--border))] px-3 py-3 text-xs font-bold text-[hsl(var(--primary))] no-underline hover:border-[hsl(var(--primary)/.45)]" data-testid="link-message-workspace"><span className="flex items-center gap-2"><Ruler size={15} /> Open workspace</span><ChevronRight size={14} /></Link>
          </div>
          <div className="rounded-2xl bg-[hsl(158_33%_25%)] p-5 text-[hsl(43_35%_91%)]"><div className="flex items-center gap-2 text-xs font-bold text-[hsl(39_75%_70%)]"><CircleHelp size={15} /> Keep it clear</div><p className="mt-3 text-xs leading-relaxed text-[hsl(43_20%_75%)]">Share one decision at a time, ask for a concrete reaction, and leave the next step easy to answer.</p></div>
        </aside>
      </div>
    </main>
  );
}

function NotFound() {
  return <main className="flex min-h-[calc(100dvh-76px)] items-center justify-center px-6 text-center"><div><p className="font-mono-studio text-xs uppercase tracking-[.2em] text-[hsl(var(--accent))]">404 / off the plan</p><h1 className="mt-3 font-display text-5xl text-[hsl(var(--foreground))]">That page isn’t on the cut list.</h1><Link href="/" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[hsl(var(--primary))] no-underline" data-testid="link-not-found-home">Return to workspace <ArrowRight size={15} /></Link></div></main>;
}

function Router() {
  return <AppShell><ErrorBoundary resetKey={window.location.pathname}><Switch><Route path="/" component={Workspace} /><Route path="/board" component={DesignBoard} /><Route path="/messages" component={ClientMessages} /><Route path="/shop" component={ShopPieces} /><Route path="/saved" component={SavedProjects} /><Route path="/materials" component={MaterialsLibrary} /><Route component={NotFound} /></Switch></ErrorBoundary></AppShell>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;

function boardExportFilename(board: DesignBoard, extension: 'svg' | 'png', pngWidth?: number) {
  const name = board.name.trim() || 'untitled-moodboard';
  const stem = name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'untitled-moodboard';
  const sizeSuffix = extension === 'png' && pngWidth ? `-${pngWidth}px` : '';
  return `${stem}${sizeSuffix}.${extension}`;
}

function downloadBoardBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerBoardSvgDownload(board: DesignBoard) {
  const svg = buildBoardSvg(board);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  downloadBoardBlob(blob, boardExportFilename(board, 'svg'));
}

async function triggerBoardPngDownload(board: DesignBoard, outputWidth: number) {
  const pngBlob = await renderBoardPng(board, outputWidth);
  downloadBoardBlob(pngBlob, boardExportFilename(board, 'png', outputWidth));
}

async function renderBoardPng(board: DesignBoard, outputWidth: number) {
  const svgBlob = new Blob([buildBoardSvg(board)], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const renderedImage = new Image();
      renderedImage.onload = () => resolve(renderedImage);
      renderedImage.onerror = () => reject(new Error('The board image could not be rendered.'));
      renderedImage.src = svgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = outputWidth;
    canvas.height = Math.round(image.naturalHeight * (outputWidth / image.naturalWidth));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A canvas is not available for PNG export.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The PNG image could not be encoded.'));
      }, 'image/png');
    });
    return pngBlob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function buildBoardSvg(board: DesignBoard) {
  const columns = 3;
  const cardWidth = 464;
  const columnGap = 28;
  const rowGap = 28;
  const padding = 80;
  const cardTextWidth = cardWidth - 44;
  const title = board.name.trim() || 'Untitled moodboard';
  const photoCount = board.items.filter((item) => item.type === 'photo').length;
  const productCount = board.items.filter((item) => item.type === 'product' || item.type === 'buyable-product').length;
  const colorCount = board.items.filter((item) => item.type === 'color').length;
  const summary = `${board.items.length} pieces  ·  ${photoCount} photos  ·  ${productCount} references  ·  ${colorCount} swatches`;
  const titleLines = wrapSvgText(title, 38, 1440, '700 62px Georgia, serif');
  const titleLineHeight = 68;
  const summaryY = 156 + titleLines.length * titleLineHeight + 12;
  const cardsStartY = summaryY + 56;
  const cardContent = board.items.map((item) => {
    if (item.type === 'photo') {
      const label = item.fileName || 'Room photo';
      const titleLines = wrapSvgText(label, 32, cardTextWidth, '700 22px Arial, sans-serif');
      return { item, label, titleLines, detailLines: [], referenceLines: [], detail: '', reference: '', height: Math.max(372, 242 + (titleLines.length - 1) * 24 + 88 + 32) };
    }
    if (item.type === 'color') {
      const label = item.label || 'Untitled color';
      const titleLines = wrapSvgText(label, 32, cardTextWidth, '700 22px Arial, sans-serif');
      return { item, label, titleLines, detailLines: [], referenceLines: [], detail: '', reference: '', height: Math.max(372, 242 + (titleLines.length - 1) * 24 + 88 + 32) };
    }
    if (item.type === 'product') {
      const product = concepts.find((concept) => concept.id === item.conceptId);
      const label = product?.name ?? '';
      const detail = product ? `${product.category}  ·  ${product.finish}` : '';
      const titleLines = wrapSvgText(label, 32, cardTextWidth, '700 22px Arial, sans-serif');
      const detailLines = wrapSvgText(detail, 48, cardTextWidth, '700 13px Arial, sans-serif');
      const referenceLines = wrapSvgText('Studio concept reference', 60, cardTextWidth, '400 11px Arial, sans-serif');
      const lastBaseline = 242 + (titleLines.length - 1) * 24 + 54 + (detailLines.length - 1) * 18 + 34 + (referenceLines.length - 1) * 14;
      return { item, label, titleLines, detailLines, referenceLines, detail, reference: 'Studio concept reference', height: Math.max(372, lastBaseline + 32) };
    }
    const product = shopProducts.find((piece) => piece.id === item.productId);
    const label = product?.name ?? '';
    const detail = product ? `${product.retailer}  ·  ${formatCad(product.price)}` : '';
    const reference = product?.url ?? '';
    const titleLines = wrapSvgText(label, 32, cardTextWidth, '700 22px Arial, sans-serif');
    const detailLines = wrapSvgText(detail, 48, cardTextWidth, '700 13px Arial, sans-serif');
    const referenceLines = wrapSvgText(reference, 70, cardTextWidth, '400 11px Arial, sans-serif');
    const lastBaseline = 242 + (titleLines.length - 1) * 24 + 54 + (detailLines.length - 1) * 18 + 34 + (referenceLines.length - 1) * 14;
    return { item, label, titleLines, detailLines, referenceLines, detail, reference, height: Math.max(372, lastBaseline + 32) };
  });
  const rowHeights = Array.from({ length: Math.ceil(cardContent.length / columns) }, (_, row) =>
    Math.max(...cardContent.slice(row * columns, (row + 1) * columns).map((card) => card.height)),
  );
  const cardYForRow = (row: number) => cardsStartY + rowHeights.slice(0, row).reduce((total, height) => total + height + rowGap, 0);
  const footerY = cardsStartY + rowHeights.reduce((total, height) => total + height, 0) + Math.max(0, rowHeights.length - 1) * rowGap + 68;
  const height = Math.max(330, footerY + 30);

  const cards = cardContent.map((card, index) => {
    const { item, label, titleLines, detailLines, referenceLines } = card;
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = padding + column * (cardWidth + columnGap);
    const y = cardYForRow(row);
    const cardHeight = rowHeights[row];
    const imageX = x + 22;
    const imageY = y + 22;
    const imageWidth = cardWidth - 44;
    const imageHeight = 190;
    const textX = x + 22;
    const titleSvg = svgTextLines(label, titleLines, textX, y + 242, 'title', 24, cardTextWidth, '700 22px Arial, sans-serif');
    const detailY = y + 242 + (titleLines.length - 1) * 24 + 54;

    if (item.type === 'photo') {
      return `<g data-export-card="${escapeXml(item.id)}" data-full-label="${escapeXml(label)}">
        <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="18" class="card"/>
        <circle cx="${x + cardWidth / 2}" cy="${y + 12}" r="5" class="pin"/>
        <image href="${escapeXml(item.src)}" x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" preserveAspectRatio="xMidYMid slice"/>
        ${titleSvg}
        <text x="${textX}" y="${detailY + 34}" class="eyebrow">ROOM PHOTO</text>
      </g>`;
    }

    if (item.type === 'color') {
      return `<g data-export-card="${escapeXml(item.id)}" data-full-label="${escapeXml(label)}">
        <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="18" class="card"/>
        <circle cx="${x + cardWidth / 2}" cy="${y + 12}" r="5" class="pin"/>
        <rect x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" rx="12" fill="${escapeXml(item.hex)}" class="swatch-border"/>
        ${titleSvg}
        <text x="${textX}" y="${detailY + 34}" class="eyebrow">${escapeXml(item.hex.toUpperCase())}</text>
      </g>`;
    }

    if (item.type === 'product') {
      const product = concepts.find((concept) => concept.id === item.conceptId);
      if (!product) return '';
      const productDetailY = y + 242 + (titleLines.length - 1) * 24 + 54;
      return `<g data-export-card="${escapeXml(item.id)}" data-full-label="${escapeXml(label)}">
        <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="18" class="card"/>
        <circle cx="${x + cardWidth / 2}" cy="${y + 12}" r="5" class="pin"/>
        <rect x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" rx="12" fill="${escapeXml(`${product.accentColor}22`)}"/>
        <rect x="${x + 184}" y="${y + 98}" width="96" height="62" rx="5" fill="${escapeXml(`${product.accentColor}d9`)}" stroke="#25382f" stroke-opacity=".32" stroke-width="2"/>
        <rect x="${x + 198}" y="${y + 108}" width="68" height="5" rx="2.5" fill="#fbf8ef" fill-opacity=".58"/>
        ${titleSvg}
        ${svgTextLines(card.detail, detailLines, textX, productDetailY, 'eyebrow', 18, cardTextWidth, '700 13px Arial, sans-serif')}
        ${svgTextLines(card.reference, referenceLines, textX, productDetailY + detailLines.length * 18 + 16, 'reference', 14, cardTextWidth, '400 11px Arial, sans-serif')}
      </g>`;
    }

    const product = shopProducts.find((piece) => piece.id === item.productId);
    if (!product) return '';
    const buyableDetailY = y + 242 + (titleLines.length - 1) * 24 + 54;
    return `<g data-export-card="${escapeXml(item.id)}" data-full-label="${escapeXml(label)}">
      <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="18" class="card"/>
      <circle cx="${x + cardWidth / 2}" cy="${y + 12}" r="5" class="pin"/>
      <rect x="${imageX}" y="${imageY}" width="${imageWidth}" height="${imageHeight}" rx="12" fill="${escapeXml(`${product.swatch}22`)}"/>
      <rect x="${x + 184}" y="${y + 98}" width="96" height="62" rx="5" fill="${escapeXml(`${product.swatch}d9`)}" stroke="#25382f" stroke-opacity=".32" stroke-width="2"/>
      <rect x="${x + 198}" y="${y + 108}" width="68" height="5" rx="2.5" fill="#fbf8ef" fill-opacity=".58"/>
      ${titleSvg}
      ${svgTextLines(card.detail, detailLines, textX, buyableDetailY, 'eyebrow', 18, cardTextWidth, '700 13px Arial, sans-serif')}
      ${svgTextLines(card.reference, referenceLines, textX, buyableDetailY + detailLines.length * 18 + 16, 'reference', 14, cardTextWidth, '400 11px Arial, sans-serif')}
    </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${height}" viewBox="0 0 1600 ${height}">
    <defs>
      <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f5efe2"/>
        <stop offset="1" stop-color="#e7ddca"/>
      </linearGradient>
      <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
        <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#25382f" stroke-opacity=".07" stroke-width="1"/>
      </pattern>
      <style>
        .paper { fill: url(#paper); }
        .grid { fill: url(#grid); }
        .card { fill: #fbf8ef; stroke: #25382f; stroke-opacity: .14; stroke-width: 2; }
        .pin { fill: #c8795c; }
        .swatch-border { stroke: #25382f; stroke-opacity: .14; stroke-width: 2; }
        .kicker { fill: #9f5f4b; font: 700 18px 'Arial', sans-serif; letter-spacing: 4px; }
        .name { fill: #25382f; font: 700 62px Georgia, serif; letter-spacing: -2px; }
        .summary { fill: #5e6b63; font: 400 20px 'Arial', sans-serif; }
        .title { fill: #25382f; font: 700 22px 'Arial', sans-serif; }
        .eyebrow { fill: #68756d; font: 700 13px 'Arial', sans-serif; letter-spacing: 2px; }
        .reference { fill: #68756d; font: 400 11px 'Arial', sans-serif; }
        .footer { fill: #68756d; font: 400 16px 'Arial', sans-serif; }
      </style>
    </defs>
    <rect width="1600" height="${height}" class="paper"/>
    <rect width="1600" height="${height}" class="grid"/>
    <text x="${padding}" y="76" class="kicker">ROOM / FURNITURE / STUDIO</text>
    ${svgTextLines(title, titleLines, padding, 156, 'name', titleLineHeight, 1440, '700 62px Georgia, serif')}
    <text x="${padding}" y="${summaryY}" class="summary">${escapeXml(summary)}</text>
    ${cards}
    <text x="${padding}" y="${footerY}" class="footer">A visual note from Room / Furniture / Studio  ·  ${escapeXml(new Date().toLocaleDateString('en-CA'))}</text>
  </svg>`;
}

function svgTextLines(value: string, lines: string[], x: number, y: number, className: string, lineHeight: number, maxWidth: number, font: string) {
  return `<g data-full-text="${escapeXml(value)}">${lines
    .map((line, index) => `<text x="${x}" y="${y + index * lineHeight}" class="${className}" data-line-index="${index}" textLength="${Math.min(maxWidth, Math.max(1, measureSvgText(line, font)))}" lengthAdjust="spacingAndGlyphs">${escapeXml(line)}</text>`)
    .join('')}</g>`;
}

let svgMeasureContext: CanvasRenderingContext2D | null | undefined;

function measureSvgText(value: string, font: string) {
  if (svgMeasureContext === undefined) svgMeasureContext = document.createElement('canvas').getContext('2d');
  const context = svgMeasureContext;
  if (!context) return value.length * 12;
  context.font = font;
  return context.measureText(value).width;
}

function wrapSvgText(value: string, maxCharacters: number, maxWidth: number, font: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  const fits = (text: string) => text.length <= maxCharacters && measureSvgText(text, font) <= maxWidth;
  words.forEach((word) => {
    if (!fits(word)) {
      if (line) {
        lines.push(line);
        line = '';
      }
      let chunk = '';
      for (const character of Array.from(word)) {
        if (chunk && !fits(`${chunk}${character}`)) {
          lines.push(chunk);
          chunk = character;
        } else {
          chunk += character;
        }
      }
      if (chunk) line = chunk;
      return;
    }
    const next = line ? `${line} ${word}` : word;
    if (!fits(next) && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}
