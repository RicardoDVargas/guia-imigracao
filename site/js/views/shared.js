// Partes reaproveitadas entre as páginas.
import { toBRL, monthsToBuy, homeYears } from '../calc.js';

export const CRITERIA = [
  ['poder_compra', 'Poder de compra'],
  ['seguranca', 'Segurança'],
  ['emprego_perfil', 'Emprego para quem está começando'],
  ['facilidade_visto', 'Facilidade do visto'],
  ['tempo_cidadania', 'Rapidez até a cidadania'],
  ['custo_entrada', 'Custo para entrar (barato = nota alta)'],
  ['qualidade_vida', 'Qualidade de vida'],
  ['familia', 'Família (saúde, licenças, escola)'],
  ['clima', 'Clima ameno'],
];
export const DEFAULT_WEIGHTS = { poder_compra: 3, seguranca: 3, emprego_perfil: 2, facilidade_visto: 2, tempo_cidadania: 2, custo_entrada: 2, qualidade_vida: 1, familia: 1, clima: 0 };

const n = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export function roleNet(r) {
  if (!r) return null;
  if (n(r.net_month)) return r.net_month;
  return null;
}
export function powerFor(country, sc, fx) {
  const pp = country.purchasing_power || {};
  const m = pp.mortgage || {};
  return {
    carNew: monthsToBuy(pp.car_new?.price, sc.surplus),
    carUsed: monthsToBuy(pp.car_used?.price, sc.surplus),
    home: homeYears({ price: pp.home?.price, downPct: m.down_payment_pct, ratePct: m.rate_pct, years: m.max_years, monthlySurplus: sc.surplus, payAllSurplus: true }),
    trips: (pp.travel || []).map(t => {
      // a viagem pode estar em outra moeda (ex.: visita ao Brasil em R$): compara tudo em R$
      const cost = !t.currency || t.currency === sc.currency ? t.cost : (fx ? (toBRL(t.cost, t.currency, fx) ?? NaN) / (toBRL(1, sc.currency, fx) ?? NaN) : NaN);
      return { ...t, perMonth: sc.surplus > 0 && cost > 0 ? Math.round((sc.surplus / cost) * 10) / 10 : null };
    }),
  };
}

export function brlOf(v, cur, fx) { return toBRL(v, cur, fx); }

export function scoreColor(v) { return v >= 7 ? 'alta' : v >= 4.5 ? 'media' : 'baixa'; }
export const FIT = { alta: 'Encaixe alto', media: 'Encaixe médio', baixa: 'Encaixe baixo' };
export const TYPE_LABEL = { study: 'Estudo', work: 'Trabalho', jobseek: 'Procura de emprego', cplp: 'CPLP', family: 'Família', lottery: 'Loteria', digital: 'Nômade digital', other: 'Outro' };
