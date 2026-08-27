import { tool } from "ai";
import { z } from "zod";
import fs from "fs";
import path from "path";

export const readFile = tool({
  name: "readFile",
  description: `Read a file within the current repository only.

The repository root is the current working directory. Provide a relative file path such as "src/index.ts".
Do not use absolute paths or paths that leave the repository, such as "..".
Files in dependencies, build output, version-control data, and hidden files are excluded.`,
  inputSchema: z.object({
    filePath: z
      .string()
      .describe("A relative file path inside the repository."),
  }),
  execute: async ({ filePath }) => {
    try {
      const repoRoot = fs.realpathSync(process.cwd());

      if (path.isAbsolute(filePath)) {
        return "Only relative paths inside the repository are allowed.";
      }

      const requestedPath = path.resolve(repoRoot, filePath);
      const relativePath = path.relative(repoRoot, requestedPath);
      if (
        relativePath === ".." ||
        relativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativePath)
      ) {
        return "Access outside the repository is not allowed.";
      }

      if (!fs.existsSync(requestedPath)) {
        return `File "${filePath}" does not exist.`;
      }

      const absolutePath = fs.realpathSync(requestedPath);
      const resolvedRelativePath = path.relative(repoRoot, absolutePath);
      if (
        resolvedRelativePath === ".." ||
        resolvedRelativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(resolvedRelativePath)
      ) {
        return "Access outside the repository is not allowed.";
      }

      const ignoredPathParts = new Set([
        "node_modules",
        ".git",
        "dist",
        "build",
        "out",
      ]);
      if (
        resolvedRelativePath
          .split(path.sep)
          .some((part) => ignoredPathParts.has(part) || part.startsWith("."))
      ) {
        return `Access to file "${filePath}" is restricted.`;
      }

      if (!fs.statSync(absolutePath).isFile()) {
        return `Path "${filePath}" is not a file.`;
      }

      const fd = fs.openSync(absolutePath, "r");
      const buffer = Buffer.alloc(1024 * 100); // Read up to 100 kB of data
      const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null);
      fs.closeSync(fd);
      return buffer.slice(0, bytesRead).toString("utf-8");
    } catch (error) {
      return `Error reading file "${filePath}": ${error}`;
    }
  },
});
