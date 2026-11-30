// AUTOR: Eduardo Martins Colmati
// Conexao com o banco Oracle: cria o pool de conexoes, entrega uma conexao
// para as rotas e fecha o pool quando o servidor e desligado.

// oracledb e o driver do Oracle; dotenv/config carrega as variaveis do arquivo .env
import oracledb from "oracledb";
import "dotenv/config";

// Dados de acesso ao banco, lidos do .env (veja o .env.example)
const {
 ORACLE_HOST, ORACLE_PORT, ORACLE_SERVICE,
 ORACLE_USER, ORACLE_PASSWORD
} = process.env;

// Endereco do banco no formato host:porta/servico
const connectString =
`${ORACLE_HOST}:${ORACLE_PORT}/${ORACLE_SERVICE}`;

// Faz cada linha das consultas vir como objeto ({ id: 1, nome: "..." })
// em vez de lista de valores
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Cria o pool: um grupo de 1 a 10 conexoes abertas que as rotas reaproveitam.
// Chamada uma vez quando o servidor sobe (app.ts)
export async function initPool() {
    await oracledb.createPool({
    user: ORACLE_USER,
    password: ORACLE_PASSWORD,
    connectString,
    poolMin: 1,
    poolMax: 10,
    poolIncrement: 1
})};

// Pega uma conexao do pool. Quem chama deve devolver com conn.close() no finally
export async function getConn() {
return oracledb.getPool().getConnection();
}

// Fecha o pool ao desligar o servidor, esperando ate 10 segundos as conexoes
// em uso. Se o pool nem chegou a ser criado (banco fora do ar), ignora o erro
export async function closePool() {
    try {
        await oracledb.getPool().close(10);
    } 
    catch {
    }
}

// Modelo de uso nas rotas: pegar a conexao, executar o SQL e sempre devolver
// a conexao ao pool no finally
// let conn;
// try {
//     conn = await getConn();
//     const result = await conn.execute(sql, binds);
//     return res.status(200).json(result.rows ?? []);
// } catch (erro) {
//     console.error(erro);
//     return res.status(500).json({mensagem: "Erro na consulta!"});
// } finally {
//     if (conn) await conn.close();
// }