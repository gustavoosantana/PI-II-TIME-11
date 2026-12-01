// Autor do arquivo: Gabriel Lopes Londe Rodrigues
// Regras de permissao por perfil (itens 2.1.1, 2.1.2 e 2.1.3 do escopo).
//
// Administrador:    ve tudo, cria, edita, atribui responsavel, muda
//                   prioridade, faz todas as transicoes de status e cancela.
// Lider de Projeto: o mesmo, mas so nos projetos aos quais esta vinculado.
// Membro da Equipe: ve os projetos vinculados e as demandas atribuidas a ele,
//                   comenta e so muda o status das demandas atribuidas a ele
//                   de Aberta para Em andamento e de Em andamento para Em revisao.
//
// O usuario sempre vem da sessao do login (req.usuario), nunca da tela.

export const ADMINISTRADOR = "Administrador"
export const LIDER = "Líder de Projeto"
export const MEMBRO = "Membro da Equipe"

export interface Usuario {
    id: number
    nome: string
    email: string
    perfil: string
}

// Condicao SQL: o projeto "p" esta vinculado ao usuario :usuario.
// Vinculado = lidera o projeto ou esta na tabela projeto_usuarios.
export const SQL_VINCULADO =
    `(p.id_responsavel = :usuario OR EXISTS (SELECT 1 FROM projeto_usuarios pu WHERE pu.id_projeto = p.id AND pu.id_usuario = :usuario))`

// Condicao SQL das demandas "d" (do projeto "p") que o usuario pode ver
export function filtroDemandas(usuario: Usuario): { sql: string, binds: any } {
    if (usuario.perfil === ADMINISTRADOR) {
        return { sql: "1 = 1", binds: {} }
    }
    if (usuario.perfil === LIDER) {
        return { sql: SQL_VINCULADO, binds: { usuario: usuario.id } }
    }
    // Membro: projetos vinculados e demandas atribuidas a ele
    return { sql: `(${SQL_VINCULADO} OR d.id_responsavel = :usuario)`, binds: { usuario: usuario.id } }
}

// Condicao SQL dos projetos "p" que o usuario pode ver
export function filtroProjetos(usuario: Usuario): { sql: string, binds: any } {
    if (usuario.perfil === ADMINISTRADOR) {
        return { sql: "1 = 1", binds: {} }
    }
    return { sql: SQL_VINCULADO, binds: { usuario: usuario.id } }
}

// O usuario esta vinculado a este projeto?
export async function projetoVinculado(conn: any, usuario: Usuario, idProjeto: number) {
    const r = await conn.execute(
        `SELECT COUNT(*) AS "n" FROM projetos p WHERE p.id = :projeto AND ${SQL_VINCULADO}`,
        { projeto: idProjeto, usuario: usuario.id }
    )
    return Number(r.rows?.[0]?.n ?? 0) > 0
}

/* ---------------------------------------------------------------------
   STATUS (ciclo de vida do item 2.2.4)
   --------------------------------------------------------------------- */
const TODOS_STATUS = ["Aberta", "Em andamento", "Em revisão", "Concluída", "Cancelada"]

// Para onde cada status pode ir
const FLUXO: { [status: string]: string[] } = {
    "Aberta": ["Em andamento", "Cancelada"],
    "Em andamento": ["Em revisão", "Cancelada"],
    "Em revisão": ["Concluída", "Em andamento", "Cancelada"],
    "Concluída": [],
    "Cancelada": []
}

// Tira os acentos, para comparar "Em revisao" com "Em revisão"
function semAcento(texto: string) {
    return String(texto).normalize("NFD").replace(/[̀-ͯ]/g, "")
}

// Devolve o status escrito como no banco (com acento). "" se nao existir.
export function statusOficial(texto: string) {
    return TODOS_STATUS.find((s) => semAcento(s) === semAcento(texto)) ?? ""
}

/* ---------------------------------------------------------------------
   O QUE O USUARIO PODE FAZER EM UMA DEMANDA
   --------------------------------------------------------------------- */
export interface Acesso {
    podeVer: boolean
    podeEditar: boolean      // editar, atribuir responsavel e mudar prioridade
    proximos: string[]       // status para os quais ele pode mover a demanda
    motivo: string | null    // por que nao pode alterar (para mostrar na tela)
}

// Devolve null se a demanda nao existir
export async function acessoDemanda(conn: any, usuario: Usuario, idDemanda: number): Promise<Acesso | null> {
    // Le o status, o responsavel e se o usuario esta vinculado ao projeto da demanda
    const r = await conn.execute(
        `SELECT d.status AS "status", d.id_responsavel AS "responsavel",
                CASE WHEN ${SQL_VINCULADO} THEN 1 ELSE 0 END AS "vinculado"
         FROM demandas d JOIN projetos p ON p.id = d.id_projeto
         WHERE d.id = :id`,
        { id: idDemanda, usuario: usuario.id }
    )
    const demanda = r.rows?.[0] // primeira (e unica) linha da consulta
    // Demanda inexistente: quem chamou responde 404
    if (!demanda) {
        return null
    }

    const admin = usuario.perfil === ADMINISTRADOR
    const vinculado = Number(demanda.vinculado) === 1
    const responsavel = demanda.responsavel === usuario.id
    const membro = usuario.perfil === MEMBRO

    const podeVer = admin || vinculado || (membro && responsavel)
    const podeEditar = admin || (usuario.perfil === LIDER && vinculado)

    const status = statusOficial(demanda.status)
    let proximos = FLUXO[status] ?? []

    if (!podeVer) {
        return { podeVer, podeEditar: false, proximos: [], motivo: "Voce nao tem acesso a esta demanda." }
    }

    if (!podeEditar) {
        // Membro: so as demandas atribuidas a ele, e so duas transicoes
        proximos = membro && responsavel
            ? proximos.filter((s) =>
                (status === "Aberta" && s === "Em andamento") ||
                (status === "Em andamento" && s === "Em revisão"))
            : []
    }

    let motivo: string | null = null
    if (!podeEditar && proximos.length === 0 && (FLUXO[status] ?? []).length > 0) {
        motivo = membro && responsavel
            ? "O Membro da Equipe so muda o status de Aberta para Em andamento e de Em andamento para Em revisao."
            : "Voce so altera o status das demandas atribuidas a voce."
    }

    return { podeVer, podeEditar, proximos, motivo }
}

// Pode cadastrar demanda neste projeto? Devolve null se pode, ou o motivo.
export async function motivoNaoPodeCadastrar(conn: any, usuario: Usuario, idProjeto: number) {
    if (usuario.perfil === ADMINISTRADOR) {
        return null
    }
    // Membro da Equipe nunca cadastra
    if (usuario.perfil !== LIDER) {
        return "Somente Administrador ou Lider de Projeto cadastra demandas."
    }
    if (!(await projetoVinculado(conn, usuario, idProjeto))) {
        return "Voce so pode cadastrar demandas nos projetos aos quais esta vinculado."
    }
    return null // Lider vinculado ao projeto: pode cadastrar
}
