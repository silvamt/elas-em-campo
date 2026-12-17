import assert from 'node:assert/strict';
import { lerJson } from './carregar-node.js';
import { criarRng } from '../js/aleatorio.js';
import { avaliarLado, criarLado, forcaEmCampo, ladoPorForca, simularPartida, substituirPorCansaco } from '../js/motor.js';
import { indexarDados } from '../js/dados.js';
import { bancoDoLado } from '../js/escalacao.js';

const config = lerJson('config/motor.json');
const regra = config.substituicoes;
const atleta = (id, posicaoCampo, forca = 80, idade) => ({ id, nome: id, posicaoCampo, forca, idade, propensao: 1 });
const lado = (jogadoras, banco = [], vagasVazias = []) => criarLado({ nome: 'Teste', jogadoras, banco, vagasVazias });

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
perto(forcaEmCampo(atleta('A', 'MEI', 80, 34), 'ofensivo', 70, regra), 70.584);
perto(forcaEmCampo(atleta('A', 'MEI'), 'equilibrado', 70, regra), 72);
perto(forcaEmCampo({ ...atleta('A', 'MEI'), entrouNoMinuto: 60 }, 'equilibrado', 90, regra), 80);
assert.ok(forcaEmCampo(atleta('Jovem', 'MEI', 80, 20), 'equilibrado', 70, regra) >
  forcaEmCampo(atleta('Veterana', 'MEI', 80, 34), 'equilibrado', 70, regra));

const l = lado([atleta('Goleira 1', 'GOL'), atleta('Zagueira 1', 'ZAG')], [
  atleta('Goleira 2', 'GOL'), atleta('Zagueira 2', 'ZAG')
]);
l.jogadoras[1].ativa = false; // expulsão
const avAntes = avaliarLado(l, config);
assert.equal(substituirPorCansaco(l, 0, 44, regra), null);
const e = substituirPorCansaco(l, 0, 45, regra);
assert.deepEqual([e.saiu, e.entrou, e.minuto], ['Goleira 1', 'Goleira 2', 45]);
assert.equal(l.jogadoras.filter((j) => j.ativa).length, 1);
assert.equal(l.jogadoras[2].entrouNoMinuto, 45);
assert.deepEqual(avaliarLado(l, config), avAntes); // a saída não vira uma segunda expulsão
assert.equal(substituirPorCansaco(l, 0, 80, regra), null); // não repõe a expulsa
assert.equal(substituirPorCansaco(lado([atleta('A', 'MEI')], [atleta('B', 'ATA')], ['ATA']), 0, 80, regra), null);
assert.equal(substituirPorCansaco(lado([atleta('A', 'MEI')], [atleta('B', 'MEI', 72)]), 0, 70, regra), null);

const empate = lado([atleta('Sem cartão', 'LAT'), atleta('Com cartão', 'ZAG')], [
  atleta('Lat. reserva', 'LAT', 79.4), atleta('Zag. reserva', 'ZAG', 79.2)
]);
empate.jogadoras[1].amarelos = 1;
assert.equal(substituirPorCansaco(empate, 0, 45, regra).saiu, 'Com cartão');
assert.equal(empate.jogadoras[1].amarelos, 1); // o cartão da substituída não é apagado

const dados = indexarDados(lerJson('data/atletas.json'), lerJson('data/selecoes.json'), config, lerJson('data/idades.json').por_id);
const ids = dados.atletas.slice(0, 4).map((a) => a.id);
const reservas = bancoDoLado(dados, ids, [{ atleta: ids[0] }], config, new Set([ids[1]]));
assert.ok(reservas.every((j) => ![ids[0], ids[1]].includes(j.id)));
assert.ok(reservas.every((j) => j.idade === dados.idades[j.id]));

const zagueiras = dados.atletas.filter((a) => a.posicao === 'ZAG').slice(0, 2).map((a) => a.id);
if (zagueiras.length === 2) {
  const todasZagueiras = bancoDoLado(dados, zagueiras, [], config, new Set(), false);
  assert.equal(todasZagueiras.length, 2);
  assert.equal(bancoDoLado(dados, zagueiras, [], config).length, 1);
}

const noLimite = lado([atleta('Titular limite', 'MEI', 47.2, 27)], [
  atleta('Reserva limite', 'MEI', 47.43, 27)
]);
assert.equal(substituirPorCansaco(noLimite, 0, 45, regra).entrou, 'Reserva limite');

const desempate = lado([atleta('Titular desempate', 'ZAG', 80, 27)], [
  atleta('Reserva forte', 'ZAG', 79.5, 27), atleta('Reserva com amarelo', 'ZAG', 79, 27)
]);
desempate.jogadoras[0].amarelos = 0;
desempate.banco[1].amarelos = 0;
desempate.banco[0].amarelos = 0;
desempate.jogadoras[0].amarelos = 1;
assert.equal(substituirPorCansaco(desempate, 0, 45, regra).entrou, 'Reserva forte');
const quieto = structuredClone(config);
quieto.faltas_e_cartoes.faltas_por_time_por_jogo = 0;
const lados = [ladoPorForca('Casa', 80), ladoPorForca('Fora', 80)];
const r = simularPartida(...lados, {}, quieto, criarRng(45));
assert.ok(r.acrescimos.primeiro_tempo_segundos >= 60, 'As duas substituições no intervalo devem acrescentar tempo.');
assert.ok(r.acrescimos.segundo_tempo_segundos >= 180, 'As seis substituições na segunda etapa devem acrescentar tempo.');
for (const [i, selecionado] of lados.entries()) {
  const eventos = r.eventos.filter((x) => x.tipo === 'substituicao' && x.lado === i);
  assert.deepEqual(eventos.map((x) => x.minuto), [45, 60, 70, 80]);
  assert.equal(new Set(eventos.map((x) => x.nomeEntrou)).size, 4);
  assert.equal(selecionado.jogadoras.filter((j) => j.ativa).length, 11);
  assert.equal(selecionado.banco.length, 1);
  assert.ok(eventos.every((x) => x.nomeSaiu.startsWith('Titular') && x.nomeEntrou.startsWith('Reserva')));
}
quieto.substituicoes.ativo = false;
assert.ok(!simularPartida(ladoPorForca('A', 80), ladoPorForca('B', 80), {}, quieto, criarRng(45)).eventos.some((x) => x.tipo === 'substituicao'));
console.log('OK: goleiras, disciplina, janela, banco, idade, expulsão e simetria.');
