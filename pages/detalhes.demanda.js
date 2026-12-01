// Autor do arquivo: Gabriel Lopes Londe Rodrigues
// Comportamento da tela de Detalhes da Demanda: busca a demanda no servidor,
// desenha os dados, os botoes de status, os comentarios e o historico.

// Elementos usados no codigo (cada constante guarda um pedaco do HTML pelo id)
const titulo = document.querySelector("#titulo") // titulo grande da demanda
const etiqueta_status = document.querySelector("#etiqueta_status") // pilula com o status
const etiqueta_prioridade = document.querySelector("#etiqueta_prioridade") // pilula com a prioridade
const etiqueta_tipo = document.querySelector("#etiqueta_tipo") // pilula com o tipo
const descricao = document.querySelector("#descricao") // texto da descricao
const ficha = document.querySelector("#ficha") // lista lateral de informacoes
const status_atual = document.querySelector("#status_atual") // frase "Status atual: ..."
const secao_acoes = document.querySelector("#secao_acoes") // cartao "Atualizar andamento"
const botoes_status = document.querySelector("#botoes_status") // onde entram os botoes de status
const lista_comentarios = document.querySelector("#lista_comentarios") // lista de comentarios
const contador = document.querySelector("#contador") // numero de comentarios ao lado do titulo
const lista_historico = document.querySelector("#lista_historico") // lista do historico
const form_comentario = document.querySelector("#form_comentario") // formulario do comentario
const campo_comentario = document.querySelector("#comentario") // caixa de texto do comentario
const erro_comentario = document.querySelector("#erro_comentario") // aviso de erro do comentario

// Numero da demanda, lido do endereco da pagina:
// detalhes-demanda.html?id=3 abre a terceira demanda da listagem.
// Sem numero nenhum, abre a primeira.
const id = new URLSearchParams(window.location.search).get("id") || "1"

// Usuario que entrou pela tela de login (guardado pelo login.js)
const usuario = usuarioLogado || {} // usuarioLogado vem do sessao.js; {} evita erro se faltar
document.getElementById("usuario_nome").textContent = usuario.nome || "" // nome no cabecalho
document.getElementById("usuario_perfil").textContent = usuario.perfil || "" // perfil no cabecalho

// O botao Editar leva o numero desta demanda para a tela de Edicao
document.getElementById("link_editar").href = "edicao_demanda.html?id=" + id

// Converte a data de 2026-10-15 para 15/10/2026.
//
// O campo de data do formulario entrega sempre no formato com o ano na
// frente. A separacao e feita no texto, e nao com o objeto Date, porque o
// Date ajustaria para o fuso horario do computador e o dia poderia
// aparecer com um dia de diferenca.
function formatarData(data) {
    // Sem data: devolve texto vazio (a ficha mostra "Nao informado")
    if (!data) {
        return ""
    }

    // Separa "2026-10-15" em ["2026", "10", "15"]
    const partes = String(data).split("-")

    // Se nao vier no formato ano-mes-dia, devolve como chegou
    if (partes.length !== 3) {
        return data
    }

    // Monta dia/mes/ano
    return partes[2] + "/" + partes[1] + "/" + partes[0]
}

// Desenha na tela os dados que vieram do servidor
function mostrar(dados) {
    const demanda = dados.demanda // a demanda em si; o resto de "dados" sao as permissoes

    // Dados que vem da listagem
    titulo.textContent = demanda.titulo // textContent escreve como texto puro
    descricao.textContent = demanda.descricao
    // Etiqueta sem valor e escondida, para nao virar uma pilula vazia
    etiqueta_prioridade.textContent = demanda.prioridade
    etiqueta_prioridade.style.display = demanda.prioridade ? "inline-flex" : "none"

    etiqueta_tipo.textContent = demanda.tipo // mesma regra para o tipo
    etiqueta_tipo.style.display = demanda.tipo ? "inline-flex" : "none"

    // Status. A classe muda a cor da etiqueta. Os acentos saem do nome
    // da classe: "Em revisão" vira "em-revisao", como esta no CSS.
    etiqueta_status.textContent = demanda.status
    etiqueta_status.className = "etiqueta " + demanda.status.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(" ", "-")
    status_atual.textContent = "Status atual: " + demanda.status + ". Escolha o proximo passo."

    // Ficha lateral: limpa antes de desenhar de novo
    ficha.innerHTML = ""

    // Os mesmos campos que a tela de listagem mostra, para quem abrir a
    // demanda encontrar aqui tudo o que viu na linha da tabela
    const campos = [
        ["Numero", "#" + demanda.id], // cada item: [rotulo, valor]
        ["Projeto", demanda.projeto],
        ["Responsavel", demanda.responsavel],
        ["Data de criacao", demanda.criacao],
        ["Prazo de finalizacao", formatarData(demanda.prazo)]
    ]

    // Cria uma linha da ficha para cada campo
    campos.forEach((campo) => {
        const div = document.createElement("div") // uma linha: rotulo + valor
        const valor = campo[1]

        // Campo em branco vira "Nao informado". Sem isso a linha apareceria
        // vazia e a pessoa nao saberia se o dado falta ou se a tela quebrou.
        if (valor === "" || valor === undefined || valor === null) {
            div.innerHTML = "<dt>" + campo[0] + "</dt><dd class='vazio'>Nao informado</dd>"
        } else {
            div.innerHTML = "<dt>" + campo[0] + "</dt><dd>" + valor + "</dd>"
        }

        ficha.appendChild(div) // coloca a linha na ficha
    })

    // Botoes de mudanca de status. Quem diz quais existem e o servidor,
    // por isso nao aparece botao de concluir enquanto a demanda esta em
    // andamento: ela precisa passar por Em revisao antes.
    botoes_status.innerHTML = "" // apaga os botoes da vez anterior

    // O botao Editar so aparece para quem pode editar (Administrador e
    // Lider do projeto). Os botoes de status sao so os que o perfil do
    // usuario pode usar (permissoes.ts no servidor).
    document.getElementById("link_editar").style.display = dados.podeEditar ? "" : "none"
    if (dados.proximos.length === 0) {
        // Sem botao: se houver um motivo, a tela explica; senao a secao some
        secao_acoes.style.display = dados.motivo ? "block" : "none"
        status_atual.textContent = "Status atual: " + demanda.status + ". " + (dados.motivo || "")
        return mostrarComentariosEHistorico(demanda) // desenha o resto e encerra aqui
    }

    secao_acoes.style.display = "block" // ha botoes: mostra o cartao

    // Um botao para cada status permitido
    dados.proximos.forEach((status) => {
        const botao = document.createElement("button")
        botao.className = status === "Cancelada" ? "botao perigo" : "botao principal" // cancelar fica vermelho
        botao.textContent = status === "Cancelada" ? "Cancelar demanda" : "Mover para " + status
        botao.addEventListener("click", () => mudarStatus(status)) // no clique, pede a mudanca ao servidor
        botoes_status.appendChild(botao)
    })

    mostrarComentariosEHistorico(demanda)
}

// Lista de comentarios e historico da demanda
function mostrarComentariosEHistorico(demanda) {
    // Comentarios: atualiza o contador e limpa a lista
    contador.textContent = "(" + demanda.comentarios.length + ")"
    lista_comentarios.innerHTML = ""

    // Sem comentario: mostra um aviso no lugar da lista
    if (demanda.comentarios.length === 0) {
        lista_comentarios.innerHTML = "<p class='apoio'>Nenhum comentario ainda.</p>"
    }

    // Um bloco para cada comentario: autor, data e texto
    demanda.comentarios.forEach((c) => {
        const div = document.createElement("div")
        div.className = "comentario"
        div.innerHTML = "<strong>" + c.autor + "</strong> <span class='data'>" + c.data + "</span>"

        // textContent mostra o texto como texto. Se alguem digitar uma tag
        // HTML no comentario, ela aparece escrita em vez de virar codigo.
        const p = document.createElement("p")
        p.textContent = c.texto
        div.appendChild(p)

        lista_comentarios.appendChild(div) // coloca o comentario na lista
    })

    // Historico, do mais recente para o mais antigo
    lista_historico.innerHTML = ""

    // Sem historico: mostra um aviso no lugar da lista
    if (demanda.historico.length === 0) {
        lista_historico.innerHTML = "<p class='apoio'>Nenhuma alteracao registrada.</p>"
    }

    // Um item para cada alteracao: o que mudou, quem e quando
    demanda.historico.forEach((h) => {
        const li = document.createElement("li")
        li.innerHTML = h.texto + "<span class='data'>" + h.autor + " - " + h.data + "</span>"
        lista_historico.appendChild(li)
    })
}

// Busca os dados no servidor quando a pagina abre
async function carregar() {
    // GET /api/demanda/:id (detalhes.demanda.rotas.ts). O servidor sabe quem
    // e o usuario pelo cookie da sessao.
    const resposta = await fetch("/api/demanda/" + id + "?usuario=" + usuario.id)
    const dados = await resposta.json() // transforma a resposta em objeto

    // Sem demanda para mostrar, a tela explica o motivo e esconde o resto,
    // em vez de ficar cheia de espacos em branco
    if (dados.erro) {
        titulo.textContent = dados.erro
        document.querySelector(".colunas").style.display = "none"
        document.querySelector(".etiquetas").style.display = "none"
        return
    }

    mostrar(dados) // deu certo: desenha a tela
}

// Muda o status da demanda
async function mudarStatus(status) {
    // PATCH /api/demanda/:id/status com o novo status no corpo
    const resposta = await fetch("/api/demanda/" + id + "/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" }, // avisa que o corpo e JSON
        body: JSON.stringify({ status: status, id_usuario: usuario.id })
    })

    const dados = await resposta.json()

    // O servidor recusou (ex.: perfil sem permissao): mostra o motivo
    if (dados.erro) {
        alert(dados.erro)
        return
    }

    mostrar(dados) // o servidor devolve a demanda atualizada; redesenha
}

// Envia o comentario escrito no campo
form_comentario.addEventListener("submit", async (e) => {

    // Cancela o envio padrao pra nao recarregar a pagina
    e.preventDefault()

    erro_comentario.style.display = "none" // esconde o erro da tentativa anterior

    // O return interrompe a funcao e impede o envio de comentario vazio
    if (campo_comentario.value.trim() === "") {
        erro_comentario.textContent = "Escreva o comentario antes de enviar."
        erro_comentario.style.display = "block"
        return
    }

    // POST /api/demanda/:id/comentarios com o texto digitado
    const resposta = await fetch("/api/demanda/" + id + "/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: campo_comentario.value, id_usuario: usuario.id })
    })

    campo_comentario.value = "" // limpa a caixa de texto
    mostrar(await resposta.json()) // redesenha com o comentario novo
})

// Ao abrir a pagina, busca a demanda
carregar()
