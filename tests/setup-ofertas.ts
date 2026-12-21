// As ofertas de turma e as matrizes chegam por chunk sob demanda no site
// (dadosCurso.ts). Os testes leem `curso.ofertas` e `curso.matriz` de forma
// síncrona, então tudo é carregado antes de cada arquivo de teste rodar.
import { carregarTodasMatrizes, carregarTodasOfertas } from "../src/domain/dadosCurso";

await Promise.all([carregarTodasMatrizes(), carregarTodasOfertas()]);
