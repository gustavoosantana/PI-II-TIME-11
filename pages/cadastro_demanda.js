//AUTOR: Eduardo Martins Colmati
// Vazio = o mesmo servidor que entregou a pagina (funciona local e no Render)
const API_BASE_URL = "";

// Mostra no topo o usuario que entrou pela tela de login
const usuario = usuarioLogado || {};
document.getElementById("usuario_nome").textContent = usuario.nome || "";
document.getElementById("usuario_perfil").textContent = usuario.perfil || "";

// Seleciona as mensagens de erro e os campos do formulário
const erro_nome = document.getElementById("erro_nome");
const erro_desc = document.querySelector("#erro_desc");
const erro_assoc = document.querySelector("#erro_assoc");
const erro_tipos = document.querySelector("#erro_tipos")
const erro_prio = document.querySelector("#erro_prio")
const erro_status = document.querySelector("#erro_status")
const erro_prazo = document.querySelector("#erro_prazo")
const erro_data = document.querySelector("#erro_prazo")
const campo_nome = document.querySelector(".campo_nome");
const campo_desc = document.querySelector(".campo_desc")
const campo_assoc = document.querySelector(".campo_assoc")
const campo_tipos = document.querySelectorAll('input[name="Tipo"]');
const campo_prio = document.querySelectorAll('input[name="Prioridade"]');
const campo_status = document.querySelectorAll('input[name="Status"]');
const campo_data = document.querySelector(".data")
const botao = document.querySelector(".botao");

// Executa a validação ao clicar no botão de cadastro
botao.addEventListener("click", async (e) => {
    e.preventDefault();

    // Esconde as mensagens de erro de tentativas anteriores
    [erro_nome, erro_desc, erro_assoc, erro_tipos, erro_prio, erro_status, erro_prazo].forEach((el) => {
        if (el) el.style.display = "none"
    })

    // Verifica se os campos de texto obrigatórios foram preenchidos

    if (campo_nome.value === "") {
        erro_nome.style.display = "flex"
        window.scrollTo({           //faz a pagina rolar para cima, ajudando o usúario a perceber o erro
        top: 0,
        behavior: "smooth"
        });
    }
    else if (campo_desc.value === "") {
        erro_desc.style.display = "flex"
        window.scrollTo({
        top: 0,
        behavior: "smooth"
        });
    }

    else if (campo_assoc.value === "") {
        erro_assoc.style.display = "flex"
        window.scrollTo({
        top: 0,
        behavior: "smooth"
        });
    }

    else {
        await formularioDemanda()
    }

})


async function listarProjetos() {
    const URL = `${API_BASE_URL}/projetos`;
    
    try {
        const resposta = await fetch(URL);
        const resultado = await resposta.json();
        if (!resposta.ok) {
            mostrarErro(resultado);
            return [];
        }
        return resultado;
    } 
    catch (erro) {
        mostrarErro({ mensagem: erro.message || "Falha ao buscar projetos." });
        return [];
    }
}

async function criarDemanda(demanda) {
    const URL = `${API_BASE_URL}/demandas`;
    try {
        const resposta = await fetch(URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(demanda)
        });
        const resultado = await resposta.json();
        if (!resposta.ok) {
            mostrarErro(resultado);
            return;
        }
        return resultado;
    } catch (erro) {
        mostrarErro({ mensagem: erro.message || "Falha ao cadastrar demanda." });
    }
}

// Preenche a lista de projetos com o que existe no banco
async function preencherProjetos() {
    const projetos = await listarProjetos(); // GET /projetos (so os que o usuario pode ver)
    projetos.forEach((p) => campo_assoc.add(new Option(p.nome, p.id))); // uma opcao por projeto: nome visivel, id como valor
}
preencherProjetos(); // preenche a lista assim que a tela abre

// Junta os campos do formulario e envia para o servidor
async function formularioDemanda() {

    const demanda = {
        titulo: campo_nome.value,
        descricao: campo_desc.value,
        tipo: document.querySelector('input[name="Tipo"]:checked')?.value, // radio marcado (ou undefined)
        prioridade: document.querySelector('input[name="Prioridade"]:checked')?.value,
        id_projeto: Number(campo_assoc.value), // o select guarda texto; o banco espera numero
        data_finalizacao: campo_data.value || null, // prazo opcional
        id_usuario: usuario.id // o servidor confere a permissao do perfil
    };

    const resultado = await criarDemanda(demanda); // POST /demandas

    // Cadastrou: avisa e abre a listagem, onde a demanda nova aparece
    if (resultado) {
        alert(resultado.mensagem || "Demanda cadastrada!");
        window.location.href = "listagem.html";
    }
}

function mostrarErro(json) {
    alert(json.mensagem || json.erro || "Ocorreu um erro ao processar a solicitação.");
}