// Autor do arquivo: Gabriel Lopes Londe Rodrigues
// Rotas da tela de Detalhes da Demanda

// Router cria um grupo de rotas; Request e Response sao os tipos do pedido e da resposta
import { Router, Request, Response } from "express"
// getConn pega uma conexao com o Oracle (db.ts)
import { getConn } from "./db"
import { acessoDemanda, statusOficial, Usuario } from "./permissoes"

// Um Router agrupa rotas. Ele fica neste arquivo separado para as minhas
// rotas nao precisarem ser escritas dentro do app.ts, que e da equipe.
export const rotas = Router()

// Busca a demanda completa no banco: dados, comentarios, historico e o que
// o usuario logado pode fazer nela (permissoes.ts).
// Devolve null se o numero nao existir.
async function buscarDemanda(conn: any, id: number, usuario: Usuario) {
    const acesso = await acessoDemanda(conn, usuario, id)
    if (!acesso) {
        return null
    }

    // Dados da demanda. Os JOIN trazem o nome do projeto e do responsavel
    // no lugar dos numeros (id) guardados na tabela demandas.
    const dados = await conn.execute(
        `SELECT d.id AS "id",
                d.titulo AS "titulo",
                d.descricao AS "descricao",
                d.tipo AS "tipo",
                d.prioridade AS "prioridade",
                d.status AS "status",
                p.nome AS "projeto",
                u.nome AS "responsavel",
                d.id_responsavel AS "id_responsavel",
                TO_CHAR(d.data_criacao, 'DD/MM/YYYY "as" HH24:MI') AS "criacao",
                TO_CHAR(d.prazo_finalizacao, 'YYYY-MM-DD') AS "prazo"
         FROM demandas d
         JOIN projetos p ON p.id = d.id_projeto
         LEFT JOIN usuarios u ON u.id = d.id_responsavel
         WHERE d.id = :id`,
        { id } // :id e um bind: o valor vai separado do SQL, sem risco de injecao
    )

    // A consulta devolve uma lista; a demanda e a primeira (e unica) linha
    const demanda = dados.rows?.[0]

    // Comentarios da demanda, na ordem em que foram escritos, com o nome do autor
    const comentarios = await conn.execute(
        `SELECT NVL(u.nome, 'Sem autor') AS "autor",
                TO_CHAR(c.data_registro, 'DD/MM/YYYY "as" HH24:MI') AS "data",
                c.texto AS "texto"
         FROM comentarios c
         LEFT JOIN usuarios u ON u.id = c.id_usuario
         WHERE c.id_demanda = :id
         ORDER BY c.id`,
        { id }
    )

    // O historico vem do mais novo para o mais antigo. A criacao da
    // demanda entra no fim, como primeiro acontecimento.
    const historico = await conn.execute(
        `SELECT h.descricao AS "texto",
                NVL(u.nome, 'Sem autor') AS "autor",
                TO_CHAR(h.data_registro, 'DD/MM/YYYY "as" HH24:MI') AS "data"
         FROM historico h
         LEFT JOIN usuarios u ON u.id = h.id_usuario
         WHERE h.id_demanda = :id
         ORDER BY h.id DESC`,
        { id }
    )

    // Campos vazios no banco chegam como null; a tela trabalha com texto vazio
    demanda.responsavel = demanda.responsavel ?? ""
    demanda.prazo = demanda.prazo ?? ""
    // Junta comentarios e historico dentro do objeto da demanda
    demanda.comentarios = comentarios.rows ?? []
    demanda.historico = [
        ...(historico.rows ?? []), // as alteracoes registradas
        { texto: "Demanda cadastrada no sistema", autor: "Sistema", data: demanda.criacao } // e a criacao no fim
    ]

    return {
        demanda,
        podeVer: acesso.podeVer,
        podeEditar: acesso.podeEditar,  // mostra o botao Editar
        proximos: acesso.proximos,      // botoes de status que este usuario pode usar
        motivo: acesso.motivo
    }
}

// Le o numero da URL. Devolve null se nao for um numero valido.
function lerId(req: Request) {
    const id = Number(req.params.id) // "/api/demanda/3" -> 3
    return Number.isInteger(id) && id > 0 ? id : null // aceita so inteiro positivo
}

/* ---------------------------------------------------------------------
   LIGACAO ENTRE A LISTAGEM E ESTA TELA

   Versoes antigas da listagem apontavam para produtodetalhes.html, um
   arquivo que nunca existiu. O endereco continua atendido aqui e manda
   para a tela de Detalhes.
   --------------------------------------------------------------------- */
rotas.get("/produtodetalhes.html", (req: Request, res: Response) => {
    res.redirect("/detalhes.demanda.html") // manda o navegador para a tela certa
})

// Envia uma demanda para a tela de Detalhes
rotas.get("/api/demanda/:id", async (req: Request, res: Response) => {
    const id = lerId(req)
    // Numero invalido na URL: 400 (pedido mal feito)
    if (id === null) {
        return res.status(400).json({ erro: "Numero de demanda invalido." })
    }

    let conn // a conexao fica fora do try para o finally conseguir fechar
    try {
        conn = await getConn() // pega uma conexao do pool
        const resultado = await buscarDemanda(conn, id, req.usuario!)

        // Numero que nao existe no banco: 404 (nao encontrado)
        if (!resultado) {
            return res.status(404).json({ erro: "Demanda nao encontrada." })
        }
        if (!resultado.podeVer) {
            return res.status(403).json({ erro: "Voce nao tem acesso a esta demanda." })
        }

        res.json(resultado)
    } catch (erro) {
        // Qualquer falha do banco: registra no terminal e responde 500
        console.error(erro)
        res.status(500).json({ erro: "Erro ao buscar a demanda no banco de dados." })
    } finally {
        if (conn) await conn.close() // devolve a conexao ao pool, com ou sem erro
    }
})

// Registra um comentario (todos os perfis, nas demandas que podem ver)
rotas.post("/api/demanda/:id/comentarios", async (req: Request, res: Response) => {
    const id = lerId(req)
    const texto = String(req.body.texto ?? "").trim() // texto enviado pela tela, sem espacos nas pontas

    if (id === null) {
        return res.status(400).json({ erro: "Numero de demanda invalido." })
    }

    // Comentario vazio nao e gravado (a tela tambem confere, mas o servidor nao confia nela)
    if (texto === "") {
        return res.status(400).json({ erro: "Escreva o comentario antes de enviar." })
    }

    // Limite da coluna texto no banco (VARCHAR2(500))
    if (texto.length > 500) {
        return res.status(400).json({ erro: "O comentario pode ter no maximo 500 caracteres." })
    }

    let conn
    try {
        conn = await getConn()

        const atual = await buscarDemanda(conn, id, req.usuario!)
        if (!atual) {
            return res.status(404).json({ erro: "Demanda nao encontrada." })
        }
        if (!atual.podeVer) {
            return res.status(403).json({ erro: "Voce nao tem acesso a esta demanda." })
        }

        // Grava o comentario com a data e hora de Brasilia
        await conn.execute(
            "INSERT INTO comentarios (id_demanda, id_usuario, texto, data_registro) VALUES (:id, :usuario, :texto, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))",
            { id, usuario: req.usuario!.id, texto },
            { autoCommit: true } // grava na hora, sem precisar de commit separado
        )

        res.json(await buscarDemanda(conn, id, req.usuario!))
    } catch (erro) {
        console.error(erro)
        res.status(500).json({ erro: "Erro ao salvar o comentario." })
    } finally {
        if (conn) await conn.close()
    }
})

// Muda o status da demanda e registra a mudanca no historico.
// Cada perfil so pode fazer as transicoes permitidas a ele (permissoes.ts).
rotas.patch("/api/demanda/:id/status", async (req: Request, res: Response) => {
    const id = lerId(req)
    const novo = statusOficial(req.body.status ?? "") // escreve o status como no banco (com acento)

    if (id === null) {
        return res.status(400).json({ erro: "Numero de demanda invalido." })
    }

    let conn
    try {
        conn = await getConn()
        const atual = await buscarDemanda(conn, id, req.usuario!)

        // Demanda inexistente: 404
        if (!atual) {
            return res.status(404).json({ erro: "Demanda nao encontrada." })
        }
        if (!atual.podeVer) {
            return res.status(403).json({ erro: "Voce nao tem acesso a esta demanda." })
        }

        // A tela ja mostra so os botoes permitidos, mas a conferencia e feita
        // aqui tambem: quem chamar a rota por fora do navegador fica barrado
        if (!atual.proximos.includes(novo)) {
            return res.status(403).json({ erro: "Voce nao pode passar esta demanda para " + (req.body.status ?? "") + "." })
        }

        // 1) troca o status e a data de atualizacao da demanda
        await conn.execute(
            "UPDATE demandas SET status = :novo, data_atualizacao = CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) WHERE id = :id",
            { novo, id }
        )
        // 2) registra no historico de onde para onde o status foi
        await conn.execute(
            "INSERT INTO historico (id_demanda, id_usuario, descricao, data_registro) VALUES (:id, :usuario, 'Status alterado de ' || :anterior || ' para ' || :novo, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))",
            { id, usuario: req.usuario!.id, anterior: statusOficial(atual.demanda.status), novo }
        )
        // 3) grava as duas coisas juntas: ou entram as duas, ou nenhuma
        await conn.commit()

        res.json(await buscarDemanda(conn, id, req.usuario!))
    } catch (erro) {
        console.error(erro)
        if (conn) await conn.rollback() // deu erro no meio: desfaz o que ja tinha sido feito
        res.status(500).json({ erro: "Erro ao mudar o status." })
    } finally {
        if (conn) await conn.close()
    }
})
