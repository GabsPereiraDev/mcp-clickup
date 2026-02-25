const { spawn } = require('child_process');
const path = require('path');
const dotenv = require('dotenv');

// Carregar variáveis de ambiente
dotenv.config();

const serverPath = path.join(__dirname, 'index.js');
const nodePath = process.execPath;

console.log(`Iniciando servidor MCP em: ${serverPath}`);
console.log(`Usando chave de API: ${process.env.CLICKUP_API_KEY ? 'Configurada' : 'NÃO CONFIGURADA'}`);

const server = spawn(nodePath, [serverPath], {
  env: process.env,
  stdio: ['pipe', 'pipe', 'inherit'] // pipe stdin/stdout, inherit stderr para logs
});

let step = 0;
let buffer = '';

server.stdout.on('data', (data) => {
  buffer += data.toString();
  
  // Tentar processar mensagens JSON completas (separadas por newline)
  const lines = buffer.split('\n');
  buffer = lines.pop(); // Manter o resto no buffer

  for (const line of lines) {
    if (!line.trim()) continue;
    
    try {
      const message = JSON.parse(line);
      handleMessage(message);
    } catch (e) {
      console.error('Erro ao analisar JSON:', e);
    }
  }
});

function send(data) {
  const json = JSON.stringify(data);
  server.stdin.write(json + '\n');
}

function handleMessage(message) {
  console.log('Recebido:', JSON.stringify(message, null, 2));

  if (step === 0 && message.result && message.result.capabilities) {
    console.log('--- Inicialização bem sucedida! ---');
    
    // Enviar notificação initialized
    send({
      jsonrpc: "2.0",
      method: "notifications/initialized"
    });

    // Próximo passo: Listar ferramentas
    step = 1;
    console.log('--- Listando ferramentas... ---');
    send({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list"
    });
  } else if (step === 1 && message.result && message.result.tools) {
    console.log('--- Ferramentas listadas! ---');
    const tools = message.result.tools.map(t => t.name);
    console.log('Ferramentas disponíveis:', tools);

    // Próximo passo: Testar get_workspaces
    step = 2;
    console.log('--- Testando get_workspaces... ---');
    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "get_workspaces",
        arguments: {}
      }
    });
  } else if (step === 2) {
    if (message.error) {
      console.error('--- ERRO ao chamar get_workspaces ---');
      console.error(message.error);
    } else {
      console.log('--- get_workspaces bem sucedido! ---');
      // O conteúdo vem dentro de content[0].text como string JSON
      try {
        const content = JSON.parse(message.result.content[0].text);
        console.log('Workspaces encontrados:', content);
      } catch (e) {
        console.log('Conteúdo bruto:', message.result.content);
      }
    }
    
    console.log('--- Teste concluído. Encerrando. ---');
    server.kill();
    process.exit(0);
  }
}

// Iniciar handshake
console.log('--- Enviando initialize... ---');
send({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: {
      name: "test-client",
      version: "1.0.0"
    }
  }
});

// Timeout de segurança
setTimeout(() => {
  console.error('Timeout! O servidor não respondeu a tempo.');
  server.kill();
  process.exit(1);
}, 10000);
