import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/index.ts';

export type AppTab = 'training' | 'extras' | 'evaluation' | 'profile';

export interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  headerRight?: ReactNode;
  children: ReactNode;
  title?: string;
  showNav?: boolean;
  className?: string;
}

interface NavTabMeta {
  id: AppTab;
  labelKey: 'nav.training' | 'nav.extras' | 'nav.evaluation' | 'nav.profile';
}

const NAV_TABS: readonly NavTabMeta[] = [
  { id: 'training', labelKey: 'nav.training' },
  { id: 'extras', labelKey: 'nav.extras' },
  { id: 'evaluation', labelKey: 'nav.evaluation' },
  { id: 'profile', labelKey: 'nav.profile' },
];

function renderTabIcon(tab: AppTab): ReactNode {
  switch (tab) {
    case 'training':
      return (
        <svg
          className="bt-bottom-nav__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
        </svg>
      );
    case 'extras':
      return (
        <svg
          className="bt-bottom-nav__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="8" height="8" rx="2" />
          <rect x="13" y="3" width="8" height="8" rx="2" />
          <rect x="3" y="13" width="8" height="8" rx="2" />
          <rect x="13" y="13" width="8" height="8" rx="2" />
        </svg>
      );
    case 'evaluation':
      return (
        <svg
          className="bt-bottom-nav__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 20V10" />
          <path d="M10 20V4" />
          <path d="M16 20v-7" />
          <path d="M22 20H2" />
        </svg>
      );
    case 'profile':
      return (
        <svg
          className="bt-bottom-nav__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
        </svg>
      );
  }
}

export function AppShell({
  activeTab,
  onSelectTab,
  headerRight,
  children,
  title,
  showNav = true,
  className,
}: AppShellProps) {
  const { t } = useI18n();
  const resolvedTitle = title ?? t('app.name');

  return (
    <div
      className={className ? `bt-app-shell ${className}` : 'bt-app-shell'}
      data-testid="app-shell"
    >
      <header className="bt-app-header">
        <h1 className="bt-app-header__title">{resolvedTitle}</h1>
        {headerRight ? (
          <div className="bt-app-header__right">{headerRight}</div>
        ) : null}
      </header>

      <main className="bt-app-main">{children}</main>

      {showNav ? (
        <nav className="bt-bottom-nav" aria-label={t('nav.mainLabel')}>
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className="bt-bottom-nav__item"
                aria-current={isActive ? 'page' : undefined}
                data-active={isActive ? 'true' : 'false'}
                data-testid={`nav-tab-${tab.id}`}
                onClick={() => onSelectTab(tab.id)}
              >
                {renderTabIcon(tab.id)}
                <span className="bt-bottom-nav__label">{t(tab.labelKey)}</span>
              </button>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
