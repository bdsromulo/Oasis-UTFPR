// As matrizes chegam por chunk sob demanda no site (dadosCurso.ts, TASK-102). Os
// testes leem `curso.matriz` de forma síncrona, então elas são carregadas antes de
// cada arquivo de teste. São leves.
//
// As ofertas de turma ficam de fora (TASK-104). Elas pesam e só 17 arquivos as
// usam. O teste que lê `curso.ofertas` importa "./comOfertas" antes de tudo. Sem
// isso as ofertas chegam vazias e o teste falha logo.
import { carregarTodasMatrizes } from "../src/domain/dadosCurso";

await carregarTodasMatrizes();
