import { generateText, type ModelMessage } from "ai";
import { groq } from "@ai-sdk/groq"
import { z } from "zod"
import { SYSTEM_PROMPT } from "./prompt"
import { config } from "dotenv";
import { tools } from "../tools/index"
import { executeTool } from "../tools/execaute-tool"
config();

const MODEL_NAME = "openai/gpt-oss-20b"

export async function runAgent(input: string, conversation_history: ModelMessage[] = []) {

const messages: ModelMessage[] = [
    ...conversation_history,
    {role: "user", content: input}
]
    let i = 0;
    while (i < 10) {
    const response = await generateText({
        model: groq(MODEL_NAME),
        system: SYSTEM_PROMPT,
        messages: messages,
        tools
    })

    if (response.toolCalls.length === 0 && response.text) {
        return response.text
    }



    

    if(response.toolCalls.length > 0) {
        for (const toolCall of response.toolCalls) {
            const toolId = toolCall.toolCallId
            const toolName = toolCall.toolName
            const toolInput = toolCall.input
            messages.push({
              role: "assistant",
              content: [
                {
                  type: "tool-call",
                  toolCallId: toolId,
                  toolName,
                  input: toolInput,
                },
              ],
            });
            const toolOutput = await executeTool(toolName, toolInput)
            messages.push({role: "tool", content: [{type: "tool-result", toolCallId: toolId, toolName,  output: {type: "text", value: toolOutput}}]})
            console.log(`Tool "${toolName}" executed with input:`, toolInput);
            console.log(`Tool "${toolName}" output:`, toolOutput);

        }
    }
    i++;
}
}