import React, { useEffect, useRef, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import {
  Activity,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Image as ImageIcon,
  Box,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useNotification } from '../../context/NotificationContext';
import { Interactive3DBackground } from './Interactive3DBackground';
import defaultLoginBanner from '../../assets/login-banner.jpg';

interface BannerPreset {
  id: string;
  name: string;
  url: string;
}

const BANNER_PRESETS: BannerPreset[] = [
  {
    id: 'modern-clinic',
    name: 'Modern Clinic',
    url: defaultLoginBanner,
  },
  {
    id: 'hospital-pavilion',
    name: 'Hospital Pavilion',
    url: 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=2400&q=80',
  },
  {
    id: 'care-team',
    name: 'Care Team',
    url: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=2400&q=80',
  },
  {
    id: 'clinical-suite',
    name: 'Clinical Suite',
    url: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=2400&q=80',
  },
];

export const LoginPage: React.FC = () => {
  const { login, sessionError, clearSessionError } = useAuth();
  const { hospitalProfile } = useHospital();
  const { showNotification } = useNotification();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [is3DEnabled, setIs3DEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });

  const bgParallaxRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const bgTargetRef = useRef<{ px: number; py: number }>({ px: 0, py: 0 });

  const currentBanner = BANNER_PRESETS[activeBannerIndex] || BANNER_PRESETS[0];
  const resolvedBannerUrl = bannerFailed ? defaultLoginBanner : currentBanner.url;

  useEffect(() => {
    setBannerFailed(false);
  }, [activeBannerIndex]);

  useEffect(() => {
    let rafId = 0;
    let currentPx = 0;
    let currentPy = 0;

    const animateBackground = () => {
      const targetPx = is3DEnabled ? bgTargetRef.current.px : 0;
      const targetPy = is3DEnabled ? bgTargetRef.current.py : 0;

      currentPx += (targetPx - currentPx) * 0.08;
      currentPy += (targetPy - currentPy) * 0.08;

      if (bgParallaxRef.current) {
        bgParallaxRef.current.style.transform = `translate3d(${currentPx.toFixed(1)}px, ${currentPy.toFixed(1)}px, 0) scale(1.06)`;
      }

      rafId = window.requestAnimationFrame(animateBackground);
    };

    rafId = window.requestAnimationFrame(animateBackground);
    return () => window.cancelAnimationFrame(rafId);
  }, [is3DEnabled]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const normX = (e.clientX / vw - 0.5) * 2;
    const normY = (e.clientY / vh - 0.5) * 2;

    pointerRef.current = { x: normX, y: normY, active: true };

    if (is3DEnabled) {
      bgTargetRef.current.px = -normX * 16;
      bgTargetRef.current.py = -normY * 12;
    }
  };

  const handleStagePointerLeave = () => {
    pointerRef.current.active = false;
    bgTargetRef.current = { px: 0, py: 0 };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    clearSessionError();

    if (!username.trim()) {
      setErrorMessage('Please enter your username or hospital email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      const res = login(username, password);
      setIsLoading(false);
      if (!res.success) {
        setErrorMessage(res.message || 'Authentication failed. Please verify your credentials.');
      } else {
        showNotification(`Welcome back to ${hospitalProfile.appName || 'Easy Care'}!`, 'success');
      }
    }, 350);
  };

  const displayError = errorMessage || sessionError;
  const appDisplayName = hospitalProfile.appName || 'Easy Care';

  return (
    <div
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 relative text-zinc-900 dark:text-zinc-100 font-sans overflow-hidden bg-zinc-50 dark:bg-zinc-950"
    >
      {/* Interactive 3D Parallax Background Banner Layer */}
      <div
        ref={bgParallaxRef}
        aria-hidden="true"
        className="fixed inset-0 will-change-transform pointer-events-none"
        style={{ transform: 'scale(1.06)' }}
      >
        <img
          src={resolvedBannerUrl}
          alt=""
          onError={() => {
            if (!bannerFailed) setBannerFailed(true);
          }}
          className="w-full h-full object-cover object-center transition-opacity duration-700"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-emerald-100/55 via-green-50/40 to-teal-100/55 dark:from-emerald-950/75 dark:via-zinc-950/65 dark:to-teal-950/70"
          style={{
            boxShadow: 'inset 0 0 140px 30px rgba(16, 185, 129, 0.22)',
          }}
        />
      </div>

      {/* Interactive 3D Clinical Lattice Canvas (Background Only) */}
      <Interactive3DBackground enabled={is3DEnabled} pointerRef={pointerRef} />

      {/* Crisp Minimalist Sign-In Card (Reference zinc/white + blue style) */}
      <div className="w-full max-w-[400px] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 shadow-sm relative z-10">
        {/* Brand Logo & Header */}
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white mx-auto mb-3 shadow-sm overflow-hidden">
            {hospitalProfile.logoUrl ? (
              <img
                src={hospitalProfile.logoUrl}
                alt={appDisplayName}
                className="w-full h-full object-contain bg-white p-1"
              />
            ) : (
              <Activity className="w-5 h-5" />
            )}
          </div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight">
            {appDisplayName}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Sign in to your hospital workspace
          </p>
        </div>

        {/* Error Notification Banner */}
        {displayError && (
          <div className="mb-5 p-3 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">Access Denied</p>
              <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5 leading-relaxed">
                {displayError}
              </p>
            </div>
          </div>
        )}

        {/* Sign In Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Username / Hospital Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="Enter your username or email"
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-white text-sm placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <span className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                Forgot password?
              </span>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="Enter your password"
                className="w-full pl-9 pr-9 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-white text-sm placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-zinc-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500/20"
              />
              <span>Remember workstation session</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 mt-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 disabled:opacity-60 text-white font-medium text-sm transition-opacity flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Discreet 3D Background Toggle & Banner Selector */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIs3DEnabled((prev) => !prev)}
          title="Toggle interactive 3D background"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-[11px] font-medium backdrop-blur-md transition-colors ${
            is3DEnabled
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
              : 'bg-white/90 dark:bg-zinc-900/90 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D: {is3DEnabled ? 'On' : 'Off'}</span>
        </button>

        <div className="hidden sm:flex items-center gap-1 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300">
          <span className="font-medium text-zinc-500 dark:text-zinc-400 mr-1 flex items-center gap-1">
            <ImageIcon className="w-3.5 h-3.5" />
            Banner:
          </span>
          {BANNER_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setActiveBannerIndex(idx)}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                activeBannerIndex === idx
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
