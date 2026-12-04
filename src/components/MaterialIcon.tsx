import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Bandage,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Droplet,
  History,
  Home,
  Hospital,
  Hourglass,
  Info,
  LogOut,
  Map,
  MapPinOff,
  PawPrint,
  Phone,
  Plus,
  Smile,
  Sun,
  Syringe,
  Tractor,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';

interface MaterialIconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

const ICON_MAP: Record<string, LucideIcon> = {
  add: Plus,
  add_a_photo: Camera,
  agriculture: Tractor,
  analytics: BarChart3,
  arrow_forward: ArrowRight,
  call: Phone,
  check: Check,
  check_circle: CheckCircle2,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  close: X,
  error: AlertCircle,
  healing: Bandage,
  history: History,
  home: Home,
  hourglass_empty: Hourglass,
  info: Info,
  keyboard_arrow_down: ChevronDown,
  local_hospital: Hospital,
  location_off: MapPinOff,
  logout: LogOut,
  map: Map,
  monitoring: Activity,
  my_location: Crosshair,
  person: User,
  pets: PawPrint,
  photo_camera: Camera,
  sentiment_satisfied: Smile,
  vaccines: Syringe,
  verified: BadgeCheck,
  warning: AlertTriangle,
  water_drop: Droplet,
  wb_sunny: Sun,
  workspace_premium: Award,
};

export function MaterialIcon({ name, className = '', filled = false }: MaterialIconProps) {
  const sharedProps = {
    'aria-hidden': true as const,
    className: `inline-block shrink-0 align-middle ${className}`,
  };

  if (filled && name === 'check_circle') {
    return (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" {...sharedProps}>
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path
          d="M8.2 12.4L10.8 15L15.8 9.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (filled && name === 'error') {
    return (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" {...sharedProps}>
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path d="M12 7.5V13" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="16.4" r="1.3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (filled && name === 'warning') {
    return (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" {...sharedProps}>
        <path
          d="M10.4 3.9C11.1 2.7 12.9 2.7 13.6 3.9L21.5 17.6C22.2 18.8 21.3 20.3 19.9 20.3H4.1C2.7 20.3 1.8 18.8 2.5 17.6L10.4 3.9Z"
          fill="currentColor"
        />
        <path d="M12 9.2V13.8" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="12" cy="16.8" r="1.2" fill="#FFFFFF" />
      </svg>
    );
  }

  const Icon = ICON_MAP[name] ?? Info;
  const fillColor = filled ? 'currentColor' : 'none';
  const fillOpacity = filled ? 0.2 : undefined;

  return (
    <Icon
      size="1em"
      strokeWidth={2.1}
      fill={fillColor}
      fillOpacity={fillOpacity}
      {...sharedProps}
    />
  );
}
