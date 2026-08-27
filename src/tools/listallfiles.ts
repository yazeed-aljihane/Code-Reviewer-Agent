import fs from "fs";
import path from "path";
import { tool } from "ai"
import { z } from "zod";

export const listFiles = tool({
  name: "listFiles",
  description: "List all files in a directory and its subdirectories.",
  inputSchema: z.object({
    directoryPath: z
      .string()
      .describe("The path of the directory to list files from."),
  }),
  execute: async ({ directoryPath }) => {
    const allFiles: string[] = [];

    function readDirRecursive(dirPath: string) {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          readDirRecursive(fullPath);
        } else if (entry.isFile()) {
          allFiles.push(fullPath);
        }
      }
    }

    readDirRecursive(directoryPath);
    return allFiles;
  },
});
