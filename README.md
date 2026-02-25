# ClickUp MCP Server

Este é um servidor MCP (Model Context Protocol) para integração com o ClickUp. Ele permite que IAs (como Claude, Trae, etc.) gerenciem suas tarefas, workspaces e listas no ClickUp.

## Funcionalidades

- **get_workspaces**: Lista todos os workspaces (teams) disponíveis.
- **get_spaces**: Lista os espaços em um workspace.
- **get_folders**: Lista as pastas dentro de um espaço.
- **get_lists**: Lista as listas dentro de uma pasta ou espaço.
- **get_tasks**: Lista tarefas de uma lista, pasta ou espaço.
- **create_task**: Cria uma nova tarefa com opções detalhadas:
  - Campos: `list_id` (obrigatório), `name` (obrigatório), `description`, `assignees` (IDs de usuários), `tags`, `status`, `priority`, `due_date`, `start_date`, `time_estimate`, `parent` (para subtarefas), `custom_fields`.

## Pré-requisitos

- Node.js instalado.
- Uma chave de API do ClickUp (Personal Token).

## Configuração

1. Clone ou copie os arquivos deste diretório.
2. Crie um arquivo `.env` baseado no `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Adicione sua chave de API do ClickUp no arquivo `.env`:
   ```text
   CLICKUP_API_KEY=pk_your_token_here
   ```
4. Instale as dependências:
   ```bash
   npm install
   ```

## Como Usar

### No Claude Desktop ou Outras IAs compatíveis com MCP

Adicione a seguinte configuração ao seu arquivo de configuração do MCP (geralmente `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "clickup": {
      "command": "node",
      "args": ["c:/Users/Admin/Documents/GoCil/mcp/index.js"],
      "env": {
        "CLICKUP_API_KEY": "sua_chave_aqui"
      }
    }
  }
}
```

### Desenvolvimento

Para rodar o servidor localmente (via stdio):

```bash
npm start
```

## Estrutura do Projeto

- `index.js`: Código principal do servidor MCP.
- `package.json`: Dependências e scripts.
- `.env`: Configurações de ambiente (não versionado).
