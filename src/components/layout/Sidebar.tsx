import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  BedDouble,
  UserCheck2,
  Stethoscope,
  Pill,
  FlaskConical,
  Receipt,
  Landmark,
  Ambulance as AmbulanceIcon,
  Layers,
  LogOut,
  Ticket,
  X,
  Activity,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Drawer from '@mui/material/Drawer';
import Tooltip from '@mui/material/Tooltip';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { cn } from '../../lib/utils';

export type ActiveModule =
  | 'dashboard'
  | 'patients'
  | 'opd_tokens'
  | 'wards'
  | 'hrm'
  | 'doctor'
  | 'pharmacy'
  | 'laboratory'
  | 'billing'
  | 'finance'
  | 'operations'
  | 'masters';

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: ActiveModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: 'rose' | 'amber' | 'sky' | 'emerald' | 'slate';
  desc: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  isOpenMobile,
  onCloseMobile,
}) => {
  const { hasAccess, logout, currentUser } = useAuth();
  const { patients, beds, pharmacyItems, labOrders, leaves, hospitalProfile, opdTokens } =
    useHospital();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const occupiedBedsCount = beds.filter((b) => b.status === 'occupied').length;
  const lowStockMedsCount = pharmacyItems.filter((m) => m.stockQuantity <= m.reorderLevel).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === 'pending').length;
  const pendingLabCount = labOrders.filter(
    (o) => o.status === 'pending_sample' || o.status === 'processing'
  ).length;
  const waitingTokensCount = opdTokens.filter(
    (t) => t.status === 'waiting' || t.status === 'in_consultation'
  ).length;

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: 'Executive Overview',
        items: [
          {
            id: 'dashboard',
            label: 'Command Center',
            icon: LayoutDashboard,
            desc: 'Hospital KPIs & Overview',
          },
        ],
      },
      {
        title: 'Clinical & Patient Care',
        items: [
          {
            id: 'patients',
            label: 'Patients & EMR',
            icon: Users,
            badge: patients.length.toString(),
            badgeColor: 'slate',
            desc: 'Records, Vitals & History',
          },
          {
            id: 'opd_tokens',
            label: 'OPD Token Desk',
            icon: Ticket,
            badge: waitingTokensCount > 0 ? `${waitingTokensCount} active` : undefined,
            badgeColor: 'sky',
            desc: 'Daily Token & Inward Queue',
          },
          {
            id: 'doctor',
            label: 'Doctor Desk (OPD)',
            icon: Stethoscope,
            desc: 'Queue & Consultations',
          },
          {
            id: 'wards',
            label: 'Wards & Bed Map',
            icon: BedDouble,
            badge: `${occupiedBedsCount}/${beds.length}`,
            badgeColor: 'amber',
            desc: 'ICU & Floor Bed Status',
          },
        ],
      },
      {
        title: 'Ancillary & Pharmacy',
        items: [
          {
            id: 'pharmacy',
            label: 'Pharmacy & POS',
            icon: Pill,
            badge: lowStockMedsCount > 0 ? `${lowStockMedsCount} low` : undefined,
            badgeColor: 'rose',
            desc: 'Inventory & Dispensing',
          },
          {
            id: 'laboratory',
            label: 'Laboratory (LIS)',
            icon: FlaskConical,
            badge: pendingLabCount > 0 ? `${pendingLabCount} req` : undefined,
            badgeColor: 'sky',
            desc: 'Tests, Samples & Reports',
          },
        ],
      },
      {
        title: 'Enterprise & Finance',
        items: [
          {
            id: 'billing',
            label: 'Billing & Insurance',
            icon: Receipt,
            desc: 'Invoices, Claims & Cashier',
          },
          {
            id: 'finance',
            label: 'Finance & Accounts',
            icon: Landmark,
            desc: 'PO, GRN, BRS, P&L & Balance Sheet',
          },
          {
            id: 'hrm',
            label: 'HRM & Attendance',
            icon: UserCheck2,
            badge: pendingLeavesCount > 0 ? `${pendingLeavesCount} leaves` : undefined,
            badgeColor: 'rose',
            desc: 'Staff, Shifts & Payroll',
          },
          {
            id: 'operations',
            label: 'Operations & Fleet',
            icon: AmbulanceIcon,
            desc: 'Ambulance, OT & Facilities',
          },
        ],
      },
      {
        title: 'Administration',
        items: [
          {
            id: 'masters',
            label: 'Hospital Masters',
            icon: Layers,
            badge: 'Admin',
            badgeColor: 'emerald',
            desc: 'Staff, Wards, Formulary & Tests',
          },
        ],
      },
    ],
    [
      patients.length,
      waitingTokensCount,
      occupiedBedsCount,
      beds.length,
      lowStockMedsCount,
      pendingLabCount,
      pendingLeavesCount,
    ]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return navGroups;
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(normalizedQuery) ||
            item.desc.toLowerCase().includes(normalizedQuery)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [navGroups, normalizedQuery]);

  const handleItemClick = (id: ActiveModule) => {
    onSelectModule(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const getBadgeStyle = (isActive: boolean, color?: NavItem['badgeColor']) => {
    if (isActive) {
      return 'bg-teal-600/15 text-teal-800 border-teal-300/70';
    }
    switch (color) {
      case 'rose':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'amber':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'sky':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'emerald':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const renderNavContent = (isMobile: boolean) => {
    const compact = !isMobile && isCollapsed;

    return (
      <div className="flex flex-col h-full bg-white text-slate-700 select-none">
        {/* Enterprise Navigation Header */}
        <div
          className={cn(
            'px-3.5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2 bg-slate-50/60',
            compact && 'justify-center px-2'
          )}
        >
          {!compact && (
            <div className="flex items-center gap-2.5 min-w-0">
              {isMobile ? (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-xs shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
              ) : (
                <div className="w-2 h-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider truncate">
                  {isMobile ? hospitalProfile.appName || 'Easy Care' : 'Enterprise Workspace'}
                </p>
                {!isMobile && (
                  <p className="text-[10px] text-slate-500 font-medium truncate">
                    Clinical & ERP Suite
                  </p>
                )}
              </div>
            </div>
          )}

          {isMobile ? (
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors"
              aria-label="Close Mobile Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <Tooltip title={compact ? 'Expand Sidebar' : 'Collapse Sidebar'} placement="right">
              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 border border-transparent hover:border-teal-200/70 transition-all"
                aria-label={compact ? 'Expand Sidebar' : 'Collapse Sidebar'}
              >
                {compact ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </Tooltip>
          )}
        </div>

        {/* Quick Module Filter */}
        {!compact && (
          <div className="px-3 pt-3 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Quick find module..."
                aria-label="Quick find module"
                className="w-full pl-8 pr-7 py-1.5 text-[11px] font-medium bg-slate-50 border border-slate-200/90 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear module filter"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Categorized Navigation List */}
        <nav className="flex-1 px-2.5 py-2.5 space-y-4 overflow-y-auto">
          {filteredGroups.length === 0 ? (
            <div className="px-3 py-6 text-center text-[11px] text-slate-400">
              No modules match "{searchQuery}"
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                {!compact ? (
                  <div className="px-2.5 pb-1 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {group.title}
                    </span>
                  </div>
                ) : (
                  <div className="mx-2 my-1 border-t border-slate-200/80 first:hidden" />
                )}

                {group.items.map((item) => {
                  const isAllowed = hasAccess(item.id);
                  const isActive = activeModule === item.id;
                  const Icon = item.icon;

                  const button = (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      className={cn(
                        'relative w-full flex items-center justify-between rounded-xl text-left transition-all duration-150 group',
                        compact ? 'px-0 py-2 justify-center' : 'px-2.5 py-2',
                        isActive
                          ? 'bg-gradient-to-r from-teal-50 via-emerald-50/60 to-white text-teal-950 border border-teal-200/90 shadow-[0_2px_10px_-3px_rgba(13,148,136,0.18)]'
                          : 'text-slate-700 border border-transparent hover:bg-slate-50 hover:border-slate-200/70 hover:text-slate-900',
                        !isAllowed && 'opacity-55 hover:opacity-80'
                      )}
                    >
                      {/* Active Vertical Accent Indicator */}
                      {isActive && !compact && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-emerald-500 to-teal-600"
                        />
                      )}

                      <div className={cn('flex items-center min-w-0', compact ? '' : 'gap-2.5 pl-1')}>
                        <div
                          className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                            isActive
                              ? 'bg-gradient-to-tr from-teal-600 to-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100/90 text-slate-500 group-hover:bg-teal-50 group-hover:text-teal-700'
                          )}
                        >
                          <Icon className="w-4 h-4" />
                        </div>

                        {!compact && (
                          <div className="min-w-0">
                            <p
                              className={cn(
                                'text-xs truncate leading-tight',
                                isActive ? 'font-bold text-teal-950' : 'font-semibold text-slate-800'
                              )}
                            >
                              {item.label}
                            </p>
                            <p
                              className={cn(
                                'text-[10px] truncate mt-0.5 leading-tight',
                                isActive ? 'text-teal-700/80 font-medium' : 'text-slate-400 font-normal'
                              )}
                            >
                              {item.desc}
                            </p>
                          </div>
                        )}
                      </div>

                      {!compact && (
                        <div className="flex items-center gap-1 shrink-0 ml-1.5">
                          {!isAllowed && (
                            <Lock
                              className="w-3 h-3 text-slate-400 shrink-0"
                              aria-label="Restricted by RBAC"
                            />
                          )}
                          {item.badge && (
                            <span
                              className={cn(
                                'text-[10px] font-semibold px-1.5 py-0.5 rounded-md border leading-none',
                                getBadgeStyle(isActive, item.badgeColor)
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );

                  if (compact) {
                    return (
                      <Tooltip
                        key={item.id}
                        title={`${item.label}${item.badge ? ` (${item.badge})` : ''}${!isAllowed ? ' — Restricted' : ''}`}
                        placement="right"
                      >
                        {button}
                      </Tooltip>
                    );
                  }

                  return button;
                })}
              </div>
            ))
          )}
        </nav>

        {/* Executive Footer & Workstation User Card */}
        <div
          className={cn(
            'border-t border-slate-200/80 bg-slate-50/80 shrink-0',
            compact ? 'p-2.5 flex flex-col items-center gap-2' : 'p-3 space-y-2.5'
          )}
        >
          {!compact && (
            <div className="flex items-center justify-between px-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                NABH Compliant
              </span>
              <span className="font-mono text-[10px] font-semibold text-teal-700 bg-teal-50 border border-teal-200/70 px-1.5 py-0.5 rounded">
                v2.4
              </span>
            </div>
          )}

          <div
            className={cn(
              'rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center',
              compact ? 'p-1.5 justify-center' : 'p-2.5 justify-between gap-2'
            )}
          >
            {!compact && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                  {currentUser.firstName[0]}
                  {currentUser.lastName[0]}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-800 truncate leading-tight">
                    {currentUser.firstName} {currentUser.lastName}
                  </p>
                  <p className="text-[10px] text-slate-500 capitalize truncate leading-tight mt-0.5">
                    {currentUser.role.replace('_', ' ')}
                  </p>
                </div>
              </div>
            )}

            <Tooltip title="Sign Out of Workstation" placement={compact ? 'right' : 'top'}>
              <button
                onClick={() => {
                  if (onCloseMobile) onCloseMobile();
                  logout();
                }}
                aria-label="Sign Out of Workstation"
                className="p-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar (Only on large screens: lg+) */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 min-h-[calc(100vh-4rem)] bg-white border-r border-slate-200/90 transition-[width] duration-200 ease-out',
          isCollapsed ? 'w-[76px]' : 'w-[272px]'
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile / Tablet Responsive Drawer (Slide-out menu for < lg screens) */}
      <Drawer
        anchor="left"
        open={isOpenMobile || false}
        onClose={onCloseMobile}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': {
            width: 288,
            maxWidth: '85vw',
            bgcolor: '#ffffff',
            color: '#334155',
            borderRight: '1px solid #e2e8f0',
          },
        }}
      >
        <div className="h-full bg-white text-slate-700">{renderNavContent(true)}</div>
      </Drawer>
    </>
  );
};
