// src/pages/analytics/IntelligencePage.tsx
import React, { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, AlertCircle, Newspaper } from 'lucide-react';
import { fetchLatestDailyIntelligence, type DailyIntelligence } from '../../db/queries/briefing';
import { fetchEnrichedPendingTickers, approveTicker, rejectTicker } from '../../db/queries/staging';
import { fetchUserSettings } from '../../db/queries/trading';
import { fetchWalletLedger } from '../../db/queries/wallet';
import { useSentinel } from '../../contexts/SentinelContext';
import { useToast } from '../../contexts/ToastContext';
import { Loader } from '../../ui/Loader';
import { Heading, Text, Prose, Tag } from '../../ui/Typography';
import { AssetTerminalModal } from '../../widgets/AssetTerminalModal';
import { Button } from '../../ui/Button';

export const IntelligencePage = () => {
  const { userProfile } = useSentinel();
  const { showToast } = useToast();

  const [intel, setIntel] = useState<DailyIntelligence | null>(null);
  const [spotlightData, setSpotlightData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Asset Terminal State
  const [analyzeTarget, setAnalyzeTarget] = useState<any | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [isStrict, setIsStrict] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!userProfile?.id) return;
      setIsLoading(true);

      const latestIntel = await fetchLatestDailyIntelligence();
      setIntel(latestIntel);

      // Haetaan lompakko ja asetukset mahdollista kauppaa varten
      const [ledger, settings] = await Promise.all([
        fetchWalletLedger(userProfile.id),
        fetchUserSettings(userProfile.id)
      ]);
      setWalletBalance((ledger ?? []).reduce((sum: number, t: any) => sum + (Number(t.amount_snt) || 0), 0) / 100);
      setIsStrict(Boolean(settings?.strict_wallet_mode));

      // Jos tekoäly on valinnut Spotlight-osakkeen, haemme sen datan Eteisestä!
      if (latestIntel?.spotlight_symbol) {
        const stagingTickers = await fetchEnrichedPendingTickers(userProfile.id);
        const match = (stagingTickers ?? []).find(t => t.symbol === latestIntel.spotlight_symbol);
        setSpotlightData(match ?? null);
      } else {
        setSpotlightData(null);
      }

      setIsLoading(false);
    };
    loadData();
  }, [userProfile?.id]);

  const handleAction = async (symbol: string, name: string, action: 'approve' | 'reject') => {
    if (!userProfile?.id) return;

    // Piilotetaan Spotlight-kortti lennosta
    if (spotlightData?.symbol === symbol) setSpotlightData(null);
    if (analyzeTarget?.symbol === symbol) setAnalyzeTarget(null);

    let error = null;
    if (action === 'approve') {
      const res = await approveTicker(userProfile.id, symbol);
      error = res.error;
      if (!error) showToast('PROMOTED', `${name} added to active portfolio.`, 'success');
    } else {
      const res = await rejectTicker(userProfile.id, symbol);
      error = res.error;
      if (!error) showToast('ARCHIVED', `${name} excluded from future screens.`, 'error');
    }

    if (error) {
      showToast('SYSTEM ERROR', `Failed to process ${symbol}.`, 'error');
    }
  };

  return (
    <div style={{ padding: '0 1.5rem', maxWidth: '1200px', margin: '0 auto', paddingBottom: '4rem' }}>

      <section style={{ marginBottom: '3.5rem', paddingTop: '2rem' }}>
        <Heading level={2} spacing="sm">Market Intelligence</Heading>
        <Prose rule>
          <Text as="p" variant="muted" weight="light">
            Morning quantitative briefing. Contains curated macro-catalysts, AI-driven educational insights, and the highest conviction asset isolated from the staging buffer.
          </Text>
        </Prose>
      </section>

      {isLoading ? (
        <Loader />
      ) : !intel ? (
        <div style={{ textAlign: 'center', padding: '4rem 0' }}>
          <Text as="p" variant="muted" weight="light">No intelligence briefing available for today.</Text>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '3rem' }}>

          {/* VASEN PALSTA: Uutiset ja Spotlight */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            <div style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem' }}>
              <Heading level={3} spacing="sm" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Newspaper size={20} /> Macro Curation
              </Heading>
              <Text as="p" variant="muted" size="sm" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Top {(intel.top_news_links ?? []).length} Catalysts • {new Date(intel.date).toLocaleDateString('fi-FI')}
              </Text>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {(intel.top_news_links ?? []).map((news, idx) => (
                <div key={idx} style={{ background: 'rgba(255,255,255,0.02)', padding: '1.5rem', borderRadius: 'var(--radius-sharp)', borderLeft: '2px solid var(--c-copper)' }}>
                  <a href={news.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '0.5rem' }}>
                    <Text variant="primary" weight="regular" style={{ lineHeight: 1.4 }}>{news.title}</Text>
                    <ArrowUpRight size={16} color="var(--c-text-muted)" style={{ flexShrink: 0 }} />
                  </a>
                  <Text as="p" variant="muted" size="sm" style={{ margin: 0 }}>{news.reason}</Text>
                </div>
              ))}
            </div>

          </div>

          {/* OIKEA PALSTA: Spotlight ja Akatemia */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>

            {/* SPOTLIGHT ASSET */}
            {spotlightData && (
              <div style={{ background: 'var(--c-card)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 'var(--radius-sharp)', padding: '2rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
                <Heading level={3} spacing="sm" style={{ color: 'var(--c-copper)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={20} /> AI Spotlight
                </Heading>
                <Text as="p" variant="muted" size="sm" style={{ marginBottom: '1.5rem' }}>
                  Highest conviction candidate from overnight staging.
                </Text>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div>
                    <Text variant="primary" size="lg" style={{ display: 'block' }}>{spotlightData.name}</Text>
                    <Text variant="muted" tabular>{spotlightData.symbol}</Text>
                  </div>
                  <Text variant="green" size="lg" tabular>€{(Number(spotlightData.price) || 0).toFixed(2)}</Text>
                </div>

                {spotlightData.meta?.ai_company_summary && (
                  <Text as="p" variant="muted" size="sm" style={{ marginBottom: '1.5rem' }}>
                    {spotlightData.meta.ai_company_summary}
                  </Text>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem', marginTop: '1rem' }}>
                  <Button variant="danger" onClick={() => handleAction(spotlightData.symbol, spotlightData.name, 'reject')}>Reject</Button>
                  <Button variant="primary" onClick={() => setAnalyzeTarget(spotlightData)}>Analyze</Button>
                </div>
              </div>
            )}

            {/* AKATEMIA (Daily Lesson) */}
            <div style={{ background: 'rgba(94, 139, 93, 0.05)', border: '1px solid rgba(94, 139, 93, 0.2)', padding: '2rem', borderRadius: 'var(--radius-sharp)' }}>
              <Heading level={3} spacing="sm" style={{ color: 'var(--c-green)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BookOpen size={20} /> Quant Academy
              </Heading>
              <Text variant="primary" style={{ display: 'block', fontSize: '1.2rem', marginBottom: '1rem' }}>
                {intel.lesson_concept}
              </Text>
              <Text as="p" variant="muted" size="sm" style={{ marginBottom: '1.5rem', lineHeight: 1.6 }}>
                {intel.lesson_brief}
              </Text>
              {intel.lesson_url && (
                <a href={intel.lesson_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--c-green)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Read Deep Dive <ArrowUpRight size={14} />
                </a>
              )}
            </div>

          </div>
        </div>
      )}

      {/* --- ASSET TERMINAL -MODAALI --- */}
      {analyzeTarget && userProfile?.id && (
        <AssetTerminalModal
          isOpen={!!analyzeTarget}
          onClose={() => setAnalyzeTarget(null)}
          userId={userProfile.id}
          tickerId={analyzeTarget.id}
          symbol={analyzeTarget.symbol}
          currentMarketPrice={Number(analyzeTarget.price) || 0}
          currentShares={0}
          currentAvgPrice={0}
          walletBalance={walletBalance}
          isStrict={isStrict}
          onTradeSuccess={() => handleAction(analyzeTarget.symbol, analyzeTarget.name, 'approve')}
          companySummary={analyzeTarget.meta?.ai_company_summary}
          themeMatch={analyzeTarget.meta?.ai_theme_match}
        />
      )}

    </div>
  );
};