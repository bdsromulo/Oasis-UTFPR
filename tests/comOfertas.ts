// Importe primeiro no teste que lê `curso.ofertas` (TASK-104). Carrega as ofertas
// de todos os cursos com matriz antes do teste rodar. Ver tests/setup-ofertas.ts.
import { carregarTodasOfertas } from "../src/domain/dadosCurso";

await carregarTodasOfertas();
