import { isMissingTable } from './debit-orders';
import { supabase } from './supabase';

export type DealPlacement = 'food' | 'shopping' | 'money' | 'data';
export type Deal = { id: string; partner: string; title: string; body: string | null; url: string | null };

/**
 * Active deals for one place in the app. Deals are optional extras: when the table is missing,
 * empty or fails to load, the slot shows nothing. The error is returned for logging, not shown as a toast.
 */
export async function loadDeals(placement: DealPlacement, limit = 1): Promise<{ deals: Deal[]; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { deals: [], error: null };
  const { data, error } = await supabase
    .from('deals')
    .select('id, partner, title, body, url')
    .eq('placement', placement)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { deals: [], error: isMissingTable(error) ? null : error.message };
  return { deals: (data as Deal[]) || [], error: null };
}
