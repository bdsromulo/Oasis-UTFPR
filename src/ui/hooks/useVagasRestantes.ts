// Relatório de vagas restantes do câmpus, para o histórico de vagas na inclusão.
// Lista vazia enquanto carrega, quando o câmpus não tem relatório ou se o
// download falhar. Nesses casos a matéria só não mostra histórico.
import { useEffect, useState } from "react";
import { carregarVagasRestantes, type VagasRestantesDoSemestre } from "../../domain/ofertas/vagasRestantes";

export function useVagasRestantes(campus: string | null, semestrePlanejado: string, ativo = true): VagasRestantesDoSemestre[] {
  const [relatorios, setRelatorios] = useState<VagasRestantesDoSemestre[]>([]);
  useEffect(() => {
    if (!ativo) return;
    let atual = true;
    setRelatorios([]);
    carregarVagasRestantes(campus, semestrePlanejado).then(
      (r) => atual && setRelatorios(r),
      () => undefined,
    );
    return () => {
      atual = false;
    };
  }, [campus, semestrePlanejado, ativo]);
  return relatorios;
}
