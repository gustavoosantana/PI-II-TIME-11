// Autor do arquivo: Gabriel Lopes Londe Rodrigues
// Usuario que entrou pela tela de login (guardado pelo login.js).
// Sem login, a pagina manda de volta para a tela de login.
// sessionStorage guarda o usuario enquanto a aba estiver aberta; JSON.parse
// transforma o texto guardado de volta em objeto. Sem nada guardado, vira null.
const usuarioLogado = JSON.parse(sessionStorage.getItem("usuario") || "null")

// Ninguem entrou: manda para a tela de login
if (!usuarioLogado) {
    window.location.href = "login.html" // troca a pagina aberta
}

// Confere com o servidor se a sessao do login continua valida
// (ela acaba no Sair ou quando o servidor reinicia)
fetch("/me").then((resposta) => {
    if (resposta.status === 401) {
        window.location.href = "login.html"
    }
}).catch(() => {})
