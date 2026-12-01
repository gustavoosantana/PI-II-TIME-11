// AUTORIA: GUSTAVO

// Abrir a tela de login encerra a sessao anterior (botao Sair),
// aqui na tela e no servidor
sessionStorage.removeItem('usuario')
fetch('/logout', { method: 'POST' }).catch(() => {})

const form = document.getElementById('login-form')
const CampoEmail = document.getElementById('email')
const CampoSenha = document.getElementById('senha')
const emailError = document.getElementById('emailError')
const senhaError = document.getElementById('senhaError')
const toggleSenha = document.getElementById('toggleSenha')

toggleSenha.addEventListener('click', () => {
    if (CampoSenha.type === 'password'){
        CampoSenha.type = 'text'
        toggleSenha.classList.remove('fa-eye')
        toggleSenha.classList.add('fa-eye-slash')
    } else {
        CampoSenha.type = 'password'
        toggleSenha.classList.remove('fa-eye-slash')
        toggleSenha.classList.add('fa-eye')
    }
})

// Ao clicar em Entrar
form.addEventListener('submit', async (e) => {
    e.preventDefault() // impede o formulario de recarregar a pagina
    const email = CampoEmail.value.trim() // e-mail sem espacos nas pontas
    const senha = CampoSenha.value

    // Limpa os erros da tentativa anterior
    emailError.textContent = ''
    senhaError.textContent = ''
    CampoEmail.classList.remove('error')
    CampoSenha.classList.remove('error')

    if (email === '') {
        emailError.textContent = 'Insira um email válido'
        CampoEmail.classList.add('error')
    }
    if (senha === '') {
        senhaError.textContent = 'Informe a senha'
        CampoSenha.classList.add('error')
    }
    if (email === '' || senha === '') return // campo vazio: nem chama o servidor

    // Confere e-mail e senha no banco pela rota POST /login
    try {
        const resposta = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, senha })
        })
        const json = await resposta.json() // usuario (se deu certo) ou mensagem de erro

        // 401 (senha errada) ou outro erro: mostra a mensagem abaixo da senha
        if (!resposta.ok) {
            senhaError.textContent = json.mensagem || 'Email ou senha incorretos'
            CampoSenha.classList.add('error')
            return
        }

        // Guarda quem entrou, para as outras telas saberem o usuario
        sessionStorage.setItem('usuario', JSON.stringify(json))
        window.location.href = 'dashboard.html' // entrou: abre o dashboard
    } catch (erro) {
        // Nem chegou ao servidor (desligado ou sem rede)
        senhaError.textContent = 'Servidor indisponível'
    }
})
