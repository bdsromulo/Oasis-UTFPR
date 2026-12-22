import { dadosDoCurso } from "../domain/dadosCurso";
import { SEMESTRE_CORRENTE, SEMESTRE_PLANEJAMENTO } from "../domain/semestres";
import type { Preferencias } from "./telas/Configuracoes";

export const CHAVE_LAYOUT = "oasis.layout.v1";
export const CHAVE_PREFS = "oasis.preferencias.v1";
// Marca que a virada para o semestre de planejamento já foi aplicada às
// preferências guardadas. Sem ela, quem já usava o site continuaria abrindo no
// semestre que era o padrão quando entrou, com a matrícula já encerrada.
export const CHAVE_VIRADA = `oasis.virada.${SEMESTRE_PLANEJAMENTO}.v1`;

/**
 * Preferências com que o App abre. O padrão é o semestre de planejamento.
 *
 * Só lê, nunca grava (BUG-15). O App espera a matriz do curso com `use()`
 * (TASK-102), e o React descarta essa primeira montagem e inicia o estado de
 * novo. Se a marca da virada fosse gravada aqui, a segunda leitura acharia a
 * virada feita e deixaria o aluno no semestre antigo.
 */
export function lerPreferencias(memoria: Pick<Storage, "getItem">): Preferencias {
  const padrao: Preferencias = { tema: "sistema", layout: "oasis", semestreAtivo: SEMESTRE_PLANEJAMENTO };
  try {
    const salvo: Preferencias | null = JSON.parse(memoria.getItem(CHAVE_PREFS) ?? "null");
    if (!salvo) {
      return { ...padrao, layout: (memoria.getItem(CHAVE_LAYOUT) as Preferencias["layout"]) ?? "oasis" };
    }

    // Virada de semestre, uma vez só. Quem estava no semestre que era o padrão
    // antes da virada não o escolheu, foi colocado nele, então acompanha a
    // mudança. Quem escolheu um período mais antigo de propósito fica onde está,
    // e quem trocar depois disso também, porque a marca já terá sido gravada.
    const semEscolha = !salvo.semestreAtivo || salvo.semestreAtivo === SEMESTRE_CORRENTE;
    if (semEscolha && !memoria.getItem(CHAVE_VIRADA)) {
      return { ...salvo, semestreAtivo: SEMESTRE_PLANEJAMENTO };
    }
    return salvo;
  } catch {
    return padrao;
  }
}

/**
 * Falso quando o curso guardado saiu do catálogo, como os idiomas que apareciam na lista.
 * `dadosDoCurso` devolveria Sistemas de Informação, e a pessoa veria outro curso sem aviso.
 */
export function cursoSalvoExiste({ curso }: Preferencias): boolean {
  return !curso || dadosDoCurso(curso).id === curso;
}

/** Grava as preferências e a marca da virada juntas, com a tela já aberta. */
export function salvarPreferencias(memoria: Pick<Storage, "setItem">, preferencias: Preferencias) {
  memoria.setItem(CHAVE_PREFS, JSON.stringify(preferencias));
  memoria.setItem(CHAVE_VIRADA, "true");
}
