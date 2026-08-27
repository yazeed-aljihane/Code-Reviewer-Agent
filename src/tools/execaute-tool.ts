import { tools } from "../tools/index"

export type ToolName = keyof typeof tools;


export async function executeTool(toolName: string, toolInput: any) {

    const tool = tools[toolName as ToolName];
    if (!tool) {
        return `Tool "${toolName}" not found.`;
    }
    try {
        if (!tool.execute) {
          return `Tool ${toolName} cannot be executed locally.`;
        }
    const result = await tool.execute(toolInput as any, {
      toolCallId: "",
      messages: [],
    });
    return Array.isArray(result) ? result.join("\n") : String(result);
    } catch (error) {
        return `Error executing tool "${toolName}": ${error}`;
    }
}
