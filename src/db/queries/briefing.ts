// src/db/queries/briefing.ts
import { corbeClient } from '../corbeClient';

export interface TopNews {
  title: string;
  url: string;
  reason: string;
}

export interface DailyIntelligence {
  id: string;
  date: string;
  top_news_links: TopNews[];
  spotlight_symbol: string | null;
  lesson_concept: string;
  lesson_brief: string;
  lesson_url: string | null;
  created_at: string;
}

export async function fetchLatestDailyIntelligence(): Promise<DailyIntelligence | null> {
  const { data, error } = await corbeClient
    .from('daily_intelligence')
    .select('id, date, top_news_links, spotlight_symbol, lesson_concept, lesson_brief, lesson_url, created_at')
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('Virhe aamukatsauksen haussa:', error);
    return null;
  }

  if (!data) {
    return null;
  }

  const parsedNews = Array.isArray(data.top_news_links)
    ? data.top_news_links
    : typeof data.top_news_links === 'string'
      ? JSON.parse(data.top_news_links)
      : [];

  return {
    ...data,
    top_news_links: parsedNews,
  } as DailyIntelligence;
}