import { createTheme } from '@mui/material/styles';

export const createAppTheme = (mode: 'light' | 'dark' = 'light') => {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#2563eb', // Blue 600
        light: '#3b82f6', // Blue 500
        dark: '#1d4ed8', // Blue 700
        contrastText: '#ffffff',
      },
      secondary: {
        main: '#52525b', // Zinc 600
        light: '#71717a', // Zinc 500
        dark: '#3f3f46', // Zinc 700
        contrastText: '#ffffff',
      },
      success: {
        main: '#059669',
        light: '#10b981',
        dark: '#047857',
        contrastText: '#ffffff',
      },
      warning: {
        main: '#d97706',
        light: '#f59e0b',
        dark: '#b45309',
        contrastText: '#ffffff',
      },
      error: {
        main: '#e11d48',
        light: '#f43f5e',
        dark: '#be123c',
        contrastText: '#ffffff',
      },
      background: {
        default: isDark ? '#09090b' : '#ffffff',
        paper: isDark ? '#18181b' : '#ffffff',
      },
      divider: isDark ? '#27272a' : '#e4e4e7',
      text: {
        primary: isDark ? '#f4f4f5' : '#18181b',
        secondary: isDark ? '#a1a1aa' : '#71717a',
      },
    },
    typography: {
      fontFamily: '"Outfit", "Inter", system-ui, -apple-system, sans-serif',
      button: {
        textTransform: 'none',
        fontWeight: 500,
      },
    },
    shape: {
      borderRadius: 6,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            padding: '7px 16px',
            fontWeight: 500,
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          },
          contained: {
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          },
          outlined: {
            borderColor: isDark ? '#3f3f46' : '#e4e4e7',
            color: isDark ? '#e4e4e7' : '#27272a',
            '&:hover': {
              borderColor: isDark ? '#52525b' : '#d4d4d8',
              backgroundColor: isDark ? '#27272a' : '#fafafa',
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
            borderRadius: 6,
            fontSize: '0.75rem',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            boxShadow: 'none',
            border: isDark ? '1px solid #27272a' : '1px solid #e4e4e7',
            backgroundImage: 'none',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 12,
            border: isDark ? '1px solid #27272a' : '1px solid #e4e4e7',
            boxShadow: isDark
              ? '0 24px 48px -12px rgb(0 0 0 / 0.6)'
              : '0 20px 25px -5px rgb(0 0 0 / 0.08), 0 8px 10px -6px rgb(0 0 0 / 0.05)',
            backgroundImage: 'none',
          },
        },
      },
      MuiTooltip: {
        defaultProps: {
          arrow: true,
        },
        styleOverrides: {
          tooltip: {
            backgroundColor: isDark ? '#27272a' : '#18181b',
            fontSize: '0.72rem',
            fontWeight: 500,
            borderRadius: 6,
            padding: '5px 10px',
          },
          arrow: {
            color: isDark ? '#27272a' : '#18181b',
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 500,
            fontSize: '0.8125rem',
            borderRadius: 6,
            minHeight: 38,
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            backgroundColor: isDark ? '#27272a' : '#e4e4e7',
          },
          bar: {
            borderRadius: 4,
          },
        },
      },
    },
  });
};

export const muiTheme = createAppTheme('light');
