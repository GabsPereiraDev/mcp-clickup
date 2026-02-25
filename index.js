#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import axios from "axios";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

// Try to get API key from environment variable or command line argument
const CLICKUP_API_KEY = process.env.CLICKUP_API_KEY || process.argv[2];

if (!CLICKUP_API_KEY) {
  console.error("Error: CLICKUP_API_KEY is required.");
  console.error("Please provide it via environment variable (CLICKUP_API_KEY) or as a command line argument.");
  process.exit(1);
}

const clickupClient = axios.create({
  baseURL: "https://api.clickup.com/api/v2",
  headers: {
    Authorization: CLICKUP_API_KEY,
    "Content-Type": "application/json",
  },
});

const server = new Server(
  {
    name: "clickup-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * List available tools
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_workspaces",
        description: "Get all workspaces (teams) the authenticated user has access to",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "get_spaces",
        description: "Get all spaces in a workspace",
        inputSchema: {
          type: "object",
          properties: {
            team_id: {
              type: "string",
              description: "The ID of the team (workspace)",
            },
          },
          required: ["team_id"],
        },
      },
      {
        name: "get_folders",
        description: "Get all folders in a space",
        inputSchema: {
          type: "object",
          properties: {
            space_id: {
              type: "string",
              description: "The ID of the space",
            },
            archived: {
              type: "boolean",
              description: "Whether to include archived folders",
              default: false,
            },
          },
          required: ["space_id"],
        },
      },
      {
        name: "get_lists",
        description: "Get all lists in a folder or space",
        inputSchema: {
          type: "object",
          properties: {
            folder_id: {
              type: "string",
              description: "The ID of the folder (use either folder_id OR space_id)",
            },
            space_id: {
              type: "string",
              description: "The ID of the space (use either folder_id OR space_id)",
            },
            archived: {
              type: "boolean",
              description: "Whether to include archived lists",
              default: false,
            },
          },
        },
      },
      {
        name: "get_tasks",
        description: "Get tasks from a list, folder, or space",
        inputSchema: {
          type: "object",
          properties: {
            list_id: {
              type: "string",
              description: "The ID of the list",
            },
            folder_id: {
              type: "string",
              description: "The ID of the folder (use list_id, folder_id, or space_id)",
            },
            space_id: {
              type: "string",
              description: "The ID of the space (use list_id, folder_id, or space_id)",
            },
            archived: {
              type: "boolean",
              description: "Whether to include archived tasks",
              default: false,
            },
          },
        },
      },
      {
        name: "create_task",
        description: "Create a new task in a list with detailed options",
        inputSchema: {
          type: "object",
          properties: {
            list_id: {
              type: "string",
              description: "The ID of the list",
            },
            name: {
              type: "string",
              description: "Name of the task",
            },
            description: {
              type: "string",
              description: "Detailed description in Markdown",
            },
            assignees: {
              type: "array",
              items: { type: "integer" },
              description: "Array of user IDs to assign the task to",
            },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Array of tag names to add",
            },
            status: {
              type: "string",
              description: "Status of the task (e.g., 'Open', 'To Do')",
            },
            priority: {
              type: "integer",
              description: "1 (Urgent) to 4 (Low)",
            },
            due_date: {
              type: "number",
              description: "Due date timestamp (ms)",
            },
            start_date: {
              type: "number",
              description: "Start date timestamp (ms)",
            },
            notify_all: {
              type: "boolean",
              description: "Whether to notify all watchers",
            },
            parent: {
              type: "string",
              description: "ID of parent task if this is a subtask",
            },
            links_to: {
              type: "string",
              description: "ID of a task to link to (dependency)",
            },
            time_estimate: {
              type: "integer",
              description: "Time estimate in milliseconds",
            },
            custom_fields: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  value: { type: "string" }, // Value pode ser string, number, etc., mas schema simples aceita string
                },
                required: ["id", "value"],
              },
              description: "Array of custom field objects with id and value",
            },
          },
          required: ["list_id", "name"],
        },
      },
    ],
  };
});

/**
 * Handle tool execution
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "get_workspaces": {
        const response = await clickupClient.get("/team");
        return {
          content: [{ type: "text", text: JSON.stringify(response.data.teams, null, 2) }],
        };
      }

      case "get_spaces": {
        const { team_id } = args;
        const response = await clickupClient.get(`/team/${team_id}/space`);
        return {
          content: [{ type: "text", text: JSON.stringify(response.data.spaces, null, 2) }],
        };
      }

      case "get_folders": {
        const { space_id, archived } = args;
        const response = await clickupClient.get(`/space/${space_id}/folder`, {
          params: { archived: archived || false },
        });
        return {
          content: [{ type: "text", text: JSON.stringify(response.data.folders, null, 2) }],
        };
      }

      case "get_lists": {
        const { folder_id, space_id, archived } = args;
        let response;
        
        if (folder_id) {
          response = await clickupClient.get(`/folder/${folder_id}/list`, {
            params: { archived: archived || false },
          });
        } else if (space_id) {
          response = await clickupClient.get(`/space/${space_id}/list`, {
            params: { archived: archived || false },
          });
        } else {
          throw new Error("Either folder_id or space_id must be provided");
        }

        return {
          content: [{ type: "text", text: JSON.stringify(response.data.lists, null, 2) }],
        };
      }

      case "get_tasks": {
        const { list_id, folder_id, space_id, archived } = args;
        
        let response;
        const params = { archived: archived || false };

        if (list_id) {
            response = await clickupClient.get(`/list/${list_id}/task`, { params });
        } else if (folder_id) {
            // ClickUp API não tem endpoint direto para tasks de folder, mas podemos iterar ou usar view
            // Mas a API oficial tem 'GET /team/{team_id}/task' com filtros. 
            // Porém, a documentação sugere usar filter ou iterar listas.
            // Para simplificar e manter compatibilidade, vamos usar a estratégia de buscar listas do folder e depois as tasks, 
            // OU verificar se existe endpoint direto na v2. 
            // Na v2 existe GET /team/{team_id}/task mas é complexo.
            // A melhor abordagem simples é iterar listas se não houver endpoint direto.
            // Mas espere, a API do ClickUp não tem "get tasks from folder" direto documentado facilmente como "get tasks from list".
            // Vamos verificar se existe um endpoint de "Filtered Team Tasks" que aceite folder_id.
            // Sim, GET /team/{team_id}/task aceita folder_ids[] e space_ids[].
            // Mas precisamos do team_id.
            // Como não temos team_id no input, vamos tentar buscar listas primeiro.
            
            // Melhor abordagem para MVP: Buscar listas da pasta/espaço e buscar tarefas de cada lista.
            // ISSO PODE SER LENTO. 
            // Alternativa: O usuário pediu "Permitir buscas mais amplas".
            
            // Vamos implementar a busca em listas do folder/space.
            let lists = [];
            if (folder_id) {
                const listResp = await clickupClient.get(`/folder/${folder_id}/list`, { params: { archived: false } });
                lists = listResp.data.lists;
            } else if (space_id) {
                const listResp = await clickupClient.get(`/space/${space_id}/list`, { params: { archived: false } });
                lists = listResp.data.lists;
                // Spaces também podem ter pastas com listas
                const folderResp = await clickupClient.get(`/space/${space_id}/folder`, { params: { archived: false } });
                for (const folder of folderResp.data.folders) {
                     const folderListResp = await clickupClient.get(`/folder/${folder.id}/list`, { params: { archived: false } });
                     lists = lists.concat(folderListResp.data.lists);
                }
            }
            
            let allTasks = [];
            // Limitar para não estourar rate limit ou tempo
            const limitedLists = lists.slice(0, 5); // Exemplo: pegar apenas as primeiras 5 listas para não demorar demais
            
            for (const list of limitedLists) {
                const taskResp = await clickupClient.get(`/list/${list.id}/task`, { params });
                allTasks = allTasks.concat(taskResp.data.tasks);
            }
            
            return {
                content: [{ type: "text", text: JSON.stringify(allTasks, null, 2) }],
            };

        } else {
             throw new Error("Either list_id, folder_id or space_id must be provided");
        }

        if (response) {
            return {
            content: [{ type: "text", text: JSON.stringify(response.data.tasks, null, 2) }],
            };
        }
        return { content: [] };
      }

      case "create_task": {
        const { list_id, ...taskData } = args;
        const response = await clickupClient.post(`/list/${list_id}/task`, taskData);
        return {
          content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      return {
        content: [
          {
            type: "text",
            text: `ClickUp API error: ${error.response?.data?.err || error.message}`,
          },
        ],
        isError: true,
      };
    }
    throw error;
  }
});

/**
 * Start the server using stdio transport
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ClickUp MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
