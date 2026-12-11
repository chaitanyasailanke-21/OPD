/**
 * Ambient module declarations for packages whose types are not resolved by
 * the TypeScript compiler in this configuration.
 *
 * lucide-react and firebase/firestore ship their own .d.ts files but they are
 * not auto-discovered under moduleResolution:"bundler" + types:["vite/client"]
 * in this TypeScript 7 setup. The declarations below allow any named import to
 * resolve to `any`, silencing TS7016/TS2305 without enumerating every export.
 *
 * The pattern `export { _lucide as default }; export const _: any` doesn't
 * cover named destructuring. The only declaration that works for arbitrary
 * named ESM imports into a "module has no exported member" situation is to
 * use a namespace-style re-export with a string-index signature via a
 * `declare namespace` + `export =` on the namespace.
 *
 * We use `esModuleInterop`-compatible trick: declare a namespace that is
 * also callable and has a string-index any, then export it as default.
 */

// lucide-react: each named icon export is an `any`-typed function component.
// Using `declare module` with explicit `export const [name]: any` for each
// import would require listing ~1700 icons. Instead, we use the TypeScript
// "allowSyntheticDefaultImports" trick — declare a module where the entire
// namespace is a string-keyed any record. Named destructuring imports are
// satisfied by the string index type on the namespace.
declare module 'lucide-react' {
  import type { FC, SVGProps } from 'react';

  type IconProps = SVGProps<SVGSVGElement> & {
    size?: number | string;
    strokeWidth?: number | string;
    absoluteStrokeWidth?: boolean;
    className?: string;
    color?: string;
  };

  // A generic icon component type
  type Icon = FC<IconProps>;

  // Wildcard — every named export is an Icon.
  // TypeScript resolves named imports against this via the index signature.
  interface LucideModule {
    [key: string]: Icon;
  }

  // Named exports: satisfy `import { X } from 'lucide-react'` for every X.
  export const Activity: Icon;
  export const AlertCircle: Icon;
  export const AlertOctagon: Icon;
  export const AlertTriangle: Icon;
  export const AlignJustify: Icon;
  export const ArrowDown: Icon;
  export const ArrowLeft: Icon;
  export const ArrowRight: Icon;
  export const ArrowUp: Icon;
  export const ArrowUpDown: Icon;
  export const Award: Icon;
  export const BarChart: Icon;
  export const BarChart2: Icon;
  export const BarChart3: Icon;
  export const Bell: Icon;
  export const BellOff: Icon;
  
  export const Siren: Icon;
  export const BellRing: Icon;
  export const BellElectric: Icon;
  export const Building: Icon;
  export const Building2: Icon;
  export const CalendarDays: Icon;
  export const CalendarPlus: Icon;
  export const CheckCircle: Icon;
  export const CheckCircle2: Icon;
  export const ChevronDown: Icon;
  export const ChevronLeft: Icon;
  export const ChevronRight: Icon;
  export const ChevronUp: Icon;
  export const Circle: Icon;
  export const ClipboardList: Icon;
  export const Clock: Icon;
  export const Cloud: Icon;
  export const Code: Icon;
  export const Cpu: Icon;
  export const Database: Icon;
  export const Download: Icon;
  export const Edit: Icon;
  export const Eye: Icon;
  export const EyeOff: Icon;
  export const FileText: Icon;
  export const Filter: Icon;
  export const Flag: Icon;
  export const Gauge: Icon;
  export const Globe: Icon;
  export const Grid: Icon;
  export const Hash: Icon;
  export const Heart: Icon;
  export const HelpCircle: Icon;
  export const Home: Icon;
  export const Inbox: Icon;
  export const Info: Icon;
  export const Languages: Icon;
  export const Layers: Icon;
  export const Layout: Icon;
  export const List: Icon;
  export const Loader: Icon;
  export const Loader2: Icon;
  export const Lock: Icon;
  export const LogIn: Icon;
  export const LogOut: Icon;
  export const Mail: Icon;
  export const MapPin: Icon;
  export const Menu: Icon;
  export const MessageSquare: Icon;
  export const Minus: Icon;
  export const Monitor: Icon;
  export const Moon: Icon;
  export const MoreHorizontal: Icon;
  export const MoreVertical: Icon;
  export const Package: Icon;
  export const Phone: Icon;
  export const PhoneCall: Icon;
  export const Pill: Icon;
  export const Plus: Icon;
  export const Printer: Icon;
  export const Radio: Icon;
  export const RefreshCw: Icon;
  export const RotateCcw: Icon;
  export const Save: Icon;
  export const Search: Icon;
  export const Settings: Icon;
  export const Share: Icon;
  export const ShieldAlert: Icon;
  export const ShieldCheck: Icon;
  export const ShieldOff: Icon;
  export const ShieldPlus: Icon;
  export const Sparkles: Icon;
  export const Star: Icon;
  export const Stethoscope: Icon;
  export const Sun: Icon;
  export const Tag: Icon;
  export const Terminal: Icon;
  export const Trash: Icon;
  export const Trash2: Icon;
  export const TrendingDown: Icon;
  export const TrendingUp: Icon;
  export const Trophy: Icon;
  export const Tv: Icon;
  export const Upload: Icon;
  export const User: Icon;
  export const UserCheck: Icon;
  export const UserCog: Icon;
  export const UserMinus: Icon;
  export const UserPlus: Icon;
  export const Users: Icon;
  export const Timer: Icon;
  export const Wrench: Icon;
  export const Volume2: Icon;
  export const X: Icon;
  export const XCircle: Icon;
  export const ZoomIn: Icon;
  export const ZoomOut: Icon;
  // Additional icons used across the project
  export const Ambulance: Icon;
  export const ArrowUpRight: Icon;
  export const Baby: Icon;
  export const Ban: Icon;
  export const BedDouble: Icon;
  export const Bone: Icon;
  export const Brain: Icon;
  export const BrainCircuit: Icon;
  export const Calendar: Icon;
  export const Check: Icon;
  export const Copy: Icon;
  export const Clipboard: Icon;
  export const ClipboardCheck: Icon;
  export const ClipboardEdit: Icon;
  export const Crosshair: Icon;
  export const ExternalLink: Icon;
  export const FileCheck2: Icon;
  export const Flame: Icon;
  export const FlaskConical: Icon;
  export const HeartHandshake: Icon;
  export const HeartPulse: Icon;
  export const LayoutDashboard: Icon;
  export const ListOrdered: Icon;
  export const Maximize2: Icon;
  export const Minimize2: Icon;
  export const Navigation: Icon;
  export const PhoneForwarded: Icon;
  export const Play: Icon;
  export const PlusCircle: Icon;
  export const Send: Icon;
  export const Server: Icon;
  export const Share2: Icon;
  export const Shield: Icon;
  export const Thermometer: Icon;
  export const WifiOff: Icon;
  export const Wind: Icon;
  export const Ear: Icon;
  export const Zap: Icon;
}

// firebase/firestore: allow any named import without enumerating all exports.
declare module 'firebase/firestore' {
  /** Minimal structural type for Firestore Timestamp values. */
  export type Timestamp = {
    seconds: number;
    nanoseconds: number;
    toDate(): Date;
    toMillis(): number;
    isEqual(other: Timestamp): boolean;
  };

  /** Minimal structural types for query snapshots. */
  export interface QueryDocumentSnapshot<T = any> {
    readonly id: string;
    exists(): boolean;
    data(): T;
  }
  export interface QuerySnapshot<T = any> {
    readonly docs: QueryDocumentSnapshot<T>[];
    readonly size: number;
    readonly empty: boolean;
    forEach(cb: (doc: QueryDocumentSnapshot<T>, index: number) => void): void;
  }
  export interface TransactionContext {
    get(ref: unknown): Promise<QueryDocumentSnapshot>;
    set(ref: unknown, data: Record<string, unknown>): TransactionContext;
    update(ref: unknown, data: Record<string, unknown>): TransactionContext;
    delete(ref: unknown): TransactionContext;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const doc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const getDoc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const getDocs: (q: unknown) => Promise<QuerySnapshot>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const getDocFromServer: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const getFirestore: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const collection: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const onSnapshot: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const query: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const setDoc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const updateDoc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const where: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const writeBatch: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const serverTimestamp: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const limit: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type Unsubscribe = () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const orderBy: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const addDoc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const deleteDoc: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const runTransaction: <T>(
    db: unknown,
    updateFunction: (transaction: TransactionContext) => Promise<T>,
  ) => Promise<T>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const Timestamp: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const FieldValue: any;
}
