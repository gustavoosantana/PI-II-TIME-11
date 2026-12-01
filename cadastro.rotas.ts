//AUTOR: Eduardo Martins Colmati

import express, { Request, Response } from "express";
import { Router } from "express"
import { getConn } from "./db"
import { acessoDemanda, filtroProjetos, motivoNaoPodeCadastrar, projetoVinculado, ADMINISTRADOR } from "./permissoes"
export const rotas = Router()

type Tipo = "Tarefa" | "Defeito" | "Melhoria" | "Documentação";
type Prioridade = "Crítica" | "Alta" | "Média" | "Baixa";

interface Demanda {
    titulo: string,
    descricao: string,
    tipo: Tipo,
    prioridade: Prioridade,
    projeto: Projeto,
    data_criacao: Date | null;
    data_finalizacao: Date | null
}

interface Usuario {
    nome: string
};

interface Projeto {
    nome: string,
    responsavel: Usuario
};

// Confere na API externa BrasilAPI se a data (AAAA-MM-DD) e feriado nacional
// (item 2.2.5 do escopo). Devolve uma mensagem de erro se o prazo for feriado,
// ou null se estiver liberado. Se a API nao responder (ex.: sem internet na
// VPN da PUC), a checagem e ignorada e o prazo e aceito.
async function erroPrazoFeriado(data: string): Promise<string | null> {
    const ano = data.slice(0, 4);
    try {
        const resposta = await fetch(`https://brasilapi.com.br/api/feriados/v1/${ano}`, { signal: AbortSignal.timeout(5000) });
        if (!resposta.ok) {
            console.warn(`BrasilAPI respondeu ${resposta.status}: checagem de feriado ignorada para ${data}`);
            return null;
        }
        const feriados = await resposta.json() as { date: string, name: string }[];
        const feriado = feriados.find((f) => f.date === data);
        if (feriado) {
            return `O prazo de finalizacao nao pode ser um feriado nacional (${feriado.name}).`;
        }
        return null;
    } catch {
        // Sem acesso a API: ignora a checagem e aceita o prazo
        console.warn(`BrasilAPI indisponivel: checagem de feriado ignorada para ${data}`);
        return null;
    }
}

rotas.post("/demandas", async (req: Request, res: Response) => {
    const { titulo, descricao, tipo, prioridade, id_projeto, id_responsavel, data_finalizacao } = req.body;

    if (!titulo || !descricao || !tipo || !prioridade || !id_projeto) {
        return res.status(400).json({ mensagem: "Os campos titulo, descricao, tipo, prioridade e id_projeto sao obrigatorios" })
    }

    if (!["Tarefa", "Defeito", "Melhoria", "Documentação", "Documentacao"].includes(tipo)) {
        return res.status(400).json({ mensagem: "Valor invalido para tipo" })
    }
    if (!["Crítica", "Critica", "Alta", "Média", "Media", "Baixa"].includes(prioridade)) {
        return res.status(400).json({ mensagem: "Valor invalido para prioridade" })
    }

    let dataConvertida: Date | null = null;

    if (data_finalizacao) {
        dataConvertida = new Date(data_finalizacao);

        if (isNaN(dataConvertida.getTime())) {
            return res.status(400).json({ mensagem: "A data nao e valida" });
        }

        // Prazo em feriado nacional nao e aceito (consulta a API externa)
        const erroFeriado = await erroPrazoFeriado(String(data_finalizacao).slice(0, 10));
        if (erroFeriado) {
            return res.status(400).json({ mensagem: erroFeriado });
        }
    }

    let conn;
    try {
        conn = await getConn();

        // Confere no banco se o projeto existe
        const projeto = await conn.execute("SELECT * FROM projetos WHERE id = :id", { id: id_projeto });
        if (!projeto.rows || projeto.rows.length === 0) {
            return res.status(400).json({ mensagem: "O projeto informado nao existe" });
        }

        // Permissao por perfil (permissoes.ts)
        const semPermissao = await motivoNaoPodeCadastrar(conn, req.usuario!, Number(id_projeto));
        if (semPermissao) {
            return res.status(403).json({ mensagem: semPermissao });
        }

        if (id_responsavel !== undefined && id_responsavel !== null && id_responsavel !== "") {
            // Nao ha tabela de membros por projeto: qualquer usuario cadastrado pode ser responsavel
            const usuarioExiste = await conn.execute("SELECT id FROM usuarios WHERE id = :id", { id: Number(id_responsavel) });
            if (!usuarioExiste.rows || usuarioExiste.rows.length === 0) {
                return res.status(400).json({ mensagem: "O responsavel informado nao existe" });
            }
        }

        // Grava a demanda nova sempre com status Aberta e as datas de criacao e
        // atualizacao no horario de Brasilia.
        // A data vai como texto AAAA-MM-DD: um Date do JavaScript e meia-noite
        // em Londres, e no horario de Brasilia viraria o dia anterior
        await conn.execute(
            "INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao) VALUES (:titulo, :descricao, :tipo, :prioridade, 'Aberta', :id_projeto, :id_responsavel, TO_DATE(:prazo_finalizacao, 'YYYY-MM-DD'), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))",
            {
                titulo: titulo,
                descricao: descricao,
                tipo: tipo,
                prioridade: prioridade,
                id_projeto: id_projeto,
                id_responsavel: id_responsavel || null, // sem responsavel: grava vazio (NULL)
                prazo_finalizacao: dataConvertida ? String(data_finalizacao).slice(0, 10) : null
            },
            { autoCommit: true }
        );
        return res.status(201).json({ mensagem: "Demanda cadastrada!" });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({ mensagem: "Erro na consulta!" });
    } finally {
        if (conn) await conn.close();
    }
});

rotas.put("/demandas/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    // O status nao muda por aqui: so pelos botoes da tela de Detalhes, que seguem
    // o ciclo de vida e as permissoes de cada perfil
    const { titulo, descricao, tipo, prioridade, id_projeto, id_responsavel, data_finalizacao } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ mensagem: "ID da demanda invalido" });
    }

    if (!titulo || !descricao || !tipo || !prioridade || !id_projeto) {
        return res.status(400).json({ mensagem: "Os campos titulo, descricao, tipo, prioridade e id_projeto sao obrigatorios" });
    }

    if (!["Tarefa", "Defeito", "Melhoria", "Documentação", "Documentacao"].includes(tipo)) {
        return res.status(400).json({ mensagem: "Valor invalido para tipo" });
    }
    if (!["Crítica", "Critica", "Alta", "Média", "Media", "Baixa"].includes(prioridade)) {
        return res.status(400).json({ mensagem: "Valor invalido para prioridade" });
    }

    let dataConvertida: Date | null = null;

    if (data_finalizacao) {
        dataConvertida = new Date(data_finalizacao);

        if (isNaN(dataConvertida.getTime())) {
            return res.status(400).json({ mensagem: "A data nao e valida" });
        }

        // Prazo em feriado nacional nao e aceito (consulta a API externa)
        const erroFeriado = await erroPrazoFeriado(String(data_finalizacao).slice(0, 10));
        if (erroFeriado) {
            return res.status(400).json({ mensagem: erroFeriado });
        }
    }

    let conn;
    try {
        conn = await getConn();

        // Permissao por perfil (permissoes.ts)
        // Editar, atribuir responsavel e mudar prioridade: Administrador ou
        // Lider vinculado ao projeto. Membro da Equipe nao edita.
        const usuario = req.usuario!;
        const acesso = await acessoDemanda(conn, usuario, id);
        if (!acesso) {
            return res.status(404).json({ mensagem: "Demanda nao encontrada" });
        }
        if (!acesso.podeEditar) {
            return res.status(403).json({ mensagem: "Somente o Administrador ou o Lider do projeto pode editar esta demanda." });
        }

        const projeto = await conn.execute("SELECT id, id_responsavel FROM projetos WHERE id = :id", { id: id_projeto });
        if (!projeto.rows || projeto.rows.length === 0) {
            return res.status(400).json({ mensagem: "O projeto informado nao existe" });
        }

        // O Lider so pode mover a demanda para outro projeto ao qual esteja vinculado
        if (usuario.perfil !== ADMINISTRADOR && !(await projetoVinculado(conn, usuario, Number(id_projeto)))) {
            return res.status(403).json({ mensagem: "Voce so pode usar projetos aos quais esta vinculado." });
        }

        // Responsavel e opcional: so valida o vinculo quando ele for informado (mesma regra do POST)
        const responsavelInformado = id_responsavel !== undefined && id_responsavel !== null && id_responsavel !== "";
        if (responsavelInformado) {
            // Nao ha tabela de membros por projeto: qualquer usuario cadastrado pode ser responsavel
            const usuarioExiste = await conn.execute("SELECT id FROM usuarios WHERE id = :id", { id: Number(id_responsavel) });
            if (!usuarioExiste.rows || usuarioExiste.rows.length === 0) {
                return res.status(400).json({ mensagem: "O responsavel informado nao existe" });
            }
        }

        // Prioridade, responsavel e prazo como aparecem para o usuario. E lido antes
        // e depois da edicao para registrar no historico o que mudou (item 2.2.7)
        const SQL_CAMPOS_HISTORICO = `SELECT d.prioridade AS "prioridade",
                NVL(u.nome, 'Sem responsável') AS "responsavel",
                NVL(TO_CHAR(d.prazo_finalizacao, 'DD/MM/YYYY'), 'Sem prazo') AS "prazo"
            FROM demandas d LEFT JOIN usuarios u ON u.id = d.id_responsavel
            WHERE d.id = :id`;
        const antes = (await conn.execute(SQL_CAMPOS_HISTORICO, { id })).rows?.[0] as any;

        // Sem autoCommit: a edicao e o historico sao gravados juntos no commit abaixo
        const result = await conn.execute(
            "UPDATE demandas SET titulo = :titulo, descricao = :descricao, tipo = :tipo, prioridade = :prioridade, id_projeto = :id_projeto, id_responsavel = :id_responsavel, prazo_finalizacao = COALESCE(TO_DATE(:prazo_finalizacao, 'YYYY-MM-DD'), prazo_finalizacao), data_atualizacao = CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) WHERE id = :id",
            {
                id,
                titulo,
                descricao,
                tipo,
                prioridade,
                id_projeto,
                id_responsavel: responsavelInformado ? id_responsavel : null,
                // texto AAAA-MM-DD para o prazo nao voltar um dia no horario de Brasilia
                prazo_finalizacao: dataConvertida ? String(data_finalizacao).slice(0, 10) : null
            }
        );

        if (result.rowsAffected === 0) {
            return res.status(404).json({ mensagem: "Demanda nao encontrada" });
        }

        // Registra no historico cada campo que mudou, com quem fez a alteracao
        const depois = (await conn.execute(SQL_CAMPOS_HISTORICO, { id })).rows?.[0] as any;
        const camposHistorico = [
            ["prioridade", "Prioridade alterada"],
            ["responsavel", "Responsável alterado"],
            ["prazo", "Prazo de finalização alterado"]
        ];
        for (const [campo, texto] of camposHistorico) {
            if (antes[campo] !== depois[campo]) {
                await conn.execute(
                    "INSERT INTO historico (id_demanda, id_usuario, descricao, data_registro) VALUES (:id, :usuario, :descricao, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))",
                    { id, usuario: usuario.id, descricao: `${texto} de ${antes[campo]} para ${depois[campo]}` }
                );
            }
        }
        await conn.commit();

        return res.status(200).json({ mensagem: "Demanda atualizada!" });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({ mensagem: "Erro na consulta!" });
    } finally {
        if (conn) await conn.close();
    }
});


// Administrador ve todos os projetos; Lider e Membro, so os vinculados a eles
rotas.get("/projetos", async (req: Request, res: Response) => {
    const filtro = filtroProjetos(req.usuario!);
    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(`SELECT p.id AS "id", p.nome AS "nome", p.descricao AS "descricao", p.data_inicio AS "data_inicio", p.data_fim AS "data_fim", p.situacao AS "situacao" FROM projetos p WHERE ${filtro.sql} ORDER BY p.id`, filtro.binds);
        return res.status(200).json(result.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro na consulta!"});
    } finally {
        if (conn) await conn.close();
    }
});
