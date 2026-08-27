import fs from "fs";
import path from "path";
import { tool } from "ai"
import { z } from "zod";

export const listFiles = tool({
  name: "listFiles",
  description: `List files within the current repository only.

The repository root is the current working directory. Provide a relative directory path such as "." or "src".
Do not use absolute paths or paths that leave the repository, such as "..".
Directories containing dependencies, build output, version-control data, or hidden files are excluded.`,
  inputSchema: z.object({
    directoryPath: z
      .string()
      .describe(
        `A relative path inside the repository. Use "." to list the repository root.`,
      ),
  }),
  execute: async ({ directoryPath }) => {
    try {
      const repoRoot = fs.realpathSync(process.cwd());

      if (path.isAbsolute(directoryPath)) {
        return "Only relative paths inside the repository are allowed.";
      }

      const requestedPath = path.resolve(repoRoot, directoryPath);
      const relativePath = path.relative(repoRoot, requestedPath);
      if (
        relativePath === ".." ||
        relativePath.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativePath)
      ) {
        return "Access outside the repository is not allowed.";
      }

      if (!fs.existsSync(requestedPath)) {
        return `Directory "${directoryPath}" does not exist.`;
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

      if (!fs.statSync(absolutePath).isDirectory()) {
        return `Path "${directoryPath}" is not a directory.`;
      }

      const ignoredDirectories = new Set([
        "node_modules",
        ".git",
        "dist",
        "build",
        "out",
      ]);
      const allFiles: string[] = [];
      const maxFiles = 200;

      function readDirRecursive(dirPath: string): boolean {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          if (ignoredDirectories.has(entry.name) || entry.name.startsWith(".")) {
            continue;
          }

          const fullPath = path.join(dirPath, entry.name);
          if (entry.isDirectory()) {
            if (readDirRecursive(fullPath)) {
              return true;
            }
          } else if (entry.isFile()) {
            allFiles.push(path.relative(repoRoot, fullPath));
          }

          if (allFiles.length >= maxFiles) {
            return true;
          }
        }

        return false;
      }

      if (readDirRecursive(absolutePath)) {
        console.warn(`Warning: File list was limited to ${maxFiles} files.`);
      }

      return allFiles;
    } catch (error) {
      return `Error listing directory "${directoryPath}": ${error}`;
    }
  },
});
