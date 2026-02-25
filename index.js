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
        name: "get_tasks",
        description: "Get tasks from a list",
        inputSchema: {
          type: "object",
          properties: {
            list_id: {
              type: "string",
              description: "The ID of the list",
            },
            archived: {
              type: "boolean",
              description: "Whether to include archived tasks",
              default: false,
            },
          },
          required: ["list_id"],
        },
      },
      {
        name: "create_task",
        description: "Create a new task in a list",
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
              description: "Description of the task",
            },
            status: {
              type: "string",
              description: "Status of the task",
            },
            priority: {
              type: "number",
              description: "Priority (1: Urgent, 2: High, 3: Normal, 4: Low)",
            },
            due_date: {
              type: "number",
              description: "Due date as a Unix timestamp in milliseconds",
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

      case "get_tasks": {
        const { list_id, archived } = args;
        const response = await clickupClient.get(`/list/${list_id}/task`, {
          params: { archived: archived || false },
        });
        return {
          content: [{ type: "text", text: JSON.stringify(response.data.tasks, null, 2) }],
        };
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
