//AUTOR: Eduardo Martins Colmati e Gustavo de Oliveira
// Login do sistema (item 2.1 do escopo).
// Ao entrar, o servidor cria uma sessao e guarda o numero dela em um cookie.
// Toda rota protegida le o usuario por esse cookie: a tela nao informa quem e.
import { Request, Response, Router, NextFunction } from 'express'
import { randomUUID } from 'crypto'
import { getConn } from './db'
import { ADMINISTRADOR, LIDER, SQL_VINCULADO, Usuario } from './permissoes'

// Coloca req.usuario nas rotas que exigem login
declare global {
    namespace Express {
        interface Request {
            usuario?: Usuario
        }
    }
}

const loginRotas = Router()

// Sessoes abertas: numero da sessao -> id do usuario.
// Ficam na memoria: ao reiniciar o servidor, todos entram de novo.
const sessoes = new Map<string, number>()

// Le o numero da sessao no cookie "sessao"
function lerSessao(req: Request): string | null {
    const cookies = (req.headers.cookie ?? '').split(';')
    for (const cookie of cookies) {
        const [nome, valor] = cookie.trim().split('=')
        if (nome === 'sessao' && valor) {
            return valor
        }
    }
    return null
}

// Exige login: sem sessao valida responde 401. Com sessao, coloca o usuario
// (lido do banco, com o perfil atual) em req.usuario.
export async function exigirLogin(req: Request, res: Response, next: NextFunction) {
    const sessao = lerSessao(req)
    const idUsuario = sessao ? sessoes.get(sessao) : undefined
    if (!idUsuario) {
        return res.status(401).json({ mensagem: "Entre no sistema pela tela de login.", erro: "Entre no sistema pela tela de login." })
    }

    // Busca o usuario da sessao no banco, para ter o perfil atual
    let conn
    let usuario
    try {
        conn = await getConn()
        const result = await conn.execute(
            `SELECT id AS "id", nome AS "nome", email AS "email", perfil AS "perfil" FROM usuarios WHERE id = :id`,
            { id: idUsuario }
        )
        usuario = result.rows?.[0] as Usuario | undefined
    } catch (erro) {
        console.error(erro)
        return res.status(500).json({ mensagem: "Erro ao consultar o banco de dados", erro: "Erro ao consultar o banco de dados" })
    } finally {
        if (conn) await conn.close()
    }

    if (!usuario) {
        return res.status(401).json({ mensagem: "Entre no sistema pela tela de login.", erro: "Entre no sistema pela tela de login." })
    }
    req.usuario = usuario
    next()
}

// Confere e-mail e senha na tabela usuarios e abre a sessao
loginRotas.post('/login', async (req: Request, res: Response) => {
    const { email, senha } = req.body

    if (!email || !senha) {
        return res.status(400).json({
            mensagem: "Email e senha são obrigatórios"
        })
    }

    let conn
    try {
        conn = await getConn()
        // Procura o usuario com este e-mail (sem diferenciar maiuscula) e esta senha.
        // A senha nao volta na resposta: o SELECT nao pede a coluna senha.
        const result = await conn.execute(
            `SELECT id AS "id", nome AS "nome", email AS "email", perfil AS "perfil"
             FROM usuarios WHERE LOWER(email) = LOWER(:email) AND senha = :senha`,
            { email: String(email).trim(), senha: String(senha) }
        )
        const usuarioEncontrado = result.rows?.[0] as Usuario | undefined

        if (!usuarioEncontrado) {
            return res.status(401).json({ mensagem: "Email ou senha incorretos" })
        }

        // Abre a sessao e manda o numero dela no cookie
        const sessao = randomUUID()
        sessoes.set(sessao, usuarioEncontrado.id)
        res.setHeader('Set-Cookie', `sessao=${sessao}; Path=/; HttpOnly; SameSite=Lax`)

        return res.status(200).json(usuarioEncontrado) // devolve o usuario para a tela guardar
    } catch (erro) {
        console.error(erro)
        return res.status(500).json({ mensagem: "Erro ao consultar o banco de dados" })
    } finally {
        if (conn) await conn.close() // devolve a conexao ao pool
    }
})

// Sair: fecha a sessao e apaga o cookie
loginRotas.post('/logout', (req: Request, res: Response) => {
    const sessao = lerSessao(req)
    if (sessao) {
        sessoes.delete(sessao)
    }
    res.setHeader('Set-Cookie', 'sessao=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0')
    return res.status(200).json({ mensagem: "Sessão encerrada." })
})

// Quem esta logado (as telas usam para saber se a sessao continua valida)
loginRotas.get('/me', exigirLogin, (req: Request, res: Response) => {
    return res.status(200).json(req.usuario)
})

// Lista os usuarios (sem a senha).
// Administrador: todos. Lider: os vinculados aos projetos dele (para atribuir
// responsavel). Membro: nao pode.
loginRotas.get('/usuarios', exigirLogin, async (req: Request, res: Response) => {
    const usuario = req.usuario!
    if (usuario.perfil !== ADMINISTRADOR && usuario.perfil !== LIDER) {
        return res.status(403).json({ mensagem: "Voce nao tem permissao para ver os usuarios." })
    }

    let conn
    try {
        conn = await getConn()
        const result = usuario.perfil === ADMINISTRADOR
            ? await conn.execute(
                `SELECT id AS "id", nome AS "nome", email AS "email", perfil AS "perfil" FROM usuarios ORDER BY id`
            )
            : await conn.execute(
                `SELECT id AS "id", nome AS "nome", email AS "email", perfil AS "perfil" FROM usuarios
                 WHERE id = :usuario
                    OR id IN (SELECT p.id_responsavel FROM projetos p WHERE ${SQL_VINCULADO})
                    OR id IN (SELECT pu2.id_usuario FROM projeto_usuarios pu2 JOIN projetos p ON p.id = pu2.id_projeto WHERE ${SQL_VINCULADO})
                 ORDER BY id`,
                { usuario: usuario.id }
            )
        return res.status(200).json(result.rows ?? [])
    } catch (erro) {
        console.error(erro)
        return res.status(500).json({ mensagem: "Erro ao buscar os usuarios no banco de dados" })
    } finally {
        if (conn) await conn.close()
    }
})

export { loginRotas }
export default loginRotas;
