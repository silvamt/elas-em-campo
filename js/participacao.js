// Prorrogações por seleção, pelos resultados completos da RSSSF.
// 2011: https://www.rsssf.org/tablesw/wwc2011f.html
// 2015: https://www.rsssf.org/tablesw/wwc2015f.html
// 2019: https://www.rsssf.org/tablesw/wwc2019f.html
// 2023: https://www.rsssf.org/tablesw/wwc2023f.html
const PRORROGACOES = {
  2011: { ENG: 1, FRA: 1, GER: 1, JPN: 2, BRA: 1, USA: 2 },
  2015: { GER: 2, FRA: 1, ENG: 1 },
  2019: { NOR: 1, AUS: 1, FRA: 1, BRA: 1, NED: 1, SWE: 1 },
  2023: { SWE: 1, USA: 1, ENG: 1, NGA: 1, ESP: 1, NED: 1, AUS: 1, FRA: 1 }
};

/** Minutos regulamentares da seleção, incluindo prorrogações.
 * Não estima minutos faltantes nem modifica a força interna das atletas.
 */
export function minutosDaSelecao(atleta, elenco) {
  const extras = PRORROGACOES[atleta.edicao];
  if (!extras || !Number.isInteger(elenco?.jogos) || elenco.jogos <= 0 ||
      !Number.isFinite(atleta.minutos) || atleta.minutos < 0) return null;
  const total = 90 * elenco.jogos + 30 * (extras[atleta.selecao] ?? 0);
  return atleta.minutos <= total ? total : null;
}
