# PI-II-TIME-11

Nome Projeto: Sistema De Acompanhamento De Demandas De Desenvolvimento

Nome dos Integrantes: Eduardo Martins Colmati, Enzo Carleti Teixeira, Gabriel Lopes Londe Rodrigues, Gustavo de Oliveira de Santana, José Gabriel Bedani

Curso: Engenharia de Software

Componente Curricular: Projeto Integrador II

Semestre: 2º semestre/2026

Professora Orientadora: Renata Antonia Tadeu Arantes


## Como executar o sistema

### 1. Criar o banco de dados (Oracle)
1. Abra o Oracle SQL Developer e conecte no banco.
2. Abra o arquivo `banco.sql` (na raiz do repositório) e execute tudo com F5.
3. O script cria as tabelas `usuarios`, `projetos`, `projeto_usuarios` (quem participa de cada projeto), `demandas`, `comentarios` e `historico` e insere os dados de exemplo.
4. Pode ser executado de novo quando quiser: ele apaga as tabelas antigas e cria tudo outra vez.
5. Se o banco tiver uma estrutura antiga (sem a tabela `projeto_usuarios`), as telas respondem erro 500: rode o `banco.sql` atual de novo.

### 2. Configurar a conexão
1. Copie o arquivo `.env.example` e renomeie a cópia para `.env`.
2. Preencha `ORACLE_HOST`, `ORACLE_PORT`, `ORACLE_SERVICE`, `ORACLE_USER` e `ORACLE_PASSWORD` com os dados do seu banco. `PORT` é a porta do servidor (se ficar vazia, usa 3000).

### 3. Rodar o servidor
Precisa do Node.js 20 ou mais novo.
```
npm install
npm run dev
```
Depois abra `http://localhost:3000/login.html` no navegador.
Usuários (um por integrante):

| Integrante | E-mail | Senha | Perfil |
|---|---|---|---|
| Gustavo de Oliveira de Santana | `gustavo@time11.com` | `gustavo123` | Administrador |
| Gabriel Lopes Londe Rodrigues | `gabriel@time11.com` | `gabriel123` | Líder de Projeto (Sistema de Demandas) |
| José Gabriel Bedani | `jose@time11.com` | `jose123` | Líder de Projeto (Portal do Aluno) |
| Eduardo Martins Colmati | `eduardo@time11.com` | `eduardo123` | Membro da Equipe |
| Enzo Carleti Teixeira | `enzo@time11.com` | `enzo123` | Membro da Equipe |

Permissões (arquivo `permissoes.ts`):
- **Administrador:** vê todas as demandas, cadastra, edita, atribui responsável, muda a prioridade e faz qualquer mudança de status, inclusive cancelar.
- **Líder de Projeto:** pode o mesmo, mas só nos projetos aos quais está vinculado (os que lidera ou dos quais participa).
- **Membro da Equipe:** vê as demandas dos projetos em que participa e as atribuídas a ele. Não cadastra nem edita. Só muda o status das demandas em que é o responsável, de Aberta para Em andamento e de Em andamento para Em revisão.
- Todos podem comentar nas demandas que conseguem ver.

### Dashboard (José Gabriel Bedani)
A tela `pages/dashboard.html` chama `GET /dashboard`, que lê as demandas direto do banco (tabelas `demandas`, `projetos` e `usuarios`) e mostra os totais por status, prioridade e tipo, as demandas críticas em aberto e as próximas do prazo. Cada usuário vê só os números das demandas que o seu perfil permite. O parâmetro `?dias=N` muda o período (1 a 365, padrão 7).

## Versão publicada (Render)

O sistema também fica publicado no Render. Lá as telas abrem normalmente, mas os dados não aparecem: o Oracle da PUC (`172.16.12.14`) só é alcançado de dentro da VPN, e o servidor do Render não está na VPN. O servidor sobe mesmo sem banco e as rotas que consultam o Oracle respondem com erro.

Para usar com os dados, rode no computador conectado na VPN (`npm install` e `npm run dev`) e abra `http://localhost:3000`.
