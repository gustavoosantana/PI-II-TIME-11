//AUTOR: Gustavo de Oliveira de Santana

import express, {Request, Response} from 'express'
import loginRotas, { exigirLogin } from './login'
import { rotas } from './cadastro.rotas'
// Rotas da tela de Detalhes da Demanda - Gabriel Lopes Londe Rodrigues
import { rotas as rotasDetalhes } from './detalhes.demanda.rotas'

import rotasListagem from './listagem.rotas'
// Rota GET /dashboard - José Gabriel Bedani
import { rotasDashboard } from './dashboard.rotas'
import "dotenv/config";
import { initPool, getConn, closePool } from "./db";

const PORT = Number(process.env.PORT ?? 3000);


const app = express()

// Permite ler o JSON que as telas enviam nas requisicoes
app.use(express.json())

// Entrega os arquivos HTML, CSS e JS da pasta pages
app.use(express.static('pages'))

// Log no terminal de cada chamada da API (arquivos de tela nao entram aqui,
// porque o express.static ja respondeu antes). Mostra quem fez, o que fez e o resultado.
app.use((req: Request, res: Response, next) => {
    const inicio = Date.now()
    const corpo = req.body || {}
    let resposta: any
    const jsonOriginal = res.json.bind(res)
    res.json = (dados: any) => { resposta = dados; return jsonOriginal(dados) }

    res.on("finish", () => {
        const hora = new Date().toLocaleTimeString("pt-BR")
        const usuario = req.usuario?.nome ?? corpo.email ?? "-"
        let linha = `[${hora}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - inicio} ms) usuario=${usuario}`
        if (req.method !== "GET") {
            if (corpo.titulo) linha += ` titulo="${corpo.titulo}"`
            if (corpo.id_projeto) linha += ` projeto=${corpo.id_projeto}`
            if (corpo.status) linha += ` status=${corpo.status}`
            if (corpo.texto) linha += ` comentario="${corpo.texto}"`
            const aviso = resposta?.mensagem ?? resposta?.erro
            if (aviso) linha += ` | ${aviso}`
        }
        (res.statusCode >= 400 ? console.error : console.log)(linha)
    })
    next()
})

// Liga as rotas da tela de Detalhes da Demanda
// app.use(rotasDetalhes)

app.get("/", (req: Request, res: Response) => {
    res.redirect("/login.html")
})

// Login, logout, /me e /usuarios
app.use(loginRotas)

// Daqui para baixo, toda rota exige login (item 2.1 do escopo)
app.use(exigirLogin)
app.use(rotas)
app.use(rotasListagem)
app.use(rotasDetalhes)
app.use(rotasDashboard)

// app.listen(3000, () => {
//     console.log("Servidor aberto!")
// })
async function encerrarServidor() {
    try {
        await closePool();
        console.log("Pool de conexões encerrado.");
        process.exit(0);
    } catch (erro) {
        console.error("Falha ao encerrar o pool:", erro);
        process.exit(1);
    }
}
async function iniciarServidor() {
    // O servidor abre mesmo sem banco: as telas carregam e as rotas que
    // consultam o Oracle respondem com erro ate a conexao existir.
    // O Oracle da PUC so e alcancado de dentro da VPN.
    app.listen(PORT, () => {
        console.log(`Servidor ativo na porta ${PORT}`);
    });
    process.on("SIGINT", encerrarServidor);
    process.on("SIGTERM", encerrarServidor);

    try {
        await initPool();
        const teste = await getConn();
        await teste.close();
        console.log("Conectado ao banco Oracle.");
    } catch (erro) {
        await closePool();
        console.error("Banco Oracle indisponivel (fora da VPN da PUC?):", (erro as Error).message);
    }
}

iniciarServidor()
