import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

test("Bun workspace configuration and environment constraints", () => {
  // 1. Root package.json assertions
  const rootPackageJsonPath = join(__dirname, "../package.json");
  expect(existsSync(rootPackageJsonPath)).toBe(true);

  const rootPkg = JSON.parse(readFileSync(rootPackageJsonPath, "utf8"));
  
  // Verify that packageManager is set to bun
  expect(rootPkg.packageManager).toBeDefined();
  expect(rootPkg.packageManager).toContain("bun");

  // Verify that workspaces are declared correctly for Bun compatibility
  expect(rootPkg.workspaces).toBeDefined();
  expect(Array.isArray(rootPkg.workspaces)).toBe(true);
  expect(rootPkg.workspaces).toContain("apps/*");
  expect(rootPkg.workspaces).toContain("packages/*");

  // 2. Confirm removal of legacy package manager files
  const pnpmWorkspacePath = join(__dirname, "../pnpm-workspace.yaml");
  const pnpmLockPath = join(__dirname, "../pnpm-lock.yaml");
  const npmLockPath = join(__dirname, "../package-lock.json");
  
  expect(existsSync(pnpmWorkspacePath)).toBe(false);
  expect(existsSync(pnpmLockPath)).toBe(false);
  expect(existsSync(npmLockPath)).toBe(false);

  // 3. Confirm existence of all declared workspace packages
  const workspacesJson = [
    "apps/web/package.json",
    "packages/db/package.json",
    "packages/ui/package.json",
    "packages/agent-sdk/package.json"
  ];
  
  for (const relPath of workspacesJson) {
    const fullPath = join(__dirname, "..", relPath);
    expect(existsSync(fullPath)).toBe(true);
  }
});
