import { tool } from "ai";
import { z } from "zod";
import fs from "fs";
import path from "path";

export const readFile = tool({
  name: "readFile",
  description: "Read the content of a file.",
  inputSchema: z.object({
    filePath: z.string().describe("The path of the file to read."),
  }),
  execute: async ({ filePath }) => {
    try {
      const absolutePath = path.resolve(filePath);
      if (!fs.existsSync(absolutePath)) {
        return `File "${absolutePath}" does not exist.`;
      }
    if (absolutePath.includes("node_modules") || absolutePath.includes(".git") || absolutePath.includes("dist") || absolutePath.includes("build") || absolutePath.includes("out")) {
        return `Access to file "${absolutePath}" is restricted.`;
      }
          const fd = fs.openSync(absolutePath, "r");
        const buffer = Buffer.alloc(1024 * 100); // Read up to 100kB of data
        const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null);
        fs.closeSync(fd);
        return buffer.slice(0, bytesRead).toString("utf-8");
    } catch (error) {
      return `Error reading file "${filePath}": ${error}`;
    }
  },
});