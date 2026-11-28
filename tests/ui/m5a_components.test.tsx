import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { i18nService } from '../../src/i18n/index.ts';
import {
  AppShell,
  BrainLevelBadge,
  DomainChart,
  DomainEvaluationChart,
  GradientSeekBar,
  LineChart,
  Modal,
  ScoreSpeedometer,
  SessionProgressFooter,
  WeeklyCalendarView,
  type AppTab,
  type SessionProgressExerciseItem,
} from '../../src/ui/components/index.ts';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;
const FORBIDDEN_AUTH_PAYWALL_REGEX =
  /\b(premium|passkey|oauth|billing|subscription|login|password|register|sign\s*in)\b/i;

function assertNoSvgNaN(container: HTMLElement): void {
  const svgs = container.querySelectorAll('svg');
  for (const svg of Array.from(svgs)) {
    const attrsToCheck = [
      'd',
      'points',
      'cx',
      'cy',
      'r',
      'x',
      'y',
      'x1',
      'y1',
      'x2',
      'y2',
      'width',
      'height',
      'stroke-dasharray',
      'stroke-dashoffset',
    ];
    for (const el of Array.from(svg.querySelectorAll('*'))) {
      for (const attr of attrsToCheck) {
        const val = el.getAttribute(attr);
        if (val !== null) {
          expect(val).not.toContain('NaN');
          expect(val).not.toContain('Infinity');
        }
      }
    }
  }
}

describe('M5A Design System, CSS Tokens & Shared UI Components', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    i18nService.setLanguage('hu');
  });

  it('enforces offline-safe index.html, Light/Dark CSS tokens, 440px shell & tabular-nums', () => {
    const rootDir = resolve(process.cwd());
    const indexHtml = readFileSync(resolve(rootDir, 'index.html'), 'utf-8');
    const tokensCss = readFileSync(
      resolve(rootDir, 'src/ui/theme/tokens.css'),
      'utf-8',
    );
    const globalCss = readFileSync(
      resolve(rootDir, 'src/ui/theme/global.css'),
      'utf-8',
    );
    const mainTsx = readFileSync(resolve(rootDir, 'src/main.tsx'), 'utf-8');

    expect(indexHtml).toContain('lang="hu"');
    expect(indexHtml).toContain('data-theme="light"');
    expect(indexHtml).toContain('viewport-fit=cover');
    expect(indexHtml).toContain('content="#8DD5E7"');
    expect(indexHtml).not.toMatch(/https?:\/\//i);

    const requiredTokens = [
      '--bg-page',
      '--bg-card',
      '--text-primary',
      '--text-secondary',
      '--color-primary',
      '--color-accent',
      '--btn-gradient',
      '--domain-speed',
      '--domain-speed-tint',
      '--domain-reasoning',
      '--domain-reasoning-tint',
      '--domain-attention',
      '--domain-attention-tint',
      '--domain-memory',
      '--domain-memory-tint',
      '--cfq-101',
      '--cfq-102',
      '--cfq-103',
      '--hud-correct',
      '--hud-warning',
      '--hud-error',
      '#F5F7FA',
      '#052937',
      '#FFFFFF',
      '#425278',
      '#537597',
      '#8DD5E7',
      '#0D77B5',
      '#168CCF',
      '#0C6CA3',
      '#F8C050',
      '#FDF2DC',
      '#79E0D6',
      '#E4F8F6',
      '#9275DF',
      '#E9E3F8',
      '#66BBD8',
      '#E0F1F7',
      '#B04A87',
      '#96BD62',
      '#E36959',
      '#7ED321',
      '#F5A623',
      '#D32125',
    ];
    for (const token of requiredTokens) {
      expect(tokensCss).toContain(token);
    }
    expect(tokensCss).toContain("data-theme='dark'");

    expect(globalCss).toContain('440px');
    expect(globalCss).toContain('tabular-nums');
    expect(globalCss).toContain('overflow-x: clip');
    expect(globalCss).toContain('min-height: 44px');
    expect(globalCss).toContain('button.bt-session-pill');
    expect(globalCss).toContain('min-height: 40px');
    expect(globalCss).toContain(':focus-visible');

    const tokensIdx = mainTsx.indexOf('./ui/theme/tokens.css');
    const globalIdx = mainTsx.indexOf('./ui/theme/global.css');
    expect(tokensIdx).toBeGreaterThan(-1);
    expect(globalIdx).toBeGreaterThan(tokensIdx);
  });

  it('AppShell renders 4 localized tabs without Auth/Premium and handles tab switching', () => {
    const onSelectTab = vi.fn<(tab: AppTab) => void>();
    const { rerender, container } = render(
      <AppShell
        activeTab="training"
        onSelectTab={onSelectTab}
        headerRight={<span data-testid="hdr-right">HU</span>}
      >
        <div>Body content</div>
      </AppShell>,
    );

    const nav = screen.getByRole('navigation', { name: 'Fő navigáció' });
    const tabs = within(nav).getAllByRole('button');
    expect(tabs).toHaveLength(4);
    expect(screen.getByTestId('nav-tab-training')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByTestId('nav-tab-training')).toHaveTextContent('Edzés');
    expect(screen.getByTestId('nav-tab-extras')).toHaveTextContent('Extrák');
    expect(screen.getByTestId('nav-tab-evaluation')).toHaveTextContent(
      'Kiértékelés',
    );
    expect(screen.getByTestId('nav-tab-profile')).toHaveTextContent('Profil');
    expect(screen.getByTestId('hdr-right')).toBeInTheDocument();
    expect(FORBIDDEN_AUTH_PAYWALL_REGEX.test(container.textContent ?? '')).toBe(
      false,
    );
    expect(MOJIBAKE_REGEX.test(container.textContent ?? '')).toBe(false);

    fireEvent.click(screen.getByTestId('nav-tab-evaluation'));
    expect(onSelectTab).toHaveBeenCalledWith('evaluation');

    i18nService.setLanguage('en');
    rerender(
      <AppShell activeTab="evaluation" onSelectTab={onSelectTab}>
        <div>Body content</div>
      </AppShell>,
    );
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('nav-tab-training')).toHaveTextContent(
      'Training',
    );
    expect(screen.getByTestId('nav-tab-evaluation')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(FORBIDDEN_AUTH_PAYWALL_REGEX.test(container.textContent ?? '')).toBe(
      false,
    );
  });

  it('BrainLevelBadge clamps 0..20, guards NaN, and produces valid SVG attributes', () => {
    const { rerender, container } = render(
      <BrainLevelBadge level={7} subtitle="2. ciklus" size="lg" />,
    );
    expect(screen.getByTestId('brain-level-badge')).toHaveAttribute(
      'data-level',
      '7',
    );
    expect(screen.getByText('Agyszint 7')).toBeInTheDocument();
    expect(screen.getByText('2. ciklus')).toBeInTheDocument();
    assertNoSvgNaN(container);

    rerender(<BrainLevelBadge level={-5} />);
    expect(screen.getByTestId('brain-level-badge')).toHaveAttribute(
      'data-level',
      '0',
    );
    assertNoSvgNaN(container);

    rerender(<BrainLevelBadge level={99} />);
    expect(screen.getByTestId('brain-level-badge')).toHaveAttribute(
      'data-level',
      '20',
    );
    assertNoSvgNaN(container);

    rerender(<BrainLevelBadge level={Number.NaN} />);
    expect(screen.getByTestId('brain-level-badge')).toHaveAttribute(
      'data-level',
      '0',
    );
    expect(container.textContent).not.toContain('NaN');
    assertNoSvgNaN(container);
  });

  it('DomainChart renders 4-domain radar SVG, weakest badge, and empty state', () => {
    const labels = {
      1: 'Sebesség',
      2: 'Következtetés',
      3: 'Figyelem',
      4: 'Memória',
    };

    const { rerender, container } = render(
      <DomainChart
        scores={{ 1: 7200, 2: 5400, 3: 3100, 4: 8600 }}
        labels={labels}
        weakestDomain={3}
      />,
    );

    const svg = screen.getByTestId('domain-chart-svg');
    expect(svg.querySelectorAll('polygon').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText('Fejlesztendő')).toBeInTheDocument();
    expect(svg.innerHTML).toContain('--domain-speed');
    expect(svg.innerHTML).toContain('--domain-reasoning');
    expect(svg.innerHTML).toContain('--domain-attention');
    expect(svg.innerHTML).toContain('--domain-memory');

    const viewBoxParts = (svg.getAttribute('viewBox') ?? '')
      .trim()
      .split(/\s+/)
      .map(Number);
    const viewBoxWidth = viewBoxParts[2] ?? 0;
    expect(viewBoxWidth).toBeGreaterThanOrEqual(340);

    const svgTexts = Array.from(svg.querySelectorAll('text'));
    const rightLabel = svgTexts.find((el) => el.textContent === 'Következtetés');
    const leftLabel = svgTexts.find((el) => el.textContent === 'Memória');
    expect(rightLabel).toBeDefined();
    expect(leftLabel).toBeDefined();
    const rightX = Number(rightLabel!.getAttribute('x'));
    const leftX = Number(leftLabel!.getAttribute('x'));
    expect(viewBoxWidth - rightX).toBeGreaterThanOrEqual(80);
    expect(leftX).toBeGreaterThanOrEqual(80);
    expect(rightX).toBeLessThanOrEqual(viewBoxWidth);
    expect(leftX).toBeGreaterThanOrEqual(0);
    assertNoSvgNaN(container);

    rerender(
      <DomainChart
        scores={{ 1: 0, 2: 0, 3: 0, 4: 0 }}
        labels={labels}
        emptyMessage="Nincs még doménadat"
      />,
    );
    expect(screen.getByTestId('domain-chart-empty')).toHaveTextContent(
      'Nincs még doménadat',
    );
  });

  it('DomainEvaluationChart compares against age groups 1..8 and handles empty state', () => {
    const labels = {
      1: 'Sebesség',
      2: 'Következtetés',
      3: 'Figyelem',
      4: 'Memória',
    };

    const { rerender, container } = render(
      <DomainEvaluationChart
        domainScores={{ 1: 6400, 2: 5100, 3: 4800, 4: 7300 }}
        ageGroup={1}
        labels={labels}
      />,
    );
    expect(screen.getByTestId('age-group-chip')).toHaveTextContent('18 év alatt');
    assertNoSvgNaN(container);

    i18nService.setLanguage('en');
    rerender(
      <DomainEvaluationChart
        domainScores={{ 1: 6400, 2: 5100, 3: 4800, 4: 7300 }}
        ageGroup={8}
        percentiles={{ 1: 82, 2: 61, 3: 44, 4: 91 }}
        labels={{
          1: 'Speed',
          2: 'Reasoning',
          3: 'Attention',
          4: 'Memory',
        }}
      />,
    );
    expect(screen.getByTestId('age-group-chip')).toHaveTextContent('75+ years');
    expect(screen.getByText('82%')).toBeInTheDocument();
    expect(screen.getByText('91%')).toBeInTheDocument();
    assertNoSvgNaN(container);

    rerender(
      <DomainEvaluationChart
        domainScores={{ 1: 0, 2: 0, 3: 0, 4: 0 }}
        ageGroup={4}
        labels={labels}
      />,
    );
    expect(screen.getByTestId('domain-evaluation-empty')).toBeInTheDocument();
  });

  it('LineChart handles 0-point, 1-point, flat-series, multi-point, and tooltip interaction', () => {
    const { rerender, container } = render(<LineChart points={[]} />);
    expect(screen.getByTestId('line-chart-empty')).toBeInTheDocument();

    rerender(<LineChart points={[{ label: 'T1', value: 420 }]} />);
    const singleSvg = screen.getByTestId('line-chart-svg');
    expect(singleSvg.querySelectorAll('circle')).toHaveLength(1);
    expect(singleSvg.querySelector('polyline')).toBeNull();
    assertNoSvgNaN(container);

    rerender(
      <LineChart
        points={[
          { label: 'A', value: 500 },
          { label: 'B', value: 500 },
        ]}
      />,
    );
    expect(screen.getByTestId('line-chart-svg').querySelector('polyline')).not.toBeNull();
    assertNoSvgNaN(container);

    // Negative flat series (-50 and -1) + 1-point negative (-25)
    for (const negSeries of [
      [
        { label: 'A', value: -50 },
        { label: 'B', value: -50 },
      ],
      [
        { label: 'A', value: -1 },
        { label: 'B', value: -1 },
      ],
      [{ label: 'Only', value: -25 }],
    ]) {
      rerender(<LineChart points={negSeries} />);
      const negSvg = screen.getByTestId('line-chart-svg');
      assertNoSvgNaN(container);

      const circles = Array.from(negSvg.querySelectorAll('circle'));
      expect(circles.length).toBe(negSeries.length);
      for (const circle of circles) {
        const cy = Number(circle.getAttribute('cy'));
        expect(Number.isFinite(cy)).toBe(true);
        expect(cy).toBeGreaterThanOrEqual(18);
        expect(cy).toBeLessThanOrEqual(160);
      }

      if (negSeries.length >= 2) {
        const polygon = negSvg.querySelector('polygon');
        const polyline = negSvg.querySelector('polyline');
        expect(polygon).not.toBeNull();
        expect(polyline).not.toBeNull();
        expect(polygon!.getAttribute('points')).not.toMatch(/NaN|Infinity/i);
        expect(polyline!.getAttribute('points')).not.toMatch(/NaN|Infinity/i);
      }
    }

    rerender(
      <LineChart
        points={[
          { label: 'H', value: 1200 },
          { label: 'K', value: 1450 },
          { label: 'Sze', value: 1620 },
          { label: 'Cs', value: 1580 },
          { label: 'P', value: 1900 },
          { label: 'Szo', value: 2100 },
        ]}
        valueFormatter={(n) => `${Math.round(n)} pt`}
      />,
    );
    const pointBtn = screen.getByRole('button', { name: 'Sze: 1620 pt' });
    fireEvent.keyDown(pointBtn, { key: 'Enter' });
    expect(screen.getByTestId('line-chart-tooltip')).toHaveTextContent(
      '1620 pt',
    );
    assertNoSvgNaN(container);
  });

  it('WeeklyCalendarView renders HU/EN 7-day strip, today aria-current, and clamps streak', () => {
    const { rerender, container } = render(
      <WeeklyCalendarView
        weekdayShorts={i18nService.getWeekdayShorts()}
        activeDays={[true, true, false, true, false, false, false]}
        todayIndex={3}
        streakDays={-4}
        streakLabel="napos sorozat"
      />,
    );
    expect(screen.getByTestId('weekly-streak-count')).toHaveTextContent('0');
    expect(screen.getByTestId('weekly-day-2')).toHaveTextContent('Sze');
    expect(screen.getByTestId('weekly-day-3')).toHaveAttribute(
      'aria-current',
      'date',
    );
    expect(screen.getByTestId('weekly-day-0')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(MOJIBAKE_REGEX.test(container.textContent ?? '')).toBe(false);

    i18nService.setLanguage('en');
    rerender(
      <WeeklyCalendarView
        weekdayShorts={i18nService.getWeekdayShorts()}
        activeDays={[true, true, true, true, true, false, false]}
        todayIndex={4}
        streakDays={5}
        streakLabel="day streak"
      />,
    );
    expect(screen.getByTestId('weekly-streak-count')).toHaveTextContent('5');
    expect(screen.getByTestId('weekly-day-2')).toHaveTextContent('W');
    expect(screen.getByTestId('weekly-day-4')).toHaveAttribute(
      'aria-current',
      'date',
    );

    // Missing or whitespace-only weekdayShorts fall back to localized shorts
    i18nService.setLanguage('hu');
    rerender(
      <WeeklyCalendarView
        weekdayShorts={['', '   ', 'Sze']}
        activeDays={[]}
        todayIndex={0}
        streakDays={1}
        streakLabel="nap"
      />,
    );
    expect(screen.getByTestId('weekly-day-0')).toHaveTextContent('H');
    expect(screen.getByTestId('weekly-day-1')).toHaveTextContent('K');
    expect(screen.getByTestId('weekly-day-2')).toHaveTextContent('Sze');
    expect(screen.getByTestId('weekly-day-3')).toHaveTextContent('Cs');
  });

  it('GradientSeekBar updates slider values, clamps bounds, and respects disabled', () => {
    const onChange = vi.fn<(v: number) => void>();
    const { rerender } = render(
      <GradientSeekBar
        min={1}
        max={20}
        value={50}
        onChange={onChange}
        label="Kezdő nehézség"
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Kezdő nehézség' });
    expect(slider).toHaveValue('20');
    expect(screen.getByTestId('gradient-seekbar-value')).toHaveTextContent('20');

    fireEvent.change(slider, { target: { value: '12' } });
    expect(onChange).toHaveBeenCalledWith(12);

    onChange.mockClear();
    rerender(
      <GradientSeekBar
        min={1}
        max={20}
        value={8}
        onChange={onChange}
        label="Kezdő nehézség"
        disabled
      />,
    );
    const disabledSlider = screen.getByRole('slider');
    expect(disabledSlider).toBeDisabled();
    fireEvent.change(disabledSlider, { target: { value: '15' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ScoreSpeedometer handles 0-goal, below-goal, and above-goal safely without NaN', () => {
    const { rerender, container } = render(
      <ScoreSpeedometer
        score={0}
        goal={0}
        scoreLabel="Pontszám"
        goalLabel="Cél"
      />,
    );
    assertNoSvgNaN(container);

    rerender(
      <ScoreSpeedometer
        score={1250}
        goal={2000}
        scoreLabel="Pontszám"
        goalLabel="Cél"
      />,
    );
    assertNoSvgNaN(container);

    rerender(
      <ScoreSpeedometer
        score={5200}
        goal={2000}
        scoreLabel="Pontszám"
        goalLabel="Cél"
      />,
    );
    expect(screen.getByText('Cél teljesítve!')).toBeInTheDocument();
    assertNoSvgNaN(container);
  });

  it('SessionProgressFooter renders 5-8 pills, progressbar, selection, and CTA', () => {
    const exercises: SessionProgressExerciseItem[] = [
      { groupId: 25, name: 'Kvantumugrás', completed: true, domainId: 1 },
      { groupId: 21, name: 'Útvonalkereső', completed: true, domainId: 4 },
      { groupId: 5, name: 'Rotátor', completed: false, domainId: 2 },
      { groupId: 23, name: 'Színőrület', completed: false, domainId: 3 },
      { groupId: 9, name: 'Számvillám', completed: false, domainId: 1 },
    ];
    const onAction = vi.fn();
    const onSelectExercise = vi.fn<(idx: number) => void>();

    render(
      <SessionProgressFooter
        completedCount={2}
        totalCount={5}
        exercises={exercises}
        ctaLabel="Folytatás"
        onAction={onAction}
        onSelectExercise={onSelectExercise}
      />,
    );

    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(screen.getByTestId('session-progress-count')).toHaveTextContent(
      '2 / 5',
    );

    fireEvent.click(screen.getByTestId('session-pill-2'));
    expect(onSelectExercise).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByTestId('session-footer-cta'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('Modal handles open/close, Escape key, backdrop dismiss, focus management, and ARIA dialog attributes', () => {
    const onClose = vi.fn();
    const triggerBtn = document.createElement('button');
    triggerBtn.textContent = 'Trigger';
    document.body.appendChild(triggerBtn);
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    const { rerender, unmount } = render(
      <Modal open={false} title="Adatok törlése" onClose={onClose}>
        <p>Tartalom</p>
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(
      <Modal
        open
        title="Adatok törlése"
        onClose={onClose}
        actions={<button type="button">OK</button>}
      >
        <p>Tartalom</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.contains(document.activeElement)).toBe(true);
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toBe(
      'Adatok törlése',
    );

    // Click inside dialog should not close
    fireEvent.click(screen.getByText('Tartalom'));
    expect(onClose).not.toHaveBeenCalled();

    // Backdrop click closes
    fireEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Escape closes
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Close button closes
    fireEvent.click(screen.getByTestId('modal-close-btn'));
    expect(onClose).toHaveBeenCalledTimes(3);

    // Closing restores focus and removes Escape listener
    rerender(
      <Modal open={false} title="Adatok törlése" onClose={onClose}>
        <p>Tartalom</p>
      </Modal>,
    );
    expect(document.activeElement).toBe(triggerBtn);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);

    // closeOnBackdrop={false} prevents backdrop dismissal, and unmount cleans up Escape listener
    rerender(
      <Modal
        open
        title="Adatok törlése"
        onClose={onClose}
        closeOnBackdrop={false}
      >
        <p>Tartalom</p>
      </Modal>,
    );
    fireEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(3);

    unmount();
    expect(document.activeElement).toBe(triggerBtn);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);

    triggerBtn.remove();
  });

  it('supports dark theme toggle across components cleanly without mojibake', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const { container } = render(
      <AppShell activeTab="training" onSelectTab={vi.fn()}>
        <BrainLevelBadge level={12} />
        <DomainChart
          scores={{ 1: 4500, 2: 6200, 3: 5100, 4: 7000 }}
          labels={{
            1: 'Sebesség',
            2: 'Következtetés',
            3: 'Figyelem',
            4: 'Memória',
          }}
        />
        <ScoreSpeedometer
          score={1800}
          goal={2000}
          scoreLabel="Pontszám"
          goalLabel="Cél"
        />
      </AppShell>,
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(MOJIBAKE_REGEX.test(container.textContent ?? '')).toBe(false);
    expect(container.textContent).not.toContain('NaN');
    assertNoSvgNaN(container);
  });
});
