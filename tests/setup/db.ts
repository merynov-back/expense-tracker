import { execSync } from "node:child_process";
import postgres from "postgres";
import type { TestProject } from "vitest/node";
import { migrate } from "../../src/db/migrate.ts";

const LOCAL_ADMIN_URL = "postgres://app:app@localhost:56432/postgres";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

function withDatabase(url: string, name: string): string {
  const u = new URL(url);
  u.pathname = `/${name}`;
  return u.toString();
}

export default async function setup(project: TestProject) {
  const adminUrl = process.env.TEST_DATABASE_URL ?? LOCAL_ADMIN_URL;
  if (!process.env.TEST_DATABASE_URL) {
    execSync("docker compose up -d --wait", { stdio: "ignore" });
  }

  const name = `test_${process.pid}_${Date.now()}`;
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${name}`);

  const url = withDatabase(adminUrl, name);
  await migrate(url);
  project.provide("databaseUrl", url);

  return async () => {
    await admin.unsafe(`drop database if exists ${name} with (force)`);
    await admin.end();
  };
}
