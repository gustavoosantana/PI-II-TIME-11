-- Autor: José Gabriel Bedani
-- Gabriel Lopes Londe Rodrigues
-- Script do banco Oracle: apaga as tabelas antigas, cria tudo de novo e
-- insere os dados de exemplo. Pode ser executado varias vezes (F5 no SQL Developer).

-- Apaga as tabelas do sistema que ja existirem (CASCADE remove as chaves estrangeiras)
BEGIN
    FOR t IN (SELECT table_name FROM user_tables
              WHERE table_name IN ('HISTORICO', 'COMENTARIOS', 'DEMANDAS', 'PROJETO_USUARIOS', 'PROJETOS', 'USUARIOS')) LOOP
        EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS';
    END LOOP;
END;
/

-- Usuarios do sistema e o perfil de cada um (Administrador, Lider de Projeto ou Membro da Equipe)
CREATE TABLE usuarios (
    id     NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome   VARCHAR2(100) NOT NULL,
    email  VARCHAR2(100) NOT NULL,
    senha  VARCHAR2(50)  NOT NULL,
    perfil VARCHAR2(30)  NOT NULL
);

-- Projetos; id_responsavel e o Lider de Projeto
CREATE TABLE projetos (
    id             NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome           VARCHAR2(100) NOT NULL,
    descricao      VARCHAR2(300),
    data_inicio    DATE NOT NULL,
    data_fim       DATE,
    situacao       VARCHAR2(30) NOT NULL,
    id_responsavel NUMBER NOT NULL REFERENCES usuarios (id)
);

-- Demandas (item 2.2.5 do escopo). O responsavel e o prazo podem ficar vazios
CREATE TABLE demandas (
    id                NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo            VARCHAR2(150) NOT NULL,
    descricao         VARCHAR2(500) NOT NULL,
    tipo              VARCHAR2(20)  NOT NULL,
    prioridade        VARCHAR2(20)  NOT NULL,
    status            VARCHAR2(20)  NOT NULL,
    id_projeto        NUMBER NOT NULL REFERENCES projetos (id),
    id_responsavel    NUMBER REFERENCES usuarios (id),
    prazo_finalizacao DATE,
    data_criacao      DATE NOT NULL,
    data_atualizacao  DATE NOT NULL
);

-- Comentarios: sempre ligados a uma demanda e a um usuario, com data e hora (item 2.2.6)
CREATE TABLE comentarios (
    id            NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_demanda    NUMBER NOT NULL REFERENCES demandas (id),
    id_usuario    NUMBER NOT NULL REFERENCES usuarios (id),
    texto         VARCHAR2(500) NOT NULL,
    data_registro DATE NOT NULL
);

-- Historico de alteracoes das demandas, nunca apagado (item 2.2.7)
CREATE TABLE historico (
    id            NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_demanda    NUMBER NOT NULL REFERENCES demandas (id),
    id_usuario    NUMBER NOT NULL REFERENCES usuarios (id),
    descricao     VARCHAR2(300) NOT NULL,
    data_registro DATE NOT NULL
);

-- Usuarios vinculados a cada projeto (itens 2.1.2 e 2.1.3 do escopo).
-- O Lider de Projeto tambem e vinculado ao projeto que lidera (projetos.id_responsavel).
CREATE TABLE projeto_usuarios (
    id_projeto NUMBER NOT NULL REFERENCES projetos (id),
    id_usuario NUMBER NOT NULL REFERENCES usuarios (id),
    PRIMARY KEY (id_projeto, id_usuario)
);

-- ===================== DADOS DE EXEMPLO =====================

-- Um usuario por integrante (logins no README)
INSERT INTO usuarios (nome, email, senha, perfil) VALUES ('Gustavo de Oliveira de Santana', 'gustavo@time11.com', 'gustavo123', 'Administrador');
INSERT INTO usuarios (nome, email, senha, perfil) VALUES ('Gabriel Lopes Londe Rodrigues',  'gabriel@time11.com', 'gabriel123', 'Líder de Projeto');
INSERT INTO usuarios (nome, email, senha, perfil) VALUES ('José Gabriel Bedani',            'jose@time11.com',    'jose123',    'Líder de Projeto');
INSERT INTO usuarios (nome, email, senha, perfil) VALUES ('Eduardo Martins Colmati',        'eduardo@time11.com', 'eduardo123', 'Membro da Equipe');
INSERT INTO usuarios (nome, email, senha, perfil) VALUES ('Enzo Carleti Teixeira',          'enzo@time11.com',    'enzo123',    'Membro da Equipe');

-- Dois projetos: Gabriel lidera o 1 e Jose lidera o 2
INSERT INTO projetos (nome, descricao, data_inicio, data_fim, situacao, id_responsavel)
VALUES ('Sistema de Demandas', 'Projeto Integrador II', DATE '2026-08-01', DATE '2026-12-10', 'Ativo', 2);
INSERT INTO projetos (nome, descricao, data_inicio, data_fim, situacao, id_responsavel)
VALUES ('Portal do Aluno', 'Consulta de notas e frequência', DATE '2026-09-01', NULL, 'Ativo', 3);

-- Membros da Equipe vinculados aos projetos
INSERT INTO projeto_usuarios (id_projeto, id_usuario) VALUES (1, 4);
INSERT INTO projeto_usuarios (id_projeto, id_usuario) VALUES (1, 5);
INSERT INTO projeto_usuarios (id_projeto, id_usuario) VALUES (2, 4);
INSERT INTO projeto_usuarios (id_projeto, id_usuario) VALUES (2, 5);

-- Demandas com todos os tipos, prioridades e status. Os prazos sao contados a
-- partir de hoje para aparecerem no dashboard como "proximas do prazo"
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Erro ao salvar demanda', 'Dá erro 500 ao salvar sem descrição', 'Defeito', 'Crítica', 'Aberta', 1, 4, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) + 2, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Criar tela de login', 'Tela com validação de e-mail e senha', 'Tarefa', 'Alta', 'Em andamento', 1, 5, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) + 5, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Escrever o README', 'Instruções de instalação e uso', 'Documentação', 'Baixa', 'Aberta', 1, NULL, NULL, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Consulta de notas lenta', 'Demora mais de 10 segundos', 'Melhoria', 'Média', 'Em revisão', 2, 4, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) + 12, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Configurar o Oracle', 'Conexão e arquivo .env', 'Tarefa', 'Alta', 'Concluída', 1, 2, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) - 3, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Tema escuro', 'Opção de tema escuro nas telas', 'Melhoria', 'Baixa', 'Cancelada', 2, NULL, NULL, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Senha aparece no console', 'A senha fica visível após o login', 'Defeito', 'Crítica', 'Em andamento', 2, 5, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) + 1, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO demandas (titulo, descricao, tipo, prioridade, status, id_projeto, id_responsavel, prazo_finalizacao, data_criacao, data_atualizacao)
VALUES ('Manual do usuário', 'Explicar como usar cada tela', 'Documentação', 'Média', 'Aberta', 2, 3, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE) + 20, CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE), CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));

-- Comentarios de exemplo
INSERT INTO comentarios (id_demanda, id_usuario, texto, data_registro) VALUES (1, 2, 'Reproduzi o erro, falta validar no servidor.', CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO comentarios (id_demanda, id_usuario, texto, data_registro) VALUES (2, 5, 'Já terminei o HTML e o CSS.', CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));

-- Historico de exemplo
INSERT INTO historico (id_demanda, id_usuario, descricao, data_registro) VALUES (2, 5, 'alterou o status de Aberta para Em andamento', CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO historico (id_demanda, id_usuario, descricao, data_registro) VALUES (4, 3, 'alterou o status de Em andamento para Em revisão', CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));
INSERT INTO historico (id_demanda, id_usuario, descricao, data_registro) VALUES (6, 1, 'cancelou a demanda', CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE));

-- Grava todos os dados inseridos
COMMIT;
